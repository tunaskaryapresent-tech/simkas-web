'use client';

import { useState } from 'react';
import { Eye, EyeOff, Info } from 'lucide-react';
import { SimkasLogo } from './SimkasLogo';
import type { SessionUser } from '@/lib/types';

interface Props {
  onSuccess: (user: SessionUser, message: string, fiscalYear?: string) => void;
}

const LEFT_MODULES = [
  'Anggaran DIPA & RKB',
  'Transaksi Kas & BKU',
  'Ganti Uang (GUP)',
  'Dana Hibah (SP2HL)',
];

const RIGHT_MODULES = [
  'Program WA & CQ',
  'Rekening & Mutasi',
  'Pembukuan & Pajak',
  'Pelaporan & Audit',
];

export function AuthOverlay({ onSuccess }: Props) {
  const [view, setView] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fiscalYear, setFiscalYear] = useState('2027');
  const [name, setName] = useState('');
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
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal login. Periksa kembali akun Anda.' });
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'register', name, email, password });
    if (res.ok) {
      setView('login');
      setPassword('');
      setAlert({ type: 'success', msg: res.message });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal mendaftar.' });
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'requestOtp', email });
    if (res.ok) {
      setView('reset');
      setAlert({ type: 'success', msg: res.message });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal mengirim OTP.' });
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'resetPassword', email, otp, newPassword });
    if (res.ok) {
      setView('login');
      setPassword('');
      setAlert({ type: 'success', msg: res.message });
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal mengatur ulang kata sandi.' });
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col">
      {/* Top-Left Institutional Mark (clean flat white header) */}
      <header className="w-full px-5 sm:px-8 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <SimkasLogo className="w-8 h-8 shrink-0" idSuffix="hdr" />
          <div className="h-6 w-px bg-slate-200" />
          <div className="leading-tight">
            <div className="text-[11px] font-bold tracking-wide text-[#0f294a] uppercase">
              KPU Kabupaten Sukabumi
            </div>
            <div className="text-[10px] text-slate-500">
              Satuan Kerja 659021 • Pengelolaan Keuangan
            </div>
          </div>
        </div>
      </header>

      {/* Main Two-Column Portal Layout */}
      <main className="flex-grow w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-6 lg:py-4 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* LEFT: Flat Vector Architectural Pillar & Module Callouts (Desktop) */}
        <div className="hidden lg:flex lg:col-span-6 items-center justify-center">
          <div className="flex items-center justify-center w-full max-w-[540px]">
            {/* Left Callouts */}
            <div className="flex flex-col justify-between h-[360px] pr-2.5 text-right w-[160px] shrink-0">
              {LEFT_MODULES.map((label) => (
                <div key={label} className="flex items-center justify-end gap-2">
                  <span className="text-[12px] text-slate-500 font-normal leading-tight">{label}</span>
                  <span className="w-6 border-t border-dashed border-slate-300 shrink-0" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                </div>
              ))}
            </div>

            {/* Central Flat Vector Illustration Pillar */}
            <div className="w-[186px] shrink-0">
              <svg
                viewBox="0 0 210 470"
                className="w-full h-auto"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                {/* Flat cloud silhouette behind base */}
                <path
                  d="M4 446C4 434 14 425 27 425C31 413 43 404 58 404C70 404 80 410 86 418C94 408 106 402 120 402C136 402 150 412 155 426C161 423 167 422 174 422C191 422 206 435 206 452H4V446Z"
                  fill="#EBF5FF"
                />

                {/* Top angled geometric cut */}
                <path d="M44 68L172 10V62L44 114V68Z" fill="#93C5FD" />
                <path d="M150 20L172 10V62L150 72V20Z" fill="#60A5FA" />

                {/* Main deep navy-cobalt pillar body */}
                <path
                  d="M32 90C32 76 41 64 54 59L172 10V394C172 409 162 422 148 428L32 460V90Z"
                  fill="#0B4796"
                />
                {/* Left dark spine edge for architectural thickness */}
                <path
                  d="M32 90C32 76 41 64 54 59L64 55V451L32 460V90Z"
                  fill="#072B5E"
                />

                {/* Top panel: DIPA / RKB Checklist */}
                <rect x="70" y="76" width="92" height="72" rx="6" fill="#07316B" />
                <rect x="78" y="86" width="38" height="4.5" rx="2" fill="#93C5FD" />
                <circle cx="82" cy="101" r="3" fill="#E5A11C" />
                <rect x="90" y="99" width="60" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.85" />
                <circle cx="82" cy="113" r="3" fill="#38BDF8" />
                <rect x="90" y="111" width="52" height="4" rx="2" fill="#BFDBFE" />
                <circle cx="82" cy="125" r="3" fill="#38BDF8" />
                <rect x="90" y="123" width="56" height="4" rx="2" fill="#BFDBFE" />
                <circle cx="82" cy="137" r="3" fill="#E5A11C" />
                <rect x="90" y="135" width="44" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.85" />

                {/* Middle panel: Rp Seal & Bar Realisasi */}
                <rect x="48" y="164" width="114" height="86" rx="6" fill="#1260BE" />
                <circle cx="78" cy="196" r="18" fill="#FFFFFF" />
                <circle cx="78" cy="196" r="14" stroke="#0B4796" strokeWidth="1.5" />
                <text
                  x="78"
                  y="201"
                  textAnchor="middle"
                  fill="#0B4796"
                  fontSize="12"
                  fontWeight="800"
                  fontFamily="Inter, sans-serif"
                >
                  Rp
                </text>
                <rect x="106" y="182" width="10" height="28" rx="2" fill="#93C5FD" />
                <rect x="121" y="174" width="10" height="36" rx="2" fill="#E5A11C" />
                <rect x="136" y="186" width="10" height="24" rx="2" fill="#FFFFFF" />
                <rect x="60" y="226" width="90" height="5" rx="2.5" fill="#08326B" />
                <rect x="60" y="226" width="62" height="5" rx="2.5" fill="#60A5FA" />
                <rect x="60" y="236" width="90" height="4" rx="2" fill="#08326B" />
                <rect x="60" y="236" width="40" height="4" rx="2" fill="#E5A11C" />

                {/* Subtle single clean vector flow line */}
                <path
                  d="M164 42C120 120 170 190 112 248C60 296 148 338 106 404"
                  stroke="#FFFFFF"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />

                {/* Bottom panel: Mini Portal Card */}
                <rect x="52" y="268" width="106" height="126" rx="8" fill="#FFFFFF" />
                <rect x="52" y="268" width="106" height="24" rx="8" fill="#072B5E" />
                <rect x="52" y="282" width="106" height="10" fill="#072B5E" />
                <circle cx="105" cy="308" r="13" fill="#EBF5FF" stroke="#0D54A6" strokeWidth="1.6" />
                <circle cx="105" cy="305" r="4" fill="#0D54A6" />
                <path d="M98 315C100 311.5 110 311.5 112 315" stroke="#0D54A6" strokeWidth="1.6" strokeLinecap="round" />
                <rect x="66" y="330" width="78" height="12" rx="2.5" fill="#F1F5F9" stroke="#CBD5E1" />
                <rect x="66" y="347" width="78" height="12" rx="2.5" fill="#F1F5F9" stroke="#CBD5E1" />
                <rect x="66" y="366" width="78" height="16" rx="3" fill="#49A3F7" />
                <rect x="91" y="372.5" width="28" height="3" rx="1.5" fill="#FFFFFF" />

                {/* Front flat cloud accent */}
                <path
                  d="M22 458C22 448 31 440 42 440C48 431 59 425 71 425C86 425 99 434 103 446C108 442 114 440 121 440C134 440 144 449 146 460H22V458Z"
                  fill="#F4F9FF"
                />
              </svg>
            </div>

            {/* Right Callouts */}
            <div className="flex flex-col justify-between h-[360px] pl-2.5 text-left w-[160px] shrink-0">
              {RIGHT_MODULES.map((label) => (
                <div key={label} className="flex items-center justify-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                  <span className="w-6 border-t border-dashed border-slate-300 shrink-0" />
                  <span className="text-[12px] text-slate-500 font-normal leading-tight">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT: Brand Wordmark + Solid Corporate Blue Form + Flat Action Button + INFO PENTING */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center w-full">
          <div className="w-full max-w-[360px] space-y-3">
            {/* Crisp Corporate Brand Wordmark (like SAKTI header lockup, tailored to SIMKAS) */}
            <div className="flex items-center justify-center space-x-3 pb-3">
              <SimkasLogo className="w-10 h-10 shrink-0" idSuffix="wordmark" />
              <span className="text-[28px] font-bold tracking-tight text-[#1e3a5f] leading-none">
                simkas
              </span>
              <div className="h-6 w-px bg-slate-300" />
              <div className="text-left leading-tight">
                <div className="text-[11px] font-bold tracking-wider text-[#7a4b1e] uppercase">
                  KPU SUKABUMI
                </div>
                <div className="text-[10px] text-slate-500">Manajemen Kas</div>
              </div>
            </div>

            {alert && (
              <div
                className={`p-3 rounded-[4px] text-xs font-medium border ${
                  alert.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {alert.msg}
              </div>
            )}

            {/* LOGIN VIEW */}
            {view === 'login' && (
              <form onSubmit={handleLogin} className="space-y-3">
                {/* Solid Corporate Blue Form Box */}
                <div className="bg-[#0d54a6] rounded-[4px] p-5 space-y-3">
                  <div>
                    <label htmlFor="login-email" className="sr-only">
                      Nama Pengguna / Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Pengguna"
                      className="w-full h-10 px-3 bg-white text-slate-800 placeholder:text-slate-400 rounded-[3px] text-[13px] focus:outline-none focus:ring-2 focus:ring-sky-300"
                    />
                  </div>

                  <div className="relative">
                    <label htmlFor="login-password" className="sr-only">
                      Kata Sandi
                    </label>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kata Sandi"
                      className="w-full h-10 pl-3 pr-9 bg-white text-slate-800 placeholder:text-slate-400 rounded-[3px] text-[13px] focus:outline-none focus:ring-2 focus:ring-sky-300"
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

                  <div>
                    <label htmlFor="login-year" className="sr-only">
                      Tahun Anggaran
                    </label>
                    <select
                      id="login-year"
                      value={fiscalYear}
                      onChange={(e) => setFiscalYear(e.target.value)}
                      className="w-full h-10 px-3 bg-white text-slate-700 rounded-[3px] text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-sky-300 cursor-pointer"
                    >
                      <option value="2027">2027</option>
                      <option value="2026">2026</option>
                      <option value="2025">2025</option>
                    </select>
                  </div>

                  <div className="pt-0.5 flex items-center justify-between text-[11px] text-sky-100">
                    <button
                      type="button"
                      onClick={() => {
                        setAlert(null);
                        setView('forgot');
                      }}
                      className="hover:underline"
                    >
                      Lupa Kata Sandi / OTP?
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAlert(null);
                        setView('register');
                      }}
                      className="hover:underline font-medium"
                    >
                      Daftar Akun
                    </button>
                  </div>
                </div>

                {/* Detached Flat Sky-Blue Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 rounded-[4px] bg-[#58a8f8] hover:bg-[#3f98f2] active:bg-[#2c88e6] disabled:opacity-60 text-white font-semibold text-[13px] transition"
                >
                  {loading ? 'Memproses...' : 'Masuk'}
                </button>
              </form>
            )}

            {/* REGISTER VIEW */}
            {view === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="bg-[#0d54a6] rounded-[4px] p-5 space-y-3">
                  <div className="text-xs font-semibold text-white">Pendaftaran Pengguna Baru</div>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama Lengkap & Gelar"
                    className="w-full h-10 px-3 bg-white text-slate-800 rounded-[3px] text-[13px]"
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Pengguna"
                    className="w-full h-10 px-3 bg-white text-slate-800 rounded-[3px] text-[13px]"
                  />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kata Sandi Baru (min. 6 karakter)"
                    className="w-full h-10 px-3 bg-white text-slate-800 rounded-[3px] text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAlert(null);
                      setView('login');
                    }}
                    className="h-10 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-[4px] transition"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="h-10 bg-[#58a8f8] hover:bg-[#3f98f2] text-white font-semibold text-xs rounded-[4px] transition"
                  >
                    {loading ? 'Mendaftarkan...' : 'Daftar'}
                  </button>
                </div>
              </form>
            )}

            {/* FORGOT OTP VIEW */}
            {view === 'forgot' && (
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <div className="bg-[#0d54a6] rounded-[4px] p-5 space-y-3">
                  <div className="text-xs font-semibold text-white">Atur Ulang Kata Sandi (OTP)</div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Terdaftar"
                    className="w-full h-10 px-3 bg-white text-slate-800 rounded-[3px] text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAlert(null);
                      setView('login');
                    }}
                    className="h-10 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-[4px] transition"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="h-10 bg-[#58a8f8] hover:bg-[#3f98f2] text-white font-semibold text-xs rounded-[4px] transition"
                  >
                    {loading ? 'Mengirim...' : 'Kirim Kode OTP'}
                  </button>
                </div>
              </form>
            )}

            {/* RESET PASSWORD VIEW */}
            {view === 'reset' && (
              <form onSubmit={handleReset} className="space-y-3">
                <div className="bg-[#0d54a6] rounded-[4px] p-5 space-y-3">
                  <div className="text-xs font-semibold text-white">Verifikasi OTP &amp; Sandi Baru</div>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Kode OTP 6 Digit"
                    className="w-full h-10 px-3 bg-white text-slate-800 rounded-[3px] text-[13px] font-mono tracking-widest text-center"
                  />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Kata Sandi Baru"
                    className="w-full h-10 px-3 bg-white text-slate-800 rounded-[3px] text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAlert(null);
                      setView('forgot');
                    }}
                    className="h-10 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-[4px] transition"
                  >
                    Kirim Ulang
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="h-10 bg-[#58a8f8] hover:bg-[#3f98f2] text-white font-semibold text-xs rounded-[4px] transition"
                  >
                    {loading ? 'Menyimpan...' : 'Simpan Sandi'}
                  </button>
                </div>
              </form>
            )}

            {/* Flat Pale-Blue INFO PENTING Box */}
            <div className="bg-[#d7ecfb] rounded-[4px] p-4 text-[11px] leading-[1.6] text-slate-600 space-y-2.5">
              <div className="flex items-center space-x-1.5 font-bold text-slate-700">
                <span className="underline underline-offset-2">INFO PENTING</span>
                <Info className="w-3.5 h-3.5 text-slate-700" />
              </div>
              <p>
                Lindungi akun Anda dengan tidak memberikan email pengguna dan kata sandi Anda kepada siapapun.
              </p>
              <p>
                Segala risiko akibat penyalahgunaan akun menjadi tanggung jawab pengguna sepenuhnya.
              </p>
              <p>
                Seluruh aktivitas pencatatan BKU, pengelolaan pagu DIPA, GUP, dan SP2HL tercatat secara otomatis pada sistem Audit Trail SIMKAS.
              </p>
              <p>
                Seluruh fitur dan layanan SIMKAS KPU Kabupaten Sukabumi dikelola secara internal tanpa biaya apapun.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Institutional Bottom Footer */}
      <footer className="w-full px-5 sm:px-8 py-3 flex flex-col sm:flex-row items-center justify-between gap-1 text-[11px] text-slate-400">
        <div>&copy; SIMKAS — KPU Kabupaten Sukabumi</div>
        <div>
          <span className="text-[#1971c2]">Kebijakan Privasi</span>
          <span className="mx-1.5 text-slate-300">|</span>
          <span>Standar Pengelolaan Kas PMK (WA &amp; CQ)</span>
        </div>
      </footer>
    </div>
  );
}
