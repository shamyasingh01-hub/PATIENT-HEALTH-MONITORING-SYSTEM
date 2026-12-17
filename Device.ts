import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDevice extends Document {
  deviceId: string;
  name: string;
  apiKeyHash: string;
  apiKeyHint: string;
  patientId?: Types.ObjectId | null;
  status: 'online' | 'offline';
  firmwareVersion: string;
  lastSeenAt?: Date | null;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const deviceSchema = new Schema<IDevice>(
  {
    deviceId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    apiKeyHash: {
      type: String,
      required: true,
      select: false,
    },
    apiKeyHint: {
      type: String,
      required: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['online', 'offline'],
      default: 'offline',
    },
    firmwareVersion: {
      type: String,
      default: '1.0.0',
    },
    lastSeenAt: {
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
        delete ret.apiKeyHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Device = mongoose.model<IDevice>('Device', deviceSchema);
