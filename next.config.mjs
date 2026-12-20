// Static site for GitHub Pages. NEXT_PUBLIC_BASE_PATH is "/ai-eye" on
// <user>.github.io/ai-eye and "" once a custom domain is connected.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
};
export default nextConfig;
