import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  
  reactStrictMode: false,
  serverExternalPackages: ['node:sqlite', 'ws', 'bufferutil', 'utf-8-validate'],
  eslint: {
    ignoreDuringBuilds: true,
  },
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      child_process: false,
    };
    config.resolve.alias = {
      ...config.resolve.alias,
      '@huggingface/transformers': path.resolve(
        process.cwd(),
        'node_modules/@huggingface/transformers/dist/transformers.web.js'
      ),
      sharp: false,
      'onnxruntime-node': false,
    };
    return config;
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=()',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' 'unsafe-inline' blob: https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://challenges.cloudflare.com https://*.challenges.cloudflare.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
              "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
              "img-src 'self' data: blob: https:",
              "connect-src 'self' https: wss: ws: data: blob: https://cdn.jsdelivr.net https://ce.judge0.com https://challenges.cloudflare.com https://*.challenges.cloudflare.com",
              "worker-src 'self' blob: https://cdn.jsdelivr.net",
              "frame-src 'self' https://challenges.cloudflare.com https://*.challenges.cloudflare.com",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self' https://accounts.google.com",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
