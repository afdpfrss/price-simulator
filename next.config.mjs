/** GitHub Pages(https://afdpfrss.github.io/price-simulator/)向けの静的書き出し */
const nextConfig = {
  output: "export",
  basePath: "/price-simulator",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
