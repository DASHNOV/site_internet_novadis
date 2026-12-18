import { withPayload } from "@payloadcms/next/withPayload";

const isDev = process.env.NODE_ENV === "development";

// Les pages sont pré-rendues : sans nonce par requête, les scripts en ligne de Next imposent 'unsafe-inline'.
const contentSecurityPolicy = [
  "default-src 'self'",
  // WebAssembly : décodeurs des modèles 3D et de la visite LiDAR. eval ne sert qu'au serveur de développement.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  // vercel.com : l'admin envoie les images directement à Vercel Blob.
  `connect-src 'self' data: blob: https://vercel.com/api/blob/${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

// Adresses de l'ancien site WordPress (relevées le 16/12/2026) vers la page la plus proche du nouveau site,
// pour garder le référencement acquis quand novadis.eu basculera ici. /solutions/ existe déjà sous le même nom.
const oldSite = {
  "/a-propos": "/about",
  "/qui-sommes-nous": "/about",
  "/entreprise": "/about",
  "/ressources-humaines": "/about",
  "/actualites": "/about",
  "/la-rentree-est-la-et-bien-la": "/about",
  "/novadis-rend-visite-a-dds": "/about",
  "/novadis-recrute": "/contact",
  "/contactez-nous": "/contact",
  "/metiers": "/services",
  "/metiers-et-solutions": "/solutions",
  "/applications": "/secteurs",
  "/integration-finalisee-des-serrures-uhlmann-zacher-pour-levenement-partenaire-du-8-juin": "/solutions/access-control",
  "/novadis-et-paprec-sassocient": "/references",
  "/mentions-legales": "/legal",
  "/politique-de-confidentialite": "/privacy",
  "/politique-de-cookies-ue": "/privacy",
  "/author/:name": "/about",
  "/en/about-us": "/about",
  "/en/contact-us": "/contact",
  "/en/expertise": "/services",
  "/en/solutions": "/solutions",
  "/en/applications": "/secteurs",
  "/en/news": "/about",
  "/en/legal-notice": "/legal",
  "/en/mentions-legales": "/legal",
  "/en": "/",
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Le site et l'admin Payload ont chacun leur layout racine (voir app/global-not-found.tsx).
    globalNotFound: true,
    agentUpgrade: "security",
  },
  async redirects() {
    return [
      ...Object.entries(oldSite).map(([source, destination]) => ({ source, destination, permanent: true })),
      // La visite LiDAR a quitté sa sous-page le 18/12/2026 pour la fiche Protection périmétrique (data/lidar-walkthrough.ts).
      { source: "/solutions/lidar-3d", destination: "/solutions/protection-perimetrique#coda-spatial", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Seul novadis.eu doit être indexé : l'adresse vercel.app et les aperçus seraient des doublons.
        source: "/:path*",
        missing: [{ type: "host", value: "(www\\.)?novadis\\.eu" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // L'API est exclue : Payload y pose sa propre politique, plus stricte, sur les SVG importés.
        source: "/((?!api/).*)",
        headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy }],
      },
      {
        // iOS Quick Look opens AR models only when served with the USDZ media type.
        source: "/novadis/models/:file*.usdz",
        headers: [{ key: "Content-Type", value: "model/vnd.usdz+zip" }],
      },
    ];
  },
};

export default withPayload(nextConfig);
