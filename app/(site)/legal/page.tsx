import type { Metadata } from "next";
import { LegalDocument } from "@/components/sections/legal-document";
import { legalNotice } from "@/data/legal";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: legalNotice.metaTitle,
  description: legalNotice.metaDescription,
  path: "/legal",
});

export default function LegalPage() {
  return <LegalDocument copy={legalNotice} />;
}
