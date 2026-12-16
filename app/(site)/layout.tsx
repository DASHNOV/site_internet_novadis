import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteContentProvider } from "@/components/content-provider";
import { EditModeLoader } from "@/components/edit/edit-mode-loader";
import { JsonLd } from "@/components/seo/json-ld";
import { getCmsRaw, isEditing } from "@/lib/content/server";
import { organizationJsonLd, shareImage, siteDescription, siteUrl } from "@/lib/seo";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Novadis — Créateur de solutions globales de sûreté",
    template: "%s · Novadis",
  },
  description: siteDescription,
  keywords: [
    "sûreté",
    "sécurité",
    "contrôle d'accès",
    "vidéosurveillance",
    "infrastructures critiques",
    "Amadeus",
    "convergence IT",
    "Novadis",
  ],
  openGraph: {
    title: "Novadis — Créateur de solutions globales de sûreté",
    description:
      "De l'infrastructure informatique à l'analyse d'image, Novadis livre des systèmes de sûreté pensés pour la durée et l'exploitation.",
    type: "website",
    locale: "fr_FR",
    siteName: "Novadis",
    url: "/",
    images: [shareImage],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const [raw, editing] = await Promise.all([getCmsRaw(), isEditing()]);
  return (
    <html lang="fr" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body
        className={`${fontVariables} font-sans antialiased`}
      >
        {/* Scroll-reveal content is server-rendered hidden; show it when JS never runs. */}
        <noscript>
          <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
        </noscript>
        <JsonLd data={organizationJsonLd} />
        <SiteContentProvider raw={raw}>
          {children}
          {editing && <EditModeLoader />}
        </SiteContentProvider>
      </body>
    </html>
  );
}
