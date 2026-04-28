import { NewsArticle } from '@/types';

const TAVILY_API = 'https://api.tavily.com/search';

// Priority news sources for fresh, reliable AI news
const INCLUDE_DOMAINS = [
  'techcrunch.com',
  'theverge.com',
  'wired.com',
  'reuters.com',
  'bloomberg.com',
  'venturebeat.com',
  'siliconangle.com',
  'openai.com',
  'anthropic.com',
  'deepmind.google',
  'blog.google',
  'microsoft.com',
];

export async function fetchAINews(): Promise<NewsArticle[]> {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  const response = await fetch(TAVILY_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query: `artificial intelligence AI news announcements launches today ${today}`,
      search_depth: 'advanced',
      topic: 'news',
      days: 1,           // Only news from last 24 hours
      max_results: 15,
      include_answer: false,
      include_raw_content: false,
      include_domains: INCLUDE_DOMAINS,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Tavily API error ${response.status}: ${text}`);
  }

  const data = await response.json();

  if (!data.results || data.results.length === 0) {
    throw new Error('Tavily returned 0 results. Check API key or query.');
  }

  return data.results as NewsArticle[];
}
