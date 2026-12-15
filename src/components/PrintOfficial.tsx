'use client';

import type { SatkerInfo } from '@/lib/types';

export function formatTanggalIndo(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) return dateStr || '';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function PrintOfficialHeader({
  satker,
  title,
  subtitle,
}: {
  satker: SatkerInfo;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-4 pb-3 border-b-2 border-[#0b2447]">
      <div className="text-center space-y-0.5">
        <div className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
          KOMISI PEMILIHAN UMUM REPUBLIK INDONESIA
        </div>
        <div className="text-sm sm:text-base font-extrabold uppercase text-[#0b2447]">
          {satker.name || 'KPU KABUPATEN SUKABUMI'}
        </div>
        <div className="text-[11px] text-slate-500">
          {satker.address || 'Jl. Siliwangi No. 92, Cibadak, Kab. Sukabumi'} • Kode Satker: {satker.code || '659021'}
        </div>
      </div>
      <div className="mt-3 pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <div className="font-bold text-xs sm:text-sm text-[#0b2447] uppercase">{title}</div>
        {subtitle && <div className="text-[11px] text-slate-500">{subtitle}</div>}
      </div>
    </div>
  );
}

export function PrintSignatureBlock({
  satker,
  dateStr,
  showKpa = false,
}: {
  satker: SatkerInfo;
  dateStr?: string;
  showKpa?: boolean;
}) {
  const city = satker.city || 'Sukabumi';
  const tanggal = formatTanggalIndo(dateStr);

  return (
    <div className="mt-8 pt-6 border-t border-slate-200 break-inside-avoid">
      <div className={`grid ${showKpa ? 'grid-cols-3' : 'grid-cols-2'} gap-6 text-center text-[11px] text-slate-800`}>
        {showKpa && (
          <div className="space-y-12">
            <div>
              <div className="text-slate-500">Mengetahui,</div>
              <div className="font-bold">Kuasa Pengguna Anggaran</div>
            </div>
            <div>
              <div className="font-bold underline">{satker.kpaName || '( .................................... )'}</div>
              <div className="text-[10px] text-slate-600">NIP. {satker.kpaNip || '................................'}</div>
            </div>
          </div>
        )}

        <div className="space-y-12">
          <div>
            <div className="text-slate-500">Setuju dibebankan / Diperiksa,</div>
            <div className="font-bold">Pejabat Pembuat Komitmen</div>
          </div>
          <div>
            <div className="font-bold underline">{satker.ppkName || '( .................................... )'}</div>
            <div className="text-[10px] text-slate-600">NIP. {satker.ppkNip || '................................'}</div>
          </div>
        </div>

        <div className="space-y-12">
          <div>
            <div className="text-slate-500">
              {city}, {tanggal}
            </div>
            <div className="font-bold">Bendahara Pengeluaran</div>
          </div>
          <div>
            <div className="font-bold underline">
              {satker.bendaharaName || '( .................................... )'}
            </div>
            <div className="text-[10px] text-slate-600">
              NIP. {satker.bendaharaNip || '................................'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
