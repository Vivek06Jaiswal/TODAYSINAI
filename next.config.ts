import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'logo.clearbit.com' },
    ],
  },
  // Keep native-binary packages out of the Next.js bundle entirely
  serverExternalPackages: ['@resvg/resvg-js', 'satori'],
  // Empty turbopack config to opt-in explicitly (Next.js 16 default)
  turbopack: {},
};

export default nextConfig;
