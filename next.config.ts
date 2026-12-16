import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Plateforme entièrement privée : chaque page dépend de la session. Le
  // pré-rendu partiel de Cache Components n'apporterait rien ici et
  // imposerait une frontière <Suspense> autour de chaque lecture de cookie.
  cacheComponents: false,
  experimental: {
    // Une section déjà ouverte se réaffiche instantanément pendant 30 s
    // (Communauté ↔ Classe ↔ Calendrier) au lieu d'être redemandée au
    // serveur. Publier, répondre ou acheter rafraîchit la page aussitôt.
    staleTimes: { dynamic: 30 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Rien de la plateforme ne doit finir dans un moteur de recherche.
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
