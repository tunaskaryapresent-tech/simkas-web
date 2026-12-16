'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle,
  Clock,
  Database,
  FileBarChart,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PieChart,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { SimkasLogo } from './SimkasLogo';
import { AuthOverlay } from './AuthOverlay';
import { DashboardPage } from './DashboardPage';
import { MasterDataPage } from './MasterDataPage';
import { AnggaranPage } from './AnggaranPage';
import { GuPage } from './GuPage';
import { HibahPage } from './HibahPage';
import { AdhocPage } from './AdhocPage';
import { RekeningPage } from './RekeningPage';
import { PembukuanLaporanPage } from './PembukuanLaporanPage';
import { PenggunaPage } from './PenggunaPage';
import type { AppDataPayload, DashboardStatsPayload, SessionUser } from '@/lib/types';

type PageKey =
  | 'dashboard'
  | 'master'
  | 'anggaran'
  | 'gu'
  | 'hibah'
  | 'adhoc'
  | 'rekening'
  | 'pembukuan'
  | 'laporan'
  | 'pengguna';

const AUTO_LOGOUT_SECONDS = 30;
const AUTO_LOGOUT_STORAGE_KEY = 'simkas_auto_logout_30s';

export function SimkasApp({ initialUser }: { initialUser: SessionUser | null }) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [page, setPage] = useState<PageKey>('dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeYear, setActiveYear] = useState('2027');
  const [period, setPeriod] = useState('all');
  const [loading, setLoading] = useState(false);
  const [appData, setAppData] = useState<AppDataPayload | null>(null);
  const [stats, setStats] = useState<DashboardStatsPayload | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'warning' | 'error'; title: string; msg: string } | null>(null);
  const [autoLogoutEnabled, setAutoLogoutEnabled] = useState(true);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState(AUTO_LOGOUT_SECONDS);
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const loggingOutRef = useRef<boolean>(false);

  const showBanner = useCallback((type: 'success' | 'warning' | 'error', title: string, msg: string) => {
    setBanner({ type, title, msg });
    setTimeout(() => setBanner((prev) => (prev?.msg === msg ? null : prev)), 6000);
  }, []);

  const loadData = useCallback(
    async (yr?: string, per?: string) => {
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
    },
    [activeYear, period, showBanner]
  );

  useEffect(() => {
    if (user) {
      loadData(activeYear, period);
    }
  }, [user, activeYear, period, loadData]);

  useEffect(() => {
    if (mobileMenu) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenu]);

  const handleLogout = useCallback(async (reason?: string) => {
    setMobileMenu(false);
    try {
      await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {
      // Tetap arahkan ke halaman login walau koneksi terputus
    }
    setLogoutNotice(reason || null);
    setUser(null);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AUTO_LOGOUT_STORAGE_KEY);
      if (saved === 'false') {
        setAutoLogoutEnabled(false);
      }
    } catch {
      // abaikan jika storage diblokir
    }
  }, []);

  const resetInactivityTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIdleSecondsLeft(AUTO_LOGOUT_SECONDS);
  }, []);

  const toggleAutoLogout = useCallback(() => {
    setAutoLogoutEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_LOGOUT_STORAGE_KEY, String(next));
      } catch {
        // abaikan jika storage diblokir
      }
      lastActivityRef.current = Date.now();
      setIdleSecondsLeft(AUTO_LOGOUT_SECONDS);
      showBanner(
        next ? 'success' : 'warning',
        next ? 'Mode Keamanan 30 Detik Aktif' : 'Mode Keamanan 30 Detik Dinonaktifkan',
        next
          ? 'Aplikasi akan otomatis keluar ke halaman login jika tidak ada aktivitas selama 30 detik.'
          : 'Auto-logout 30 detik dimatikan sementara. Aktifkan kembali demi keamanan akun.'
      );
      return next;
    });
  }, [showBanner]);

  useEffect(() => {
    if (!user || !autoLogoutEnabled) {
      setIdleSecondsLeft(AUTO_LOGOUT_SECONDS);
      return;
    }

    lastActivityRef.current = Date.now();
    loggingOutRef.current = false;
    setIdleSecondsLeft(AUTO_LOGOUT_SECONDS);

    const triggerTimeoutLogout = () => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      handleLogout(
        'Sesi Anda dikeluarkan otomatis ke halaman login karena tidak ada aktivitas selama 30 detik demi keamanan akun.'
      );
    };

    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
        if (elapsed >= AUTO_LOGOUT_SECONDS) {
          triggerTimeoutLogout();
        }
      }
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click',
      'input',
    ];
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibility);

    const timer = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, AUTO_LOGOUT_SECONDS - elapsedSec);
      setIdleSecondsLeft(remaining);
      if (remaining <= 0) {
        triggerTimeoutLogout();
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(timer);
    };
  }, [user, autoLogoutEnabled, handleLogout]);

  const navGroups: { title: string; items: { key: PageKey; label: string; icon: typeof LayoutDashboard; locked?: boolean }[] }[] = [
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
        { key: 'gu', label: 'Ganti Uang Persediaan', icon: Layers },
        { key: 'hibah', label: 'Penggunaan Dana Hibah', icon: HeartHandshake },
        { key: 'adhoc', label: 'Pengelolaan Badan Adhoc', icon: UserCheck, locked: true },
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

  const mobileBottomItems: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'anggaran', label: 'Anggaran', icon: PieChart },
    { key: 'gu', label: 'GUP', icon: Layers },
    { key: 'hibah', label: 'Hibah', icon: HeartHandshake },
  ];

  if (!user) {
    return (
      <AuthOverlay
        initialNotice={logoutNotice}
        onSuccess={(u, msg, yr) => {
          setLogoutNotice(null);
          if (yr) setActiveYear(yr);
          setUser(u);
          showBanner('success', 'Berhasil', msg);
        }}
      />
    );
  }

  const yearOptions = appData?.years.length ? appData.years.map((y) => y.tahun) : ['2027'];

  const warn80Count = appData
    ? appData.dipa.filter(
        (d) => String(d.tahun) === String(activeYear) && d.paguAkhir > 0 && (d.realization / d.paguAkhir) * 100 >= 80
      ).length
    : 0;
  const unassignedGuCount = appData
    ? appData.transactions.filter(
        (t) =>
          String(t.tahun) === String(activeYear) &&
          t.sumberDana === 'APBN' &&
          t.mekanismeBayar === 'UP/GUP' &&
          !t.noGu
      ).length
    : 0;
  const pendingHibahCount = appData
    ? appData.transactions.filter(
        (t) => String(t.tahun) === String(activeYear) && t.sumberDana === 'HIBAH' && !t.noSphl
      ).length
    : 0;

  const navBadges: Partial<Record<PageKey, { count: number; tone: 'amber' | 'sky' | 'emerald'; title: string }>> = {
    ...(warn80Count > 0 ? { anggaran: { count: warn80Count, tone: 'amber', title: `${warn80Count} akun serapan >= 80%` } } : {}),
    ...(unassignedGuCount > 0 ? { gu: { count: unassignedGuCount, tone: 'sky', title: `${unassignedGuCount} belanja APBN belum masuk GU` } } : {}),
    ...(pendingHibahCount > 0 ? { hibah: { count: pendingHibahCount, tone: 'emerald', title: `${pendingHibahCount} belanja Hibah siap SP2HL` } } : {}),
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* TOP HEADER */}
      <header className="bg-[#092244] text-white shadow-sm sticky top-0 z-30 border-t-[3px] border-t-[#e5a11c] border-b border-white/10 no-print">
        <div className="px-3 sm:px-6 h-14 sm:h-[60px] flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <button
              onClick={() => setMobileMenu(true)}
              aria-label="Buka Menu"
              className="lg:hidden p-2 rounded-lg bg-white/10 active:bg-white/20 hover:bg-white/15 text-slate-100 shrink-0 transition"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-white p-1.5 shadow-sm flex items-center justify-center shrink-0">
              <SimkasLogo className="w-full h-full" idSuffix="header" />
            </div>
            <div className="leading-tight min-w-0">
              <h1 className="font-bold text-sm sm:text-base tracking-wide text-white truncate">SIMKAS</h1>
              <p className="text-[10px] sm:text-[11px] font-normal text-slate-300 truncate">
                {appData?.satker.name || 'KPU Kabupaten Sukabumi'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            <button
              type="button"
              onClick={toggleAutoLogout}
              title={
                autoLogoutEnabled
                  ? `Mode Keamanan Aktif: otomatis keluar ke login setelah 30 detik tanpa aktivitas (sisa ${idleSecondsLeft} detik). Klik untuk menonaktifkan.`
                  : 'Mode Keamanan 30 detik nonaktif. Klik untuk mengaktifkan.'
              }
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition tabular-nums ${
                autoLogoutEnabled
                  ? idleSecondsLeft <= 10
                    ? 'bg-[#e5a11c] text-[#092244] border-[#f0b429] font-bold shadow-sm'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border-emerald-400/35'
                  : 'bg-white/5 hover:bg-white/15 text-slate-300 border-white/15'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">{autoLogoutEnabled ? 'Auto-Logout' : '30d Off'}</span>
              {autoLogoutEnabled && <span>{idleSecondsLeft}d</span>}
              {!autoLogoutEnabled && <span className="md:hidden">Off</span>}
            </button>

            <div className="flex items-center space-x-1.5 sm:space-x-2 bg-white/10 hover:bg-white/15 px-2.5 sm:px-3 py-1.5 rounded-lg border border-white/15 transition">
              <Calendar className="w-3.5 h-3.5 text-[#f0b429] shrink-0" />
              <span className="text-[11px] text-slate-300 font-medium hidden md:inline">Tahun Anggaran</span>
              <select
                value={activeYear}
                onChange={(e) => setActiveYear(e.target.value)}
                aria-label="Tahun Anggaran"
                className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y} className="text-slate-900">
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Desktop User & Logout */}
            <div className="hidden sm:flex items-center space-x-2.5 pl-3 border-l border-white/15">
              <div className="flex items-center space-x-2.5 bg-white/5 px-2.5 py-1 rounded-lg border border-white/10">
                <div className="w-7 h-7 rounded-md bg-[#e5a11c]/15 border border-[#e5a11c]/30 text-[#f0b429] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-white leading-tight">{user.name}</div>
                  <div className="text-[10px] font-medium text-slate-300 leading-tight">{user.role}</div>
                </div>
              </div>
              <button
                onClick={() => handleLogout()}
                title="Keluar dari Aplikasi"
                className="p-2 rounded-lg bg-white/10 hover:bg-rose-600 text-slate-200 hover:text-white border border-white/15 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Mobile Logout */}
            <button
              onClick={() => handleLogout()}
              title="Keluar"
              aria-label="Keluar dari Aplikasi"
              className="sm:hidden p-2 rounded-lg bg-white/10 active:bg-rose-600 text-slate-200 border border-white/15 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* BODY SHELL */}
      <div className="flex-grow flex relative">
        {mobileMenu && (
          <div
            onClick={() => setMobileMenu(false)}
            className="no-print fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] z-40 lg:hidden transition-opacity"
          />
        )}
        <aside
          className={`no-print fixed lg:sticky top-0 lg:top-[60px] inset-y-0 left-0 z-50 lg:z-20 w-[272px] shrink-0 lg:h-[calc(100vh-60px)] bg-[#0b2447] text-slate-200 transform transition-transform duration-200 ease-out flex flex-col border-r border-slate-900/40 shadow-xl lg:shadow-none ${
            mobileMenu ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          {/* Mobile Drawer Header + User Profile */}
          <div className="lg:hidden px-4 py-3.5 border-b border-white/10 bg-[#07182e]/80 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-400/15 border border-amber-300/30 text-amber-300 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{user.name}</div>
                <div className="text-[10px] text-amber-300 font-medium truncate">{user.role} • TA {activeYear}</div>
              </div>
            </div>
            <button
              onClick={() => setMobileMenu(false)}
              aria-label="Tutup Menu"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 py-4 space-y-4 overflow-y-auto flex-grow text-xs">
            {navGroups.map((grp) => (
              <div key={grp.title} className="space-y-1">
                <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-sky-300/60">
                  {grp.title}
                </div>
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  const active = page === item.key;
                  const badge = navBadges[item.key];
                  return (
                    <button
                      key={item.key}
                      onClick={() => {
                        setPage(item.key);
                        setMobileMenu(false);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      title={badge?.title}
                      className={`simkas-nav-btn gap-3 px-3 py-2.5 font-medium ${
                        active
                          ? 'simkas-nav-btn-active text-white shadow-sm'
                          : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate flex-1">{item.label}</span>
                      {item.locked && (
                        <span
                          title="Modul terkunci (mode pratinjau)"
                          className="p-1 rounded bg-amber-400/15 border border-amber-400/30 text-amber-300 shrink-0"
                        >
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                      {badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums shrink-0 ${
                            badge.tone === 'amber'
                              ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                              : badge.tone === 'emerald'
                              ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/35'
                              : 'bg-sky-400/20 text-sky-200 border border-sky-400/35'
                          }`}
                        >
                          {badge.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="p-3 m-2.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300 space-y-2">
            <div className="font-medium">Versi 2.0 — 1 Satker Multi-TA</div>
            <button
              type="button"
              onClick={toggleAutoLogout}
              className={`w-full py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center justify-between transition ${
                autoLogoutEnabled
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200 hover:bg-emerald-500/25'
                  : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Keamanan 30 Detik</span>
              </span>
              <span className="tabular-nums font-bold">{autoLogoutEnabled ? `${idleSecondsLeft}d` : 'OFF'}</span>
            </button>
            {loading && <div className="text-sky-300 animate-pulse">Menyinkronkan...</div>}
            <button
              onClick={() => handleLogout()}
              className="lg:hidden w-full py-2 px-3 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/30 text-rose-100 font-semibold flex items-center justify-center space-x-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Aplikasi</span>
            </button>
          </div>
        </aside>

        <main className="flex-grow min-w-0 p-3 sm:p-5 lg:p-6 pb-24 lg:pb-6 overflow-x-hidden">
          {banner && (
            <div
              className={`no-print mb-4 sm:mb-5 p-3.5 sm:p-4 rounded-2xl border shadow-sm flex items-start space-x-3 ${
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
              <div className="flex-grow min-w-0">
                <h4 className="font-semibold text-xs sm:text-sm">{banner.title}</h4>
                <p className="text-[11px] sm:text-xs mt-0.5 break-words">{banner.msg}</p>
              </div>
              <button onClick={() => setBanner(null)} className="text-slate-400 hover:text-slate-600 shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!appData || !stats ? (
            <div className="bg-white/90 rounded-3xl p-10 sm:p-12 text-center border border-slate-200 shadow-sm space-y-2">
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
                  onGoToTransactions={() => setPage('pembukuan')}
                />
              )}
              {page === 'master' && (
                <MasterDataPage appData={appData} activeYear={activeYear} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
              {page === 'anggaran' && (
                <AnggaranPage appData={appData} activeYear={activeYear} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
              {page === 'gu' && (
                <GuPage
                  appData={appData}
                  activeYear={activeYear}
                  user={user}
                  onRefresh={() => loadData()}
                  showBanner={showBanner}
                />
              )}
              {page === 'hibah' && (
                <HibahPage
                  appData={appData}
                  activeYear={activeYear}
                  user={user}
                  onRefresh={() => loadData()}
                  showBanner={showBanner}
                />
              )}
              {page === 'adhoc' && <AdhocPage activeYear={activeYear} />}
              {page === 'rekening' && (
                <RekeningPage appData={appData} activeYear={activeYear} user={user} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
              {(page === 'pembukuan' || page === 'laporan') && (
                <PembukuanLaporanPage
                  mode={page}
                  appData={appData}
                  activeYear={activeYear}
                  onRefresh={() => loadData()}
                  showBanner={showBanner}
                />
              )}
              {page === 'pengguna' && (
                <PenggunaPage appData={appData} currentUser={user} onRefresh={() => loadData()} showBanner={showBanner} />
              )}
            </>
          )}
        </main>
      </div>

      {/* DESKTOP FOOTER */}
      <footer className="no-print hidden lg:block mt-auto bg-white/80 border-t border-slate-200/70 py-3 px-6 text-center text-xs text-slate-500">
        &copy; SIMKAS — Sistem Informasi Manajemen Kas | {appData?.satker.name || 'KPU Kabupaten Sukabumi'}
      </footer>

      {/* FLOATING 10-SECOND AUTO-LOGOUT WARNING */}
      {autoLogoutEnabled && idleSecondsLeft <= 10 && idleSecondsLeft > 0 && (
        <div
          role="alert"
          className="no-print fixed bottom-20 lg:bottom-5 right-3 sm:right-5 left-3 sm:left-auto z-50 sm:w-[360px] bg-[#092244] text-white border border-[#e5a11c] rounded-xl shadow-xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#e5a11c]/20 border border-[#e5a11c]/40 text-[#f0b429] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white leading-tight">Keamanan Sesi Aktif</div>
              <div className="text-[11px] text-slate-200 mt-0.5 leading-snug">
                Otomatis keluar ke halaman login dalam{' '}
                <span className="font-bold text-[#f0b429] tabular-nums">{idleSecondsLeft} detik</span>.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={resetInactivityTimer}
            className="px-3 py-1.5 rounded-lg bg-[#e5a11c] hover:bg-[#f0b429] text-[#092244] text-xs font-bold shrink-0 transition"
          >
            Tetap Masuk
          </button>
        </div>
      )}

      {/* MOBILE BOTTOM QUICK NAV BAR */}
      <nav
        aria-label="Navigasi Cepat Mobile"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-[0_-2px_10px_rgba(15,41,74,0.08)] safe-area-bottom"
      >
        <div className="grid grid-cols-5 h-15 py-1.5 px-1">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.key;
            const badge = navBadges[item.key];
            return (
              <button
                key={item.key}
                onClick={() => {
                  setPage(item.key);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg py-1 transition ${
                  active ? 'text-[#0d4a94] font-bold' : 'text-slate-500 font-medium'
                }`}
              >
                <span className={`relative p-1 rounded-md transition ${active ? 'bg-blue-50 text-[#0d4a94]' : ''}`}>
                  <Icon className="w-4 h-4" />
                  {badge && (
                    <span
                      className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${
                        badge.tone === 'amber'
                          ? 'bg-amber-500'
                          : badge.tone === 'emerald'
                          ? 'bg-emerald-500'
                          : 'bg-sky-500'
                      }`}
                    />
                  )}
                </span>
                <span className="text-[10px] leading-none">{item.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileMenu(true)}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg py-1 transition ${
              !mobileBottomItems.some((m) => m.key === page) ? 'text-[#0d4a94] font-bold' : 'text-slate-500 font-medium'
            }`}
          >
            <span className={`p-1 rounded-md transition ${!mobileBottomItems.some((m) => m.key === page) ? 'bg-blue-50 text-[#0d4a94]' : ''}`}>
              <Menu className="w-4 h-4" />
            </span>
            <span className="text-[10px] leading-none">Lainnya</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
