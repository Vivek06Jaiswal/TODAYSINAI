// Shared types for the todaysinai pipeline

export interface NewsArticle {
  title: string;
  url: string;
  content: string;
  published_date?: string;
  source?: string;
}

export interface CuratedStory {
  headline: string;    // Max 10 words, punchy title
  summary: string;     // 1–2 sentence summary, max 30 words
  company: string;     // Company name e.g. "OpenAI"
  domain: string;      // Domain for logo e.g. "openai.com"
  category: string;    // "Funding" | "Model Release" | "Product Launch" | "Partnership" | "Acquisition" | "Research"
  emoji: string;       // Single emoji representing category
  sourceUrl: string;   // Original article URL
}

export interface RunLog {
  runId: string;
  timestamp: string;
  status: 'success' | 'error';
  stories: CuratedStory[];
  cardUrls: string[];
  instagramPostId?: string;
  error?: string;
  durationMs: number;
}
