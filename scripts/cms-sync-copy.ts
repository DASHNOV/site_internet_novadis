// Reporte dans le CMS deux textes changés dans data/ après le point du 16/12/2026 : la précision du chiffre
// RGPD (« données personnelles ») et le texte du visuel de /services. Ne touche à rien d'autre.
// Usage : npm run cms:sync-copy
// Une page qui a un brouillon non publié est laissée de côté : la publier pousserait aussi ce brouillon en ligne.
import { readFileSync } from "node:fs";
import path from "node:path";
import { getPayload } from "payload";
import config from "../payload.config";

type Metric = { value: string; label: string; caption?: string | null };
type SeedGlobals = {
  common: { metrics: { items: Metric[] } };
  "services-page": { hero: { mediaAlt: string; mediaCaption: string } };
};

const online = Boolean(process.env.DATABASE_URL);
if (online && process.env.CMS_SYNC_ONLINE !== "oui") {
  throw new Error("DATABASE_URL pointe vers la base en ligne : relancez avec CMS_SYNC_ONLINE=oui pour la modifier");
}

const { globals } = JSON.parse(readFileSync(path.resolve(process.cwd(), "cms/seed-content.json"), "utf8")) as {
  globals: SeedGlobals;
};
const payload = await getPayload({ config });
const local = { overrideAccess: true } as const;

const seedGdpr = globals.common.metrics.items.find((item) => item.value === "94 %");
if (!seedGdpr) throw new Error("Chiffre RGPD introuvable dans data/site.ts");

const common = await payload.findGlobal({ slug: "common", draft: true, depth: 0, ...local });
const items = common.metrics?.items ?? [];
if (!items.some((item) => item.value === seedGdpr.value)) throw new Error("Chiffre RGPD introuvable dans le CMS");
if (common._status !== "published") {
  payload.logger.warn("common : brouillon en cours dans l'administration, réglages laissés de côté");
} else {
  await payload.updateGlobal({
    slug: "common",
    data: {
      metrics: {
        ...common.metrics,
        items: items.map((item) => (item.value === seedGdpr.value ? { ...item, caption: seedGdpr.caption } : item)),
      },
      _status: "published",
    },
    ...local,
  });
  payload.logger.info(`common : précision du chiffre RGPD → « ${seedGdpr.caption} »`);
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
