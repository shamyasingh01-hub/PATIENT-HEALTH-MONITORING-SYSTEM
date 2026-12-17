import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Device } from '../models/Device';
import { Patient } from '../models/Patient';
import { SensorReading } from '../models/SensorReading';
import { AuthRequest, findAuthorizedPatient } from '../middleware/auth';
import { hashDeviceKey } from '../utils/crypto';
import { processSensorReading } from '../services/telemetryService';
import { ApiError } from '../utils/apiError';

export const ingestSensorDataSchema = z.object({
  deviceId: z.string().trim().min(2, 'deviceId is required').max(64),
  patientId: z.string().trim().min(2, 'patientId is required').max(64),
  heartRate: z
    .number({ invalid_type_error: 'heartRate must be a number' })
    .min(20, 'heartRate below valid physiological range (20–250 bpm)')
    .max(250, 'heartRate above valid physiological range (20–250 bpm)'),
  temperature: z
    .number({ invalid_type_error: 'temperature must be a number' })
    .min(25, 'temperature below valid physiological range (25–45 °C)')
    .max(45, 'temperature above valid physiological range (25–45 °C)'),
  spo2: z
    .number({ invalid_type_error: 'spo2 must be a number' })
    .min(40, 'spo2 below valid physiological range (40–100 %)')
    .max(100, 'spo2 cannot exceed 100 %'),
});

export const ingestSensorData = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawDeviceKey = req.header('x-device-key')?.trim();
    if (!rawDeviceKey) {
      throw new ApiError(401, 'Missing required x-device-key header.');
    }

    const { deviceId, patientId, heartRate, temperature, spo2 } =
      req.body as z.infer<typeof ingestSensorDataSchema>;

    const normalizedDeviceId = deviceId.toUpperCase();
    const device = await Device.findOne({ deviceId: normalizedDeviceId }).select(
      '+apiKeyHash'
    );

    if (!device) {
      throw new ApiError(401, `Unknown device: ${normalizedDeviceId}.`);
    }

    if (hashDeviceKey(rawDeviceKey) !== device.apiKeyHash) {
      throw new ApiError(401, 'Invalid x-device-key for this device.');
    }

    const isObjectId = mongoose.Types.ObjectId.isValid(patientId);
    const patient = await Patient.findOne(
      isObjectId ? { _id: patientId } : { patientCode: patientId.toUpperCase() }
    );

    if (!patient) {
      throw new ApiError(404, `Target patient "${patientId}" not found.`);
    }

    if (device.patientId && device.patientId.toString() !== patient._id.toString()) {
      throw new ApiError(
        403,
        `Device ${normalizedDeviceId} is registered to a different patient.`
      );
    }

    if (!device.patientId) {
      device.patientId = patient._id;
      await device.save();
    }

    if (!patient.deviceId) {
      patient.deviceId = normalizedDeviceId;
      await patient.save();
    }

    const { reading, alerts } = await processSensorReading({
      patient,
      deviceId: normalizedDeviceId,
      heartRate,
      temperature,
      spo2,
      isDemo: false,
    });

    res.status(201).json({
      success: true,
      message: 'Sensor reading ingested successfully.',
      reading: {
        id: reading._id.toString(),
        patientId: patient._id.toString(),
        patientCode: patient.patientCode,
        deviceId: reading.deviceId,
        heartRate: reading.heartRate,
        temperature: reading.temperature,
        spo2: reading.spo2,
        isDemo: reading.isDemo,
        recordedAt: reading.recordedAt.toISOString(),
      },
      alertsTriggered: alerts.length,
    });
  } catch (err) {
    next(err);
  }
};

export const getPatientReadings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await findAuthorizedPatient(req.user!, req.params.patientId);

    const range = (req.query.range as string) || '24h';
    const limit = Math.min(1000, Math.max(10, Number(req.query.limit) || 120));
    const fromParam = req.query.from as string | undefined;
    const toParam = req.query.to as string | undefined;

    const filter: Record<string, unknown> = { patientId: patient._id };
    const now = new Date();
    let startDate: Date | null = null;

    if (range === 'live') {
      startDate = new Date(now.getTime() - 60 * 60 * 1000);
    } else if (range === '24h') {
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (range === '7d') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === '30d') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    if (fromParam || toParam) {
      const dateQuery: Record<string, Date> = {};
      if (fromParam) dateQuery.$gte = new Date(fromParam);
      if (toParam) dateQuery.$lte = new Date(toParam);
      filter.recordedAt = dateQuery;
    } else if (startDate) {
      filter.recordedAt = { $gte: startDate };
    }

    const docs = await SensorReading.find(filter)
      .sort({ recordedAt: -1 })
      .limit(limit)
      .lean();

    const readings = docs.reverse();
    const latest = readings.length > 0 ? readings[readings.length - 1] : null;

    res.json({
      success: true,
      patient: {
        _id: patient._id,
        patientCode: patient.patientCode,
        name: patient.name,
        thresholds: patient.thresholds,
        monitoringStatus: patient.monitoringStatus,
        deviceId: patient.deviceId,
      },
      count: readings.length,
      latest,
      readings,
    });
  } catch (err) {
    next(err);
  }
};
