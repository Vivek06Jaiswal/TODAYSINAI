import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import fs from 'fs';
import path from 'path';
import { CuratedStory } from '@/types';

// ─── Card Design Tokens ───────────────────────────────────────────────
const BG_COLORS = ['#0A1628', '#0F1F10', '#1A0808', '#100818', '#060B1A'];
const ACCENT_COLORS = ['#4FC3F7', '#69F0AE', '#FF7043', '#CE93D8', '#60CFFF'];

// ─── Font Loader ──────────────────────────────────────────────────────
function loadFont(relativePath: string): ArrayBuffer {
  const absPath = path.join(process.cwd(), relativePath);
  const buffer = fs.readFileSync(absPath);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

// ─── Domain Sanitizer ─────────────────────────────────────────────────
function sanitizeDomain(domain: string): string {
  // Strip protocol, www, trailing slashes and paths
  return domain
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split('/')[0]
    .trim()
    .toLowerCase();
}

// ─── Logo Fetcher ─────────────────────────────────────────────────────
// Tries Clearbit first, falls back to Google favicon service
async function fetchLogoBase64(rawDomain: string): Promise<string | null> {
  const domain = sanitizeDomain(rawDomain);

  const sources = [
    `https://logo.clearbit.com/${domain}?size=400`,
    `https://www.google.com/s2/favicons?domain=${domain}&sz=256`,
  ];

  for (const url of sources) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) {
        console.log(`[Logo] ${url} → ${res.status}, trying next source...`);
        continue;
      }
      const ct = res.headers.get('content-type') || 'image/png';
      // Skip tiny 16x16 favicons from Google (they return a 1x1 placeholder sometimes)
      const cl = Number(res.headers.get('content-length') ?? 999);
      if (cl < 100) {
        console.log(`[Logo] ${url} → too small (${cl} bytes), trying next source...`);
        continue;
      }
      const buf = await res.arrayBuffer();
      const b64 = Buffer.from(buf).toString('base64');
      console.log(`[Logo] ✅ ${domain} → loaded from ${url.includes('clearbit') ? 'Clearbit' : 'Google'}`);
      return `data:${ct};base64,${b64}`;
    } catch (err) {
      console.log(`[Logo] ${url} → error: ${err instanceof Error ? err.message : err}`);
    }
  }

  console.log(`[Logo] ❌ No logo found for domain: ${domain}`);
  return null;
}


// ─── Single Card Renderer ─────────────────────────────────────────────
export async function generateCardImage(
  story: CuratedStory,
  index: number
): Promise<Buffer> {
  const bgColor = BG_COLORS[index % BG_COLORS.length];
  const accentColor = ACCENT_COLORS[index % ACCENT_COLORS.length];

  const logoSrc = await fetchLogoBase64(story.domain);

  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // Load fonts from @fontsource packages (bundled, no network dependency)
  const interRegular = loadFont(
    'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff'
  );
  const interSemiBold = loadFont(
    'node_modules/@fontsource/inter/files/inter-latin-600-normal.woff'
  );
  const outfitBold = loadFont(
    'node_modules/@fontsource/outfit/files/outfit-latin-800-normal.woff'
  );

  const svg = await satori(
    // ── Root card ────────────────────────────────────────────────────
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    // @ts-ignore — Satori accepts plain VNode objects but its types require ReactNode
    {
      type: 'div',
      props: {
        style: {
          width: '1080px',
          height: '1080px',
          backgroundColor: bgColor,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          overflow: 'hidden',
        },
        children: [

          // ── Low-opacity logo background ─────────────────────────
          ...(logoSrc
            ? [{
                type: 'img',
                props: {
                  src: logoSrc,
                  width: 700,
                  height: 700,
                  style: {
                    position: 'absolute',
                    top: '190px',   // (1080 - 700) / 2
                    left: '190px',
                    opacity: 0.15,
                    objectFit: 'contain',
                  },
                },
              }]
            : []),

          // ── Card content (flex column, full size) ───────────────
          {
            type: 'div',
            props: {
              style: {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '72px 80px',
              },
              children: [

                // TOP — company badge
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      backgroundColor: 'rgba(255,255,255,0.1)',
                      border: '1px solid rgba(255,255,255,0.18)',
                      borderRadius: '100px',
                      padding: '10px 22px',
                      alignSelf: 'flex-start',
                    },
                    children: [
                      // dot
                      {
                        type: 'div',
                        props: {
                          style: {
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: accentColor,
                          },
                        },
                      },
                      // company name
                      {
                        type: 'div',
                        props: {
                          style: {
                            fontFamily: 'Inter',
                            fontWeight: 600,
                            fontSize: '15px',
                            color: '#ffffff',
                            letterSpacing: '1px',
                            textTransform: 'uppercase',
                          },
                          children: story.company,
                        },
                      },
                    ],
                  },
                },

                // MIDDLE — category tag + accent line + headline + summary
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '20px',
                    },
                    children: [
                      // category tag
                      {
                        type: 'div',
                        props: {
                          style: {
                            fontFamily: 'Inter',
                            fontWeight: 600,
                            fontSize: '13px',
                            letterSpacing: '3px',
                            textTransform: 'uppercase',
                            color: 'rgba(255,255,255,0.45)',
                          },
                          children: `${story.emoji}  ${story.category.toUpperCase()}`,
                        },
                      },
                      // accent line
                      {
                        type: 'div',
                        props: {
                          style: {
                            width: '52px',
                            height: '3px',
                            borderRadius: '2px',
                            backgroundColor: accentColor,
                          },
                        },
                      },
                      // headline
                      {
                        type: 'div',
                        props: {
                          style: {
                            fontFamily: 'Outfit',
                            fontWeight: 800,
                            fontSize: '68px',
                            lineHeight: '1.08',
                            color: '#ffffff',
                            letterSpacing: '-2px',
                            maxWidth: '900px',
                          },
                          children: story.headline,
                        },
                      },
                      // summary
                      {
                        type: 'div',
                        props: {
                          style: {
                            fontFamily: 'Inter',
                            fontWeight: 400,
                            fontSize: '24px',
                            lineHeight: '1.6',
                            color: 'rgba(255,255,255,0.6)',
                            maxWidth: '860px',
                          },
                          children: story.summary,
                        },
                      },
                    ],
                  },
                },

                // BOTTOM — source label + date
                {
                  type: 'div',
                  props: {
                    style: {
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-end',
                    },
                    children: [
                      // source
                      {
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            fontFamily: 'Inter',
                            fontWeight: 400,
                            fontSize: '13px',
                            color: 'rgba(255,255,255,0.3)',
                            letterSpacing: '2px',
                            textTransform: 'uppercase',
                          },
                          children: [
                            {
                              type: 'div',
                              props: {
                                style: {
                                  width: '24px',
                                  height: '1px',
                                  backgroundColor: 'rgba(255,255,255,0.2)',
                                },
                              },
                            },
                            { type: 'span', props: { children: 'todaysinai' } },
                          ],
                        },
                      },
                      // date
                      {
                        type: 'div',
                        props: {
                          style: {
                            fontFamily: 'Inter',
                            fontWeight: 300,
                            fontSize: '13px',
                            color: 'rgba(255,255,255,0.35)',
                            letterSpacing: '1px',
                          },
                          children: today,
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      width: 1080,
      height: 1080,
      fonts: [
        { name: 'Inter', data: interRegular, weight: 400, style: 'normal' },
        { name: 'Inter', data: interSemiBold, weight: 600, style: 'normal' },
        { name: 'Outfit', data: outfitBold, weight: 800, style: 'normal' },
      ],
    }
  );

  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1080 } });
  const png = resvg.render();
  return Buffer.from(png.asPng());
}

// ─── Generate All 5 Cards ─────────────────────────────────────────────
export async function generateAllCards(stories: CuratedStory[]): Promise<Buffer[]> {
  // Generate sequentially to avoid memory spikes in serverless
  const buffers: Buffer[] = [];
  for (let i = 0; i < stories.length; i++) {
    const buf = await generateCardImage(stories[i], i);
    buffers.push(buf);
  }
  return buffers;
}
