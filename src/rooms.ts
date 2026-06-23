export interface Room {
  name: string;
  /** Normalised horizontal position on the map image (0..1). */
  x: number;
  /** Normalised vertical position on the map image (0..1). */
  y: number;
}

// Calibrated room positions. To update: open the app with #edit, click rooms,
// then Export and paste the result here. After editing, run `npm run build`.
export const ROOMS: Room[] = [
  { name: "Ruteplanen", x: 0.762, y: 0.7527 },
  { name: "Kupeen", x: 0.716, y: 0.7211 },
  { name: "Kjøreboka", x: 0.7844, y: 0.6997 },
  { name: "Passasjeren", x: 0.7266, y: 0.6907 },
  { name: "Håndbrekket", x: 0.7354, y: 0.6659 },
  { name: "Billettluka", x: 0.6551, y: 0.7615 },
  { name: "Sporveksleren", x: 0.94, y: 0.6916 },
  { name: "Førerhuset", x: 0.8049, y: 0.7505 },
  { name: "Sittebenken", x: 0.8063, y: 0.9095 },
  { name: "Stoppestedet", x: 0.7848, y: 0.9084 },
  { name: "Konduktøren", x: 0.9258, y: 0.7472 },
];
