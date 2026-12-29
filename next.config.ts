import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ['pdfkit', 'docx', 'mammoth'],
  experimental: { serverActions: { bodySizeLimit: '11mb' } },
};
export default config;
