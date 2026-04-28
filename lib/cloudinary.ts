import { v2 as cloudinary } from 'cloudinary';

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
}

// Configure fresh at call-time (not at module load) so env vars are always available
function configure() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  // Debug: log what we're actually reading (redacted)
  console.log('[Cloudinary] Config check →',
    `cloud_name=${cloudName ?? 'MISSING'}`,
    `api_key=${apiKey ? apiKey.slice(0, 6) + '...' : 'MISSING'}`,
    `api_secret=${apiSecret ? '***set***' : 'MISSING'}`
  );

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      `Cloudinary env vars missing. Got: cloud_name=${cloudName}, api_key=${apiKey}, api_secret=${apiSecret ? 'set' : 'missing'}`
    );
  }

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
}

/**
 * Upload a PNG Buffer to Cloudinary.
 * Returns the public HTTPS URL and the public_id (needed to delete later).
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  folder: string = 'todaysinai/temp'
): Promise<CloudinaryUploadResult> {
  configure(); // always configure fresh before use

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image', format: 'png' },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload returned no result'));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    uploadStream.end(buffer);
  });
}

/**
 * Delete images from Cloudinary by their public_ids.
 * Called after a successful Instagram post.
 */
export async function deleteFromCloudinary(publicIds: string[]): Promise<void> {
  if (publicIds.length === 0) return;
  configure(); // always configure fresh before use
  try {
    await cloudinary.api.delete_resources(publicIds, { resource_type: 'image' });
    console.log(`[Cloudinary] 🗑️  Deleted ${publicIds.length} temp image(s)`);
  } catch (err) {
    console.warn('[Cloudinary] Warning: cleanup failed:', err);
  }
}
