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

export const planAnimation = {
  size: { width: 1248, height: 832 },
  // La feuille est vue en perspective : les caméras sont tracées dans le repère du plan (origine au coin gauche,
  // axes le long des deux murs principaux), puis projetées sur la photo par cette matrice.
  plane: [0.852, -0.523, 0.913, 0.409, 265, 515],
  // Position dans le repère du plan, direction du champ de vision en degrés, portée.
  cameras: [
    { x: 25, y: 30, aim: 45, reach: 75 },
    { x: 330, y: 75, aim: 100, reach: 58 },
    { x: 150, y: 330, aim: -50, reach: 75 },
    { x: 425, y: 335, aim: -130, reach: 68 },
  ],
};
