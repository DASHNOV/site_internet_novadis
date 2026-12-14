// Remplace le visuel principal de fiches solution existantes par celui de data/site.ts, sans toucher aux textes.
// Usage : CMS_REPLACE_MEDIA=slug1,slug2 npm run cms:replace-media
// Une fiche qui a un brouillon non publié est laissée de côté : la publier pousserait aussi ce brouillon en ligne.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getPayload } from "payload";
import config from "../payload.config";

type SeedSolution = { slug: string; media: { kind: string; image?: { $image: string; alt: string }; alt: string } };

const online = Boolean(process.env.DATABASE_URL);
if (online && process.env.CMS_SYNC_ONLINE !== "oui") {
  throw new Error("DATABASE_URL pointe vers la base en ligne : relancez avec CMS_SYNC_ONLINE=oui pour la modifier");
}
if (online && !process.env.BLOB_READ_WRITE_TOKEN) {
  throw new Error("Base en ligne sans BLOB_READ_WRITE_TOKEN : les images seraient écrites sur le disque local");
}

const slugs = (process.env.CMS_REPLACE_MEDIA ?? "").split(",").filter(Boolean);
if (!slugs.length) throw new Error("CMS_REPLACE_MEDIA vide : indiquez les fiches à mettre à jour");

const contentFile = path.resolve(process.cwd(), "cms/seed-content.json");
if (!existsSync(contentFile)) throw new Error("cms/seed-content.json manque : lancez d'abord l'export");
const { solutions } = JSON.parse(readFileSync(contentFile, "utf8")) as { solutions: SeedSolution[] };

const payload = await getPayload({ config });
const local = { overrideAccess: true } as const;

for (const slug of slugs) {
  const seed = solutions.find((item) => item.slug === slug);
  if (!seed?.media.image) throw new Error(`${slug} : pas de visuel image dans data/site.ts`);

  const { docs } = await payload.find({ collection: "solutions", where: { slug: { equals: slug } }, draft: true, depth: 0, ...local });
  const current = docs[0];
  if (!current) throw new Error(`${slug} : fiche absente du CMS`);
  if (current._status !== "published") {
    payload.logger.warn(`${slug} : brouillon en cours dans l'administration, fiche laissée de côté`);
    continue;
  }

  const filePath = path.resolve(process.cwd(), "public", seed.media.image.$image.replace(/^\//, ""));
  const media = await payload.create({ collection: "media", data: { alt: seed.media.alt }, filePath, ...local });
  await payload.update({
    collection: "solutions",
    id: current.id,
    data: { media: { ...current.media, kind: "image", image: media.id, alt: seed.media.alt }, _status: "published" },
    ...local,
  });
  payload.logger.info(`${slug} : visuel remplacé (média ${media.id}, ancien média conservé)`);
}

process.exit(0);
