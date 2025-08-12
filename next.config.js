const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/auth/:path*',
        destination: 'http://localhost:3001/auth/:path*',
      },
      {
        source: '/logout',
        destination: 'http://localhost:3001/logout',
      },
    ];
  },
};

module.exports = nextConfig;
