import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    // Photos stockées dans Supabase Storage
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' }],
  },
  poweredByHeader: false,
};

export default nextConfig;
