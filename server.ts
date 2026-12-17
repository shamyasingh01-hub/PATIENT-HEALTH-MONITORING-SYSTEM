import http from 'http';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/db';
import { seedDatabase } from './utils/seed';
import { initSocketServer } from './services/socketService';
import { stopAllDemos } from './services/demoSimulatorService';
import { createApp } from './app';

const startServer = async () => {
  try {
    await connectDatabase();
    await seedDatabase();

    const app = createApp();
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

    httpServer.listen(env.port, '0.0.0.0', () => {
      console.log(
        `[Server] Patient Health Monitoring API listening on http://localhost:${env.port}`
      );
      console.log(`[Server] ESP32 Ingestion Endpoint: POST /api/sensor-data`);
    });

    const shutdown = async (signal: string) => {
      console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
      stopAllDemos();
      httpServer.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (err) {
    console.error('[Server] Fatal startup failure:', err);
    process.exit(1);
  }
};

void startServer();
