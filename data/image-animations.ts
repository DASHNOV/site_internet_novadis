// Calques animés posés sur des photos existantes (point avec Alexis du 16/12/2026) : des animations légères,
// sans vidéo. Coordonnées en pixels de l'image source, à remesurer si l'image change.

export const keypadAnimation = {
  solutionSlug: "intrusion-detection",
  // Le visuel vient du CMS : l'animation ne s'affiche que sur cette photo, jamais sur une image qui la remplacerait.
  imagePattern: /\/intrusion(-\d+)?\.webp$/,
  size: { width: 1200, height: 896 },
  // Le code saisi, touche par touche.
  keys: [
    { label: "1", x: 508, y: 426 },
    { label: "2", x: 560, y: 426 },
    { label: "6", x: 610, y: 468 },
    { label: "9", x: 610, y: 511 },
  ],
  led: { x: 481, y: 331 },
  screen: { x: 515, y: 305, width: 135, height: 61 },
};
