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
  // Force Vercel to include font files in the serverless function bundle
  // (Vercel's file tracer skips binary .woff files that aren't JS-imported)
  experimental: {
    outputFileTracingIncludes: {
      '/api/generate': [
        './node_modules/@fontsource/inter/files/*.woff',
        './node_modules/@fontsource/inter/files/*.woff2',
        './node_modules/@fontsource/outfit/files/*.woff',
        './node_modules/@fontsource/outfit/files/*.woff2',
      ],
    },
  },
};

export default nextConfig;
