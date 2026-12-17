import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISensorReading extends Document {
  patientId: Types.ObjectId;
  patientCode: string;
  deviceId: string;
  heartRate: number;
  temperature: number;
  spo2: number;
  isDemo: boolean;
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sensorReadingSchema = new Schema<ISensorReading>(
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
      index: true,
    },
    deviceId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    heartRate: {
      type: Number,
      required: true,
      min: [20, 'Heart rate below physiological limit'],
      max: [250, 'Heart rate above physiological limit'],
    },
    temperature: {
      type: Number,
      required: true,
      min: [25, 'Temperature below physiological limit'],
      max: [45, 'Temperature above physiological limit'],
    },
    spo2: {
      type: Number,
      required: true,
      min: [40, 'SpO2 below physiological limit'],
      max: [100, 'SpO2 cannot exceed 100%'],
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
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

sensorReadingSchema.index({ patientId: 1, recordedAt: -1 });
sensorReadingSchema.index({ patientCode: 1, recordedAt: -1 });

export const SensorReading = mongoose.model<ISensorReading>(
  'SensorReading',
  sensorReadingSchema
);
