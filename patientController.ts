import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { Patient } from '../models/Patient';
import { Doctor } from '../models/Doctor';
import { Device } from '../models/Device';
import { SensorReading } from '../models/SensorReading';
import { Alert } from '../models/Alert';
import {
  AuthRequest,
  findAuthorizedPatient,
  getPatientScopeFilter,
} from '../middleware/auth';
import { stopDemoForPatient, isDemoActiveForPatient } from '../services/demoSimulatorService';
import { ApiError } from '../utils/apiError';

const thresholdsSchema = z.object({
  heartRate: z
    .object({
      min: z.coerce.number().min(20).max(180),
      max: z.coerce.number().min(50).max(240),
    })
    .refine((v) => v.min < v.max, {
      message: 'Heart rate minimum threshold must be less than maximum',
    }),
  temperature: z
    .object({
      min: z.coerce.number().min(28).max(40),
      max: z.coerce.number().min(34).max(44),
    })
    .refine((v) => v.min < v.max, {
      message: 'Temperature minimum threshold must be less than maximum',
    }),
  spo2: z
    .object({
      min: z.coerce.number().min(60).max(99),
      max: z.coerce.number().min(80).max(100),
    })
    .refine((v) => v.min < v.max, {
      message: 'SpO2 minimum threshold must be less than maximum',
    }),
});

export const createPatientSchema = z.object({
  patientCode: z.string().trim().toUpperCase().min(3).max(30).optional(),
  name: z.string().trim().min(2).max(120),
  age: z.coerce.number().int().min(0).max(130),
  gender: z.enum(['male', 'female', 'other']).default('other'),
  email: z.string().trim().email().toLowerCase().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().default(''),
  bloodGroup: z.string().trim().max(10).optional().default('O+'),
  emergencyContact: z.string().trim().max(120).optional().default(''),
  medicalNotes: z.string().trim().max(1000).optional().default(''),
  assignedDoctorId: z.string().trim().nullable().optional(),
  deviceId: z.string().trim().toUpperCase().optional().default(''),
  thresholds: thresholdsSchema.optional(),
});

export const updatePatientSchema = createPatientSchema.partial();

export const updateThresholdsSchema = thresholdsSchema;

const generateNextCode = async (): Promise<string> => {
  const count = await Patient.countDocuments();
  let num = count + 1;
  while (true) {
    const code = `PATIENT_${String(num).padStart(3, '0')}`;
    const exists = await Patient.exists({ patientCode: code });
    if (!exists) return code;
    num += 1;
  }
};

export const listDoctors = async (
  _req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const doctors = await Doctor.find()
      .populate('userId', 'name email phone avatarUrl')
      .lean();

    res.json({
      success: true,
      doctors,
    });
  } catch (err) {
    next(err);
  }
};

export const listPatients = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const scope = await getPatientScopeFilter(req.user!);
    const search = (req.query.search as string | undefined)?.trim();
    const status = (req.query.status as string | undefined)?.trim();
    const doctorId = (req.query.doctorId as string | undefined)?.trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

    const query: Record<string, unknown> = { ...scope };

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { patientCode: regex }, { email: regex }, { deviceId: regex }];
    }
    if (status && ['stable', 'attention', 'offline'].includes(status)) {
      query.monitoringStatus = status;
    }
    if (doctorId && req.user!.role === 'admin') {
      query.assignedDoctorId = doctorId;
    }

    const total = await Patient.countDocuments(query);
    const patients = await Patient.find(query)
      .populate({
        path: 'assignedDoctorId',
        populate: { path: 'userId', select: 'name email' },
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const enriched = await Promise.all(
      patients.map(async (p) => {
        const [latestReading, activeAlertCount, device] = await Promise.all([
          SensorReading.findOne({ patientId: p._id })
            .sort({ recordedAt: -1 })
            .lean(),
          Alert.countDocuments({ patientId: p._id, acknowledged: false }),
          p.deviceId ? Device.findOne({ deviceId: p.deviceId }).lean() : null,
        ]);

        return {
          ...p,
          latestReading,
          activeAlertCount,
          deviceStatus: device?.status ?? 'offline',
          demoActive: isDemoActiveForPatient(p._id.toString()),
        };
      })
    );

    res.json({
      success: true,
      patients: enriched,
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

export const getPatientDetail = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await findAuthorizedPatient(req.user!, req.params.id);
    await patient.populate({
      path: 'assignedDoctorId',
      populate: { path: 'userId', select: 'name email phone' },
    });

    const [recentReadings, recentAlerts, device] = await Promise.all([
      SensorReading.find({ patientId: patient._id })
        .sort({ recordedAt: -1 })
        .limit(40)
        .lean(),
      Alert.find({ patientId: patient._id }).sort({ createdAt: -1 }).limit(20).lean(),
      patient.deviceId ? Device.findOne({ deviceId: patient.deviceId }).lean() : null,
    ]);

    res.json({
      success: true,
      patient: {
        ...patient.toJSON(),
        demoActive: isDemoActiveForPatient(patient._id.toString()),
      },
      device,
      recentReadings: recentReadings.reverse(),
      recentAlerts,
    });
  } catch (err) {
    next(err);
  }
};

export const createPatient = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as z.infer<typeof createPatientSchema>;
    const patientCode = body.patientCode || (await generateNextCode());

    let assignedDoctorId = body.assignedDoctorId || null;
    if (req.user!.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: req.user!.id });
      if (!doctor) {
        throw new ApiError(403, 'Doctor profile not found.');
      }
      assignedDoctorId = doctor._id.toString();
    }

    const patient = await Patient.create({
      patientCode,
      name: body.name,
      age: body.age,
      gender: body.gender,
      email: body.email || '',
      phone: body.phone || '',
      bloodGroup: body.bloodGroup || 'O+',
      emergencyContact: body.emergencyContact || '',
      medicalNotes: body.medicalNotes || '',
      assignedDoctorId,
      deviceId: body.deviceId || '',
      thresholds: body.thresholds,
      monitoringStatus: 'offline',
    });

    if (body.deviceId) {
      await Device.findOneAndUpdate(
        { deviceId: body.deviceId },
        { patientId: patient._id }
      );
    }

    await patient.populate({
      path: 'assignedDoctorId',
      populate: { path: 'userId', select: 'name email' },
    });

    res.status(201).json({
      success: true,
      message: `Patient ${patient.name} (${patient.patientCode}) created.`,
      patient,
    });
  } catch (err) {
    next(err);
  }
};

export const updatePatient = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await findAuthorizedPatient(req.user!, req.params.id);
    const body = req.body as z.infer<typeof updatePatientSchema>;

    if (req.user!.role === 'patient') {
      if (body.phone !== undefined) patient.phone = body.phone;
      if (body.emergencyContact !== undefined) {
        patient.emergencyContact = body.emergencyContact;
      }
      if (body.age !== undefined) patient.age = body.age;
      if (body.bloodGroup !== undefined) patient.bloodGroup = body.bloodGroup;
    } else {
      if (body.name !== undefined) patient.name = body.name;
      if (body.age !== undefined) patient.age = body.age;
      if (body.gender !== undefined) patient.gender = body.gender;
      if (body.email !== undefined) patient.email = body.email;
      if (body.phone !== undefined) patient.phone = body.phone;
      if (body.bloodGroup !== undefined) patient.bloodGroup = body.bloodGroup;
      if (body.emergencyContact !== undefined) {
        patient.emergencyContact = body.emergencyContact;
      }
      if (body.medicalNotes !== undefined) patient.medicalNotes = body.medicalNotes;
      if (body.deviceId !== undefined) patient.deviceId = body.deviceId;
      if (body.thresholds !== undefined) patient.thresholds = body.thresholds;
      if (body.assignedDoctorId !== undefined && req.user!.role === 'admin') {
        patient.assignedDoctorId = body.assignedDoctorId as unknown as typeof patient.assignedDoctorId;
      }
    }

    await patient.save();
    await patient.populate({
      path: 'assignedDoctorId',
      populate: { path: 'userId', select: 'name email' },
    });

    res.json({
      success: true,
      message: 'Patient record updated.',
      patient,
    });
  } catch (err) {
    next(err);
  }
};

export const updatePatientThresholds = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await findAuthorizedPatient(req.user!, req.params.id);
    const thresholds = req.body as z.infer<typeof updateThresholdsSchema>;

    patient.thresholds = thresholds;
    await patient.save();

    res.json({
      success: true,
      message: `Alert thresholds updated for ${patient.name}.`,
      thresholds: patient.thresholds,
    });
  } catch (err) {
    next(err);
  }
};

export const deletePatient = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const patient = await findAuthorizedPatient(req.user!, req.params.id);
    await stopDemoForPatient(patient._id.toString());
    await Promise.all([
      SensorReading.deleteMany({ patientId: patient._id }),
      Alert.deleteMany({ patientId: patient._id }),
      Device.updateMany({ patientId: patient._id }, { $set: { patientId: null } }),
      Patient.deleteOne({ _id: patient._id }),
    ]);

    res.json({
      success: true,
      message: `Patient ${patient.name} and associated telemetry deleted.`,
    });
  } catch (err) {
    next(err);
  }
};
