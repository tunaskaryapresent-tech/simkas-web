import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { runSeed } from '../../../../prisma/seed';

export async function POST() {
  try {
    await runSeed(prisma);
    return NextResponse.json({
      ok: true,
      message: 'Database SIMKAS PostgreSQL berhasil diinisialisasi untuk Tahun Anggaran 2027!',
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal setup database: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
