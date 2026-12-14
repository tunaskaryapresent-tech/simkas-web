export function formatRupiah(num: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num || 0);
}

export function getPaguSisaMeta(paguAkhir: number, remaining: number, realization: number) {
  const pagu = paguAkhir || 0;
  const sisa = remaining || 0;
  const real = realization || 0;
  const pctSisa = pagu > 0 ? (sisa / pagu) * 100 : 0;
  const pctPakai = pagu > 0 ? (real / pagu) * 100 : 0;

  let statusLabel = 'Aman';
  let badgeCls = 'bg-emerald-100 text-emerald-800';
  let textCls = 'text-emerald-700';
  let barCls = 'bg-gradient-to-r from-emerald-500 to-teal-500';

  if (pagu <= 0) {
    statusLabel = 'Pagu Rp 0';
    badgeCls = 'bg-slate-100 text-slate-600';
    textCls = 'text-slate-600';
    barCls = 'bg-slate-300';
  } else if (sisa <= 0) {
    statusLabel = sisa < 0 ? 'Minus / Melebihi Pagu' : 'Habis';
    badgeCls = 'bg-rose-100 text-rose-800';
    textCls = 'text-rose-700';
    barCls = 'bg-rose-500';
  } else if (pctSisa <= 20) {
    statusLabel = 'Kritis (Menipis)';
    badgeCls = 'bg-rose-100 text-rose-800';
    textCls = 'text-rose-700';
    barCls = 'bg-gradient-to-r from-rose-500 to-red-500';
  } else if (pctSisa <= 50) {
    statusLabel = 'Perlu Pantauan';
    badgeCls = 'bg-amber-100 text-amber-800';
    textCls = 'text-amber-700';
    barCls = 'bg-gradient-to-r from-amber-400 to-orange-500';
  } else if (pctSisa < 100) {
    statusLabel = 'Terjaga';
    badgeCls = 'bg-sky-100 text-sky-800';
    textCls = 'text-sky-700';
    barCls = 'bg-gradient-to-r from-sky-500 to-blue-600';
  }

  return {
    pctSisa,
    pctPakai,
    pctSisaText: pctSisa.toFixed(1) + '%',
    pctPakaiText: pctPakai.toFixed(1) + '%',
    barWidth: Math.max(0, Math.min(100, pctSisa)).toFixed(1),
    statusLabel,
    badgeCls,
    textCls,
    barCls,
  };
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
