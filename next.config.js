/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ['knex', 'mysql2', 'exceljs'],
};

export default nextConfig;
