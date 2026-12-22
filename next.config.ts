import type { NextConfig } from 'next';

/** Where this site's server reaches the API. */
const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // Nobody can frame the site (clickjacking), inject a <base>, or post forms elsewhere.
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // This app is its own project inside the repository (npm scripts run here).
  turbopack: { root: process.cwd() },
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Unless NEXT_PUBLIC_API_URL points the browser straight at the API, the
  // browser talks to this site and these requests are passed on to the API.
  // That keeps the sign-in cookie first-party.
  async rewrites() {
    if (process.env.NEXT_PUBLIC_API_URL) return [];
    return ['api', 'static', 'uploads'].map((p) => ({ source: `/${p}/:path*`, destination: `${API_URL}/${p}/:path*` }));
  },
};

export default nextConfig;
