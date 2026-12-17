import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { Patient } from '../models/Patient';
import {
  AuthRequest,
  findAuthorizedPatient,
  getPatientScopeFilter,
} from '../middleware/auth';
import {
  getActiveDemoPatientIds,
  startDemoForPatient,
  stopDemoForPatient,
} from '../services/demoSimulatorService';
import { ApiError } from '../utils/apiError';

export const demoToggleSchema = z.object({
  patientId: z.string().trim().optional(),
});

const resolveTargetPatient = async (req: AuthRequest) => {
  const { patientId } = req.body as z.infer<typeof demoToggleSchema>;
  if (patientId) {
    return findAuthorizedPatient(req.user!, patientId);
  }

  if (req.user!.role === 'patient') {
    const own = await Patient.findOne({ userId: req.user!.id });
    if (!own) {
      throw new ApiError(404, 'No patient profile linked to this account.');
    }
    return own;
  }

  const scope = await getPatientScopeFilter(req.user!);
  const firstPatient = await Patient.findOne(scope).sort({ createdAt: 1 });
  if (!firstPatient) {
    throw new ApiError(404, 'No available patients to monitor.');
  }
  return firstPatient;
};

export const getDemoStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const scope = await getPatientScopeFilter(req.user!);
    const allowedPatients = await Patient.find(scope).select('_id patientCode name');
    const allowedSet = new Set(allowedPatients.map((p) => p._id.toString()));
    const activePatientIds = getActiveDemoPatientIds().filter((id) =>
      allowedSet.has(id)
    );

    res.json({
      success: true,
      activePatientIds,
      isAnyActive: activePatientIds.length > 0,
    });
  } catch (err) {
    next(err);
  }
};

export const startDemoMonitoring = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await resolveTargetPatient(req);
    const result = await startDemoForPatient(patient._id.toString());

    res.json({
      success: true,
      message: `Demo monitoring started for ${patient.name} (${patient.patientCode}).`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

export const stopDemoMonitoring = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await resolveTargetPatient(req);
    const result = await stopDemoForPatient(patient._id.toString());

    res.json({
      success: true,
      message: `Demo monitoring stopped for ${patient.name} (${patient.patientCode}).`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};
