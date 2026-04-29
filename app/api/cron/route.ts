/**
 * /api/cron — alias for /api/generate used by the 6 AM IST cron job.
 * Vercel only registers one cron per path, so we need a separate route
 * for each cron schedule.
 */
import { POST as generatePOST, GET as generateGET } from '@/app/api/generate/route';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

export const POST = generatePOST;
export const GET = generateGET;
