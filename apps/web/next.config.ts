import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@openforge/agent'],
  async headers() {
    // Cross-origin isolation is required only for WebContainer on /studio.
    // Applying COOP/COEP site-wide can break OAuth redirects and auth callbacks.
    return [
      {
        source: '/studio/:path*',
        headers: [
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
      {
        source: '/studio',
        headers: [
          { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
