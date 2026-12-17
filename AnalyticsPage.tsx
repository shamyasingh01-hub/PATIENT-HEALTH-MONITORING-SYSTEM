import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileText } from 'lucide-react';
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
import { analyticsApi, patientsApi } from '../services/api';
import { AnalyticsSummary, Patient } from '../types';
import { exportAnalyticsToPdf, formatChartTime } from '../utils/format';
import { CardSkeleton } from '../components/common/LoadingSkeleton';
import { EmptyState } from '../components/common/EmptyState';

export const AnalyticsPage: React.FC = () => {
  const { user, patient: ownPatient } = useAuth();
  const { showToast } = useToast();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>(
    'weekly'
  );
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingCsv, setExportingCsv] = useState(false);

  const loadPatients = useCallback(async () => {
    try {
      const res = await patientsApi.list({ limit: 50 });
      setPatients(res.patients);
      const firstId = res.patients[0]?._id || ownPatient?._id || '';
      if (firstId) setSelectedPatientId((prev) => prev || firstId);
    } catch {
      // ignore
    }
  }, [ownPatient]);

  const loadAnalytics = useCallback(async () => {
    if (!selectedPatientId && user?.role !== 'patient') return;
    setLoading(true);
    try {
      const res = await analyticsApi.summary({
        patientId: selectedPatientId || undefined,
        period: period === 'custom' ? 'weekly' : period,
        from: period === 'custom' && fromDate ? fromDate : undefined,
        to: period === 'custom' && toDate ? `${toDate}T23:59:59` : undefined,
      });
      setSummary(res);
    } catch (err) {
      showToast(
        'error',
        'Failed to load analytics',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, period, fromDate, toDate, user?.role, showToast]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    if (selectedPatientId || user?.role === 'patient') {
      void loadAnalytics();
    }
  }, [selectedPatientId, loadAnalytics, user?.role]);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await analyticsApi.downloadCsv({
        patientId: selectedPatientId || undefined,
        period: period === 'custom' ? 'weekly' : period,
        from: period === 'custom' && fromDate ? fromDate : undefined,
        to: period === 'custom' && toDate ? `${toDate}T23:59:59` : undefined,
      });
      showToast('success', 'CSV Exported', 'Telemetry CSV downloaded.');
    } catch (err) {
      showToast(
        'error',
        'CSV export failed',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportPdf = () => {
    if (!summary) return;
    exportAnalyticsToPdf(summary);
    showToast('success', 'PDF Exported', 'Telemetry report PDF downloaded.');
  };

  const chartData =
    summary?.readings.map((r) => ({
      time: formatChartTime(r.recordedAt, period !== 'daily'),
      heartRate: r.heartRate,
      temperature: r.temperature,
      spo2: r.spo2,
    })) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Analytics &amp; Clinical Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Daily, weekly, and monthly physiological trends with CSV and PDF export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => void handleExportCsv()}
            disabled={exportingCsv || !summary}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-4 w-4 text-teal-600" />
            {exportingCsv ? 'Exporting...' : 'Export CSV'}
          </button>

          <button
            onClick={handleExportPdf}
            disabled={!summary}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
          >
            <FileText className="h-4 w-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="glass-card flex flex-wrap items-center gap-3 p-4">
        {user?.role !== 'patient' && patients.length > 0 && (
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
          >
            {patients.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({p.patientCode})
              </option>
            ))}
          </select>
        )}

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
          {(['daily', 'weekly', 'monthly', 'custom'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                period === p
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : !summary || summary.readings.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No Telemetry in Selected Period"
          description="Try widening the date range or starting Demo Mode to generate sample vitals."
        />
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-card p-5">
              <p className="text-xs font-semibold text-slate-500">Avg Heart Rate</p>
              <p className="mt-2 text-2xl font-extrabold text-rose-600">
                {summary.stats.heartRate.avg} bpm
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Min {summary.stats.heartRate.min} / Max {summary.stats.heartRate.max}
              </p>
            </div>

            <div className="glass-card p-5">
              <p className="text-xs font-semibold text-slate-500">Avg Temperature</p>
              <p className="mt-2 text-2xl font-extrabold text-amber-600">
                {summary.stats.temperature.avg} °C
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Min {summary.stats.temperature.min} / Max {summary.stats.temperature.max}
              </p>
            </div>

            <div className="glass-card p-5">
              <p className="text-xs font-semibold text-slate-500">Avg SpO2</p>
              <p className="mt-2 text-2xl font-extrabold text-sky-600">
                {summary.stats.spo2.avg} %
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Min {summary.stats.spo2.min}% / Max {summary.stats.spo2.max}%
              </p>
            </div>

            <div className="glass-card p-5">
              <p className="text-xs font-semibold text-slate-500">Readings &amp; Alerts</p>
              <p className="mt-2 text-2xl font-extrabold text-teal-600">
                {summary.stats.readingCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.stats.alertCount} threshold alert(s) triggered
              </p>
            </div>
          </div>

          {/* 3 Charts */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="glass-card p-5">
              <h3 className="mb-3 text-sm font-bold">Heart Rate Trend (bpm)</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.35} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={22} />
                    <YAxis tick={{ fontSize: 10 }} width={30} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="heartRate"
                      stroke="#f43f5e"
                      fill="#f43f5e"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="mb-3 text-sm font-bold">Body Temperature Trend (°C)</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.35} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={22} />
                    <YAxis domain={[34, 41]} tick={{ fontSize: 10 }} width={32} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="temperature"
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="mb-3 text-sm font-bold">SpO2 Trend (%)</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.35} />
                    <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={22} />
                    <YAxis domain={[84, 100]} tick={{ fontSize: 10 }} width={30} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="spo2"
                      stroke="#0ea5e9"
                      fill="#0ea5e9"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
