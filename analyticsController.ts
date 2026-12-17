import { Response, NextFunction } from 'express';
import { SensorReading } from '../models/SensorReading';
import { Alert } from '../models/Alert';
import { Patient } from '../models/Patient';
import {
  AuthRequest,
  findAuthorizedPatient,
  getPatientScopeFilter,
} from '../middleware/auth';
import { ApiError } from '../utils/apiError';

const buildDateRange = (
  period: string,
  fromParam?: string,
  toParam?: string
): { startDate: Date; endDate: Date } => {
  const endDate = toParam ? new Date(toParam) : new Date();
  if (fromParam) {
    return { startDate: new Date(fromParam), endDate };
  }

  const now = endDate.getTime();
  switch (period) {
    case 'daily':
      return { startDate: new Date(now - 24 * 60 * 60 * 1000), endDate };
    case 'monthly':
      return { startDate: new Date(now - 30 * 24 * 60 * 60 * 1000), endDate };
    case 'weekly':
    default:
      return { startDate: new Date(now - 7 * 24 * 60 * 60 * 1000), endDate };
  }
};

const resolveAnalyticsPatient = async (req: AuthRequest) => {
  const patientIdParam = (req.query.patientId as string | undefined)?.trim();
  if (patientIdParam) {
    return findAuthorizedPatient(req.user!, patientIdParam);
  }
  const scope = await getPatientScopeFilter(req.user!);
  const patient = await Patient.findOne(scope).sort({ createdAt: 1 });
  if (!patient) {
    throw new ApiError(404, 'No patient available for analytics.');
  }
  return patient;
};

export const getAnalyticsSummary = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await resolveAnalyticsPatient(req);
    const period = (req.query.period as string) || 'weekly';
    const { startDate, endDate } = buildDateRange(
      period,
      req.query.from as string | undefined,
      req.query.to as string | undefined
    );

    const [readings, alerts] = await Promise.all([
      SensorReading.find({
        patientId: patient._id,
        recordedAt: { $gte: startDate, $lte: endDate },
      })
        .sort({ recordedAt: 1 })
        .limit(1000)
        .lean(),
      Alert.find({
        patientId: patient._id,
        createdAt: { $gte: startDate, $lte: endDate },
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const calcStats = (values: number[]) => {
      if (values.length === 0) return { min: 0, max: 0, avg: 0 };
      const min = Math.min(...values);
      const max = Math.max(...values);
      const avg = Number(
        (values.reduce((acc, v) => acc + v, 0) / values.length).toFixed(1)
      );
      return { min, max, avg };
    };

    const stats = {
      readingCount: readings.length,
      alertCount: alerts.length,
      heartRate: calcStats(readings.map((r) => r.heartRate)),
      temperature: calcStats(readings.map((r) => r.temperature)),
      spo2: calcStats(readings.map((r) => r.spo2)),
      alertsByMetric: {
        heartRate: alerts.filter((a) => a.metric === 'heartRate').length,
        temperature: alerts.filter((a) => a.metric === 'temperature').length,
        spo2: alerts.filter((a) => a.metric === 'spo2').length,
      },
      alertsBySeverity: {
        warning: alerts.filter((a) => a.severity === 'warning').length,
        critical: alerts.filter((a) => a.severity === 'critical').length,
      },
    };

    res.json({
      success: true,
      patient: {
        _id: patient._id,
        patientCode: patient.patientCode,
        name: patient.name,
        age: patient.age,
        gender: patient.gender,
        bloodGroup: patient.bloodGroup,
        thresholds: patient.thresholds,
      },
      period,
      range: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      stats,
      readings,
      alerts,
    });
  } catch (err) {
    next(err);
  }
};

export const exportAnalyticsCsv = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await resolveAnalyticsPatient(req);
    const period = (req.query.period as string) || 'weekly';
    const { startDate, endDate } = buildDateRange(
      period,
      req.query.from as string | undefined,
      req.query.to as string | undefined
    );

    const readings = await SensorReading.find({
      patientId: patient._id,
      recordedAt: { $gte: startDate, $lte: endDate },
    })
      .sort({ recordedAt: -1 })
      .limit(5000)
      .lean();

    const escapeCsv = (val: unknown): string => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const header = [
      'Timestamp (ISO)',
      'Patient Code',
      'Patient Name',
      'Device ID',
      'Heart Rate (bpm)',
      'Temperature (C)',
      'SpO2 (%)',
      'Data Source',
    ].join(',');

    const rows = readings.map((r) =>
      [
        escapeCsv(new Date(r.recordedAt).toISOString()),
        escapeCsv(patient.patientCode),
        escapeCsv(patient.name),
        escapeCsv(r.deviceId),
        escapeCsv(r.heartRate),
        escapeCsv(r.temperature),
        escapeCsv(r.spo2),
        escapeCsv(r.isDemo ? 'DEMO DATA' : 'LIVE HARDWARE'),
      ].join(',')
    );

    const csv = [header, ...rows].join('\n');
    const filename = `${patient.patientCode}_vitals_${period}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
};
