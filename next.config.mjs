/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    if (process.env.NODE_ENV === 'development') return []

    // 在路由匹配前返回静态 404，避免加载界面把调试页响应提前发成 200。
    return { beforeFiles: [{ source: '/test/:path*', destination: '/404' }] }
  },
  images: {
    unoptimized: true, // 禁用图片优化，避免消耗 Vercel 额度
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'prod-files-secure.s3.us-west-2.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
  },
  // 性能优化
  compress: true,
  poweredByHeader: false,
  // 优化包导入，减少 bundle 大小
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },
}

export default nextConfig
