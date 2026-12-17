import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, UserRole } from '../models/User';
import { Doctor } from '../models/Doctor';
import { Patient, IPatient } from '../models/Patient';

let ioInstance: SocketIOServer | null = null;

interface SocketJwtPayload {
  sub: string;
  role: UserRole;
}

export const initSocketServer = (httpServer: HttpServer): SocketIOServer => {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.corsOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(async (socket: Socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.query?.token as string | undefined);

      if (!token) {
        return next(new Error('Authentication token required for live socket connection.'));
      }

      const decoded = jwt.verify(token, env.jwtSecret) as SocketJwtPayload;
      const user = await User.findById(decoded.sub);
      if (!user || !user.isActive) {
        return next(new Error('User not found or inactive.'));
      }

      socket.data.user = {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
      };
      next();
    } catch {
      next(new Error('Invalid socket authentication token.'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const user = socket.data.user as { id: string; role: UserRole; name: string };
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);

    if (user.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: user.id });
      if (doctor) {
        socket.join(`doctor:${doctor._id.toString()}`);
      }
    } else if (user.role === 'patient') {
      const patient = await Patient.findOne({ userId: user.id });
      if (patient) {
        socket.join(`patient:${patient._id.toString()}`);
      }
    }

    socket.emit('connection:ready', {
      connected: true,
      role: user.role,
      timestamp: new Date().toISOString(),
    });
  });

  ioInstance = io;
  return io;
};

export const getSocketServer = (): SocketIOServer | null => ioInstance;

export const emitToPatientAudience = (
  patient: Pick<IPatient, '_id' | 'assignedDoctorId' | 'userId'>,
  event: string,
  payload: unknown
): void => {
  if (!ioInstance) return;

  const rooms = ['role:admin', `patient:${patient._id.toString()}`];
  if (patient.assignedDoctorId) {
    rooms.push(`doctor:${patient.assignedDoctorId.toString()}`);
  }
  if (patient.userId) {
    rooms.push(`user:${patient.userId.toString()}`);
  }

  let emitter = ioInstance.to(rooms[0]);
  for (let i = 1; i < rooms.length; i++) {
    emitter = emitter.to(rooms[i]);
  }
  emitter.emit(event, payload);
};
