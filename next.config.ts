import type { NextConfig } from "next";
const pagesExport = process.env.PM_STATIC_PAGES === "1";
const basePath = pagesExport ? "/lajeete" : "";
const config: NextConfig = {
  poweredByHeader: false,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_PM_BASE_PATH: basePath },
  ...(pagesExport ? { output: "export", basePath, trailingSlash: true } : {}),
};
export default config;
