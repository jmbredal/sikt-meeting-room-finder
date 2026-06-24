/** Which marker group an entry belongs to: a meeting room or a team's seating. */
export type RoomGroup = "room" | "team";

export interface Room {
	name: string;
	/** Marker group — drives sidebar section and marker color. */
	group: RoomGroup;
	/** Normalised horizontal position on the map image (0..1). */
	x: number;
	/** Normalised vertical position on the map image (0..1). */
	y: number;
}

// Calibrated marker positions (meeting rooms and teams). To update: open the
// app with #edit, pick the active group, click to place markers, Alt-click a
// marker to switch its group, then Export and paste the result here. After
// editing, run `pnpm run build`.
export const ROOMS: Room[] = [
	{ name: "Ruteplanen", group: "room", x: 0.762, y: 0.7527 },
	{ name: "Kupeen", group: "room", x: 0.716, y: 0.7211 },
	{ name: "Kjøreboka", group: "room", x: 0.7844, y: 0.6997 },
	{ name: "Passasjeren", group: "room", x: 0.7266, y: 0.6907 },
	{ name: "Håndbrekket", group: "room", x: 0.7354, y: 0.6659 },
	{ name: "Billettluka", group: "room", x: 0.6551, y: 0.7615 },
	{ name: "Sporveksleren", group: "room", x: 0.94, y: 0.6916 },
	{ name: "Førerhuset", group: "room", x: 0.8049, y: 0.7505 },
	{ name: "Sittebenken", group: "room", x: 0.8063, y: 0.9095 },
	{ name: "Stoppestedet", group: "room", x: 0.7848, y: 0.9084 },
	{ name: "Konduktøren", group: "room", x: 0.9258, y: 0.7472 },
	{ name: "Læremiddelkatalogen", group: "team", x: 0.5685, y: 0.7673 },
	{
		name: "Tryggere Digital Læring (TDL)",
		group: "team",
		x: 0.4291,
		y: 0.9076,
	},
	{ name: "Kundeportalen", group: "team", x: 0.3546, y: 0.9075 },
	{ name: "Feide Kjerneteam", group: "team", x: 0.2373, y: 0.9062 },
	{ name: "Feide Rådgiverteam", group: "team", x: 0.3777, y: 0.7634 },
];
