import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Copy,
  Cpu,
  Database,
  Plus,
  RefreshCw,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { adminApi, patientsApi } from '../services/api';
import { AdminStats, AlertItem, DeviceItem, Patient, User } from '../types';
import { formatDateTime } from '../utils/format';
import { DataSourceBadge } from '../components/common/DemoBadge';
import { CardSkeleton, TableSkeleton } from '../components/common/LoadingSkeleton';

export const AdminDashboardPage: React.FC = () => {
  const { showToast } = useToast();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentAlerts, setRecentAlerts] = useState<AlertItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  const [newDevice, setNewDevice] = useState({
    deviceId: '',
    name: '',
    patientId: '',
  });
  const [revealedKey, setRevealedKey] = useState<{
    deviceId: string;
    apiKey: string;
  } | null>(null);
  const [creatingDevice, setCreatingDevice] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, devicesRes, patientsRes] = await Promise.all([
        adminApi.stats(),
        adminApi.users(),
        adminApi.devices(),
        patientsApi.list({ limit: 50 }),
      ]);
      setStats(statsRes.stats);
      setRecentAlerts(statsRes.recentAlerts);
      setUsers(usersRes.users);
      setDevices(devicesRes.devices);
      setPatients(patientsRes.patients);
    } catch (err) {
      showToast(
        'error',
        'Failed to load admin console',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingDevice(true);
    try {
      const res = await adminApi.createDevice({
        deviceId: newDevice.deviceId,
        name: newDevice.name,
        patientId: newDevice.patientId || null,
      });
      setDevices((prev) => [res.device, ...prev]);
      setRevealedKey({ deviceId: res.device.deviceId, apiKey: res.apiKey });
      setNewDevice({ deviceId: '', name: '', patientId: '' });
      showToast('success', 'ESP32 Device Registered', 'Copy the generated x-device-key.');
    } catch (err) {
      showToast(
        'error',
        'Device registration failed',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setCreatingDevice(false);
    }
  };

  const handleRotateKey = async (device: DeviceItem) => {
    try {
      const res = await adminApi.rotateDeviceKey(device._id);
      setDevices((prev) => prev.map((d) => (d._id === device._id ? res.device : d)));
      setRevealedKey({ deviceId: device.deviceId, apiKey: res.apiKey });
      showToast('success', 'Device Key Rotated', `New key ready for ${device.deviceId}.`);
    } catch (err) {
      showToast(
        'error',
        'Key rotation failed',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleToggleUser = async (u: User) => {
    try {
      const res = await adminApi.toggleUserStatus(u._id);
      setUsers((prev) => prev.map((item) => (item._id === u._id ? res.user : item)));
      showToast('success', res.message);
    } catch (err) {
      showToast(
        'error',
        'Failed to update user',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const copyKey = async (text: string) => {
    await navigator.clipboard.writeText(text);
    showToast('info', 'Copied to clipboard');
  };

  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin System Console
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Platform telemetry stats, ESP32 device key management, users, and recent
            alerts.
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Stats
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'text-violet-600' },
          { label: 'Total Patients', value: stats.totalPatients, icon: Activity, color: 'text-sky-600' },
          { label: 'Total Doctors', value: stats.totalDoctors, icon: Stethoscope, color: 'text-teal-600' },
          {
            label: 'Devices Online',
            value: `${stats.onlineDevices} / ${stats.totalDevices}`,
            icon: Cpu,
            color: 'text-emerald-600',
          },
          {
            label: 'Active Alerts',
            value: stats.unacknowledgedAlerts,
            icon: Bell,
            color: 'text-rose-600',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="glass-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* System Status Strip */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs">
        <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
          <Database className="h-4 w-4 text-sky-600" />
          Database Engine: <span className="font-bold">{stats.dbMode}</span>
        </div>
        <div>
          Total Stored Readings:{' '}
          <span className="font-bold">{stats.totalReadings.toLocaleString()}</span>
        </div>
        <div>
          Active Demo Streams: <span className="font-bold">{stats.activeDemoCount}</span>
        </div>
        <div>
          Server Uptime: <span className="font-bold">{stats.uptimeSeconds}s</span>
        </div>
      </div>

      {/* Revealed API Key Banner */}
      {revealedKey && (
        <div className="rounded-2xl border border-teal-300 bg-teal-50 p-4 dark:border-teal-800 dark:bg-teal-950/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-teal-900 dark:text-teal-200">
                API Key for {revealedKey.deviceId} (copy now — shown once):
              </p>
              <code className="mt-1 block font-mono text-sm font-bold text-teal-800 dark:text-teal-300">
                {revealedKey.apiKey}
              </code>
            </div>
            <button
              onClick={() => void copyKey(revealedKey.apiKey)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Key
            </button>
          </div>
        </div>
      )}

      {/* ESP32 Device Management */}
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleRegisterDevice} className="glass-card space-y-3.5 p-5">
          <h2 className="text-base font-bold">Register ESP32 Device</h2>
          <div>
            <label className="mb-1 block text-xs font-semibold">Device ID *</label>
            <input
              required
              type="text"
              value={newDevice.deviceId}
              onChange={(e) =>
                setNewDevice((d) => ({ ...d, deviceId: e.target.value }))
              }
              placeholder="ESP32_004"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Device Name *</label>
            <input
              required
              type="text"
              value={newDevice.name}
              onChange={(e) => setNewDevice((d) => ({ ...d, name: e.target.value }))}
              placeholder="Ward B Telemetry Node"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Link to Patient</label>
            <select
              value={newDevice.patientId}
              onChange={(e) =>
                setNewDevice((d) => ({ ...d, patientId: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Unassigned</option>
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.patientCode})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={creatingDevice}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            {creatingDevice ? 'Registering...' : 'Register Device & Generate Key'}
          </button>
        </form>

        <div className="glass-card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-bold">Registered ESP32 Devices</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Device ID</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Key Hint</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {devices.map((d) => (
                  <tr key={d._id}>
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold">{d.deviceId}</span>
                      <p className="text-[11px] text-slate-500">{d.name}</p>
                    </td>
                    <td className="px-4 py-3">
                      {d.patientId ? `${d.patientId.name} (${d.patientId.patientCode})` : 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">{d.apiKeyHint}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          d.status === 'online'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => void handleRotateKey(d)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        Rotate Key
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Users & Recent Alerts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-bold">User Accounts</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3 text-right">Toggle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{u.name}</p>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 uppercase font-bold text-sky-600">{u.role}</td>
                    <td className="px-4 py-3">
                      {u.isActive ? (
                        <span className="text-emerald-600 font-semibold">Active</span>
                      ) : (
                        <span className="text-rose-600 font-semibold">Disabled</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => void handleToggleUser(u)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card p-5">
          <h2 className="mb-3 text-base font-bold">Recent System Alerts</h2>
          <div className="space-y-2.5">
            {recentAlerts.map((a) => (
              <div
                key={a._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-bold">{a.title}</span>
                    <DataSourceBadge isDemo={a.isDemo} compact />
                  </div>
                  <p className="mt-0.5 text-slate-500">
                    {a.patientName} • {formatDateTime(a.createdAt)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    a.acknowledged
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {a.acknowledged ? 'Ack' : 'Active'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
