import { aboutPage, parentGroupUrl } from "@/data/pages";
import { lidarChapter } from "@/data/lidar-walkthrough";
import { cleanText } from "@/lib/content/stega";
import { getPublishedContent } from "@/lib/content/server";
import { siteDescription, siteUrl } from "@/lib/seo";

// Présentation en texte brut pour les assistants IA (format llmstxt.org), tirée des mêmes contenus que les pages.
export async function GET() {
  const { solutions, sectors, contactDetails, trustSignals, aboutHighlights } = await getPublishedContent();
  const link = (label: string, path: string, note?: string) => `- [${cleanText(label)}](${siteUrl}${path})${note ? `: ${cleanText(note)}` : ""}`;

  const text = [
    "# Novadis",
    "",
    `> ${siteDescription}`,
    "",
    ...aboutHighlights.map((item) => `- ${cleanText(item.label)}`),
    `- ${aboutPage.parentGroup.description} (${parentGroupUrl})`,
    `- ${trustSignals.map(cleanText).join(" · ")}`,
    "",
    "## Solutions",
    "",
    ...solutions.map((solution) => link(solution.title, `/solutions/${solution.slug}`, solution.summary)),
    link(lidarChapter.title, `/solutions/${lidarChapter.slug}`),
    "",
    "## Secteurs",
    "",
    ...sectors.map((sector) => link(sector.title, "/secteurs", sector.tagline)),
    "",
    "## Entreprise",
    "",
    link("Services et méthodologie", "/services"),
    link("Références clients", "/references"),
    link("Certifications", "/certifications"),
    link("À propos", "/about"),
    "",
    "## Contact",
    "",
    `- Adresse : ${contactDetails.addressLines.map(cleanText).join(", ")}`,
    `- Téléphone : ${cleanText(contactDetails.phone)}`,
    `- E-mail : ${cleanText(contactDetails.email)}`,
    link("Formulaire de contact", "/contact"),
    "",
  ].join("\n");

  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
