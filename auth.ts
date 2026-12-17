import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, UserRole } from '../models/User';
import { Doctor } from '../models/Doctor';
import { Patient, IPatient } from '../models/Patient';
import { ApiError } from '../utils/apiError';
import mongoose from 'mongoose';

export interface AuthUser {
  id: string;
  role: UserRole;
  email: string;
  name: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

interface JwtPayload {
  sub: string;
  role: UserRole;
}

export const signAuthToken = (userId: string, role: UserRole): string => {
  return jwt.sign({ sub: userId, role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
};

export const authenticate = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required. Please sign in.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token is missing.');
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const user = await User.findById(decoded.sub);

    if (!user || !user.isActive) {
      throw new ApiError(401, 'User account not found or deactivated.');
    }

    req.user = {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
      name: user.name,
    };

    next();
  } catch (err) {
    if (err instanceof ApiError) {
      next(err);
      return;
    }
    next(new ApiError(401, 'Invalid or expired authentication token.'));
  }
};

export const authorize = (...roles: UserRole[]) => {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required.'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(
        new ApiError(
          403,
          `Access denied. Required role: ${roles.join(' or ')}.`
        )
      );
      return;
    }
    next();
  };
};

/**
 * Returns the Mongo filter restricting Patient queries to the caller's authorized scope.
 */
export const getPatientScopeFilter = async (
  user: AuthUser
): Promise<Record<string, unknown>> => {
  if (user.role === 'admin') {
    return {};
  }
  if (user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: user.id });
    if (!doctor) {
      return { _id: new mongoose.Types.ObjectId('000000000000000000000000') };
    }
    return { assignedDoctorId: doctor._id };
  }
  return { userId: new mongoose.Types.ObjectId(user.id) };
};

/**
 * Finds a patient by _id or patientCode and verifies the caller is allowed to access it.
 */
export const findAuthorizedPatient = async (
  user: AuthUser,
  idOrCodeParam: string | string[]
): Promise<IPatient> => {
  const idOrCode = Array.isArray(idOrCodeParam) ? idOrCodeParam[0] : idOrCodeParam;
  const isObjectId = mongoose.Types.ObjectId.isValid(idOrCode);
  const query = isObjectId
    ? { _id: idOrCode }
    : { patientCode: idOrCode.toUpperCase() };

  const patient = await Patient.findOne(query);
  if (!patient) {
    throw new ApiError(404, 'Patient record not found.');
  }

  if (user.role === 'admin') {
    return patient;
  }

  if (user.role === 'doctor') {
    const doctor = await Doctor.findOne({ userId: user.id });
    if (
      !doctor ||
      !patient.assignedDoctorId ||
      patient.assignedDoctorId.toString() !== doctor._id.toString()
    ) {
      throw new ApiError(403, 'You are not assigned to this patient.');
    }
    return patient;
  }

  if (!patient.userId || patient.userId.toString() !== user.id) {
    throw new ApiError(403, 'Patients can only access their own health records.');
  }

  return patient;
};
