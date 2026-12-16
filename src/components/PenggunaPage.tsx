'use client';

import { useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import type { AppDataPayload, SessionUser, UserItem } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  currentUser: SessionUser;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function PenggunaPage({ appData, currentUser, onRefresh, showBanner }: Props) {
  const [sub, setSub] = useState<'daftar' | 'akses' | 'login' | 'audit'>('daftar');
  const [modalUser, setModalUser] = useState<(Partial<UserItem> & { password?: string }) | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const isAdmin = currentUser.role === 'Administrator';

  async function deleteUser(u: UserItem) {
    if (!confirm(`Yakin ingin menghapus akun "${u.name}" (${u.email}) secara permanen?`)) return;
    setDeletingId(u.id);
    try {
      const res = await fetch(`/api/users?id=${u.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.ok) {
        showBanner('success', 'Akun Dihapus', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Ditolak', json.message || 'Gagal menghapus akun.');
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function submitUser(e: React.FormEvent) {
    e.preventDefault();
    if (!modalUser) return;
    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modalUser),
      });
      const json = await res.json();
      if (json.ok) {
        setModalUser(null);
        showBanner('success', 'Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Gagal', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page-section space-y-4">
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Manajemen Pengguna &amp; Keamanan</h2>
          <p className="text-xs text-slate-500">Pengaturan pengguna, matriks hak akses, riwayat login, dan audit trail aktivitas.</p>
        </div>
        <button
          onClick={() => setModalUser({ name: '', email: '', role: 'Operator', status: 'Aktif', password: '' })}
          className="bg-[#0b2447] hover:bg-[#123568] text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center space-x-1.5 transition"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      <div className="flex overflow-x-auto no-scrollbar gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
        {([['daftar', 'Daftar Pengguna'], ['akses', 'Hak Akses'], ['login', 'Riwayat Login'], ['audit', 'Audit Aktivitas']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setSub(k)} className={`simkas-subtab-btn shrink-0 px-3 py-2 ${sub === k ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs overflow-x-auto">
        {sub === 'daftar' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">Nama</th><th className="py-2 px-3">Email</th><th className="py-2 px-3">Role</th><th className="py-2 px-3">Status</th><th className="py-2 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {appData.users.map((u) => {
                const isSelf =
                  u.id === currentUser.id || u.email.toLowerCase() === currentUser.email.toLowerCase();
                return (
                  <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-semibold text-[#0b2447]">
                      {u.name}
                      {isSelf && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                          Anda
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">{u.email}</td>
                    <td className="py-2.5 px-3 font-semibold">{u.role}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${u.status === 'Aktif' ? 'bg-emerald-100 text-emerald-800' : u.status === 'Menunggu OTP' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-3">
                      <button onClick={() => setModalUser({ ...u, password: '' })} className="text-[#0d4a94] hover:underline font-semibold">
                        Edit / Hak Akses
                      </button>
                      {isAdmin && !isSelf && (
                        <button
                          disabled={deletingId === u.id}
                          onClick={() => deleteUser(u)}
                          className="text-rose-600 hover:underline font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          title="Hapus akun pengguna"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{deletingId === u.id ? 'Menghapus...' : 'Hapus'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {sub === 'akses' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              ['Administrator', 'Akses penuh: Master Data, DIPA, Belanja, Verifikasi, Tutup Periode, dan Manajemen Pengguna.'],
              ['Bendahara', 'Input belanja APBN & Hibah, kelola siklus GU & SP2HL, verifikasi, pembukuan, dan laporan.'],
              ['Verifikator', 'Memverifikasi & mengoreksi transaksi keuangan, memantau laporan & audit log.'],
              ['Operator', 'Input draft belanja, upload dokumen bukti, melihat dashboard & laporan.'],
              ['Pimpinan', 'Akses baca (read-only) untuk Dashboard, Monitoring Pagu, dan Laporan Keuangan.'],
            ].map(([role, desc]) => (
              <div key={role} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                <div className="font-bold text-[#0b2447]">{role}</div>
                <p className="text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        )}

        {sub === 'login' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">Waktu</th><th className="py-2 px-3">Email</th><th className="py-2 px-3">Nama</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {appData.loginHistory.map((l, i) => (
                <tr key={i} className="border-b border-slate-100 hover:bg-slate-50/80">
                  <td className="py-2 px-3 font-mono text-[11px] tabular-nums">{l.timestamp.replace('T', ' ').slice(0, 19)}</td>
                  <td className="py-2 px-3">{l.email}</td>
                  <td className="py-2 px-3">{l.name}</td>
                  <td className="py-2 px-3 font-semibold">{l.status}</td>
                  <td className="py-2 px-3">{l.keterangan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {sub === 'audit' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">Waktu</th><th className="py-2 px-3">Pengguna</th><th className="py-2 px-3">Modul</th><th className="py-2 px-3">Aktivitas</th><th className="py-2 px-3">Detail</th>
              </tr>
            </thead>
            <tbody>
              {appData.auditLogs.map((a, i) => (
                <tr key={i} className="border-b border-slate-100 hover:bg-slate-50/80">
                  <td className="py-2 px-3 font-mono text-[11px] tabular-nums">{a.timestamp.replace('T', ' ').slice(0, 19)}</td>
                  <td className="py-2 px-3">{a.userEmail}</td>
                  <td className="py-2 px-3 font-semibold">{a.modul}</td>
                  <td className="py-2 px-3">{a.aktivitas}</td>
                  <td className="py-2 px-3 text-slate-600">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="bg-[#0b2447] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm">Formulir Pengguna &amp; Hak Akses</h3>
              <button onClick={() => setModalUser(null)} className="p-1 rounded hover:bg-white/10"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submitUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                <input required value={modalUser.name || ''} onChange={(e) => setModalUser({ ...modalUser, name: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email *</label>
                <input type="email" required value={modalUser.email || ''} onChange={(e) => setModalUser({ ...modalUser, email: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role</label>
                  <select value={modalUser.role || 'Operator'} onChange={(e) => setModalUser({ ...modalUser, role: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold">
                    <option value="Administrator">Administrator</option>
                    <option value="Bendahara">Bendahara</option>
                    <option value="Verifikator">Verifikator</option>
                    <option value="Operator">Operator</option>
                    <option value="Pimpinan">Pimpinan</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select value={modalUser.status || 'Aktif'} onChange={(e) => setModalUser({ ...modalUser, status: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold">
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kata Sandi {modalUser.id ? '(Kosongkan jika tidak diubah)' : '*'}</label>
                <input type="password" required={!modalUser.id} value={modalUser.password || ''} onChange={(e) => setModalUser({ ...modalUser, password: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              </div>
              <div className="pt-3 border-t flex justify-end space-x-2">
                <button type="button" onClick={() => setModalUser(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium">Batal</button>
                <button disabled={saving} type="submit" className="px-5 py-2 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg transition">
                  {saving ? 'Menyimpan...' : 'Simpan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
