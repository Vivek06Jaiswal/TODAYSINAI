import { NextRequest, NextResponse } from 'next/server';
import { fetchAINews } from '@/lib/tavily';
import { curateTopStories, generateCaption } from '@/lib/gemini';
import { generateAllCards } from '@/lib/card-generator';
import { postCarousel } from '@/lib/instagram';
import { uploadToCloudinary, deleteFromCloudinary } from '@/lib/cloudinary';
import { RunLog } from '@/types';
import fs from 'fs';
import path from 'path';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// True only when Vercel Blob token is real (present and not a placeholder)
const hasBlobToken =
  !!process.env.BLOB_READ_WRITE_TOKEN &&
  process.env.BLOB_READ_WRITE_TOKEN !== 'placeholder_add_after_vercel_deploy';

// True when all 3 Cloudinary env vars are set
const hasCloudinary =
  !!process.env.CLOUDINARY_CLOUD_NAME &&
  !!process.env.CLOUDINARY_API_KEY &&
  !!process.env.CLOUDINARY_API_SECRET;

// True when Instagram credentials are configured
const hasInstagram =
  !!process.env.INSTAGRAM_USER_ID &&
  !!process.env.INSTAGRAM_ACCESS_TOKEN;

// Security guard applies only in production (when Blob token is real)
const IS_PROD = hasBlobToken;

export async function POST(req: NextRequest) {
  const start = Date.now();
  const runId = `run-${Date.now()}`;
  const publicUrls: string[] = [];         // URLs sent to Instagram
  const cloudinaryPublicIds: string[] = []; // IDs to delete after IG post

  // ── Security: validate CRON_SECRET in production ────────────────────
  if (IS_PROD) {
    const authHeader = req.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  try {
    // ── STEP 1: Fetch latest AI news from Tavily ─────────────────────
    console.log('[Pipeline] Step 1: Fetching news from Tavily...');
    const articles = await fetchAINews();
    console.log(`[Pipeline] Got ${articles.length} articles`);

    // ── STEP 2: Curate top 5 with Gemini ────────────────────────────
    console.log('[Pipeline] Step 2: Curating top 5 with Gemini...');
    const stories = await curateTopStories(articles);
    console.log('[Pipeline] Stories:', stories.map((s) => s.headline));

    // ── STEP 3: Generate 5 card PNG images ──────────────────────────
    console.log('[Pipeline] Step 3: Generating card images...');
    const cardBuffers = await generateAllCards(stories);
    console.log('[Pipeline] Generated 5 PNG cards');

    // ── STEP 4: Upload cards to a public host ────────────────────────
    const timestamp = new Date().toISOString().split('T')[0];

    if (hasCloudinary && hasInstagram) {
      // ── Option A: Cloudinary temp upload (always publicly accessible for IG) ─
      console.log('[Pipeline] Uploading to Cloudinary in parallel (temp, will delete after IG post)...');
      const results = await Promise.all(
        cardBuffers.map((buf) => uploadToCloudinary(buf, 'todaysinai/temp'))
      );
      results.forEach((r, i) => {
        publicUrls.push(r.url);
        cloudinaryPublicIds.push(r.publicId);
        console.log(`[Pipeline] Cloudinary card ${i + 1}: ${r.url}`);
      });

    } else if (hasBlobToken) {
      // ── Option B: Vercel Blob (no Instagram, just store for reference) ─
      const { put } = await import('@vercel/blob');
      console.log('[Pipeline] Uploading to Vercel Blob...');
      for (let i = 0; i < cardBuffers.length; i++) {
        const blob = await put(
          `cards/${timestamp}/card-${i + 1}.png`,
          cardBuffers[i],
          { access: 'public', contentType: 'image/png' }
        );
        publicUrls.push(blob.url);
      }
      console.log('[Pipeline] Blob URLs:', publicUrls);


    } else {
      // ── Option C: Local disk only (no public URL — IG will be skipped) ─
      const outDir = path.join(process.cwd(), 'public', 'output', timestamp);
      fs.mkdirSync(outDir, { recursive: true });
      for (let i = 0; i < cardBuffers.length; i++) {
        const filePath = path.join(outDir, `card-${i + 1}.png`);
        fs.writeFileSync(filePath, cardBuffers[i]);
        publicUrls.push(`/output/${timestamp}/card-${i + 1}.png`);
        console.log(`[Pipeline] Saved locally: ${filePath}`);
      }
      console.log('[Pipeline] Cards saved to /public/output/ (local URLs only — Instagram will be skipped)');
    }

    // ── STEP 5: Post to Instagram ────────────────────────────────────
    const caption = generateCaption(stories);
    let instagramPostId: string | undefined;

    if (hasInstagram && (hasBlobToken || cloudinaryPublicIds.length > 0)) {
      console.log('[Pipeline] Step 5: Posting to Instagram...');
      instagramPostId = await postCarousel(publicUrls, caption);
      console.log(`[Pipeline] Instagram post ID: ${instagramPostId}`);

      // ── STEP 5b: Cleanup Cloudinary temp images after successful post ─
      if (cloudinaryPublicIds.length > 0) {
        console.log('[Pipeline] Cleaning up Cloudinary temp images...');
        await deleteFromCloudinary(cloudinaryPublicIds);
      }
    } else {
      console.log('[Pipeline] Skipping Instagram post (no public URLs or no credentials)');
    }

    // ── STEP 6: Save run log ─────────────────────────────────────────
    const durationMs = Date.now() - start;
    const log: RunLog = {
      runId,
      timestamp: new Date().toISOString(),
      status: 'success',
      stories,
      cardUrls: publicUrls,
      instagramPostId,
      durationMs,
    };

    if (hasBlobToken) {
      // Save to Vercel Blob
      const { put } = await import('@vercel/blob');
      await put(`logs/${runId}.json`, JSON.stringify(log, null, 2), {
        access: 'public', contentType: 'application/json',
      });
      await put('logs/latest.json', JSON.stringify(log, null, 2), {
        access: 'public', contentType: 'application/json', addRandomSuffix: false,
      });
    } else {
      // Save to local disk
      const logDir = path.join(process.cwd(), 'public', 'output');
      fs.mkdirSync(logDir, { recursive: true });
      fs.writeFileSync(path.join(logDir, 'latest.json'), JSON.stringify(log, null, 2));
      console.log('[Pipeline] Run log saved to /public/output/latest.json');
    }

    console.log(`[Pipeline] ✅ Done in ${durationMs}ms`);
    return NextResponse.json(log);

  } catch (error) {
    const err = error as Error;
    console.error('[Pipeline] ❌ Error:', err.message, '\n', err.stack);

    // Best-effort cleanup: if Cloudinary images were uploaded but IG post failed, delete them
    if (cloudinaryPublicIds.length > 0) {
      console.log('[Pipeline] Cleaning up Cloudinary images after error...');
      await deleteFromCloudinary(cloudinaryPublicIds);
    }

    const durationMs = Date.now() - start;
    return NextResponse.json({
      runId,
      timestamp: new Date().toISOString(),
      status: 'error',
      stories: [],
      cardUrls: publicUrls,
      error: err.message,
      durationMs,
    } as RunLog, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}
