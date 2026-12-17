import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  HeartPulse,
  Play,
  Radio,
  Square,
  Thermometer,
  Wifi,
  WifiOff,
  Wind,
} from 'lucide-react';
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
import { demoApi, patientsApi, sensorsApi } from '../services/api';
import { connectSocket, getSocket } from '../services/socket';
import { Patient, SensorReading } from '../types';
import { formatShortTime, getVitalState } from '../utils/format';
import { DataSourceBadge } from '../components/common/DemoBadge';
import { EmptyState } from '../components/common/EmptyState';

export const LiveMonitoringPage: React.FC = () => {
  const { user, patient: ownPatient } = useAuth();
  const { showToast } = useToast();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [feed, setFeed] = useState<SensorReading[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [demoActive, setDemoActive] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadInitial = useCallback(async () => {
    try {
      const listRes = await patientsApi.list({ limit: 50 });
      setPatients(listRes.patients);
      const initialId = listRes.patients[0]?._id || ownPatient?._id || '';
      if (initialId) {
        setSelectedPatientId((prev) => prev || initialId);
      }
    } catch (err) {
      showToast(
        'error',
        'Unable to load patients',
        err instanceof Error ? err.message : undefined
      );
    }
  }, [ownPatient, showToast]);

  const loadPatientStream = useCallback(
    async (pid: string) => {
      if (!pid) return;
      try {
        const [detailRes, readingsRes, demoRes] = await Promise.all([
          patientsApi.detail(pid),
          sensorsApi.getReadings(pid, { range: '24h', limit: 30 }),
          demoApi.status(),
        ]);
        setSelectedPatient(detailRes.patient);
        setFeed(readingsRes.readings);
        setDemoActive(demoRes.activePatientIds.includes(pid));
      } catch (err) {
        showToast(
          'error',
          'Stream initialization error',
          err instanceof Error ? err.message : undefined
        );
      }
    },
    [showToast]
  );

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (selectedPatientId) {
      void loadPatientStream(selectedPatientId);
    }
  }, [selectedPatientId, loadPatientStream]);

  useEffect(() => {
    const socket = getSocket() || connectSocket();
    if (!socket) return;

    setSocketConnected(socket.connected);
    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    const onReading = (reading: SensorReading) => {
      if (selectedPatientId && reading.patientId !== selectedPatientId) return;
      setFeed((prev) => [...prev.slice(-39), reading]);
    };

    const onDemoStatus = (payload: { patientId: string; active: boolean }) => {
      if (payload.patientId === selectedPatientId) {
        setDemoActive(payload.active);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('sensor:reading', onReading);
    socket.on('demo:status', onDemoStatus);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('sensor:reading', onReading);
      socket.off('demo:status', onDemoStatus);
    };
  }, [selectedPatientId]);

  const handleStartDemo = async () => {
    if (!selectedPatientId) return;
    setBusy(true);
    try {
      await demoApi.start(selectedPatientId);
      setDemoActive(true);
      showToast(
        'success',
        'Demo Monitoring Started',
        'Simulated ESP32 readings arriving every 2 seconds.'
      );
    } catch (err) {
      showToast(
        'error',
        'Could not start demo',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStopDemo = async () => {
    if (!selectedPatientId) return;
    setBusy(true);
    try {
      await demoApi.stop(selectedPatientId);
      setDemoActive(false);
      showToast('info', 'Demo Monitoring Stopped', 'Simulator halted cleanly.');
    } catch (err) {
      showToast(
        'error',
        'Could not stop demo',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusy(false);
    }
  };

  const latest = feed.length > 0 ? feed[feed.length - 1] : null;
  const chartData = feed.map((r) => ({
    time: formatShortTime(r.recordedAt),
    heartRate: r.heartRate,
    temperature: r.temperature,
    spo2: r.spo2,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Live Monitoring Stream
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                socketConnected
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
              }`}
            >
              {socketConnected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  Socket.IO Live
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  Reconnecting...
                </>
              )}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time vitals stream from connected ESP32 hardware or the built-in Demo
            Simulator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user?.role !== 'patient' && patients.length > 0 && (
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              aria-label="Select patient to monitor"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
            >
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.patientCode})
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => void handleStartDemo()}
            disabled={busy || demoActive || !selectedPatientId}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Start Demo Monitoring
          </button>

          <button
            onClick={() => void handleStopDemo()}
            disabled={busy || !demoActive || !selectedPatientId}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop Demo Monitoring
          </button>
        </div>
      </div>

      {/* Live Numeric Readouts */}
      <div className="grid gap-5 md:grid-cols-3">
        {[
          {
            label: 'Heart Rate',
            value: latest ? `${latest.heartRate}` : '--',
            unit: 'bpm',
            icon: HeartPulse,
            color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60',
            state: getVitalState(
              'heartRate',
              latest?.heartRate,
              selectedPatient?.thresholds
            ),
          },
          {
            label: 'Body Temperature',
            value: latest ? latest.temperature.toFixed(1) : '--',
            unit: '°C',
            icon: Thermometer,
            color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60',
            state: getVitalState(
              'temperature',
              latest?.temperature,
              selectedPatient?.thresholds
            ),
          },
          {
            label: 'Blood Oxygen (SpO2)',
            value: latest ? `${latest.spo2}` : '--',
            unit: '%',
            icon: Wind,
            color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60',
            state: getVitalState('spo2', latest?.spo2, selectedPatient?.thresholds),
          },
        ].map((card) => {
          const Icon = card.icon;
          const borderAccent =
            card.state === 'critical'
              ? 'border-rose-400 ring-2 ring-rose-500/20'
              : card.state === 'warning'
                ? 'border-amber-400 ring-2 ring-amber-500/20'
                : '';
          return (
            <div key={card.label} className={`glass-card p-5 ${borderAccent}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {card.label}
                  </span>
                </div>
                {latest && <DataSourceBadge isDemo={latest.isDemo} />}
              </div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {card.value}
                </span>
                <span className="text-sm font-semibold text-slate-500">{card.unit}</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {latest
                  ? `Updated at ${formatShortTime(latest.recordedAt)} via ${latest.deviceId}`
                  : 'Waiting for incoming reading...'}
              </p>
            </div>
          );
        })}
      </div>

      {/* Live Multi-Metric Trend Chart */}
      <div className="glass-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Real-Time Telemetry Chart
            </h2>
            <p className="text-xs text-slate-500">
              Showing latest {chartData.length} readings for{' '}
              {selectedPatient?.name || 'selected patient'}
            </p>
          </div>
          {demoActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              DEMO STREAM RUNNING
            </span>
          )}
        </div>

        {chartData.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No Live Telemetry Yet"
            description="Click 'Start Demo Monitoring' above or send a POST request from your ESP32 to /api/sensor-data."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={20} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} domain={[40, 160]} />
                <YAxis
                  yAxisId="temp"
                  orientation="right"
                  tick={{ fontSize: 11 }}
                  domain={[34, 41]}
                />
                <Tooltip />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="heartRate"
                  name="Heart Rate (bpm)"
                  stroke="#f43f5e"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="spo2"
                  name="SpO2 (%)"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="temperature"
                  name="Temperature (°C)"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Live Incoming ESP32 Data Feed */}
      <div className="glass-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Incoming ESP32 Telemetry Feed
          </h2>
          <p className="text-xs text-slate-500">
            Newest sensor packets appear at the top in real time.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Time</th>
                <th className="px-5 py-3">Device</th>
                <th className="px-5 py-3">Heart Rate</th>
                <th className="px-5 py-3">Temperature</th>
                <th className="px-5 py-3">SpO2</th>
                <th className="px-5 py-3">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {[...feed]
                .reverse()
                .slice(0, 15)
                .map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap px-5 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {formatShortTime(item.recordedAt)}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {item.deviceId}
                    </td>
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                      {item.heartRate} bpm
                    </td>
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                      {item.temperature.toFixed(1)} °C
                    </td>
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                      {item.spo2}%
                    </td>
                    <td className="px-5 py-3">
                      <DataSourceBadge isDemo={item.isDemo} />
                    </td>
                  </tr>
                ))}
              {feed.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-sm text-slate-400"
                  >
                    No packets received yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
