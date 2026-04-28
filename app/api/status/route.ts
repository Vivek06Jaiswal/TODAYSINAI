import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const IS_LOCAL =
  !process.env.BLOB_READ_WRITE_TOKEN ||
  process.env.BLOB_READ_WRITE_TOKEN === 'placeholder_add_after_vercel_deploy';

export async function GET() {
  // ── LOCAL DEV: read latest run log from filesystem ──────────────────
  if (IS_LOCAL) {
    const latestLogPath = path.join(process.cwd(), 'public', 'output', 'latest.json');
    if (!fs.existsSync(latestLogPath)) {
      return NextResponse.json({
        status: 'no-runs-yet',
        message: '🖥️ Local mode — no pipeline runs yet. Click "Run Pipeline Now" to generate cards locally.',
      });
    }
    try {
      const log = JSON.parse(fs.readFileSync(latestLogPath, 'utf-8'));
      return NextResponse.json(log);
    } catch {
      return NextResponse.json({
        status: 'no-runs-yet',
        message: 'Could not read local run log. Try running the pipeline again.',
      });
    }
  }

  // ── PRODUCTION: read from Vercel Blob ───────────────────────────────
  try {
    const { list } = await import('@vercel/blob');
    const { blobs } = await list({ prefix: 'logs/latest' });

    if (blobs.length === 0) {
      return NextResponse.json({ status: 'no-runs-yet', message: 'No pipeline runs found yet.' });
    }

    const latestBlob = blobs[0];
    const res = await fetch(latestBlob.url);
    const log = await res.json();
    return NextResponse.json(log);
  } catch (error) {
    return NextResponse.json(
      { status: 'error', message: (error as Error).message },
      { status: 500 }
    );
  }
}
