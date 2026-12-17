import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IVitalThresholds {
  heartRate: { min: number; max: number };
  temperature: { min: number; max: number };
  spo2: { min: number; max: number };
}

export interface IPatient extends Document {
  userId?: Types.ObjectId | null;
  patientCode: string;
  name: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  email: string;
  phone: string;
  bloodGroup: string;
  emergencyContact: string;
  medicalNotes: string;
  assignedDoctorId?: Types.ObjectId | null;
  deviceId: string;
  avatarUrl: string;
  thresholds: IVitalThresholds;
  monitoringStatus: 'stable' | 'attention' | 'offline';
  lastReadingAt?: Date | null;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const patientSchema = new Schema<IPatient>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    patientCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Patient name is required'],
      trim: true,
      maxlength: 120,
    },
    age: {
      type: Number,
      required: [true, 'Patient age is required'],
      min: [0, 'Age cannot be negative'],
      max: [130, 'Age cannot exceed 130'],
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      default: 'other',
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    bloodGroup: {
      type: String,
      trim: true,
      default: 'O+',
    },
    emergencyContact: {
      type: String,
      trim: true,
      default: '',
    },
    medicalNotes: {
      type: String,
      trim: true,
      default: '',
    },
    assignedDoctorId: {
      type: Schema.Types.ObjectId,
      ref: 'Doctor',
      default: null,
      index: true,
    },
    deviceId: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    thresholds: {
      heartRate: {
        min: { type: Number, default: 50, min: 20, max: 180 },
        max: { type: Number, default: 120, min: 50, max: 240 },
      },
      temperature: {
        min: { type: Number, default: 35.5, min: 28, max: 40 },
        max: { type: Number, default: 37.9, min: 34, max: 44 },
      },
      spo2: {
        min: { type: Number, default: 92, min: 60, max: 100 },
        max: { type: Number, default: 100, min: 80, max: 100 },
      },
    },
    monitoringStatus: {
      type: String,
      enum: ['stable', 'attention', 'offline'],
      default: 'offline',
    },
    lastReadingAt: {
      type: Date,
      default: null,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Patient = mongoose.model<IPatient>('Patient', patientSchema);
