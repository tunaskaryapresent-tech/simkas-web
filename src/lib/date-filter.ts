export type DateFilterMode = 'all' | 'ytd' | 'this_month' | 'last_month' | 'range' | 'month';

export interface DateFilterValue {
  mode: DateFilterMode;
  dateFrom: string;
  dateTo: string;
  month?: string; // '01'..'12' when mode === 'month'
}

export const ID_MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const ID_MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function lastDayOfMonth(year: number, month1To12: number): number {
  return new Date(year, month1To12, 0).getDate();
}

export function formatShortDateId(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return isoDate || '-';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  const mIdx = parseInt(m, 10) - 1;
  if (Number.isNaN(mIdx) || mIdx < 0 || mIdx > 11) return isoDate;
  return `${d} ${ID_MONTH_SHORT[mIdx]} ${y}`;
}

export function resolveDateBounds(
  filter: DateFilterValue,
  activeYear?: string,
  referenceDate: Date = new Date()
): { from: string | null; to: string | null } {
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1; // 1..12
  const parsedActive = activeYear && activeYear !== 'all' ? parseInt(activeYear, 10) : NaN;
  const targetYear = Number.isNaN(parsedActive) ? refYear : parsedActive;

  if (filter.mode === 'all') {
    return { from: null, to: null };
  }

  if (filter.mode === 'ytd') {
    const endDay = lastDayOfMonth(targetYear, refMonth);
    return {
      from: `${targetYear}-01-01`,
      to: `${targetYear}-${pad2(refMonth)}-${pad2(endDay)}`,
    };
  }

  if (filter.mode === 'this_month') {
    const endDay = lastDayOfMonth(targetYear, refMonth);
    return {
      from: `${targetYear}-${pad2(refMonth)}-01`,
      to: `${targetYear}-${pad2(refMonth)}-${pad2(endDay)}`,
    };
  }

  if (filter.mode === 'last_month') {
    const prevMonth = refMonth === 1 ? 12 : refMonth - 1;
    const prevYear = refMonth === 1 ? targetYear - 1 : targetYear;
    const endDay = lastDayOfMonth(prevYear, prevMonth);
    return {
      from: `${prevYear}-${pad2(prevMonth)}-01`,
      to: `${prevYear}-${pad2(prevMonth)}-${pad2(endDay)}`,
    };
  }

  if (filter.mode === 'month' && filter.month && filter.month !== 'all') {
    const mNum = parseInt(filter.month, 10);
    if (!Number.isNaN(mNum) && mNum >= 1 && mNum <= 12) {
      const endDay = lastDayOfMonth(targetYear, mNum);
      return {
        from: `${targetYear}-${pad2(mNum)}-01`,
        to: `${targetYear}-${pad2(mNum)}-${pad2(endDay)}`,
      };
    }
  }

  if (filter.mode === 'range') {
    return {
      from: filter.dateFrom ? filter.dateFrom.slice(0, 10) : null,
      to: filter.dateTo ? filter.dateTo.slice(0, 10) : null,
    };
  }

  return { from: null, to: null };
}

export function matchesDateFilter(
  rawDate: string,
  filter: DateFilterValue,
  activeYear?: string,
  referenceDate: Date = new Date()
): boolean {
  if (filter.mode === 'all') return true;
  const iso = String(rawDate || '').slice(0, 10);
  if (!iso || iso.length < 10) return false;

  // Special case: when activeYear === 'all' and mode === 'month', match by MM across any year
  if (filter.mode === 'month' && (!activeYear || activeYear === 'all') && filter.month && filter.month !== 'all') {
    return iso.substring(5, 7) === filter.month;
  }

  const { from, to } = resolveDateBounds(filter, activeYear, referenceDate);
  if (from && iso < from) return false;
  if (to && iso > to) return false;
  return true;
}

export function describeDateFilter(
  filter: DateFilterValue,
  activeYear?: string,
  referenceDate: Date = new Date()
): string {
  const refMonth = referenceDate.getMonth() + 1;
  const { from, to } = resolveDateBounds(filter, activeYear, referenceDate);

  if (filter.mode === 'all') return 'Semua Periode';
  if (filter.mode === 'ytd') {
    return `Sampai Bulan Ini (s.d. ${ID_MONTH_NAMES[refMonth - 1]})`;
  }
  if (filter.mode === 'this_month') {
    return `Bulan Ini (${ID_MONTH_NAMES[refMonth - 1]})`;
  }
  if (filter.mode === 'last_month') {
    const prevIdx = refMonth === 1 ? 11 : refMonth - 2;
    return `Bulan Lalu (${ID_MONTH_NAMES[prevIdx]})`;
  }
  if (filter.mode === 'month' && filter.month && filter.month !== 'all') {
    const idx = parseInt(filter.month, 10) - 1;
    return ID_MONTH_NAMES[idx] || filter.month;
  }
  if (filter.mode === 'range') {
    if (from && to) return `${formatShortDateId(from)} s.d. ${formatShortDateId(to)}`;
    if (from) return `Mulai ${formatShortDateId(from)}`;
    if (to) return `Sampai ${formatShortDateId(to)}`;
    return 'Range Tanggal';
  }
  return 'Semua Periode';
}

export function getDefaultRangeForYear(activeYear?: string, referenceDate: Date = new Date()): { dateFrom: string; dateTo: string } {
  const parsed = activeYear && activeYear !== 'all' ? parseInt(activeYear, 10) : NaN;
  const y = Number.isNaN(parsed) ? referenceDate.getFullYear() : parsed;
  const m = referenceDate.getMonth() + 1;
  return {
    dateFrom: `${y}-01-01`,
    dateTo: `${y}-${pad2(m)}-${pad2(lastDayOfMonth(y, m))}`,
  };
}
