import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { User } from '../models/User';
import { Patient } from '../models/Patient';
import { Doctor } from '../models/Doctor';
import { Device } from '../models/Device';
import { Alert } from '../models/Alert';
import { SensorReading } from '../models/SensorReading';
import { AuthRequest } from '../middleware/auth';
import { isUsingInMemoryDb } from '../config/db';
import { getActiveDemoPatientIds } from '../services/demoSimulatorService';
import { generateDeviceApiKey } from '../utils/crypto';
import { ApiError } from '../utils/apiError';

export const createDeviceSchema = z.object({
  deviceId: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'Device ID must be at least 3 characters')
    .max(40),
  name: z.string().trim().min(2).max(100),
  patientId: z.string().trim().nullable().optional(),
  firmwareVersion: z.string().trim().max(30).optional().default('1.2.0'),
});

export const updateDeviceSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  patientId: z.string().trim().nullable().optional(),
  firmwareVersion: z.string().trim().max(30).optional(),
});

export const getAdminStats = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const [
      totalUsers,
      totalPatients,
      totalDoctors,
      totalDevices,
      onlineDevices,
      totalReadings,
      unacknowledgedAlerts,
      recentAlerts,
    ] = await Promise.all([
      User.countDocuments(),
      Patient.countDocuments(),
      Doctor.countDocuments(),
      Device.countDocuments(),
      Device.countDocuments({ status: 'online' }),
      SensorReading.countDocuments(),
      Alert.countDocuments({ acknowledged: false }),
      Alert.find().sort({ createdAt: -1 }).limit(8).lean(),
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalPatients,
        totalDoctors,
        totalDevices,
        onlineDevices,
        totalReadings,
        unacknowledgedAlerts,
        activeDemoCount: getActiveDemoPatientIds().length,
        dbMode: isUsingInMemoryDb() ? 'In-Memory MongoDB' : 'External MongoDB',
        uptimeSeconds: Math.round(process.uptime()),
      },
      recentAlerts,
    });
  } catch (err) {
    next(err);
  }
};

export const listUsers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const role = req.query.role as string | undefined;
    const filter: Record<string, unknown> = {};
    if (role && ['admin', 'doctor', 'patient'].includes(role)) {
      filter.role = role;
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    res.json({
      success: true,
      users,
    });
  } catch (err) {
    next(err);
  }
};

export const toggleUserStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.params.id === req.user!.id) {
      throw new ApiError(400, 'You cannot deactivate your own admin account.');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }

    if (typeof req.body?.isActive === 'boolean') {
      user.isActive = req.body.isActive;
    } else {
      user.isActive = !user.isActive;
    }
    await user.save();

    res.json({
      success: true,
      message: `User ${user.name} ${user.isActive ? 'activated' : 'deactivated'}.`,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

export const listDevices = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const devices = await Device.find()
      .populate('patientId', 'patientCode name monitoringStatus')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      devices,
    });
  } catch (err) {
    next(err);
  }
};

export const createDevice = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as z.infer<typeof createDeviceSchema>;
    const { rawKey, keyHash, keyHint } = generateDeviceApiKey();

    const device = await Device.create({
      deviceId: body.deviceId,
      name: body.name,
      apiKeyHash: keyHash,
      apiKeyHint: keyHint,
      patientId: body.patientId || null,
      firmwareVersion: body.firmwareVersion,
      status: 'offline',
    });

    if (body.patientId) {
      await Patient.findByIdAndUpdate(body.patientId, {
        deviceId: device.deviceId,
      });
    }

    await device.populate('patientId', 'patientCode name');

    res.status(201).json({
      success: true,
      message:
        'Device registered. Copy the API key now — it will not be shown again.',
      device: device.toJSON(),
      apiKey: rawKey,
    });
  } catch (err) {
    next(err);
  }
};

export const rotateDeviceKey = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const device = await Device.findById(req.params.id);
    if (!device) {
      throw new ApiError(404, 'Device not found.');
    }

    const { rawKey, keyHash, keyHint } = generateDeviceApiKey();
    device.apiKeyHash = keyHash;
    device.apiKeyHint = keyHint;
    await device.save();

    res.json({
      success: true,
      message: 'Device API key rotated. Copy the new key now.',
      device: device.toJSON(),
      apiKey: rawKey,
    });
  } catch (err) {
    next(err);
  }
};

export const updateDevice = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as z.infer<typeof updateDeviceSchema>;
    const device = await Device.findById(req.params.id);
    if (!device) {
      throw new ApiError(404, 'Device not found.');
    }

    if (body.name !== undefined) device.name = body.name;
    if (body.firmwareVersion !== undefined) {
      device.firmwareVersion = body.firmwareVersion;
    }
    if (body.patientId !== undefined) {
      device.patientId = (body.patientId || null) as unknown as typeof device.patientId;
      if (body.patientId) {
        await Patient.findByIdAndUpdate(body.patientId, {
          deviceId: device.deviceId,
        });
      }
    }

    await device.save();
    await device.populate('patientId', 'patientCode name');

    res.json({
      success: true,
      message: 'Device updated.',
      device: device.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};
