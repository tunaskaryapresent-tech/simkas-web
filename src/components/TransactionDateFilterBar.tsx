'use client';

import { CalendarRange, RotateCcw } from 'lucide-react';
import {
  describeDateFilter,
  getDefaultRangeForYear,
  type DateFilterMode,
  type DateFilterValue,
} from '@/lib/date-filter';
import { formatRupiah } from '@/lib/format';

interface Props {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  activeYear?: string;
  matchedCount?: number;
  matchedTotal?: number;
  compact?: boolean;
}

const PRESETS: { mode: DateFilterMode; label: string }[] = [
  { mode: 'all', label: 'Semua' },
  { mode: 'ytd', label: 'Sampai Bulan Ini' },
  { mode: 'this_month', label: 'Bulan Ini' },
  { mode: 'last_month', label: 'Bulan Lalu' },
  { mode: 'range', label: 'Range Tanggal' },
];

export function TransactionDateFilterBar({
  value,
  onChange,
  activeYear,
  matchedCount,
  matchedTotal,
  compact = false,
}: Props) {
  const isActive = value.mode !== 'all';

  function handlePresetClick(mode: DateFilterMode) {
    if (mode === 'range') {
      const fallback = getDefaultRangeForYear(activeYear);
      onChange({
        mode: 'range',
        dateFrom: value.dateFrom || fallback.dateFrom,
        dateTo: value.dateTo || fallback.dateTo,
      });
    } else {
      onChange({
        ...value,
        mode,
      });
    }
  }

  return (
    <div
      className={`no-print rounded-xl border border-slate-200 bg-slate-50/90 ${
        compact ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'
      } text-xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0b2447] mr-1">
            <CalendarRange className="w-3.5 h-3.5 text-[#0d4a94]" />
            <span>Filter Tanggal:</span>
          </span>
          {PRESETS.map((p) => {
            const active = value.mode === p.mode;
            return (
              <button
                key={p.mode}
                type="button"
                onClick={() => handlePresetClick(p.mode)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                  active
                    ? 'bg-[#0b2447] text-white border-[#0b2447] shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-[#0b2447]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
          {isActive && (
            <button
              type="button"
              onClick={() => onChange({ mode: 'all', dateFrom: '', dateTo: '' })}
              title="Reset filter tanggal"
              className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 inline-flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {matchedCount !== undefined && (
          <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-1.5 tabular-nums">
            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold text-[#0b2447]">
              {describeDateFilter(value, activeYear)}
            </span>
            <span>
              <strong>{matchedCount}</strong> transaksi
              {matchedTotal !== undefined && (
                <>
                  {' '}• <strong className="text-[#0b2447]">{formatRupiah(matchedTotal)}</strong>
                </>
              )}
            </span>
          </div>
        )}
      </div>

      {value.mode === 'range' && (
        <div className="flex flex-wrap items-end gap-2.5 pt-2 border-t border-slate-200/80">
          <div className="flex-1 min-w-[140px] max-w-[200px]">
            <label className="block text-[10px] font-semibold text-slate-600 mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={value.dateFrom}
              onChange={(e) => onChange({ ...value, mode: 'range', dateFrom: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25"
            />
          </div>
          <div className="flex-1 min-w-[140px] max-w-[200px]">
            <label className="block text-[10px] font-semibold text-slate-600 mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={value.dateTo}
              onChange={(e) => onChange({ ...value, mode: 'range', dateTo: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25"
            />
          </div>
          <div className="text-[11px] text-slate-500 pb-1.5">
            Menampilkan transaksi sesuai tanggal BKU pada rentang yang dipilih.
          </div>
        </div>
      )}
    </div>
  );
}
