import mongoose, { Document, Schema, Types } from 'mongoose';

export type AlertMetric = 'heartRate' | 'temperature' | 'spo2';
export type AlertSeverity = 'warning' | 'critical';

export interface IAlert extends Document {
  patientId: Types.ObjectId;
  patientCode: string;
  patientName: string;
  deviceId: string;
  metric: AlertMetric;
  value: number;
  thresholdMin: number;
  thresholdMax: number;
  severity: AlertSeverity;
  title: string;
  message: string;
  isRead: boolean;
  acknowledged: boolean;
  acknowledgedBy?: Types.ObjectId | null;
  acknowledgedAt?: Date | null;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const alertSchema = new Schema<IAlert>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    patientCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
    },
    deviceId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    metric: {
      type: String,
      enum: ['heartRate', 'temperature', 'spo2'],
      required: true,
    },
    value: {
      type: Number,
      required: true,
    },
    thresholdMin: {
      type: Number,
      required: true,
    },
    thresholdMax: {
      type: Number,
      required: true,
    },
    severity: {
      type: String,
      enum: ['warning', 'critical'],
      default: 'warning',
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    acknowledged: {
      type: Boolean,
      default: false,
      index: true,
    },
    acknowledgedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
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

alertSchema.index({ patientId: 1, createdAt: -1 });
alertSchema.index({ isRead: 1, acknowledged: 1, createdAt: -1 });

export const Alert = mongoose.model<IAlert>('Alert', alertSchema);
