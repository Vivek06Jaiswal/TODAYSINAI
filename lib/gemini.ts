import { GoogleGenerativeAI } from '@google/generative-ai';
import { NewsArticle, CuratedStory } from '@/types';

// ─── Model fallback chain ─────────────────────────────────────────────
// If the primary model is overloaded (503) or rate-limited (429),
// we automatically retry with the next model in the list.
const MODEL_CHAIN = [
  'gemini-2.5-flash-lite',   // fastest / cheapest — try first
  'gemini-2.5-flash',        // primary
  'gemini-2.0-flash-lite',   // 2.0 lite fallback
  'gemini-2.0-flash',        // full 2.0 fallback
];
const MAX_RETRIES_PER_MODEL = 2;
const BASE_DELAY_MS = 3000; // 3 s base, doubles each retry

// ─── Retry helper ─────────────────────────────────────────────────────
async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generateWithFallback(prompt: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

  for (const modelName of MODEL_CHAIN) {
    const model = genAI.getGenerativeModel({ model: modelName });

    for (let attempt = 1; attempt <= MAX_RETRIES_PER_MODEL; attempt++) {
      try {
        console.log(`[Gemini] Trying ${modelName} (attempt ${attempt})...`);
        const result = await model.generateContent(prompt);
        const text = result.response.text().trim();
        console.log(`[Gemini] ✅ Success with ${modelName}`);
        return text;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        const isRetryable =
          msg.includes('503') ||
          msg.includes('Service Unavailable') ||
          msg.includes('429') ||
          msg.includes('Too Many Requests') ||
          msg.includes('high demand');

        if (isRetryable && attempt < MAX_RETRIES_PER_MODEL) {
          const delay = BASE_DELAY_MS * attempt;
          console.warn(`[Gemini] ${modelName} overloaded — retrying in ${delay}ms...`);
          await sleep(delay);
          continue;
        }

        // Not retryable, or exhausted retries for this model — try next model
        console.warn(`[Gemini] ${modelName} failed (${msg.slice(0, 80)}), trying next model...`);
        break;
      }
    }
  }

  throw new Error('[Gemini] All models failed. Please try again later.');
}

// ─── Curate top stories ───────────────────────────────────────────────
export async function curateTopStories(articles: NewsArticle[]): Promise<CuratedStory[]> {
  const articlesText = articles
    .map(
      (a, i) =>
        `[${i + 1}] Title: ${a.title}\n    URL: ${a.url}\n    Snippet: ${(a.content || '').slice(0, 400)}`
    )
    .join('\n\n');

  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const prompt = `You are the curator for "Today's in AI" — a premium Instagram AI news page (@todaysinai).

Today is ${today}.

Here are ${articles.length} recent AI news articles:

${articlesText}

Your task:
1. Pick the TOP 5 most SIGNIFICANT and VARIED stories (prefer different companies — don't pick 5 from the same company).
2. Choose stories that would interest a general tech audience: funding, model releases, product launches, partnerships, acquisitions, research breakthroughs.
3. For each story, extract structured data.

Return ONLY a valid JSON array of exactly 5 objects. No markdown, no explanation, just the JSON array:
[
  {
    "headline": "Max 8 words, punchy, no clickbait",
    "summary": "One clear sentence, max 25 words, explaining what happened and why it matters",
    "company": "Primary company name (e.g. OpenAI, Google, Microsoft)",
    "domain": "primary-company-website.com (e.g. openai.com)",
    "category": "One of: Funding | Model Release | Product Launch | Partnership | Acquisition | Research | Hardware",
    "emoji": "Single relevant emoji",
    "sourceUrl": "exact article URL from the list above"
  }
]`;

  const text = await generateWithFallback(prompt);

  // Extract JSON array even if wrapped in markdown code blocks
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    throw new Error(`Gemini did not return valid JSON. Response: ${text.slice(0, 300)}`);
  }

  const stories: CuratedStory[] = JSON.parse(jsonMatch[0]);

  if (!Array.isArray(stories) || stories.length !== 5) {
    throw new Error(`Expected 5 stories from Gemini, got ${stories.length}`);
  }

  return stories;
}

// ─── Generate Instagram caption ───────────────────────────────────────
export function generateCaption(stories: CuratedStory[]): string {
  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const storyLines = stories
    .map((s, i) => `${['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'][i]} ${s.headline}`)
    .join('\n');

  return `🤖 Today's Top 5 in AI — ${today}

Swipe to catch up on everything that happened in AI today 👉

${storyLines}

Follow @todaysinai — daily AI in 60 seconds ⚡
Save this 🔖 so you don't miss tomorrow's drop.

#AINews #ArtificialIntelligence #TechNews #AIToday #AIUpdate #FutureOfAI #MachineLearning #AITools #AIStartups #GenerativeAI #AIDaily #TodaysInAI #TechIndia #AIIndia #DeepLearning`;
}
