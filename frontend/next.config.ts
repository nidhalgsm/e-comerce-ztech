import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    // Photos stockées dans Supabase Storage
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
      // Photos importées par lien (Excel) avant leur copie dans le stockage
      { protocol: 'https', hostname: '**' },
    ],
  },
  poweredByHeader: false,
  // Navigation dans le site : les pages sont toujours redemandées au serveur (données à jour)
  experimental: { staleTimes: { dynamic: 0, static: 0 } },
};

export default nextConfig;
