// Reporte dans le CMS le visuel de la carte NIS2 (accueil) et le texte du visuel de /services, sans toucher au reste.
// Usage : npm run cms:replace-page-media
// Une page qui a un brouillon non publié est laissée de côté : la publier pousserait aussi ce brouillon en ligne.
import { readFileSync } from "node:fs";
import path from "node:path";
import { getPayload } from "payload";
import config from "../payload.config";

type SeedGlobals = {
  home: { compliance: { topics: { title: string; image: { $image: string; alt: string } }[] } };
  "services-page": { hero: { mediaAlt: string; mediaCaption: string } };
};

const online = Boolean(process.env.DATABASE_URL);
if (online && process.env.CMS_SYNC_ONLINE !== "oui") {
  throw new Error("DATABASE_URL pointe vers la base en ligne : relancez avec CMS_SYNC_ONLINE=oui pour la modifier");
}
if (online && !process.env.BLOB_READ_WRITE_TOKEN) {
  throw new Error("Base en ligne sans BLOB_READ_WRITE_TOKEN : les images seraient écrites sur le disque local");
}

const { globals } = JSON.parse(readFileSync(path.resolve(process.cwd(), "cms/seed-content.json"), "utf8")) as {
  globals: SeedGlobals;
};
const payload = await getPayload({ config });
const local = { overrideAccess: true } as const;

const home = await payload.findGlobal({ slug: "home", draft: true, depth: 0, ...local });
const seedTopic = globals.home.compliance.topics.find((topic) => topic.title === "NIS2");
const topics = home.compliance.topics ?? [];
if (!seedTopic || !topics.some((topic) => topic.title === "NIS2")) throw new Error("Carte NIS2 introuvable");
if (home._status !== "published") {
  payload.logger.warn("home : brouillon en cours dans l'administration, page laissée de côté");
} else {
  const filePath = path.resolve(process.cwd(), "public", seedTopic.image.$image.replace(/^\//, ""));
  const media = await payload.create({ collection: "media", data: { alt: seedTopic.image.alt }, filePath, ...local });
  await payload.updateGlobal({
    slug: "home",
    data: {
      compliance: {
        ...home.compliance,
        topics: topics.map((topic) => (topic.title === "NIS2" ? { ...topic, image: media.id } : topic)),
      },
      _status: "published",
    },
    ...local,
  });
  payload.logger.info(`home : visuel NIS2 remplacé (média ${media.id}, ancien média conservé)`);
}

const services = await payload.findGlobal({ slug: "services-page", draft: true, depth: 0, ...local });
if (services._status !== "published") {
  payload.logger.warn("services-page : brouillon en cours dans l'administration, page laissée de côté");
} else {
  const { mediaAlt, mediaCaption } = globals["services-page"].hero;
  await payload.updateGlobal({
    slug: "services-page",
    data: { hero: { ...services.hero, mediaAlt, mediaCaption }, _status: "published" },
    ...local,
  });
  payload.logger.info("services-page : texte du visuel mis à jour");
}

process.exit(0);
