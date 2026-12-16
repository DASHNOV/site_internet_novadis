import type { A8IconName } from "@/components/amadeus/a8-icons";

// Reconstitution de l'écran « Centre de contrôle » d'Amadeus 8 (version 1.160) pour la page Contrôle d'accès.
// Toutes les données sont fictives : site « Campus Démo », personnes et horaires inventés.

export type ConsoleSymbol = { id: string; icon: A8IconName; x: number; y: number; open?: boolean };
export type ConsoleAlarm = { label: string; place: string; symbol: string };
export type ConsolePerson = { name: string; role: string; photo: string };

const photo = (index: number) => `/novadis/images/amadeus8/p${index}.jpg`;

export const amadeusConsole = {
  solutionSlug: "access-control",

  section: {
    caption: "Reconstitution de l'écran Centre de contrôle d'Amadeus 8 — données fictives.",
    // Aide de lecture : Alexis (16/12) ne comprenait ni les badges ni les pastilles numérotées.
    help:
      "Chaque badge présenté s'affiche à droite, avec la photo du porteur. Chaque alarme apparaît à gauche, et son équipement passe au rouge sur le plan. Les numéros renvoient aux explications ci-dessous.",
    legends: [
      { title: "Alarmes en temps réel", text: "Chaque alarme arrive horodatée et se suit jusqu'à sa clôture." },
      { title: "Plan interactif", text: "Portes, lecteurs, caméras et détecteurs changent d'état sur le plan." },
      { title: "Vidéo associée", text: "La caméra la plus proche s'affiche avec l'alarme." },
      { title: "Évènements d'accès", text: "Chaque passage de badge remonte avec la photo du porteur." },
    ],
  },

  window: { title: "Amadeus8 - 1.160.4", module: "Sécurité" },
  toolbar: {
    tasks: "0 Tâches",
    pending: "En attente",
    acknowledgement: (count: number) => `(${count} Acquittement)`,
    closeAll: "Fermer tout",
    arrangeAll: "Réorganiser tout",
    help: "Aide",
    user: "Bonjour admin",
    logout: "Déconnexion",
  },
  modules: [
    "Afficher les évènements",
    "Journal des événements",
    "Affichage Photo",
    "Groupes d'alarmes",
    "Vidéo",
    "Centre de contrôle",
    "Présence sur site",
    "Localisation",
  ],
  activeModule: "Centre de contrôle",
  tabs: ["Journal des événements", "Sécurité vidéo", "Centre de contrôle - Bâtiment A · Niveau 1"],
  breadcrumb: ["Campus Démo", "Bâtiment A", "Niveau 1"],
  refreshTree: "Rafraîchir l'arborescence",
  sortAlarms: "Trier les alarmes par arrivée la plus récente",
  search: "Recherche",
  tree: [
    { label: "Campus Démo", depth: 0, folder: true, open: true },
    { label: "Vue générale", depth: 1, open: true },
    { label: "Bâtiment A", depth: 2, open: true },
    { label: "Rez-de-chaussée", depth: 3 },
    { label: "Niveau 1", depth: 3, selected: true },
    { label: "Niveau 2", depth: 3 },
    { label: "Sous-sol · Parking", depth: 3 },
    { label: "Bâtiment B", depth: 2 },
    { label: "Logistique", depth: 2 },
    { label: "Périmètre extérieur", depth: 2 },
    { label: "Légende", depth: 1 },
  ],

  alarmsTitle: "Alarmes",
  accessTitle: "Évènements d'accès",
  status: {
    active: "Début d'alarme (Immédiat)",
    acknowledged: "Acquittée",
    closed: "Terminée",
  },

  plan: {
    nameLabel: "Nom du plan",
    name: "Bâtiment A · Niveau 1",
    descriptionLabel: "Description",
    description: "Bureaux, salle serveurs, accueil étage",
    show: "Afficher",
    autoSelect: "Sélection automatique de la dernière alarme",
    locate: "Localiser",
    rooms: [
      { label: "DIRECTION", x: 135, y: 82 },
      { label: "SALLE DE RÉUNION", x: 345, y: 82 },
      { label: "OPEN SPACE", x: 700, y: 285 },
      { label: "SALLE SERVEURS", x: 876, y: 254 },
      { label: "CIRCULATION", x: 500, y: 328 },
      { label: "ACCUEIL ÉTAGE", x: 135, y: 585 },
      { label: "LOCAL TECHNIQUE", x: 311, y: 460 },
      { label: "PALIER", x: 456, y: 372 },
      { label: "STOCK", x: 640, y: 590 },
      { label: "CAFÉTÉRIA", x: 860, y: 590 },
    ],
    symbols: [
      { id: "porte-direction", icon: "Door", x: 130, y: 300 },
      { id: "porte-reunion", icon: "Door", x: 310, y: 300 },
      { id: "porte-open-space", icon: "Door", x: 569, y: 300 },
      { id: "porte-serveurs", icon: "Door", x: 839, y: 277 },
      { id: "porte-technique", icon: "Door", x: 299, y: 339 },
      { id: "porte-stock", icon: "Door", x: 569, y: 362 },
      { id: "porte-cafeteria", icon: "OpenDoor", x: 769, y: 362, open: true },
      { id: "porte-accueil", icon: "Door", x: 179, y: 362 },
      { id: "lecteur-serveurs", icon: "Reader", x: 797, y: 196 },
      { id: "camera-est", icon: "Camera", x: 926, y: 298 },
      { id: "camera-ouest", icon: "Camera", x: 48, y: 316 },
      { id: "camera-serveurs", icon: "PtzCamera", x: 926, y: 46 },
      { id: "detecteur-couloir", icon: "Detector", x: 680, y: 312 },
      { id: "detecteur-open-space", icon: "Detector", x: 760, y: 60 },
      { id: "infrarouge-accueil", icon: "Infrared", x: 130, y: 470 },
      { id: "infrarouge-direction", icon: "Infrared", x: 194, y: 50 },
      { id: "climatisation", icon: "AirCondition", x: 930, y: 186 },
      { id: "fumee-technique", icon: "SmokeDetector", x: 285, y: 500 },
      { id: "lien-niveau-2", icon: "Map", x: 444, y: 552 },
    ] satisfies ConsoleSymbol[],
  },

  cameras: [
    { title: "CAM-EXT-07 Clôture Nord", number: 2, src: "/novadis/images/amadeus8/camera-cloture.webp" },
    { title: "CAM-A1-04 Salle serveurs", number: 4, src: "/novadis/images/amadeus8/camera-serveurs.webp", alert: true },
  ],
  live: "Live",

  date: "02/12/2026",
  startTime: "09:41:12",

  // Alarmes jouées en boucle : la première arrivée est en tête de liste.
  alarms: [
    { label: "Porte forcée", place: "Salle serveurs", symbol: "porte-serveurs" },
    { label: "Porte maintenue ouverte", place: "Local technique", symbol: "porte-technique" },
    { label: "Détection de mouvement", place: "Couloir Est", symbol: "detecteur-couloir" },
    { label: "Accès refusé répété", place: "Lecteur Salle serveurs", symbol: "lecteur-serveurs" },
    { label: "Perte vidéo", place: "Caméra Salle serveurs", symbol: "camera-serveurs" },
    { label: "Détection fumée", place: "Local technique", symbol: "fumee-technique" },
    { label: "Porte forcée", place: "Stock", symbol: "porte-stock" },
  ] satisfies ConsoleAlarm[],

  people: [
    { name: "Martin Claire", role: "Employée", photo: photo(1) },
    { name: "Lefèvre Thomas", role: "Employé", photo: photo(2) },
    { name: "Garnier Sophie", role: "Prestataire", photo: photo(3) },
    { name: "Bernard Amine", role: "Visiteur", photo: photo(4) },
    { name: "Roux Julie", role: "Employée", photo: photo(5) },
    { name: "Petit Nicolas", role: "Logistique", photo: photo(6) },
  ] satisfies ConsolePerson[],
  readers: [
    "Lecteur Hall – Entrée 1",
    "Lecteur Open space",
    "Lecteur Parking – Niv. -1",
    "Lecteur Stock",
    "Lecteur Cafétéria",
    "Lecteur Direction",
  ],
  denied: "Salle serveurs – refusé",
};
