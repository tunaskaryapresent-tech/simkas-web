import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getAppData } from '@/lib/app-data';

export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest): boolean {
  const expected = (
    process.env.PERDANA_INTEGRATION_KEY ||
    process.env.SIMKAS_INTEGRATION_KEY ||
    ''
  ).trim();
  if (!expected) return false;

  const provided = (req.headers.get('x-integration-key') || '').trim();
  if (!provided) return false;

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Endpoint READ-ONLY khusus aplikasi PERDANA.
 * Hanya membaca Pagu DIPA, Realisasi Kuitansi SIMKAS, dan Sisa Anggaran akun Perjalanan Dinas (524xxx).
 * Tidak ada metode POST/PUT/DELETE — pagu SIMKAS hanya berkurang saat kuitansi dicatat langsung di SIMKAS.
 */
export async function GET(req: NextRequest) {
  try {
    if (!isAuthorized(req)) {
      return NextResponse.json({ ok: false, message: 'Unauthorized integration key' }, { status: 401 });
    }

    const requestedTahun = (req.nextUrl.searchParams.get('tahun') || '').trim();
    const data = await getAppData();

    const allPerjadin = data.dipa.filter(
      (d) => d.code.trim().startsWith('524') || /perjalanan\s*dinas/i.test(d.description || '')
    );

    const availableYears = [...new Set(allPerjadin.map((d) => d.tahun))].sort((a, b) =>
      b.localeCompare(a)
    );

    let selectedTahun = data.activeYear || String(new Date().getFullYear());
    if (requestedTahun && availableYears.includes(requestedTahun)) {
      selectedTahun = requestedTahun;
    } else if (availableYears.includes(selectedTahun)) {
      // Gunakan tahun aktif SIMKAS
    } else if (availableYears.length > 0) {
      selectedTahun = availableYears[0];
    }

    const filtered = allPerjadin.filter((d) => d.tahun === selectedTahun);

    const accounts = filtered.map((d) => ({
      code: d.code,
      description: d.description,
      sumberDana: d.sumberDana,
      kodeProgram: d.kodeProgram,
      kodeKegiatan: d.kodeKegiatan,
      paguAkhir: Math.round(d.paguAkhir || 0),
      realisasiSimkas: Math.round(d.realization || 0),
      sisaAnggaran: Math.round(d.remaining || 0),
    }));

    const totalPagu = accounts.reduce((sum, a) => sum + a.paguAkhir, 0);
    const totalRealisasi = accounts.reduce((sum, a) => sum + a.realisasiSimkas, 0);
    const totalSisa = accounts.reduce((sum, a) => sum + a.sisaAnggaran, 0);

    return NextResponse.json({
      ok: true,
      readOnly: true,
      tahun: selectedTahun,
      activeFiscalYear: data.activeYear,
      availableYears,
      accounts,
      totalPagu,
      totalRealisasi,
      totalSisa,
      syncedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
