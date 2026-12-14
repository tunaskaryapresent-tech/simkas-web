import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { appendAuditLog } from '@/lib/pmk';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const userEmail = session?.email || String(payload.userEmail || 'system');

    const fileName = String(payload.fileName || '').trim();
    const mimeType = String(payload.mimeType || 'application/octet-stream').trim();
    const base64Data = String(payload.base64Data || '').trim();
    const txId = payload.txId ? parseInt(String(payload.txId), 10) : null;
    const bkuNo = String(payload.bkuNo || '').trim();
    const sumberDana = String(payload.sumberDana || 'APBN').toUpperCase();
    const tahun = String(payload.tahun || '2027').trim();

    if (!fileName || !base64Data) {
      return NextResponse.json({ ok: false, message: 'File dokumen tidak valid atau kosong.' });
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return NextResponse.json({ ok: false, message: 'Ukuran file maksimal adalah 5 MB.' });
    }

    const doc = await prisma.document.create({
      data: {
        fileName,
        mimeType,
        sizeBytes: buffer.length,
        contentBase64: base64Data,
        bkuNo,
        sumberDana,
        tahun,
        uploadedBy: userEmail,
      },
    });

    const fileUrl = `/api/documents/${doc.id}`;
    const storedValue = `${fileName}|${fileUrl}`;

    if (txId) {
      await prisma.transaction.update({
        where: { id: txId },
        data: { lampiran: storedValue },
      });
    }

    await appendAuditLog(userEmail, userEmail, 'Upload Berkas Transaksi', 'Transaksi Kas', `${bkuNo || 'Draft Baru'} -> ${fileName}`);
    return NextResponse.json({
      ok: true,
      message: `Dokumen "${fileName}" berhasil diunggah!`,
      data: { fileName, fileUrl, fileId: doc.id, storedValue },
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal mengunggah dokumen: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
