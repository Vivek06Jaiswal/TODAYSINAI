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

async function queryTavily(params: {
  query: string;
  days: number;
  useDomainFilter: boolean;
}): Promise<NewsArticle[]> {
  const body: Record<string, unknown> = {
    api_key: process.env.TAVILY_API_KEY,
    query: params.query,
    search_depth: 'advanced',
    topic: 'news',
    days: params.days,
    max_results: 15,
    include_answer: false,
    include_raw_content: false,
  };

  if (params.useDomainFilter) {
    body.include_domains = INCLUDE_DOMAINS;
  }

  const response = await fetch(TAVILY_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Tavily API error ${response.status}: ${text}`);
  }

  const data = await response.json();
  return Array.isArray(data.results) ? (data.results as NewsArticle[]) : [];
}

function dedupeArticles(lists: NewsArticle[][]): NewsArticle[] {
  const seen = new Set<string>();
  const merged: NewsArticle[] = [];
  for (const list of lists) {
    for (const a of list) {
      if (!a?.url || seen.has(a.url)) continue;
      seen.add(a.url);
      merged.push(a);
    }
  }
  return merged;
}

export async function fetchAINews(): Promise<NewsArticle[]> {
  // Pass 1: Last 24h from priority AI/tech publications (no brittle UTC date in query)
  const primary = await queryTavily({
    query: 'artificial intelligence AI news announcements model launches funding',
    days: 1,
    useDomainFilter: true,
  });

  if (primary.length >= 8) {
    return primary.slice(0, 15);
  }

  console.log(`[Tavily] Pass 1 returned ${primary.length} articles — broadening to 3 days...`);
  // Pass 2: Broaden window to 3 days from priority domains
  const broadened = await queryTavily({
    query: 'artificial intelligence OpenAI Anthropic Google Meta AI news launches funding',
    days: 3,
    useDomainFilter: true,
  });

  let merged = dedupeArticles([primary, broadened]);
  if (merged.length >= 8) {
    return merged.slice(0, 15);
  }

  console.log(`[Tavily] Pass 2 returned ${merged.length} total — broadening beyond domain whitelist...`);
  // Pass 3: Broad AI news across the web (last 7 days) so early UTC runs & weekends never fail
  const fallback = await queryTavily({
    query: 'latest artificial intelligence news model release startup funding AI launch',
    days: 7,
    useDomainFilter: false,
  });

  merged = dedupeArticles([merged, fallback]);
  if (merged.length === 0) {
    throw new Error('Tavily returned 0 results. Check API key or query.');
  }

  return merged.slice(0, 15);
}
