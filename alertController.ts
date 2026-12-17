import { Response, NextFunction } from 'express';
import { Alert } from '../models/Alert';
import { Patient } from '../models/Patient';
import {
  AuthRequest,
  findAuthorizedPatient,
  getPatientScopeFilter,
} from '../middleware/auth';
import { ApiError } from '../utils/apiError';

const getAuthorizedPatientIds = async (req: AuthRequest) => {
  const scope = await getPatientScopeFilter(req.user!);
  const patients = await Patient.find(scope).select('_id');
  return patients.map((p) => p._id);
};

export const listAlerts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const allowedIds = await getAuthorizedPatientIds(req);
    const patientIdParam = (req.query.patientId as string | undefined)?.trim();
    const severity = (req.query.severity as string | undefined)?.trim();
    const status = (req.query.status as string | undefined)?.trim(); // 'unread' | 'unacknowledged' | 'acknowledged'
    const isDemoParam = req.query.isDemo as string | undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const baseScope: Record<string, unknown> = { patientId: { $in: allowedIds } };
    const query: Record<string, unknown> = { ...baseScope };

    if (patientIdParam) {
      const targetPatient = await findAuthorizedPatient(req.user!, patientIdParam);
      query.patientId = targetPatient._id;
    }

    if (severity && ['warning', 'critical'].includes(severity)) {
      query.severity = severity;
    }
    if (status === 'unread') {
      query.isRead = false;
    } else if (status === 'unacknowledged') {
      query.acknowledged = false;
    } else if (status === 'acknowledged') {
      query.acknowledged = true;
    }

    if (isDemoParam === 'true') query.isDemo = true;
    if (isDemoParam === 'false') query.isDemo = false;

    const [total, alerts, unreadCount, unacknowledgedCount] = await Promise.all([
      Alert.countDocuments(query),
      Alert.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Alert.countDocuments({ ...baseScope, isRead: false }),
      Alert.countDocuments({ ...baseScope, acknowledged: false }),
    ]);

    res.json({
      success: true,
      alerts,
      unreadCount,
      unacknowledgedCount,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const markAlertRead = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const alert = await Alert.findById(req.params.id);
    if (!alert) {
      throw new ApiError(404, 'Alert not found.');
    }

    await findAuthorizedPatient(req.user!, alert.patientId.toString());

    const nextRead =
      typeof req.body?.isRead === 'boolean' ? req.body.isRead : true;
    alert.isRead = nextRead;
    await alert.save();

    res.json({
      success: true,
      alert,
    });
  } catch (err) {
    next(err);
  }
};

export const acknowledgeAlert = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const alert = await Alert.findById(req.params.id);
    if (!alert) {
      throw new ApiError(404, 'Alert not found.');
    }

    const patient = await findAuthorizedPatient(
      req.user!,
      alert.patientId.toString()
    );

    alert.isRead = true;
    alert.acknowledged = true;
    alert.acknowledgedBy = req.user!.id as unknown as typeof alert.acknowledgedBy;
    alert.acknowledgedAt = new Date();
    await alert.save();

    const remainingUnack = await Alert.countDocuments({
      patientId: patient._id,
      acknowledged: false,
    });
    if (remainingUnack === 0 && patient.monitoringStatus === 'attention') {
      patient.monitoringStatus = 'stable';
      await patient.save();
    }

    res.json({
      success: true,
      message: 'Alert acknowledged.',
      alert,
    });
  } catch (err) {
    next(err);
  }
};

export const markAllAlertsRead = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const allowedIds = await getAuthorizedPatientIds(req);
    const result = await Alert.updateMany(
      { patientId: { $in: allowedIds }, isRead: false },
      { $set: { isRead: true } }
    );

    res.json({
      success: true,
      message: `Marked ${result.modifiedCount} alert(s) as read.`,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    next(err);
  }
};
