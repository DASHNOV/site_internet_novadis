import type { MetadataRoute } from "next";

const privatePaths = ["/admin", "/edition", "/api", "/connexion"];

// Robots des moteurs de réponse IA, nommés pour rendre le choix visible : le site veut être lu et cité par eux.
const aiCrawlers = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: privatePaths },
      { userAgent: aiCrawlers, allow: "/", disallow: privatePaths },
    ],
    sitemap: "https://novadis.eu/sitemap.xml",
  };
}
