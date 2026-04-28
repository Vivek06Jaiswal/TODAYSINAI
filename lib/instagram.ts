const IG_API = 'https://graph.instagram.com/v19.0';

interface MediaContainer {
  id: string;
}

interface IGErrorResponse {
  message?: string;
  code?: number;
  is_transient?: boolean;
}

// ─── Retry helper for transient IG errors ─────────────────────────────
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function igPost(url: string, retries = 3): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const res = await fetch(url, { method: 'POST' });
    const clone = res.clone();
    const data = await clone.json().catch(() => ({}));
    const err = data?.error as IGErrorResponse | undefined;

    // Retry only on transient errors
    if (!res.ok && err?.is_transient && attempt < retries) {
      const delay = 4000 * attempt;
      console.warn(`[Instagram] Transient error (attempt ${attempt}) — retrying in ${delay}ms...`);
      await sleep(delay);
      continue;
    }
    return res;
  }
  // Should never reach here, but satisfy TypeScript
  return fetch(url, { method: 'POST' });
}

// Step 1: Upload a single image and get a container ID
async function createImageContainer(
  imageUrl: string,
  isCarouselItem: boolean = true
): Promise<string> {
  const params = new URLSearchParams({
    image_url: imageUrl,
    is_carousel_item: String(isCarouselItem),
    access_token: process.env.INSTAGRAM_ACCESS_TOKEN!,
  });

  const res = await igPost(`${IG_API}/${process.env.INSTAGRAM_USER_ID}/media?${params}`);
  const data = await res.json();

  if (!res.ok || data.error) {
    throw new Error(`IG create container failed: ${JSON.stringify(data.error)}`);
  }
  return (data as MediaContainer).id;
}

// Step 2: Create the carousel container with all image IDs + caption
async function createCarouselContainer(
  childrenIds: string[],
  caption: string
): Promise<string> {
  const params = new URLSearchParams({
    media_type: 'CAROUSEL',
    children: childrenIds.join(','),
    caption,
    access_token: process.env.INSTAGRAM_ACCESS_TOKEN!,
  });

  const res = await igPost(`${IG_API}/${process.env.INSTAGRAM_USER_ID}/media?${params}`);
  const data = await res.json();

  if (!res.ok || data.error) {
    throw new Error(`IG create carousel failed: ${JSON.stringify(data.error)}`);
  }
  return (data as MediaContainer).id;
}

// Step 3: Publish the carousel
async function publishContainer(creationId: string): Promise<string> {
  const params = new URLSearchParams({
    creation_id: creationId,
    access_token: process.env.INSTAGRAM_ACCESS_TOKEN!,
  });

  const res = await igPost(`${IG_API}/${process.env.INSTAGRAM_USER_ID}/media_publish?${params}`);
  const data = await res.json();

  if (!res.ok || data.error) {
    throw new Error(`IG publish failed: ${JSON.stringify(data.error)}`);
  }
  return (data as MediaContainer).id;
}

// ─── Main export: post 5 card images as a carousel ───────────────────
export async function postCarousel(
  imageUrls: string[],
  caption: string
): Promise<string> {
  if (imageUrls.length !== 5) {
    throw new Error(`Expected 5 images, got ${imageUrls.length}`);
  }

  // Create individual image containers (Step 1)
  console.log('[Instagram] Creating image containers...');
  const containerIds: string[] = [];
  for (const url of imageUrls) {
    const id = await createImageContainer(url, true);
    containerIds.push(id);
    await sleep(1000); // delay between containers to avoid rate limiting
  }

  // Create carousel container (Step 2)
  console.log('[Instagram] Creating carousel container...');
  const carouselId = await createCarouselContainer(containerIds, caption);

  // Wait for container to be ready (Instagram needs processing time)
  await sleep(4000);

  // Publish (Step 3)
  console.log('[Instagram] Publishing carousel...');
  const postId = await publishContainer(carouselId);

  console.log(`[Instagram] ✅ Posted! Post ID: ${postId}`);
  return postId;
}
