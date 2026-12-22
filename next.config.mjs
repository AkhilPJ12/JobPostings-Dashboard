/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.SMOKE_BUILD === '1' ? '.next-smoke' : '.next',
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns: [
      // Allow any HTTPS image source — company icons come from various domains
      { protocol: 'https', hostname: '**' },
    ],
  },
}

export default nextConfig
