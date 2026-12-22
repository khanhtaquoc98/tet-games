import type { NextConfig } from 'next';

// Only the project URL and the publishable key reach the browser. Never add the secret key here.
// The un-prefixed names let an existing .env be imported into Vercel as it is.
const config: NextConfig = {
  env: {
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? 'https://ahkimcqphogxiiphyqql.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.SUPABASE_PUBLISHABLE_KEY ??
      'sb_publishable_d0z7HuHDQ-RJhThjGcDGGg_nTIJLp1e'
  },
  async redirects() {
    // Invite links and QR codes made before the Next.js version
    return [
      {
        source: '/',
        has: [{ type: 'query', key: 'room', value: '(?<code>[A-Za-z0-9-]+)' }],
        destination: '/room/:code',
        permanent: false
      }
    ];
  }
};

export default config;
