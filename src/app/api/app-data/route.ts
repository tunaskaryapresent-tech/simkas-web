import { NextRequest, NextResponse } from 'next/server';
import { computeDashboardStats, getAppData } from '@/lib/app-data';

export async function GET(req: NextRequest) {
  try {
    const appData = await getAppData();
    const { searchParams } = new URL(req.url);
    const period = searchParams.get('period') || 'all';
    const year = searchParams.get('year') || appData.activeYear;
    const dateFrom = searchParams.get('dateFrom') || '';
    const dateTo = searchParams.get('dateTo') || '';
    const stats = computeDashboardStats(appData, period, year, dateFrom, dateTo);
    return NextResponse.json({ ok: true, data: appData, stats });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: 'Gagal mengambil data aplikasi: ' + (error instanceof Error ? error.message : String(error)),
      },
      { status: 500 }
    );
  }
}
