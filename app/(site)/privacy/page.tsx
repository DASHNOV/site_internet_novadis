import type { Metadata } from "next";
import { LegalDocument } from "@/components/sections/legal-document";
import { privacyPolicy } from "@/data/legal";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: privacyPolicy.metaTitle,
  description: privacyPolicy.metaDescription,
  path: "/privacy",
});

export default function PrivacyPage() {
  return <LegalDocument copy={privacyPolicy} />;
}
