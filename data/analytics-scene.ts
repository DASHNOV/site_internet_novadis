// Scène « Une détection, en trois temps » de la page Analyse d'image.
// Image : _sources/higgsfield/secteurs/industrie.png recadrée en 16:9 et retournée, pour ne pas répéter la page Industrie.
// Cadres en fraction de l'image [x0, y0, x1, y1]. Heure, règle et scores sont fictifs.

export type Box = readonly [number, number, number, number];
export type DetectionGroup = "guards" | "parked" | "intruders";
// tagEnd : étiquette calée sur le bord droit du cadre, quand un voisin occupe la place à droite.
export type Detection = { kind: "person" | "vehicle"; group: DetectionGroup; confidence: number; box: Box; tagEnd?: boolean };

export const analyticsScene = {
  solutionSlug: "ai-video-analytics",
  eyebrow: "Analyse d'image",
  title: "Une détection, en trois temps",
  image: "/novadis/images/analytics/portail-nuit.webp",
  scrollHint: "Faites défiler",
  steps: [
    {
      label: "Tout est détecté",
      text: "Le flux devient des métadonnées : chaque personne et chaque véhicule est détecté, classé et horodaté.",
    },
    {
      label: "La règle métier trie",
      text: "Le scénario défini avec vous écarte le personnel du poste de garde et les véhicules stationnés : seul ce qui sort de la règle reste.",
    },
    {
      label: "Une alerte qualifiée",
      text: "L'opérateur reçoit une seule alerte, priorisée, avec l'image et son contexte : la levée de doute prend quelques secondes.",
    },
  ],
  kinds: { person: "Personne", vehicle: "Véhicule" },
  detections: [
    { kind: "person", group: "intruders", confidence: 0.91, box: [0.554, 0.571, 0.58, 0.708], tagEnd: true },
    { kind: "person", group: "intruders", confidence: 0.88, box: [0.591, 0.56, 0.617, 0.708] },
    { kind: "vehicle", group: "parked", confidence: 0.82, box: [0.413, 0.603, 0.427, 0.628] },
    { kind: "person", group: "guards", confidence: 0.86, box: [0.803, 0.536, 0.815, 0.595] },
    { kind: "person", group: "guards", confidence: 0.93, box: [0.817, 0.555, 0.839, 0.595] },
    { kind: "person", group: "guards", confidence: 0.9, box: [0.844, 0.521, 0.858, 0.595] },
    { kind: "person", group: "guards", confidence: 0.95, box: [0.873, 0.521, 0.892, 0.594] },
  ] satisfies Detection[],
  // Verdict affiché sur chaque groupe quand la règle s'applique.
  verdicts: { guards: "Poste de garde · autorisé", parked: "Stationné · ignoré", intruders: "Hors règle" },
  guardsTag: "Personnes ×4",
  zone: {
    label: "Zone logistique · interdite 22 h – 6 h",
    points: [
      [0.15, 0.745],
      [0.64, 0.745],
      [0.64, 0.655],
      [0.47, 0.622],
      [0.38, 0.622],
      [0.15, 0.66],
    ],
  },
  counter: { detected: "Objets détectés", kept: "Hors règle" },
  hud: {
    camera: "Caméra 03 · Portail nord",
    source: "Caméra 03",
    rule: "Présence hors horaires",
    detail: "2 personnes · zone logistique",
    priority: "Priorité haute",
  },
  event: { title: "Alerte qualifiée", detail: "Portail nord · 23:14", logged: "Transmise à l'opérateur" },
};
