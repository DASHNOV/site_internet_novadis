import type { Metadata } from "next";
import { contactDetails } from "@/data/site";
import { parentGroupUrl } from "@/data/pages";

export const siteUrl = "https://novadis.eu";
export const siteDescription =
  "Novadis conçoit, intègre et maintient des systèmes globaux de sûreté pour les entreprises, l'industrie et les infrastructures critiques. Convergence IT, contrôle d'accès, vidéosurveillance, intrusion, analyse d'image.";
const organizationId = `${siteUrl}/#organization`;

// Vignette des liens partagés (LinkedIn…) : dernière image du film d'accueil, logo posé dessus.
export const shareImage = { url: "/novadis/images/share.jpg", width: 1200, height: 630, alt: "Novadis : site d'entreprise sécurisé, vu de nuit" };

// Une page sans openGraph propre hérite de celui de l'accueil : son titre et son adresse seraient ceux de l'accueil.
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "fr_FR", siteName: "Novadis", title: `${title} · Novadis`, description, url: path, images: [shareImage] },
  };
}

// Faits repris des mentions légales et de la page Contact : les moteurs et les assistants IA les citent tels quels.
export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": organizationId,
  name: "Novadis",
  legalName: "NOVADIS",
  url: siteUrl,
  logo: `${siteUrl}/novadis/logos/logo-light-wide.svg`,
  description: siteDescription,
  email: contactDetails.email,
  telephone: contactDetails.phone,
  address: {
    "@type": "PostalAddress",
    streetAddress: "14-16 rue Clément Bayard",
    postalCode: "92300",
    addressLocality: "Levallois-Perret",
    addressCountry: "FR",
  },
  areaServed: { "@type": "Country", name: "France" },
  vatID: "FR32392844122",
  parentOrganization: { "@type": "Organization", name: "Groupe Sucheme", url: parentGroupUrl },
};

export function solutionJsonLd({ slug, title, summary }: { slug: string; title: string; summary: string }) {
  const url = `${siteUrl}/solutions/${slug}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: title,
      description: summary,
      url,
      provider: { "@id": organizationId },
      areaServed: { "@type": "Country", name: "France" },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Solutions", item: `${siteUrl}/solutions` },
        { "@type": "ListItem", position: 3, name: title, item: url },
      ],
    },
  ];
}
