import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { patientsApi } from '../services/api';
import { Doctor, Patient } from '../types';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/LoadingSkeleton';

interface PatientFormState {
  name: string;
  patientCode: string;
  age: string;
  gender: 'male' | 'female' | 'other';
  email: string;
  phone: string;
  bloodGroup: string;
  emergencyContact: string;
  medicalNotes: string;
  assignedDoctorId: string;
  deviceId: string;
}

const emptyForm: PatientFormState = {
  name: '',
  patientCode: '',
  age: '35',
  gender: 'other',
  email: '',
  phone: '',
  bloodGroup: 'O+',
  emergencyContact: '',
  medicalNotes: '',
  assignedDoctorId: '',
  deviceId: '',
};

export const PatientsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [form, setForm] = useState<PatientFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadDoctors = useCallback(async () => {
    try {
      const res = await patientsApi.doctors();
      setDoctors(res.doctors);
    } catch {
      // ignore
    }
  }, []);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await patientsApi.list({
        search: search || undefined,
        status: statusFilter || undefined,
        doctorId: doctorFilter || undefined,
        page,
        limit: 8,
      });
      setPatients(res.patients);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      showToast(
        'error',
        'Failed to load patients',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, doctorFilter, page, showToast]);

  useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  const openCreateModal = () => {
    setEditingPatient(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (p: Patient) => {
    setEditingPatient(p);
    const docId =
      typeof p.assignedDoctorId === 'object' && p.assignedDoctorId
        ? p.assignedDoctorId._id
        : (p.assignedDoctorId as string) || '';
    setForm({
      name: p.name,
      patientCode: p.patientCode,
      age: String(p.age),
      gender: p.gender,
      email: p.email || '',
      phone: p.phone || '',
      bloodGroup: p.bloodGroup || 'O+',
      emergencyContact: p.emergencyContact || '',
      medicalNotes: p.medicalNotes || '',
      assignedDoctorId: docId,
      deviceId: p.deviceId || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        age: Number(form.age),
        gender: form.gender,
        email: form.email,
        phone: form.phone,
        bloodGroup: form.bloodGroup,
        emergencyContact: form.emergencyContact,
        medicalNotes: form.medicalNotes,
        deviceId: form.deviceId,
      };
      if (form.patientCode.trim() && !editingPatient) {
        payload.patientCode = form.patientCode.trim().toUpperCase();
      }
      if (user?.role === 'admin') {
        payload.assignedDoctorId = form.assignedDoctorId || null;
      }

      if (editingPatient) {
        await patientsApi.update(editingPatient._id, payload);
        showToast('success', 'Patient updated', `${form.name} record saved.`);
      } else {
        await patientsApi.create(payload);
        showToast('success', 'Patient added', `${form.name} added to monitoring.`);
      }
      setModalOpen(false);
      void loadPatients();
    } catch (err) {
      showToast(
        'error',
        'Save failed',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Patient) => {
    if (!window.confirm(`Delete patient ${p.name} (${p.patientCode}) and all readings?`)) {
      return;
    }
    try {
      await patientsApi.remove(p._id);
      showToast('success', 'Patient deleted', `${p.name} removed.`);
      void loadPatients();
    } catch (err) {
      showToast(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const getDoctorName = (p: Patient) => {
    if (!p.assignedDoctorId || typeof p.assignedDoctorId === 'string') return 'Unassigned';
    const u = p.assignedDoctorId.userId;
    return typeof u === 'object' && u ? u.name : 'Assigned';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Patient Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, assign doctors, and manage patient vitals and thresholds.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          Add Patient
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, PATIENT_001, email, or device ID..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Statuses</option>
          <option value="stable">Stable</option>
          <option value="attention">Attention</option>
          <option value="offline">Offline</option>
        </select>

        {user?.role === 'admin' && (
          <select
            value={doctorFilter}
            onChange={(e) => {
              setPage(1);
              setDoctorFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Doctors</option>
            {doctors.map((d) => {
              const docName = typeof d.userId === 'object' ? d.userId.name : d._id;
              return (
                <option key={d._id} value={d._id}>
                  {docName}
                </option>
              );
            })}
          </select>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <TableSkeleton />
      ) : patients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Patients Match Your Filter"
          description="Try clearing search filters or add a new patient to start monitoring."
        />
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Patient</th>
                  <th className="px-5 py-3.5">Code / Device</th>
                  <th className="px-5 py-3.5">Latest Vitals</th>
                  <th className="px-5 py-3.5">Assigned Doctor</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {patients.map((p) => (
                  <tr
                    key={p._id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/patients/${p._id}`}
                        className="font-semibold text-slate-900 hover:text-sky-600 dark:text-white dark:hover:text-sky-400"
                      >
                        {p.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {p.age} yrs • {p.gender} • {p.bloodGroup}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-400">
                        {p.patientCode}
                      </span>
                      <p className="font-mono text-xs text-slate-500">
                        {p.deviceId || 'No device'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      {p.latestReading ? (
                        <div className="space-y-0.5 font-medium">
                          <span>HR: {p.latestReading.heartRate} bpm</span> •{' '}
                          <span>{p.latestReading.temperature.toFixed(1)} °C</span> •{' '}
                          <span>SpO2: {p.latestReading.spo2}%</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">No readings</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {getDoctorName(p)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          p.monitoringStatus === 'stable'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : p.monitoringStatus === 'attention'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {p.monitoringStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/patients/${p._id}`}
                          title="View Details"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => openEditModal(p)}
                          title="Edit Patient"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => void handleDelete(p)}
                          title="Delete Patient"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-slate-800">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40 dark:border-slate-700"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40 dark:border-slate-700"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="glass-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="text-lg font-bold">
                {editingPatient ? 'Edit Patient Record' : 'Add New Patient'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Patient Code (auto if blank)
                  </label>
                  <input
                    type="text"
                    disabled={!!editingPatient}
                    value={form.patientCode}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, patientCode: e.target.value }))
                    }
                    placeholder="PATIENT_004"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Age *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    max={130}
                    value={form.age}
                    onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        gender: e.target.value as 'male' | 'female' | 'other',
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Blood Group</label>
                  <input
                    type="text"
                    value={form.bloodGroup}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, bloodGroup: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Phone</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">ESP32 Device ID</label>
                  <input
                    type="text"
                    value={form.deviceId}
                    onChange={(e) => setForm((f) => ({ ...f, deviceId: e.target.value }))}
                    placeholder="ESP32_001"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                {user?.role === 'admin' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Assign Doctor
                    </label>
                    <select
                      value={form.assignedDoctorId}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, assignedDoctorId: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">Unassigned</option>
                      {doctors.map((d) => {
                        const docName =
                          typeof d.userId === 'object' ? d.userId.name : d._id;
                        return (
                          <option key={d._id} value={d._id}>
                            {docName} ({d.specialization})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  value={form.emergencyContact}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, emergencyContact: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Monitoring Notes</label>
                <textarea
                  rows={2}
                  value={form.medicalNotes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, medicalNotes: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
