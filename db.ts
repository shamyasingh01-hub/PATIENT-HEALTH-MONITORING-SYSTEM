import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env';

let memoryServer: MongoMemoryServer | null = null;
let usingInMemory = false;

export const isUsingInMemoryDb = (): boolean => usingInMemory;

export const connectDatabase = async (): Promise<void> => {
  mongoose.set('strictQuery', true);

  let uri = env.mongodbUri;

  if (!uri) {
    console.log('[DB] MONGODB_URI not set. Starting in-memory MongoDB server...');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'patient_health_monitoring',
      },
    });
    uri = memoryServer.getUri();
    usingInMemory = true;
    console.log(`[DB] In-memory MongoDB started at ${uri}`);
  } else {
    usingInMemory = false;
    console.log('[DB] Connecting to configured MongoDB URI...');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(
    `[DB] Connected to MongoDB (${usingInMemory ? 'In-Memory Mode' : 'External MongoDB'})`
  );
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
