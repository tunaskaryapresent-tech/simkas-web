'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle,
  Database,
  FileBarChart,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { SimkasLogo } from './SimkasLogo';
import { AuthOverlay } from './AuthOverlay';
import { DashboardPage } from './DashboardPage';
import { MasterDataPage } from './MasterDataPage';
import { AnggaranPage } from './AnggaranPage';
import { TransaksiPage } from './TransaksiPage';
import { GuPage } from './GuPage';
import { HibahPage } from './HibahPage';
import { RekeningPage } from './RekeningPage';
import { PembukuanLaporanPage } from './PembukuanLaporanPage';
import { PenggunaPage } from './PenggunaPage';
import type { AppDataPayload, DashboardStatsPayload, SessionUser } from '@/lib/types';

type PageKey =
  | 'dashboard'
  | 'master'
  | 'anggaran'
  | 'transaksi'
  | 'gu'
  | 'hibah'
  | 'rekening'
  | 'pembukuan'
  | 'laporan'
  | 'pengguna';

export function SimkasApp({ initialUser }: { initialUser: SessionUser | null }) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [page, setPage] = useState<PageKey>('dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeYear, setActiveYear] = useState('2027');
  const [period, setPeriod] = useState('all');
  const [autoOpenTxSumber, setAutoOpenTxSumber] = useState<'APBN' | 'HIBAH' | null>(null);
  const [loading, setLoading] = useState(false);
  const [appData, setAppData] = useState<AppDataPayload | null>(null);
  const [stats, setStats] = useState<DashboardStatsPayload | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'warning' | 'error'; title: string; msg: string } | null>(null);

  const showBanner = useCallback((type: 'success' | 'warning' | 'error', title: string, msg: string) => {
    setBanner({ type, title, msg });
    setTimeout(() => setBanner((prev) => (prev?.msg === msg ? null : prev)), 6000);
  }, []);

  const loadData = useCallback(async (yr?: string, per?: string) => {
    setLoading(true);
    try {
      const qYear = yr || activeYear;
      const qPeriod = per || period;
      const res = await fetch(`/api/app-data?year=${encodeURIComponent(qYear)}&period=${encodeURIComponent(qPeriod)}`);
      const json = await res.json();
      if (json.ok) {
        setAppData(json.data);
        setStats(json.stats);
      } else {
        showBanner('error', 'Gagal Memuat Data', json.message || 'Periksa koneksi PostgreSQL (DATABASE_URL).');
      }
    } catch (err) {
      showBanner('error', 'Kesalahan Jaringan', err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [activeYear, period, showBanner]);

  useEffect(() => {
    if (user) {
      loadData(activeYear, period);
    }
  }, [user, activeYear, period, loadData]);

  async function handleLogout() {
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    setUser(null);
  }

  const navGroups: { title: string; items: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] }[] = [
    {
      title: 'Utama',
      items: [
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'master', label: 'Master Data', icon: Database },
      ],
    },
    {
      title: 'Anggaran & Kas',
      items: [
        { key: 'anggaran', label: 'Manajemen Anggaran', icon: PieChart },
        { key: 'transaksi', label: 'Transaksi Kas', icon: ArrowLeftRight },
        { key: 'gu', label: 'Ganti Uang Persediaan', icon: Layers },
        { key: 'hibah', label: 'Penggunaan Dana Hibah', icon: HeartHandshake },
        { key: 'rekening', label: 'Manajemen Rekening', icon: Building2 },
      ],
    },
    {
      title: 'Pelaporan',
      items: [
        { key: 'pembukuan', label: 'Pembukuan', icon: BookOpen },
        { key: 'laporan', label: 'Laporan Keuangan', icon: FileBarChart },
      ],
    },
    {
      title: 'Sistem',
      items: [{ key: 'pengguna', label: 'Manajemen Pengguna', icon: Users }],
    },
  ];

  if (!user) {
    return (
      <AuthOverlay
        onSuccess={(u, msg) => {
          setUser(u);
          showBanner('success', 'Berhasil', msg);
        }}
      />
    );
  }

  const yearOptions = appData?.years.length ? appData.years.map((y) => y.tahun) : ['2027'];

  return (
    <div className="min-h-screen flex flex-col">
      {/* TOP HEADER */}
      <header className="bg-gradient-to-r from-[#07182e] via-[#0c264a] to-[#13386b] text-white shadow-lg shadow-slate-900/15 sticky top-0 z-30 border-t-[3px] border-t-amber-400 border-b border-white/10 no-print">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3.5">
            <button onClick={() => setMobileMenu(!mobileMenu)} className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-sky-100">
              <Menu className="w-5 h-5" />
            </button>
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-amber-300/35 flex items-center justify-center shrink-0">
              <SimkasLogo className="w-7 h-7" idSuffix="header" />
            </div>
            <div className="leading-tight">
              <h1 className="font-extrabold text-base sm:text-lg tracking-wider text-white">SIMKAS</h1>
              <p className="text-[11px] font-medium text-slate-300">{appData?.satker.name || 'KPU Kabupaten Sukabumi'}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 sm:space-x-3.5">
            <div className="flex items-center space-x-2 bg-white/10 px-3.5 py-1.5 rounded-xl border border-white/15">
              <Calendar className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-[11px] text-slate-300 font-medium hidden sm:inline">Tahun Anggaran</span>
              <select
                value={activeYear}
                onChange={(e) => setActiveYear(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y} className="text-slate-900">
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="hidden sm:flex items-center space-x-3 pl-3.5 border-l border-white/15">
              <div className="flex items-center space-x-2.5 bg-white/5 px-3 py-1.5 rounded-xl border border-white/10">
                <div className="w-7 h-7 rounded-lg bg-amber-400/15 border border-amber-300/30 text-amber-300 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-white leading-tight">{user.name}</div>
                  <div className="text-[10px] font-medium text-amber-300 leading-tight">{user.role}</div>
                </div>
              </div>
              <button onClick={handleLogout} title="Keluar" className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/85 text-slate-200 hover:text-white border border-white/15 transition">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* BODY SHELL */}
      <div className="flex-grow flex relative">
        {mobileMenu && (
          <div onClick={() => setMobileMenu(false)} className="no-print fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] z-10 lg:hidden" />
        )}
        <aside
          className={`no-print fixed lg:sticky top-0 lg:top-16 inset-y-0 left-0 z-20 w-[272px] shrink-0 lg:h-[calc(100vh-4rem)] bg-gradient-to-b from-[#0b203d] via-[#0f294a] to-[#13325c] text-slate-200 transform transition-transform duration-200 flex flex-col border-r border-sky-900/60 shadow-xl pt-16 lg:pt-0 ${
            mobileMenu ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="px-3 py-4 space-y-4 overflow-y-auto flex-grow text-xs">
            {navGroups.map((grp) => (
              <div key={grp.title} className="space-y-1">
                <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-sky-300/60">{grp.title}</div>
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = page === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => {
                        setPage(item.key);
                        setMobileMenu(false);
                      }}
                      className={`simkas-nav-btn gap-3 px-3 py-2.5 font-medium ${
                        active
                          ? 'simkas-nav-btn-active text-white shadow-sm'
                          : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="p-3 m-2.5 rounded-2xl bg-white/5 border border-sky-400/15 text-[11px] text-sky-200/80">
            <div className="font-medium">Versi 2.0 — 1 Satker Multi-TA</div>
            {loading && <div className="mt-1.5 text-sky-300 animate-pulse">Menyinkronkan...</div>}
          </div>
        </aside>

        <main className="flex-grow p-4 sm:p-6 overflow-x-hidden">
          {banner && (
            <div
              className={`no-print mb-5 p-4 rounded-2xl border shadow-sm flex items-start space-x-3 ${
                banner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : banner.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {banner.type === 'success' ? (
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : banner.type === 'warning' ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <div className="flex-grow">
                <h4 className="font-semibold text-sm">{banner.title}</h4>
                <p className="text-xs mt-0.5">{banner.msg}</p>
              </div>
              <button onClick={() => setBanner(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!appData || !stats ? (
            <div className="bg-white/90 rounded-3xl p-12 text-center border border-slate-200 shadow-sm space-y-2">
              <div className="text-sm font-bold text-[#0f294a]">Memuat Data SIMKAS...</div>
              <p className="text-xs text-slate-500">Menghubungkan ke PostgreSQL database.</p>
            </div>
          ) : (
            <>
              {page === 'dashboard' && (
                <DashboardPage
                  appData={appData}
                  stats={stats}
                  activeYear={activeYear}
                  period={period}
                  onPeriodChange={setPeriod}
                  onRefresh={() => loadData(activeYear, period)}
                  onGoToTransactions={() => setPage('transaksi')}
                />
              )}
              {page === 'master' && (
                <MasterDataPage appData={appData} activeYear={activeYear} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
              {page === 'anggaran' && (
                <AnggaranPage appData={appData} activeYear={activeYear} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
              {page === 'transaksi' && (
                <TransaksiPage
                  appData={appData}
                  activeYear={activeYear}
                  user={user}
                  onRefresh={() => loadData()}
                  showBanner={showBanner}
                  autoOpenSumber={autoOpenTxSumber}
                  onConsumeAutoOpen={() => setAutoOpenTxSumber(null)}
                />
              )}
              {page === 'gu' && (
                <GuPage
                  appData={appData}
                  activeYear={activeYear}
                  onRefresh={() => loadData()}
                  showBanner={showBanner}
                  onQuickInputApbn={() => {
                    setAutoOpenTxSumber('APBN');
                    setPage('transaksi');
                  }}
                />
              )}
              {page === 'hibah' && (
                <HibahPage
                  appData={appData}
                  activeYear={activeYear}
                  onRefresh={() => loadData()}
                  showBanner={showBanner}
                  onQuickInputHibah={() => {
                    setAutoOpenTxSumber('HIBAH');
                    setPage('transaksi');
                  }}
                />
              )}
              {page === 'rekening' && (
                <RekeningPage appData={appData} activeYear={activeYear} user={user} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
              {(page === 'pembukuan' || page === 'laporan') && (
                <PembukuanLaporanPage mode={page} appData={appData} activeYear={activeYear} />
              )}
              {page === 'pengguna' && (
                <PenggunaPage appData={appData} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
            </>
          )}
        </main>
      </div>

      <footer className="no-print mt-auto bg-white/80 border-t border-slate-200/70 py-3 px-6 text-center text-xs text-slate-500">
        &copy; SIMKAS — Sistem Informasi Manajemen Kas | {appData?.satker.name || 'KPU Kabupaten Sukabumi'}
      </footer>
    </div>
  );
}
