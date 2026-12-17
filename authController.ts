import { Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User';
import { Doctor } from '../models/Doctor';
import { Patient } from '../models/Patient';
import { AuthRequest, signAuthToken } from '../middleware/auth';
import { ApiError } from '../utils/apiError';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100),
  role: z.enum(['doctor', 'patient']).default('patient'),
  phone: z.string().trim().max(30).optional().default(''),
  age: z.coerce.number().int().min(0).max(130).optional(),
  gender: z.enum(['male', 'female', 'other']).optional().default('other'),
  specialization: z.string().trim().max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  age: z.coerce.number().int().min(0).max(130).optional(),
  avatarUrl: z
    .string()
    .max(2_500_000, 'Avatar image is too large (max ~1.8 MB)')
    .optional(),
  bloodGroup: z.string().trim().max(10).optional(),
  emergencyContact: z.string().trim().max(120).optional(),
  specialization: z.string().trim().max(100).optional(),
  department: z.string().trim().max(100).optional(),
  hospital: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(500).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

const generateNextPatientCode = async (): Promise<string> => {
  const count = await Patient.countDocuments();
  let candidateNum = count + 1;
  while (true) {
    const code = `PATIENT_${String(candidateNum).padStart(3, '0')}`;
    const exists = await Patient.exists({ patientCode: code });
    if (!exists) return code;
    candidateNum += 1;
  }
};

const loadRoleProfile = async (userId: string, role: string) => {
  if (role === 'doctor') {
    const doctor = await Doctor.findOne({ userId });
    return { doctor, patient: null };
  }
  if (role === 'patient') {
    const patient = await Patient.findOne({ userId }).populate({
      path: 'assignedDoctorId',
      populate: { path: 'userId', select: 'name email phone' },
    });
    return { doctor: null, patient };
  }
  return { doctor: null, patient: null };
};

export const register = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, password, role, phone, age, gender, specialization } =
      req.body as z.infer<typeof registerSchema>;

    const existing = await User.findOne({ email });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      phone,
      age,
    });

    if (role === 'doctor') {
      await Doctor.create({
        userId: user._id,
        specialization: specialization || 'General Medicine & Telemetry',
        licenseNumber: `MD-${Math.floor(10000 + Math.random() * 90000)}`,
      });
    } else if (role === 'patient') {
      const patientCode = await generateNextPatientCode();
      const defaultDoctor = await Doctor.findOne();
      await Patient.create({
        userId: user._id,
        patientCode,
        name,
        age: age ?? 30,
        gender,
        email,
        phone,
        assignedDoctorId: defaultDoctor?._id ?? null,
        monitoringStatus: 'offline',
      });
    }

    const token = signAuthToken(user._id.toString(), user.role);
    const profile = await loadRoleProfile(user._id.toString(), user.role);

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: user.toJSON(),
      ...profile,
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      throw new ApiError(401, 'Invalid email or password.');
    }
    if (!user.isActive) {
      throw new ApiError(403, 'This account has been deactivated by an administrator.');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    const token = signAuthToken(user._id.toString(), user.role);
    const profile = await loadRoleProfile(user._id.toString(), user.role);

    res.json({
      success: true,
      token,
      user: user.toJSON(),
      ...profile,
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }
    const profile = await loadRoleProfile(user._id.toString(), user.role);

    res.json({
      success: true,
      user: user.toJSON(),
      ...profile,
    });
  } catch (err) {
    next(err);
  }
};

export const updateProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as z.infer<typeof updateProfileSchema>;
    const user = await User.findById(req.user!.id);
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }

    if (body.avatarUrl !== undefined && body.avatarUrl !== '') {
      const isValidDataImg = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(
        body.avatarUrl
      );
      const isValidUrl = /^https?:\/\//.test(body.avatarUrl);
      if (!isValidDataImg && !isValidUrl) {
        throw new ApiError(
          400,
          'Profile picture must be a valid image (PNG, JPEG, WEBP, GIF) or HTTP(S) URL.'
        );
      }
    }

    if (body.name !== undefined) user.name = body.name;
    if (body.phone !== undefined) user.phone = body.phone;
    if (body.age !== undefined) user.age = body.age;
    if (body.avatarUrl !== undefined) user.avatarUrl = body.avatarUrl;
    await user.save();

    if (user.role === 'patient') {
      const patient = await Patient.findOne({ userId: user._id });
      if (patient) {
        if (body.name !== undefined) patient.name = body.name;
        if (body.phone !== undefined) patient.phone = body.phone;
        if (body.age !== undefined) patient.age = body.age;
        if (body.avatarUrl !== undefined) patient.avatarUrl = body.avatarUrl;
        if (body.bloodGroup !== undefined) patient.bloodGroup = body.bloodGroup;
        if (body.emergencyContact !== undefined) {
          patient.emergencyContact = body.emergencyContact;
        }
        await patient.save();
      }
    } else if (user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: user._id });
      if (doctor) {
        if (body.specialization !== undefined) doctor.specialization = body.specialization;
        if (body.department !== undefined) doctor.department = body.department;
        if (body.hospital !== undefined) doctor.hospital = body.hospital;
        if (body.bio !== undefined) doctor.bio = body.bio;
        await doctor.save();
      }
    }

    const profile = await loadRoleProfile(user._id.toString(), user.role);
    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: user.toJSON(),
      ...profile,
    });
  } catch (err) {
    next(err);
  }
};

export const changePassword = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body as z.infer<
      typeof changePasswordSchema
    >;
    const user = await User.findById(req.user!.id).select('+passwordHash');
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new ApiError(400, 'Current password is incorrect.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
};
