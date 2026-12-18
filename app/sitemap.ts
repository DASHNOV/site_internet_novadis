import type { MetadataRoute } from "next";
import { getPublishedContent } from "@/lib/content/server";
import { siteUrl } from "@/lib/seo";

// Pas de lastModified : la date du déploiement, la même pour toutes les pages, ne dit rien aux moteurs.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { navItems, solutions } = await getPublishedContent();

  const staticRoutes = ["", ...navItems.map((item) => item.href), "/certifications", "/legal", "/privacy"].map((path) => ({ url: `${siteUrl}${path}` }));

  const solutionRoutes = solutions.map((solution) => ({ url: `${siteUrl}/solutions/${solution.slug}` }));

  return [...staticRoutes, ...solutionRoutes];
}
