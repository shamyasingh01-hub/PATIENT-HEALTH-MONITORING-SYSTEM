import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, getStoredToken, setStoredToken } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import { Doctor, Patient, User } from '../types';

interface AuthContextValue {
  user: User | null;
  doctor: Doctor | null;
  patient: Patient | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'doctor' | 'patient';
    phone?: string;
    age?: number;
    gender?: 'male' | 'female' | 'other';
    specialization?: string;
  }) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setDoctor(null);
      setPatient(null);
      setLoading(false);
      return;
    }

    try {
      const res = await authApi.me();
      setUser(res.user);
      setDoctor(res.doctor);
      setPatient(res.patient);
      connectSocket();
    } catch {
      setStoredToken(null);
      setUser(null);
      setDoctor(null);
      setPatient(null);
      disconnectSocket();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await authApi.login(email, password);
    setStoredToken(res.token);
    setUser(res.user);
    setDoctor(res.doctor);
    setPatient(res.patient);
    connectSocket();
    return res.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    role: 'doctor' | 'patient';
    phone?: string;
    age?: number;
    gender?: 'male' | 'female' | 'other';
    specialization?: string;
  }): Promise<User> => {
    const res = await authApi.register(payload);
    setStoredToken(res.token);
    setUser(res.user);
    setDoctor(res.doctor);
    setPatient(res.patient);
    connectSocket();
    return res.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setDoctor(null);
    setPatient(null);
    disconnectSocket();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        doctor,
        patient,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
