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

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Le site et l'admin Payload ont chacun leur layout racine (voir app/global-not-found.tsx).
    globalNotFound: true,
    agentUpgrade: "security",
  },
  async headers() {
    return [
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
