# Today's in AI 🤖

**Automated Instagram AI news card poster — [@todaysinai](https://instagram.com/todaysinai)**

Runs 2× daily, fetches the top 5 AI news stories, generates beautiful 1080×1080 cards, and posts them as a carousel to Instagram — fully automated, zero manual effort.

---

## How It Works

```
cron-job.org (2x/day)
  → POST /api/generate
    → Tavily API    → fetches 15 latest AI news (last 24h)
    → Gemini Flash  → curates top 5 most interesting stories
    → Satori        → generates 5 × 1080px PNG cards (server-side)
    → Vercel Blob   → stores PNGs as public URLs
    → Instagram API → posts 5-card carousel + caption + hashtags
```

---

## Stack

| Layer | Tool |
|---|---|
| Framework | Next.js 14 (App Router) |
| Hosting | Vercel (free tier) |
| News | Tavily API |
| Curation | Gemini 1.5 Flash |
| Card gen | Satori + Resvg (no browser!) |
| Image storage | Vercel Blob |
| Posting | Instagram Graph API |
| Scheduling | Vercel Cron + cron-job.org |

---

## Setup

### 1. Clone & install
```bash
git clone https://github.com/yourusername/todaysinai
cd todaysinai
npm install
```

### 2. Environment variables
```bash
cp .env.example .env.local
```

Edit `.env.local`:
```env
TAVILY_API_KEY=tvly-...          # app.tavily.com
GEMINI_API_KEY=AIza...           # aistudio.google.com
INSTAGRAM_USER_ID=123456         # Facebook Developer Console
INSTAGRAM_ACCESS_TOKEN=EAA...    # Facebook Developer Console
BLOB_READ_WRITE_TOKEN=vercel_... # Vercel Dashboard → Storage
CRON_SECRET=your-random-secret   # openssl rand -hex 32
```

### 3. Run locally
```bash
npm run dev
# Open http://localhost:3000
# Click "Run Pipeline Now" → enter your CRON_SECRET
```

### 4. Deploy to Vercel
```bash
npx vercel --prod
```
Or push to GitHub and import in [vercel.com](https://vercel.com).

**In Vercel Dashboard:**
- Add all env vars from `.env.local`
- Go to Storage → Add Blob Store → copy `BLOB_READ_WRITE_TOKEN`

### 5. Add 2nd daily cron (cron-job.org)
- Create free account at [cron-job.org](https://cron-job.org)
- New job → `POST https://your-app.vercel.app/api/generate`
- Header: `Authorization: Bearer YOUR_CRON_SECRET`
- Schedule: `0 13 * * *` (1 PM UTC = 6:30 PM IST)
- Vercel already runs at `0 6 * * *` (6 AM UTC = 11:30 AM IST)

### 6. Instagram Business Setup
- Switch @todaysinai to **Creator** or **Business** account
- [Create Facebook App](https://developers.facebook.com) → Instagram Graph API
- Get `Instagram User ID` and `Long-lived Access Token` (valid 60 days)
- Refresh the token before expiry!

---

## Dashboard

Visit your deployed URL to see:
- Last run status & duration
- Preview of all 5 generated cards
- Today's curated stories with links
- Manual trigger button

---

## Project Structure

```
todaysinai/
├── app/
│   ├── page.tsx                    ← Dashboard UI
│   ├── layout.tsx
│   ├── globals.css
│   └── api/
│       ├── generate/route.ts       ← Main pipeline endpoint
│       └── status/route.ts         ← Last run status
├── lib/
│   ├── tavily.ts                   ← News fetching
│   ├── gemini.ts                   ← AI curation + caption
│   ├── card-generator.ts           ← Satori card image generation
│   └── instagram.ts                ← Instagram carousel posting
├── types/index.ts
├── vercel.json                     ← Cron schedule
└── .env.example
```

---

## Card Design

- **Format**: 1080×1080px (Instagram square)
- **Colors**: 5 unique flat dark tones (no gradients)
- **Background**: Company logo at 10% opacity via Clearbit API
- **Typography**: Outfit (headline) + Inter (body)
- **Date**: Bottom-right, minimal 13px
- **Badge**: Company name pill, top-left

---

Made with ❤️ by [@todaysinai](https://instagram.com/todaysinai)
