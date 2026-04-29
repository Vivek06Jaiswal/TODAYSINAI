/**
 * /api/cron — 6:00 AM IST cron trigger (alias for /api/generate)
 * Separate path needed because Vercel only registers one cron per path.
 */
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  // Forward to /api/generate internally
  const baseUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'http://localhost:3000';

  const authHeader = req.headers.get('authorization');
  const res = await fetch(`${baseUrl}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

export const POST = GET;
