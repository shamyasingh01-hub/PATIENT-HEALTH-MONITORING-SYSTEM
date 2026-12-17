import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Cpu,
  HeartPulse,
  Play,
  Square,
  Thermometer,
  UserCheck,
  Wifi,
  WifiOff,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { alertsApi, demoApi, patientsApi, sensorsApi } from '../services/api';
import { connectSocket, getSocket } from '../services/socket';
import { AlertItem, Patient, SensorReading } from '../types';
import { formatChartTime, formatDateTime, getVitalState } from '../utils/format';
import { DataSourceBadge } from '../components/common/DemoBadge';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeleton } from '../components/common/LoadingSkeleton';

export const DashboardPage: React.FC = () => {
  const { user, patient: ownPatient } = useAuth();
  const { showToast } = useToast();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<AlertItem[]>([]);
  const [range, setRange] = useState<'24h' | '7d'>('24h');
  const [loading, setLoading] = useState(true);
  const [demoActive, setDemoActive] = useState(false);
  const [togglingDemo, setTogglingDemo] = useState(false);

  const loadPatientsList = useCallback(async () => {
    try {
      const res = await patientsApi.list({ limit: 50 });
      setPatients(res.patients);
      if (res.patients.length > 0) {
        setSelectedPatientId((prev) => prev || res.patients[0]._id);
      } else if (ownPatient) {
        setSelectedPatientId(ownPatient._id);
      }
    } catch (err) {
      showToast(
        'error',
        'Failed to load patients',
        err instanceof Error ? err.message : undefined
      );
    }
  }, [ownPatient, showToast]);

  const loadPatientDashboard = useCallback(
    async (pid: string) => {
      if (!pid) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [detailRes, readingsRes, alertsRes, demoRes] = await Promise.all([
          patientsApi.detail(pid),
          sensorsApi.getReadings(pid, { range, limit: 60 }),
          alertsApi.list({ patientId: pid, limit: 5 }),
          demoApi.status(),
        ]);
        setSelectedPatient(detailRes.patient);
        setReadings(readingsRes.readings);
        setRecentAlerts(alertsRes.alerts);
        setDemoActive(demoRes.activePatientIds.includes(pid));
      } catch (err) {
        showToast(
          'error',
          'Failed to load telemetry',
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setLoading(false);
      }
    },
    [range, showToast]
  );

  useEffect(() => {
    void loadPatientsList();
  }, [loadPatientsList]);

  useEffect(() => {
    if (selectedPatientId) {
      void loadPatientDashboard(selectedPatientId);
    }
  }, [selectedPatientId, loadPatientDashboard]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    const socket = getSocket() || connectSocket();
    if (!socket || !selectedPatientId) return;

    const onReading = (incoming: SensorReading) => {
      if (incoming.patientId !== selectedPatientId) return;
      setReadings((prev) => [...prev.slice(-59), incoming]);
      setSelectedPatient((prev) =>
        prev
          ? {
              ...prev,
              lastReadingAt: incoming.recordedAt,
              monitoringStatus: incoming.monitoringStatus || prev.monitoringStatus,
            }
          : prev
      );
    };

    const onAlert = (incoming: AlertItem) => {
      if (incoming.patientId !== selectedPatientId) return;
      setRecentAlerts((prev) => [incoming, ...prev.slice(0, 4)]);
    };

    const onDemoStatus = (payload: { patientId: string; active: boolean }) => {
      if (payload.patientId === selectedPatientId) {
        setDemoActive(payload.active);
      }
    };

    socket.on('sensor:reading', onReading);
    socket.on('alert:new', onAlert);
    socket.on('demo:status', onDemoStatus);

    return () => {
      socket.off('sensor:reading', onReading);
      socket.off('alert:new', onAlert);
      socket.off('demo:status', onDemoStatus);
    };
  }, [selectedPatientId]);

  const handleToggleDemo = async () => {
    if (!selectedPatientId) return;
    setTogglingDemo(true);
    try {
      if (demoActive) {
        await demoApi.stop(selectedPatientId);
        setDemoActive(false);
        showToast('info', 'Demo Mode Stopped', 'Simulated readings paused.');
      } else {
        await demoApi.start(selectedPatientId);
        setDemoActive(true);
        showToast(
          'success',
          'Demo Mode Active',
          'Streaming simulated ESP32 vitals every 2 seconds.'
        );
      }
    } catch (err) {
      showToast(
        'error',
        'Demo toggle failed',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setTogglingDemo(false);
    }
  };

  const latest = readings.length > 0 ? readings[readings.length - 1] : null;
  const activeAlertCount = recentAlerts.filter((a) => !a.acknowledged).length;

  const hrState = getVitalState(
    'heartRate',
    latest?.heartRate,
    selectedPatient?.thresholds
  );
  const tempState = getVitalState(
    'temperature',
    latest?.temperature,
    selectedPatient?.thresholds
  );
  const spo2State = getVitalState(
    'spo2',
    latest?.spo2,
    selectedPatient?.thresholds
  );

  const stateBadge = (state: ReturnType<typeof getVitalState>) => {
    switch (state) {
      case 'normal':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Normal
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Out of Range
          </span>
        );
      case 'critical':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Critical Alert
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Waiting
          </span>
        );
    }
  };

  const chartData = readings.map((r) => ({
    time: formatChartTime(r.recordedAt, range === '7d'),
    heartRate: r.heartRate,
    temperature: r.temperature,
    spo2: r.spo2,
  }));

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Patient Health Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Overview of real-time and historical vitals, device status, and threshold
            alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user?.role !== 'patient' && patients.length > 0 && (
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              aria-label="Select patient"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.patientCode})
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {(['24h', '7d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  range === r
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            onClick={() => void handleToggleDemo()}
            disabled={togglingDemo || !selectedPatientId}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-60 ${
              demoActive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-gradient-to-r from-sky-600 to-teal-600 hover:opacity-95'
            }`}
          >
            {demoActive ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Demo Monitoring
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Start Demo Monitoring
              </>
            )}
          </button>
        </div>
      </div>

      {/* Patient Profile & Status Strip */}
      {selectedPatient && (
        <div className="glass-card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-teal-500 text-lg font-bold text-white">
              {selectedPatient.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900 dark:text-white">
                {selectedPatient.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedPatient.patientCode} • {selectedPatient.age} yrs •{' '}
                {selectedPatient.bloodGroup}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                demoActive || selectedPatient.deviceStatus === 'online'
                  ? 'bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {demoActive || selectedPatient.deviceStatus === 'online' ? (
                <Wifi className="h-5 w-5" />
              ) : (
                <WifiOff className="h-5 w-5" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Device ({selectedPatient.deviceId || 'Unassigned'})
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {demoActive
                  ? 'Demo Stream Active'
                  : selectedPatient.deviceStatus === 'online'
                    ? 'ESP32 Connected'
                    : 'Standby / Offline'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Last Updated
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {formatDateTime(latest?.recordedAt || selectedPatient.lastReadingAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  activeAlertCount > 0
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                    : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                }`}
              >
                {activeAlertCount > 0 ? (
                  <Bell className="h-5 w-5" />
                ) : (
                  <UserCheck className="h-5 w-5" />
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Monitoring Status
                </p>
                <p className="text-sm font-bold capitalize text-slate-900 dark:text-white">
                  {selectedPatient.monitoringStatus} ({activeAlertCount} active alert
                  {activeAlertCount === 1 ? '' : 's'})
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Vital Cards */}
      {loading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : !selectedPatient ? (
        <EmptyState
          icon={Cpu}
          title="No Patient Profiles Found"
          description="Create a patient profile or ask your administrator to assign a patient to begin monitoring."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Heart Rate Card */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Heart Rate
                  </h2>
                  <p className="text-xs text-slate-500">
                    Safe: {selectedPatient.thresholds.heartRate.min}–
                    {selectedPatient.thresholds.heartRate.max} bpm
                  </p>
                </div>
              </div>
              {stateBadge(hrState)}
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {latest ? latest.heartRate : '--'}
                </span>
                <span className="ml-1.5 text-sm font-semibold text-slate-500">
                  bpm
                </span>
              </div>
              {latest && <DataSourceBadge isDemo={latest.isDemo} compact />}
            </div>

            <div className="mt-4 h-36 w-full">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="hrFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={24} />
                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={30} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="heartRate"
                      name="Heart Rate (bpm)"
                      stroke="#f43f5e"
                      strokeWidth={2}
                      fill="url(#hrFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No readings yet — start Demo Mode or connect ESP32
                </div>
              )}
            </div>
          </div>

          {/* Temperature Card */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                  <Thermometer className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Body Temperature
                  </h2>
                  <p className="text-xs text-slate-500">
                    Safe: {selectedPatient.thresholds.temperature.min}–
                    {selectedPatient.thresholds.temperature.max} °C
                  </p>
                </div>
              </div>
              {stateBadge(tempState)}
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {latest ? latest.temperature.toFixed(1) : '--'}
                </span>
                <span className="ml-1.5 text-sm font-semibold text-slate-500">°C</span>
              </div>
              {latest && <DataSourceBadge isDemo={latest.isDemo} compact />}
            </div>

            <div className="mt-4 h-36 w-full">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={24} />
                    <YAxis domain={[34, 41]} tick={{ fontSize: 10 }} width={32} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="temperature"
                      name="Temp (°C)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      fill="url(#tempFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No readings yet
                </div>
              )}
            </div>
          </div>

          {/* SpO2 Card */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                  <Wind className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Blood Oxygen (SpO2)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Safe: ≥ {selectedPatient.thresholds.spo2.min}%
                  </p>
                </div>
              </div>
              {stateBadge(spo2State)}
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div>
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {latest ? latest.spo2 : '--'}
                </span>
                <span className="ml-1.5 text-sm font-semibold text-slate-500">%</span>
              </div>
              {latest && <DataSourceBadge isDemo={latest.isDemo} compact />}
            </div>

            <div className="mt-4 h-36 w-full">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="spo2Fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={24} />
                    <YAxis domain={[84, 100]} tick={{ fontSize: 10 }} width={30} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="spo2"
                      name="SpO2 (%)"
                      stroke="#0ea5e9"
                      strokeWidth={2}
                      fill="url(#spo2Fill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No readings yet
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recent Alerts + Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="glass-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Threshold Alerts
            </h3>
            <Link
              to="/alerts"
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              View All Alerts
            </Link>
          </div>

          {recentAlerts.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No Alerts Recorded"
              description="All recent readings for this patient are within configured safe thresholds."
            />
          ) : (
            <div className="space-y-2.5">
              {recentAlerts.map((alert) => (
                <div
                  key={alert._id}
                  className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
                    alert.severity === 'critical'
                      ? 'border-rose-200 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/30'
                      : 'border-amber-200 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/30'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {alert.title}
                      </span>
                      <DataSourceBadge isDemo={alert.isDemo} compact />
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {alert.message}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-medium text-slate-500">
                      {formatDateTime(alert.createdAt)}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        alert.acknowledged
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      }`}
                    >
                      {alert.acknowledged ? 'Acknowledged' : 'Active'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card flex flex-col justify-between p-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Live Telemetry &amp; Reports
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Jump directly into real-time Socket.IO streaming or export clinical
              reports.
            </p>
            <div className="mt-5 space-y-2.5">
              <Link
                to="/live"
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50/60 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/70"
              >
                <span className="flex items-center gap-2.5">
                  <Activity className="h-4 w-4 text-sky-600" />
                  Open Live Monitoring
                </span>
                <span className="text-xs text-sky-600">2s stream →</span>
              </Link>
              <Link
                to="/analytics"
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/60 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/70"
              >
                <span className="flex items-center gap-2.5">
                  <Cpu className="h-4 w-4 text-teal-600" />
                  Analytics &amp; PDF/CSV Export
                </span>
                <span className="text-xs text-teal-600">Reports →</span>
              </Link>
              {selectedPatient && (user?.role === 'admin' || user?.role === 'doctor') && (
                <Link
                  to={`/patients/${selectedPatient._id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/70"
                >
                  <span>Configure Patient Thresholds</span>
                  <span className="text-xs text-slate-500">Edit →</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
