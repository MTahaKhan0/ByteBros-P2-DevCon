/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@bytebros/common'],
  experimental: {
    serverComponentsExternalPackages: [],
  },
};

module.exports = nextConfig;
