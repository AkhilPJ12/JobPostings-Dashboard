/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.SMOKE_BUILD === '1' ? '.next-smoke' : '.next',
  turbopack: {
    root: process.cwd(),
  },
  images: {
    // Company icons are small files from many hosts. Serve them directly, so this
    // site never runs an open image proxy for arbitrary URLs.
    unoptimized: true,
  },
}

export default nextConfig
