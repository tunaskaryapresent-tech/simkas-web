'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileBarChart,
  HeartHandshake,
  KeyRound,
  Layers,
  Lock,
  Mail,
  PieChart,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { SimkasLogo } from './SimkasLogo';
import type { SessionUser } from '@/lib/types';

interface Props {
  onSuccess: (user: SessionUser, message: string, fiscalYear?: string) => void;
  initialNotice?: string | null;
}

type AuthView = 'login' | 'register' | 'verify-register' | 'forgot' | 'reset';

const SIMKAS_PILLARS = [
  {
    icon: PieChart,
    title: 'Anggaran DIPA & POK',
    desc: 'Pantau pagu, geser anggaran seimbang, dan peringatan serapan 80%.',
  },
  {
    icon: Layers,
    title: 'Belanja APBN & GUP',
    desc: 'Pencatatan belanja UP/GUP, LS, TUP serta siklus pengajuan GU.',
  },
  {
    icon: HeartHandshake,
    title: 'Dana Hibah & SP2HL',
    desc: 'Pengelolaan belanja hibah langsung dan pengajuan SP2HL/SPHL.',
  },
  {
    icon: FileBarChart,
    title: 'Pembukuan & Laporan',
    desc: 'BKU, pajak PMK 59/2022, ekspor Excel, dan cetak tanda tangan resmi.',
  },
];

export function AuthOverlay({ onSuccess, initialNotice }: Props) {
  const [view, setView] = useState<AuthView>('login');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [alert, setAlert] = useState<{ type: 'success' | 'error' | 'warning'; msg: string; otpCode?: string } | null>(
    initialNotice ? { type: 'warning', msg: initialNotice } : null
  );

  useEffect(() => {
    if (initialNotice) {
      setView('login');
      setAlert({ type: 'warning', msg: initialNotice });
    }
  }, [initialNotice]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fiscalYear, setFiscalYear] = useState('2027');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Operator');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  async function callAuth(body: Record<string, string>) {
    setLoading(true);
    setAlert(null);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return await res.json();
    } catch (err) {
      return {
        ok: false,
        message: 'Gagal terhubung ke server: ' + (err instanceof Error ? err.message : String(err)),
      };
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'login', email, password });
    if (res.ok && res.user) {
      onSuccess(res.user, res.message, fiscalYear);
    } else if (res.needsOtp) {
      setOtp('');
      setView('verify-register');
      setAlert({ type: 'error', msg: res.message });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal login. Periksa kembali akun Anda.' });
    }
  }

  async function handleRegisterRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'registerRequestOtp', name, email, password, role });
    if (res.ok) {
      setOtp('');
      setView('verify-register');
      setAlert({
        type: 'success',
        msg: res.message,
        otpCode: res.otpPreview,
      });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal memproses pendaftaran.' });
    }
  }

  async function handleResendRegisterOtp() {
    const res = await callAuth({ action: 'resendRegisterOtp', email });
    if (res.ok) {
      setAlert({
        type: 'success',
        msg: res.message,
        otpCode: res.otpPreview,
      });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal mengirim ulang OTP.' });
    }
  }

  async function handleVerifyRegisterOtp(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'verifyRegisterOtp', email, otp });
    if (res.ok) {
      setView('login');
      setOtp('');
      setPassword('');
      setAlert({ type: 'success', msg: res.message });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Kode OTP tidak valid.' });
    }
  }

  async function handleRequestResetOtp(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'requestOtp', email });
    if (res.ok) {
      setOtp('');
      setView('reset');
      setAlert({
        type: 'success',
        msg: res.message,
        otpCode: res.otpPreview,
      });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal mengirim OTP.' });
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'resetPassword', email, otp, newPassword });
    if (res.ok) {
      setView('login');
      setOtp('');
      setPassword('');
      setNewPassword('');
      setAlert({ type: 'success', msg: res.message });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal mengatur ulang kata sandi.' });
    }
  }

  const isAuthTab = view === 'login' || view === 'register';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f6f9] text-slate-800 border-t-[3px] border-t-[#e5a11c]">
      {/* LEFT PANEL: Identitas Institusional Khas SIMKAS — KPU Kabupaten Sukabumi */}
      <aside
        className="hidden lg:flex lg:w-[50%] xl:w-[52%] bg-[#081c38] text-white flex-col justify-between p-10 xl:p-14 relative overflow-hidden"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      >
        {/* Top Institutional Lockup */}
        <div className="flex items-center space-x-3.5 relative z-10">
          <div className="w-11 h-11 rounded-lg bg-white p-2 shadow-sm flex items-center justify-center shrink-0">
            <SimkasLogo className="w-full h-full" idSuffix="login-side" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-wider text-white">SIMKAS</span>
              <span className="px-2 py-0.5 rounded bg-[#e5a11c]/20 border border-[#e5a11c]/40 text-[10px] font-bold text-[#f0b429] tracking-wide">
                SATKER 657012
              </span>
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              Komisi Pemilihan Umum Kabupaten Sukabumi
            </div>
          </div>
        </div>

        {/* Centerpiece Copy & 4-Module Ledger Grid */}
        <div className="space-y-7 my-auto py-8 relative z-10 max-w-xl">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#f0b429]">
              <span className="w-6 h-[2px] bg-[#e5a11c]" />
              <span>Portal Pengelolaan Keuangan Satker</span>
            </div>
            <h1 className="text-3xl xl:text-[34px] font-bold tracking-tight text-white leading-[1.2]">
              Sistem Informasi Manajemen Kas Terpadu
            </h1>
            <p className="text-[13px] xl:text-sm text-slate-300 leading-relaxed">
              Kelola pagu anggaran DIPA/POK, belanja APBN (GUP/LS/TUP), dana hibah (SP2HL), pembukuan BKU, dan pelaporan keuangan satker dalam satu ruang kerja yang tertib dan teraudit.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {SIMKAS_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-xl bg-[#0d274c]/85 border border-white/10 space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#e5a11c]/15 border border-[#e5a11c]/30 text-[#f0b429] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-white">{item.title}</div>
                  <p className="text-[11px] text-slate-300/90 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Institutional Compliance Bar */}
        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 relative z-10">
          <span>Standar BAS PMK • Program 076.01.WA &amp; 076.01.CQ</span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-[#f0b429]" />
            <span>Audit Trail, OTP &amp; Auto-Logout 30d</span>
          </span>
        </div>
      </aside>

      {/* RIGHT PANEL: Ruang Autentikasi Bersih & Fokus */}
      <main className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-10">
        {/* Mobile Header Lockup */}
        <div className="lg:hidden flex items-center justify-center space-x-3 pt-2 pb-4">
          <div className="w-10 h-10 rounded-lg bg-white p-1.5 border border-slate-200 shadow-sm flex items-center justify-center shrink-0">
            <SimkasLogo className="w-full h-full" idSuffix="login-mobile" />
          </div>
          <div className="leading-tight">
            <div className="text-base font-extrabold tracking-wider text-[#0b2447]">SIMKAS</div>
            <div className="text-[11px] text-slate-500">KPU Kabupaten Sukabumi • Satker 657012</div>
          </div>
        </div>

        {/* Centered Auth Card */}
        <div className="w-full max-w-[430px] mx-auto my-auto">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="h-1 w-full bg-[#0b2447]" />

            <div className="p-6 sm:p-8 space-y-5">
              {/* Top Mode Switcher (Masuk vs Daftar Akun) */}
              {isAuthTab ? (
                <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setAlert(null);
                      setView('login');
                    }}
                    className={`py-2 rounded-lg transition ${
                      view === 'login'
                        ? 'bg-white text-[#0b2447] shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAlert(null);
                      setView('register');
                    }}
                    className={`py-2 rounded-lg transition ${
                      view === 'register'
                        ? 'bg-white text-[#0b2447] shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Buat Akun (OTP)
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAlert(null);
                    setView('login');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0b2447] transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Halaman Masuk</span>
                </button>
              )}

              {/* Heading per View */}
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#0b2447] tracking-tight">
                  {view === 'login' && 'Masuk ke Akun SIMKAS'}
                  {view === 'register' && 'Pendaftaran Akun Baru'}
                  {view === 'verify-register' && 'Verifikasi OTP Pendaftaran'}
                  {view === 'forgot' && 'Atur Ulang Kata Sandi'}
                  {view === 'reset' && 'Verifikasi OTP & Sandi Baru'}
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {view === 'login' && 'Masukkan email pengguna, kata sandi, dan pilih tahun anggaran kerja.'}
                  {view === 'register' && 'Isi identitas akun Anda. Sistem akan mengirim kode OTP 6 digit untuk mengaktifkan akun.'}
                  {view === 'verify-register' && `Masukkan kode OTP 6 digit yang dikirim untuk akun ${email}.`}
                  {view === 'forgot' && 'Masukkan alamat email terdaftar untuk menerima kode OTP pengaturan ulang sandi.'}
                  {view === 'reset' && `Masukkan kode OTP untuk ${email} beserta kata sandi baru Anda.`}
                </p>
              </div>

              {/* Alert Box (dengan tombol isi OTP cepat jika mode simulasi internal) */}
              {alert && (
                <div
                  className={`p-3.5 rounded-xl text-xs border space-y-2 ${
                    alert.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : alert.type === 'warning'
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="font-medium leading-relaxed flex items-start gap-2">
                    {alert.type === 'warning' && <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />}
                    <span>{alert.msg}</span>
                  </div>
                  {alert.otpCode && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-200/80">
                      <span className="text-[11px] text-emerald-800">
                        Kode OTP: <strong className="font-mono text-sm tracking-widest">{alert.otpCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtp(alert.otpCode || '')}
                        className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold transition"
                      >
                        Isi Otomatis
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* VIEW 1: LOGIN */}
              {view === 'login' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Pengguna
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@kpu.sukabumi.go.id"
                        className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-300 text-slate-800 placeholder:text-slate-400 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                        Kata Sandi
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAlert(null);
                          setView('forgot');
                        }}
                        className="text-[11px] font-semibold text-[#0d4a94] hover:underline"
                      >
                        Lupa kata sandi?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="w-full h-10 pl-9 pr-9 bg-slate-50 border border-slate-300 text-slate-800 placeholder:text-slate-400 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-year" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tahun Anggaran
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="login-year"
                        value={fiscalYear}
                        onChange={(e) => setFiscalYear(e.target.value)}
                        className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94] cursor-pointer"
                      >
                        <option value="2027">Tahun Anggaran 2027</option>
                        <option value="2026">Tahun Anggaran 2026</option>
                        <option value="2025">Tahun Anggaran 2025</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 rounded-lg bg-[#0b2447] hover:bg-[#123568] active:bg-[#081a35] disabled:opacity-60 text-white font-semibold text-xs tracking-wide transition shadow-sm"
                  >
                    {loading ? 'Memverifikasi...' : 'Masuk ke SIMKAS'}
                  </button>
                </form>
              )}

              {/* VIEW 2: REGISTER STEP 1 (KIRIM OTP) */}
              {view === 'register' && (
                <form onSubmit={handleRegisterRequestOtp} className="space-y-4">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nama Lengkap &amp; Gelar
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Budi Santoso, S.E."
                        className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Aktif (Untuk Kode OTP)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@gmail.com"
                        className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Role / Jabatan Akses
                    </label>
                    <div className="relative">
                      <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="reg-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94] cursor-pointer"
                      >
                        <option value="Operator">Operator — Input Draft &amp; Upload Berkas</option>
                        <option value="Bendahara">Bendahara — Pengelolaan Kas, GU &amp; SP2HL</option>
                        <option value="Verifikator">Verifikator — Pemeriksaan &amp; Verifikasi Bukti</option>
                        <option value="Pimpinan">Pimpinan — Monitoring Dashboard &amp; Laporan</option>
                        <option value="Administrator">Administrator — Akses Penuh Sistem</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full h-10 pl-9 pr-9 bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 rounded-lg bg-[#0b2447] hover:bg-[#123568] disabled:opacity-60 text-white font-semibold text-xs transition inline-flex items-center justify-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{loading ? 'Mengirim Kode OTP...' : 'Lanjut & Kirim Kode OTP'}</span>
                  </button>
                </form>
              )}

              {/* VIEW 3: REGISTER STEP 2 (VERIFIKASI OTP 6 DIGIT) */}
              {view === 'verify-register' && (
                <form onSubmit={handleVerifyRegisterOtp} className="space-y-4">
                  <div>
                    <label htmlFor="verify-otp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kode OTP 6 Digit
                    </label>
                    <input
                      id="verify-otp"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full h-12 px-4 bg-slate-50 border border-slate-300 text-[#0b2447] rounded-lg text-lg font-mono font-bold tracking-[0.4em] text-center focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otp.length < 6}
                    className="w-full h-10 rounded-lg bg-[#0e7457] hover:bg-[#0a5c45] disabled:opacity-60 text-white font-semibold text-xs transition inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{loading ? 'Memverifikasi...' : 'Verifikasi & Aktifkan Akun'}</span>
                  </button>

                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleResendRegisterOtp}
                      className="text-[#0d4a94] hover:underline font-semibold inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Kirim Ulang OTP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAlert(null);
                        setView('register');
                      }}
                      className="text-slate-500 hover:text-slate-800 hover:underline"
                    >
                      Ubah Data Pendaftaran
                    </button>
                  </div>
                </form>
              )}

              {/* VIEW 4: FORGOT PASSWORD */}
              {view === 'forgot' && (
                <form onSubmit={handleRequestResetOtp} className="space-y-4">
                  <div>
                    <label htmlFor="forgot-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Terdaftar
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="forgot-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@kpu.sukabumi.go.id"
                        className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 rounded-lg bg-[#0b2447] hover:bg-[#123568] disabled:opacity-60 text-white font-semibold text-xs transition"
                  >
                    {loading ? 'Mengirim Kode OTP...' : 'Kirim Kode OTP'}
                  </button>
                </form>
              )}

              {/* VIEW 5: RESET PASSWORD */}
              {view === 'reset' && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label htmlFor="reset-otp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kode OTP 6 Digit
                    </label>
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full h-11 px-4 bg-slate-50 border border-slate-300 text-[#0b2447] rounded-lg text-base font-mono font-bold tracking-[0.35em] text-center focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-pass" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reset-pass"
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25 focus:border-[#0d4a94]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 rounded-lg bg-[#0b2447] hover:bg-[#123568] disabled:opacity-60 text-white font-semibold text-xs transition"
                  >
                    {loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
                  </button>
                </form>
              )}

              {/* Subtle Inline Security Note */}
              <div className="pt-4 border-t border-slate-100 flex items-start gap-2.5 text-[11px] text-slate-500 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#0d4a94] shrink-0 mt-0.5" />
                <span>
                  Jaga kerahasiaan akun Anda. Seluruh aktivitas pengelolaan DIPA, GUP, Hibah, dan pembukuan tercatat otomatis pada Audit Trail SIMKAS.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quiet Footer */}
        <footer className="pt-4 text-center text-[11px] text-slate-400">
          &copy; SIMKAS — Komisi Pemilihan Umum Kabupaten Sukabumi
        </footer>
      </main>
    </div>
  );
}
