import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // App Hosting apaga la reducción de fotos si esto no se indica de forma explícita
    unoptimized: false,
    // Fotos provisionales de la galería. Cuando tengas las tuyas, ponlas en public/images y quita esta línea
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
