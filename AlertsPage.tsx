import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Eye,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { alertsApi, patientsApi } from '../services/api';
import { connectSocket, getSocket } from '../services/socket';
import { AlertItem, Patient, VitalThresholds } from '../types';
import { formatDateTime } from '../utils/format';
import { DataSourceBadge } from '../components/common/DemoBadge';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/LoadingSkeleton';

interface LayoutContext {
  refreshUnreadCount?: () => Promise<void>;
}

export const AlertsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletCtx = useOutletContext<LayoutContext>();

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [demoFilter, setDemoFilter] = useState('');

  // Threshold editor
  const [thresholdPatientId, setThresholdPatientId] = useState('');
  const [thresholds, setThresholds] = useState<VitalThresholds>({
    heartRate: { min: 50, max: 120 },
    temperature: { min: 35.5, max: 37.9 },
    spo2: { min: 92, max: 100 },
  });
  const [savingThresh, setSavingThresh] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await alertsApi.list({
        status: statusFilter || undefined,
        severity: severityFilter || undefined,
        isDemo: demoFilter || undefined,
        limit: 50,
      });
      setAlerts(res.alerts);
    } catch (err) {
      showToast(
        'error',
        'Failed to load alerts',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, severityFilter, demoFilter, showToast]);

  const loadPatientsForThresholds = useCallback(async () => {
    try {
      const res = await patientsApi.list({ limit: 50 });
      setPatients(res.patients);
      if (res.patients.length > 0) {
        setThresholdPatientId(res.patients[0]._id);
        setThresholds(res.patients[0].thresholds);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadAlerts();
    void loadPatientsForThresholds();
  }, [loadAlerts, loadPatientsForThresholds]);

  useEffect(() => {
    const socket = getSocket() || connectSocket();
    if (!socket) return;
    const onNewAlert = (a: AlertItem) => {
      setAlerts((prev) => [a, ...prev]);
    };
    socket.on('alert:new', onNewAlert);
    return () => {
      socket.off('alert:new', onNewAlert);
    };
  }, []);

  const handleSelectThresholdPatient = (pid: string) => {
    setThresholdPatientId(pid);
    const match = patients.find((p) => p._id === pid);
    if (match) setThresholds(match.thresholds);
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!thresholdPatientId) return;
    setSavingThresh(true);
    try {
      const res = await patientsApi.updateThresholds(thresholdPatientId, thresholds);
      setPatients((prev) =>
        prev.map((p) =>
          p._id === thresholdPatientId ? { ...p, thresholds: res.thresholds } : p
        )
      );
      showToast('success', 'Thresholds updated', 'Alert rules saved for patient.');
    } catch (err) {
      showToast(
        'error',
        'Invalid thresholds',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSavingThresh(false);
    }
  };

  const handleToggleRead = async (alert: AlertItem) => {
    try {
      const res = await alertsApi.markRead(alert._id, !alert.isRead);
      setAlerts((prev) => prev.map((a) => (a._id === alert._id ? res.alert : a)));
      await outletCtx?.refreshUnreadCount?.();
    } catch (err) {
      showToast(
        'error',
        'Update failed',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleAcknowledge = async (alert: AlertItem) => {
    try {
      const res = await alertsApi.acknowledge(alert._id);
      setAlerts((prev) => prev.map((a) => (a._id === alert._id ? res.alert : a)));
      await outletCtx?.refreshUnreadCount?.();
      showToast('success', 'Alert acknowledged');
    } catch (err) {
      showToast(
        'error',
        'Acknowledge failed',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await alertsApi.markAllRead();
      setAlerts((prev) => prev.map((a) => ({ ...a, isRead: true })));
      await outletCtx?.refreshUnreadCount?.();
      showToast('success', 'All alerts marked as read');
    } catch (err) {
      showToast(
        'error',
        'Action failed',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Alerts &amp; Threshold Rules
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Informational out-of-range notifications with read and acknowledge tracking.
          </p>
        </div>

        <button
          onClick={() => void handleMarkAllRead()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <CheckCheck className="h-4 w-4 text-sky-600" />
          Mark All Read
        </button>
      </div>

      {/* Configurable Thresholds Panel (Admin & Doctor) */}
      {(user?.role === 'admin' || user?.role === 'doctor') && patients.length > 0 && (
        <form onSubmit={handleSaveThresholds} className="glass-card p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-sky-600" />
              <h2 className="text-sm font-bold">Configure Patient Alert Thresholds</h2>
            </div>
            <select
              value={thresholdPatientId}
              onChange={(e) => handleSelectThresholdPatient(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
            >
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.patientCode})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Heart Rate Min / Max (bpm)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={thresholds.heartRate.min}
                  onChange={(e) =>
                    setThresholds((t) => ({
                      ...t,
                      heartRate: { ...t.heartRate, min: Number(e.target.value) },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  value={thresholds.heartRate.max}
                  onChange={(e) =>
                    setThresholds((t) => ({
                      ...t,
                      heartRate: { ...t.heartRate, max: Number(e.target.value) },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Temperature Min / Max (°C)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.temperature.min}
                  onChange={(e) =>
                    setThresholds((t) => ({
                      ...t,
                      temperature: { ...t.temperature, min: Number(e.target.value) },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  step="0.1"
                  value={thresholds.temperature.max}
                  onChange={(e) =>
                    setThresholds((t) => ({
                      ...t,
                      temperature: { ...t.temperature, max: Number(e.target.value) },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                SpO2 Min / Max (%)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={thresholds.spo2.min}
                  onChange={(e) =>
                    setThresholds((t) => ({
                      ...t,
                      spo2: { ...t.spo2, min: Number(e.target.value) },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  value={thresholds.spo2.max}
                  onChange={(e) =>
                    setThresholds((t) => ({
                      ...t,
                      spo2: { ...t.spo2, max: Number(e.target.value) },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingThresh}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {savingThresh ? 'Saving...' : 'Save Thresholds'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="glass-card flex flex-wrap gap-3 p-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Alert States</option>
          <option value="unread">Unread Only</option>
          <option value="unacknowledged">Unacknowledged</option>
          <option value="acknowledged">Acknowledged</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Severities</option>
          <option value="warning">Warning</option>
          <option value="critical">Critical</option>
        </select>

        <select
          value={demoFilter}
          onChange={(e) => setDemoFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Sources</option>
          <option value="true">Demo Data Only</option>
          <option value="false">Live Hardware Only</option>
        </select>
      </div>

      {/* Alert List */}
      {loading ? (
        <TableSkeleton />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No Matching Alerts"
          description="No informational threshold alerts match the selected filters."
        />
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert._id}
              className={`glass-card flex flex-col justify-between gap-4 border-l-4 p-4 sm:flex-row sm:items-center ${
                alert.severity === 'critical'
                  ? 'border-l-rose-500'
                  : 'border-l-amber-500'
              } ${!alert.isRead ? 'bg-sky-50/40 dark:bg-sky-950/20' : ''}`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle
                    className={`h-4 w-4 ${
                      alert.severity === 'critical' ? 'text-rose-500' : 'text-amber-500'
                    }`}
                  />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {alert.title}
                  </span>
                  {!alert.isRead && (
                    <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      NEW
                    </span>
                  )}
                  <DataSourceBadge isDemo={alert.isDemo} compact />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {alert.message}
                </p>
                <p className="text-[11px] text-slate-400">
                  {alert.patientName} ({alert.patientCode}) • Device: {alert.deviceId} •{' '}
                  {formatDateTime(alert.createdAt)}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => void handleToggleRead(alert)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {alert.isRead ? 'Mark Unread' : 'Mark Read'}
                </button>

                {alert.acknowledged ? (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    Acknowledged
                  </span>
                ) : (
                  <button
                    onClick={() => void handleAcknowledge(alert)}
                    className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
