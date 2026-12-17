import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Save, SlidersHorizontal } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { alertsApi, patientsApi } from '../services/api';
import { AlertItem, Patient, SensorReading, VitalThresholds } from '../types';
import { formatChartTime, formatDateTime } from '../utils/format';
import { DataSourceBadge } from '../components/common/DemoBadge';
import { CardSkeleton } from '../components/common/LoadingSkeleton';

export const PatientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [thresholds, setThresholds] = useState<VitalThresholds | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingThresholds, setSavingThresholds] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await patientsApi.detail(id);
      setPatient(res.patient);
      setReadings(res.recentReadings);
      setAlerts(res.recentAlerts);
      setThresholds(res.patient.thresholds);
    } catch (err) {
      showToast(
        'error',
        'Could not load patient',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !thresholds) return;
    setSavingThresholds(true);
    try {
      const res = await patientsApi.updateThresholds(id, thresholds);
      setThresholds(res.thresholds);
      showToast('success', 'Thresholds saved', 'Alert limits updated.');
    } catch (err) {
      showToast(
        'error',
        'Threshold update failed',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSavingThresholds(false);
    }
  };

  const handleAcknowledge = async (alertId: string) => {
    try {
      await alertsApi.acknowledge(alertId);
      setAlerts((prev) =>
        prev.map((a) => (a._id === alertId ? { ...a, acknowledged: true, isRead: true } : a))
      );
      showToast('success', 'Alert acknowledged');
    } catch (err) {
      showToast(
        'error',
        'Action failed',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  if (loading) {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!patient || !thresholds) {
    return (
      <div className="glass-card p-6 text-center">
        <p className="text-sm text-slate-500">Patient record not found.</p>
        <Link to="/patients" className="mt-3 inline-block text-sm font-semibold text-sky-600">
          ← Back to Patients
        </Link>
      </div>
    );
  }

  const chartData = readings.map((r) => ({
    time: formatChartTime(r.recordedAt),
    heartRate: r.heartRate,
    temperature: r.temperature,
    spo2: r.spo2,
  }));

  const doctorName =
    patient.assignedDoctorId &&
    typeof patient.assignedDoctorId === 'object' &&
    typeof patient.assignedDoctorId.userId === 'object'
      ? patient.assignedDoctorId.userId.name
      : 'Unassigned';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/patients"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Patients
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {patient.name}{' '}
            <span className="ml-2 font-mono text-sm font-semibold text-sky-600">
              ({patient.patientCode})
            </span>
          </h1>
          <p className="text-sm text-slate-500">
            Age {patient.age} • {patient.gender} • Blood Group {patient.bloodGroup} •
            Doctor: {doctorName}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Vital History Chart */}
        <div className="glass-card p-5 lg:col-span-2">
          <h2 className="mb-4 text-base font-bold">Recent Vital Trends</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="heartRate"
                  name="Heart Rate (bpm)"
                  stroke="#f43f5e"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="spo2"
                  name="SpO2 (%)"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="temperature"
                  name="Temp (°C)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Configurable Thresholds */}
        <form onSubmit={handleSaveThresholds} className="glass-card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-sky-600" />
            <h2 className="text-base font-bold">Safe Alert Thresholds</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold">Heart Rate (bpm)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={thresholds.heartRate.min}
                  onChange={(e) =>
                    setThresholds((t) =>
                      t
                        ? {
                            ...t,
                            heartRate: { ...t.heartRate, min: Number(e.target.value) },
                          }
                        : t
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  value={thresholds.heartRate.max}
                  onChange={(e) =>
                    setThresholds((t) =>
                      t
                        ? {
                            ...t,
                            heartRate: { ...t.heartRate, max: Number(e.target.value) },
                          }
                        : t
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold">Body Temperature (°C)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.temperature.min}
                  onChange={(e) =>
                    setThresholds((t) =>
                      t
                        ? {
                            ...t,
                            temperature: {
                              ...t.temperature,
                              min: Number(e.target.value),
                            },
                          }
                        : t
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.temperature.max}
                  onChange={(e) =>
                    setThresholds((t) =>
                      t
                        ? {
                            ...t,
                            temperature: {
                              ...t.temperature,
                              max: Number(e.target.value),
                            },
                          }
                        : t
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold">SpO2 (%)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={thresholds.spo2.min}
                  onChange={(e) =>
                    setThresholds((t) =>
                      t ? { ...t, spo2: { ...t.spo2, min: Number(e.target.value) } } : t
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  value={thresholds.spo2.max}
                  onChange={(e) =>
                    setThresholds((t) =>
                      t ? { ...t, spo2: { ...t.spo2, max: Number(e.target.value) } } : t
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>

          {(user?.role === 'admin' || user?.role === 'doctor') && (
            <button
              type="submit"
              disabled={savingThresholds}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingThresholds ? 'Saving...' : 'Save Thresholds'}
            </button>
          )}

          <div className="border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800">
            <p className="font-semibold text-slate-700 dark:text-slate-300">Notes:</p>
            <p className="mt-1">{patient.medicalNotes || 'No clinical notes added.'}</p>
          </div>
        </form>
      </div>

      {/* Patient Alert History */}
      <div className="glass-card p-5">
        <h2 className="mb-4 text-base font-bold">Patient Alert History</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-slate-500">No alerts recorded for this patient.</p>
        ) : (
          <div className="space-y-2.5">
            {alerts.map((a) => (
              <div
                key={a._id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{a.title}</span>
                    <DataSourceBadge isDemo={a.isDemo} compact />
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {a.message}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatDateTime(a.createdAt)}
                  </p>
                </div>
                {a.acknowledged ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    Acknowledged
                  </span>
                ) : (
                  <button
                    onClick={() => void handleAcknowledge(a._id)}
                    className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
