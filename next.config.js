/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.takealot.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.takealot.com',
      },
    ],
  },
};

module.exports = nextConfig;
