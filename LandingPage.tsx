import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  HeartPulse,
  Lock,
  Mail,
  MapPin,
  Moon,
  Phone,
  Radio,
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export const LandingPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [sending, setSending] = useState(false);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      showToast('warning', 'Missing fields', 'Please fill out your name, email, and message.');
      return;
    }
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setContactForm({ name: '', email: '', subject: '', message: '' });
      showToast(
        'success',
        'Inquiry sent',
        'Thank you for reaching out! Our team has received your message.'
      );
    }, 450);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-teal-500 text-white shadow-sm">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight">PulseCare</span>
              <span className="ml-1.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
                IoT
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <a href="#features" className="hover:text-sky-600 dark:hover:text-sky-400">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-sky-600 dark:hover:text-sky-400">
              How It Works
            </a>
            <a href="#sensors" className="hover:text-sky-600 dark:hover:text-sky-400">
              ESP32 Sensors
            </a>
            <a href="#contact" className="hover:text-sky-600 dark:hover:text-sky-400">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {isAuthenticated ? (
              <Link
                to={user?.role === 'admin' ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-sky-50/80 via-white to-white py-16 sm:py-24 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1 text-xs font-semibold text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Real-Time ESP32 &amp; IoT Healthcare Telemetry
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12] dark:text-white">
              Continuous Patient Vitals,{' '}
              <span className="bg-gradient-to-r from-sky-600 to-teal-500 bg-clip-text text-transparent">
                Streamed Live
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Monitor Heart Rate, Body Temperature, and Blood Oxygen (SpO2) over Wi-Fi
              from an ESP32 sensor node — or launch instant zero-hardware Demo Mode with
              realistic physiological streams, configurable threshold alerts, and PDF/CSV
              reporting.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:shadow-lg"
              >
                Launch Live Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Create Account
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-500" />
                Zero-Setup In-Memory DB Fallback
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-500" />
                Socket.IO 2s Live Updates
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-500" />
                Role-Based Clinical Access
              </span>
            </div>
          </div>

          {/* Inline SVG Healthcare IoT Illustration */}
          <div className="relative">
            <div className="rounded-3xl border border-sky-100 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <svg
                viewBox="0 0 560 400"
                className="h-auto w-full"
                role="img"
                aria-label="Healthcare IoT Telemetry Monitor Illustration"
              >
                <defs>
                  <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#f0f9ff" />
                    <stop offset="100%" stopColor="#f0fdfa" />
                  </linearGradient>
                  <linearGradient id="ecgGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0ea5e9" />
                    <stop offset="100%" stopColor="#14b8a6" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="560" height="400" rx="24" fill="url(#bgGrad)" />

                {/* Subtle grid lines */}
                <g stroke="#bae6fd" strokeWidth="1" opacity="0.45">
                  <line x1="40" y1="80" x2="520" y2="80" />
                  <line x1="40" y1="140" x2="520" y2="140" />
                  <line x1="40" y1="200" x2="520" y2="200" />
                  <line x1="40" y1="260" x2="520" y2="260" />
                  <line x1="120" y1="40" x2="120" y2="320" />
                  <line x1="240" y1="40" x2="240" y2="320" />
                  <line x1="360" y1="40" x2="360" y2="320" />
                  <line x1="480" y1="40" x2="480" y2="320" />
                </g>

                {/* Monitor Header Bar */}
                <rect x="32" y="28" width="496" height="46" rx="14" fill="#ffffff" stroke="#e0f2fe" />
                <circle cx="58" cy="51" r="7" fill="#14b8a6" />
                <text x="76" y="56" fontSize="14" fontWeight="700" fill="#0f172a">
                  ESP32 Telemetry Node • PATIENT_001
                </text>
                <rect x="424" y="39" width="88" height="24" rx="12" fill="#ccfbf1" />
                <text x="441" y="55" fontSize="11" fontWeight="700" fill="#0f766e">
                  LIVE 2.0s
                </text>

                {/* Main ECG Waveform Card */}
                <rect x="32" y="92" width="496" height="142" rx="18" fill="#0f172a" />
                <text x="52" y="118" fontSize="11" fontWeight="600" fill="#38bdf8">
                  REAL-TIME PULSE &amp; PPG WAVEFORM
                </text>
                <path
                  d="M46 176 L96 176 L112 166 L124 186 L138 122 L152 206 L166 158 L178 176 L232 176 L248 166 L260 186 L274 120 L288 208 L302 156 L316 176 L372 176 L388 166 L400 186 L414 124 L428 204 L442 160 L456 176 L512 176"
                  fill="none"
                  stroke="url(#ecgGrad)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* 3 Vital Metric Cards */}
                <rect x="32" y="252" width="154" height="116" rx="16" fill="#ffffff" stroke="#e0f2fe" />
                <circle cx="58" cy="278" r="12" fill="#ffe4e6" />
                <text x="80" y="282" fontSize="12" fontWeight="600" fill="#475569">Heart Rate</text>
                <text x="48" y="328" fontSize="30" fontWeight="800" fill="#0f172a">76</text>
                <text x="90" y="328" fontSize="13" fontWeight="600" fill="#64748b">bpm</text>
                <rect x="48" y="342" width="66" height="16" rx="8" fill="#dcfce7" />
                <text x="59" y="354" fontSize="10" fontWeight="700" fill="#15803d">NORMAL</text>

                <rect x="203" y="252" width="154" height="116" rx="16" fill="#ffffff" stroke="#e0f2fe" />
                <circle cx="229" cy="278" r="12" fill="#fef3c7" />
                <text x="251" y="282" fontSize="12" fontWeight="600" fill="#475569">Body Temp</text>
                <text x="219" y="328" fontSize="30" fontWeight="800" fill="#0f172a">36.7</text>
                <text x="286" y="328" fontSize="13" fontWeight="600" fill="#64748b">°C</text>
                <rect x="219" y="342" width="66" height="16" rx="8" fill="#dcfce7" />
                <text x="230" y="354" fontSize="10" fontWeight="700" fill="#15803d">NORMAL</text>

                <rect x="374" y="252" width="154" height="116" rx="16" fill="#ffffff" stroke="#e0f2fe" />
                <circle cx="400" cy="278" r="12" fill="#e0f2fe" />
                <text x="422" y="282" fontSize="12" fontWeight="600" fill="#475569">SpO2</text>
                <text x="390" y="328" fontSize="30" fontWeight="800" fill="#0f172a">98</text>
                <text x="434" y="328" fontSize="13" fontWeight="600" fill="#64748b">%</text>
                <rect x="390" y="342" width="66" height="16" rx="8" fill="#ccfbf1" />
                <text x="401" y="354" fontSize="10" fontWeight="700" fill="#0f766e">OPTIMAL</text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Built for Modern Remote Care
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400">
              Everything needed for hardware integration, real-time monitoring, clinical
              workflows, and instant classroom or lab demonstrations.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Activity,
                title: 'Real-Time Socket.IO Streams',
                desc: 'Live 2-second vitals updates stream directly to Recharts graphs and telemetry feeds without page refreshes.',
              },
              {
                icon: BellRing,
                title: 'Configurable Threshold Alerts',
                desc: 'Per-patient safe ranges for HR, Temperature, and SpO2 automatically raise informational alerts with read & acknowledge tracking.',
              },
              {
                icon: Cpu,
                title: 'Zero-Hardware Demo Mode',
                desc: 'Built-in physiological simulator generates realistic vitals and occasional out-of-range episodes, clearly tagged DEMO DATA.',
              },
              {
                icon: Lock,
                title: 'Role-Based Access Control',
                desc: 'Dedicated permissions for Admins, Doctors (assigned patients only), and Patients (own records only) secured with JWT and bcrypt.',
              },
              {
                icon: FileSpreadsheet,
                title: 'Daily, Weekly & Monthly Exports',
                desc: 'Filter historical trends by date range and export structured CSV datasets or formatted PDF reports in one click.',
              },
              {
                icon: ShieldCheck,
                title: 'Device API Key Security',
                desc: 'Each ESP32 authenticates with a unique x-device-key header, Zod payload validation, and rate-limited ingestion.',
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="glass-card p-6 transition hover:-translate-y-0.5 hover:border-sky-200 dark:hover:border-sky-800"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-slate-200/80 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How It Works</h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400">
              End-to-end IoT pipeline from physiological sensors to real-time alerts.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Sense Vitals',
                desc: 'ESP32 samples Pulse Sensor, DS18B20, and MAX30100 readings every 2 seconds.',
              },
              {
                step: '02',
                title: 'Secure Wi-Fi POST',
                desc: 'JSON payload is transmitted to POST /api/sensor-data with x-device-key auth.',
              },
              {
                step: '03',
                title: 'Validate & Evaluate',
                desc: 'Backend stores readings in MongoDB and checks patient-specific thresholds.',
              },
              {
                step: '04',
                title: 'Live Dashboard',
                desc: 'Socket.IO broadcasts vitals and alerts immediately to authorized clinicians & patients.',
              },
            ].map((item) => (
              <div key={item.step} className="glass-card relative p-6">
                <span className="text-xs font-extrabold tracking-widest text-teal-600 dark:text-teal-400">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sensors Section */}
      <section id="sensors" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Supported Hardware &amp; Sensors
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400">
              Ready-to-flash Arduino firmware included under{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                /hardware/esp32_patient_monitor.ino
              </code>
              .
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: HeartPulse,
                name: 'Analog Pulse Sensor',
                pin: 'GPIO 34 (ADC1)',
                metric: 'Heart Rate (BPM)',
                range: 'Default Safe Range: 50 – 120 bpm',
                color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/50',
              },
              {
                icon: Thermometer,
                name: 'DS18B20 Digital Probe',
                pin: 'GPIO 4 (OneWire)',
                metric: 'Body Temperature (°C)',
                range: 'Default Safe Range: 35.5 – 37.9 °C',
                color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/50',
              },
              {
                icon: Wind,
                name: 'MAX30100 Pulse Oximeter',
                pin: 'GPIO 21 (SDA) / 22 (SCL)',
                metric: 'Blood Oxygen SpO2 (%)',
                range: 'Default Safe Range: 92 – 100 %',
                color: 'text-sky-500 bg-sky-50 dark:bg-sky-950/50',
              },
            ].map((sensor) => {
              const Icon = sensor.icon;
              return (
                <div key={sensor.name} className="glass-card p-6">
                  <div
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${sensor.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{sensor.name}</h3>
                  <p className="mt-1 text-xs font-semibold text-teal-600 dark:text-teal-400">
                    ESP32 Pin: {sensor.pin}
                  </p>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Measures <span className="font-semibold">{sensor.metric}</span>.
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {sensor.range}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section
        id="contact"
        className="border-t border-slate-200/80 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/40"
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Get in Touch</h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400">
              Questions about ESP32 integration, threshold configuration, or academic
              demonstrations? Send us a message.
            </p>
            <div className="mt-8 space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-sky-600" />
                <span>support@pulsecare-iot.demo</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-sky-600" />
                <span>+1 (555) 234-8900</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-sky-600" />
                <span>Biomedical Engineering &amp; IoT Systems Lab</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleContactSubmit} className="glass-card space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Name
                </label>
                <input
                  type="text"
                  value={contactForm.name}
                  onChange={(e) =>
                    setContactForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) =>
                    setContactForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subject
              </label>
              <input
                type="text"
                value={contactForm.subject}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, subject: e.target.value }))
                }
                placeholder="ESP32 connection or demo inquiry"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Message
              </label>
              <textarea
                rows={3}
                value={contactForm.message}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, message: e.target.value }))
                }
                placeholder="Write your message..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              disabled={sending}
              className="w-full rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
            >
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <p>
          PulseCare IoT — Patient Health Monitoring System using ESP32 and IoT.
          Informational telemetry only; not a medical diagnostic tool.
        </p>
      </footer>
    </div>
  );
};
