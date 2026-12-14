'use client';

import { useState } from 'react';
import { SimkasLogo } from './SimkasLogo';
import type { SessionUser } from '@/lib/types';

interface Props {
  onSuccess: (user: SessionUser, message: string) => void;
}

export function AuthOverlay({ onSuccess }: Props) {
  const [view, setView] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [email, setEmail] = useState('admin@kpu.sukabumi.go.id');
  const [password, setPassword] = useState('');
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
      return { ok: false, message: 'Gagal terhubung ke server: ' + (err instanceof Error ? err.message : String(err)) };
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const res = await callAuth({ action: 'login', email, password });
    if (res.ok && res.user) {
      onSuccess(res.user, res.message);
    } else {
      setAlert({ type: 'error', msg: res.message || 'Gagal login.' });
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
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-[#071426] via-[#0f294a] to-[#1e3a8a] flex items-center justify-center p-4 overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="relative bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-white/40 border-t-4 border-t-amber-400 p-8 space-y-6">
        <div className="text-center space-y-2.5">
          <div className="w-16 h-16 bg-gradient-to-br from-[#091c36] via-[#0f294a] to-[#1e40af] rounded-2xl mx-auto flex items-center justify-center shadow-lg shadow-blue-950/30 border border-amber-400/40">
            <SimkasLogo className="w-9 h-9" idSuffix="auth" />
          </div>
          <h2 className="text-xl font-extrabold tracking-wide text-[#0f294a]">SIMKAS</h2>
          <p className="text-xs font-medium text-slate-500">
            Sistem Informasi Manajemen Kas — KPU Kabupaten Sukabumi
          </p>
        </div>

        {alert && (
          <div
            className={`p-3 rounded-xl text-xs font-medium border ${
              alert.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {alert.msg}
          </div>
        )}

        {view === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@kpu.sukabumi.go.id"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kata Sandi <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => { setAlert(null); setView('forgot'); }}
                className="text-blue-600 hover:underline font-medium"
              >
                Lupa Kata Sandi / OTP?
              </button>
              <button
                type="button"
                onClick={() => { setAlert(null); setView('register'); }}
                className="text-emerald-700 hover:underline font-semibold"
              >
                Daftar Akun Baru?
              </button>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold text-xs rounded-xl shadow-md transition"
            >
              {loading ? 'Memproses...' : 'Masuk ke Aplikasi'}
            </button>
            <p className="text-[11px] text-center text-slate-400">
              Default awal: <code className="font-mono text-slate-600">admin@kpu.sukabumi.go.id</code> / <code className="font-mono text-slate-600">admin123</code>
            </p>
          </form>
        )}

        {view === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="text-xs text-slate-600 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
              Daftarkan akun baru untuk mengakses sistem GUP dan Realisasi Anggaran KPU Sukabumi.
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama Lengkap & Gelar"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@gmail.com"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi Baru *</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => { setAlert(null); setView('login'); }}
                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-1/2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-md"
              >
                {loading ? 'Mendaftarkan...' : 'Daftar Sekarang'}
              </button>
            </div>
          </form>
        )}

        {view === 'forgot' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="text-xs text-slate-600 bg-blue-50 p-3 rounded-xl border border-blue-200">
              Masukkan email terdaftar. Sistem akan membuat kode OTP 6 digit untuk pengaturan kata sandi baru.
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => { setAlert(null); setView('login'); }}
                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-1/2 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-semibold text-xs rounded-xl shadow-md"
              >
                {loading ? 'Mengirim...' : 'Kirim Kode OTP'}
              </button>
            </div>
          </form>
        )}

        {view === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode OTP 6 Digit *</label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold tracking-widest text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi Baru *</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => { setAlert(null); setView('forgot'); }}
                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
              >
                Kirim Ulang
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-1/2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-md"
              >
                {loading ? 'Menyimpan...' : 'Atur Kata Sandi'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
