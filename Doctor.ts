import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDoctor extends Document {
  userId: Types.ObjectId;
  specialization: string;
  licenseNumber: string;
  department: string;
  hospital: string;
  bio: string;
  createdAt: Date;
  updatedAt: Date;
}

const doctorSchema = new Schema<IDoctor>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    specialization: {
      type: String,
      trim: true,
      default: 'Cardiology & Telemetry',
    },
    licenseNumber: {
      type: String,
      trim: true,
      default: 'MED-10000',
    },
    department: {
      type: String,
      trim: true,
      default: 'Remote Patient Monitoring',
    },
    hospital: {
      type: String,
      trim: true,
      default: 'PulseCare Medical Center',
    },
    bio: {
      type: String,
      trim: true,
      default: '',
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

export const Doctor = mongoose.model<IDoctor>('Doctor', doctorSchema);
