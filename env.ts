import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (nodeEnv === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  // Ephemeral fallback for zero-setup development mode
  jwtSecret = crypto
    .createHash('sha256')
    .update(`phms-dev-fallback-${process.cwd()}`)
    .digest('hex');
  console.warn(
    '[Config] JWT_SECRET not set in .env — using development fallback secret. Set JWT_SECRET in backend/.env for persistent/production tokens.'
  );
}

const rawCors =
  process.env.CORS_ORIGIN ||
  'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins: rawCors
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};
