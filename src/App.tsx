import { Button } from "@sikt/sds-button";
import {
	Heading1,
	Heading2,
	Paragraph,
	ScreenReaderOnly,
} from "@sikt/sds-core";
import {
	AddIcon,
	CopyIcon,
	ExpandShowIcon,
	ExportIcon,
	SubtractIcon,
} from "@sikt/sds-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import mapSrc from "../floor-map.png";
import { MapEngine } from "./map-engine";
import { ROOMS, type Room, type RoomGroup } from "./rooms";

const EDIT_MODE = window.location.hash.toLowerCase() === "#edit";

export default function App() {
	const [rooms, setRooms] = useState<Room[]>(ROOMS);
	const [activeIndex, setActiveIndex] = useState(-1);
	const [activeGroup, setActiveGroup] = useState<RoomGroup>("room");
	const [live, setLive] = useState("");
	const [exportText, setExportText] = useState<string | null>(null);

	const viewportRef = useRef<HTMLDivElement>(null);
	const wrapperRef = useRef<HTMLDivElement>(null);
	const markerLayerRef = useRef<HTMLDivElement>(null);
	const imgRef = useRef<HTMLImageElement>(null);
	const engineRef = useRef<MapEngine | null>(null);

	// Keep live refs so engine callbacks (created once) read current values.
	const roomsRef = useRef(rooms);
	roomsRef.current = rooms;
	const activeGroupRef = useRef(activeGroup);
	activeGroupRef.current = activeGroup;

	// Create the engine once.
	useEffect(() => {
		if (
			!viewportRef.current ||
			!wrapperRef.current ||
			!markerLayerRef.current ||
			!imgRef.current
		) {
			return;
		}
		const engine = new MapEngine(
			viewportRef.current,
			wrapperRef.current,
			markerLayerRef.current,
			imgRef.current,
			{
				onActivate: (i) => {
					setActiveIndex(i);
					const r = roomsRef.current[i];
					if (r) setLive(`Viser ${r.name} på kartet.`);
				},
				onMapClick: (nx, ny) => {
					const group = activeGroupRef.current;
					const label = group === "team" ? "Teamnavn" : "Romnavn";
					const name = window.prompt(`${label} for dette stedet:`);
					if (!name) return;
					setRooms((prev) => [
						...prev,
						{ name: name.trim(), group, x: +nx.toFixed(4), y: +ny.toFixed(4) },
					]);
				},
				onRoomMoved: (i, x, y) => {
					setRooms((prev) =>
						prev.map((r, idx) => (idx === i ? { ...r, x, y } : r)),
					);
				},
				onRoomDeleted: (i) => {
					const r = roomsRef.current[i];
					if (r && window.confirm(`Slette «${r.name}»?`)) {
						setRooms((prev) => prev.filter((_, idx) => idx !== i));
					}
				},
				onRoomRegrouped: (i) => {
					setRooms((prev) =>
						prev.map((r, idx) =>
							idx === i
								? { ...r, group: r.group === "team" ? "room" : "team" }
								: r,
						),
					);
				},
			},
		);
		engine.setEditMode(EDIT_MODE);
		engineRef.current = engine;

		const img = imgRef.current;
		const onLoad = () => {
			engine.init();
			engine.setRooms(roomsRef.current);
		};
		if (img.complete && img.naturalWidth) onLoad();
		else img.addEventListener("load", onLoad);

		return () => {
			img.removeEventListener("load", onLoad);
			engine.destroy();
			engineRef.current = null;
		};
	}, []);

	// Push room changes into the engine.
	useEffect(() => {
		engineRef.current?.setRooms(rooms);
	}, [rooms]);

	const panTo = (index: number) => engineRef.current?.panToRoom(index);

	// Alphabetical view per group, keeping original indices for the engine.
	const grouped = useMemo(() => {
		const sortByName = (entries: { room: Room; index: number }[]) =>
			[...entries].sort((a, b) =>
				a.room.name.localeCompare(b.room.name, "nb", { sensitivity: "base" }),
			);
		const withIndex = rooms.map((room, index) => ({ room, index }));
		return {
			room: sortByName(withIndex.filter((e) => e.room.group === "room")),
			team: sortByName(withIndex.filter((e) => e.room.group === "team")),
		};
	}, [rooms]);

	const handleExport = () => {
		const body = rooms
			.map(
				(r) =>
					`  { name: ${JSON.stringify(r.name)}, group: ${JSON.stringify(r.group)}, x: ${r.x}, y: ${r.y} },`,
			)
			.join("\n");
		setExportText(`export const ROOMS: Room[] = [\n${body}\n];`);
	};

	const handleCopy = async () => {
		if (!exportText) return;
		try {
			await navigator.clipboard.writeText(exportText);
			setLive("Romdata kopiert til utklippstavlen.");
		} catch {
			setLive("Kopiering mislyktes – merk teksten og kopier manuelt.");
		}
	};

	return (
		<div className="layout">
			<div className="sidebar">
				<header className="sidebar-head">
					<Heading1 variant="application" size="m">
						Romfinner
					</Heading1>
				</header>

				{EDIT_MODE && (
					<section className="edit-panel" aria-label="Kalibreringsmodus">
						<Heading2 variant="application" size="xs">
							Kalibreringsmodus
						</Heading2>
						<Paragraph size="s">
							Velg gruppe nedenfor, og klikk et sted på kartet for å legge til
							en markør og skrive inn navnet. Dra en markør for å flytte den.
							Alt-klikk en markør for å bytte gruppe. Shift-klikk for å slette.
						</Paragraph>
						<div className="group-toggle" role="group" aria-label="Aktiv gruppe">
							<Button
								variant={activeGroup === "room" ? "strong" : "subtle"}
								size="small"
								aria-pressed={activeGroup === "room"}
								onClick={() => setActiveGroup("room")}
							>
								Møterom
							</Button>
							<Button
								variant={activeGroup === "team" ? "strong" : "subtle"}
								size="small"
								aria-pressed={activeGroup === "team"}
								onClick={() => setActiveGroup("team")}
							>
								Team
							</Button>
						</div>
						<Paragraph size="s" color="secondary">
							{grouped.room.length} møterom og {grouped.team.length} team
							definert.
						</Paragraph>
						<Button
							variant="subtle"
							size="small"
							icon={<ExportIcon />}
							iconVariant="left"
							onClick={handleExport}
						>
							Eksporter romdata
						</Button>
						{exportText !== null && (
							<div className="export-region">
								<label htmlFor="export-text" className="export-label">
									Kopier dette og erstatt ROOMS-arrayen i src/rooms.ts, og kjør
									deretter pnpm run build
								</label>
								<textarea
									id="export-text"
									className="export-text"
									readOnly
									value={exportText}
								/>
								<Button
									variant="subtle"
									size="small"
									icon={<CopyIcon />}
									iconVariant="left"
									onClick={handleCopy}
								>
									Kopier til utklippstavlen
								</Button>
							</div>
						)}
					</section>
				)}

				<nav className="rooms" aria-label="Alle markører">
					{(
						[
							{ group: "room", label: "Møterom", empty: "Ingen møterom definert ennå." },
							{ group: "team", label: "Team", empty: "Ingen team definert ennå." },
						] as const
					).map(({ group, label, empty }) => (
						<section
							key={group}
							className="room-section"
							aria-label={label}
						>
							<Heading2 variant="application" size="xs">
								<span
									className={`legend-dot legend-dot--${group}`}
									aria-hidden="true"
								/>
								{label}
							</Heading2>
							{grouped[group].length === 0 ? (
								<Paragraph size="s" color="secondary">
									{empty}
								</Paragraph>
							) : (
								<ul className="room-list">
									{grouped[group].map(({ room, index }) => (
										<li key={index}>
											<Button
												className="room-button"
												size="small"
												variant={activeIndex === index ? "strong" : "subtle"}
												aria-current={activeIndex === index ? "true" : undefined}
												onClick={() => panTo(index)}
											>
												{room.name}
											</Button>
										</li>
									))}
								</ul>
							)}
						</section>
					))}
				</nav>

				<footer className="sidebar-footer">
					<Paragraph size="s" color="secondary">
						© 2026 John-Magne Bredal
					</Paragraph>
				</footer>
			</div>

			<main className="map-main">
				<figure className="map-figure">
					<div
						className="map-viewport"
						ref={viewportRef}
						tabIndex={0}
						role="application"
						aria-label="Plantegning. Dra for å panorere, rull for å zoome. Bruk piltastene for å panorere og pluss eller minus for å zoome. Velg et rom fra listen for å hoppe til det."
					>
						<div className="map-wrapper" ref={wrapperRef}>
							<img
								ref={imgRef}
								src={mapSrc}
								alt="Plantegning av kontoret som viser plasseringen av alle møterom. Bruk romlisten for å finne et bestemt rom."
							/>
						</div>
						<div
							className="marker-layer"
							ref={markerLayerRef}
							aria-hidden="true"
						/>
						<div className="map-controls">
							<Button
								variant="subtle"
								iconVariant="only"
								icon={<AddIcon />}
								onClick={() => engineRef.current?.zoomBy(1.2)}
							>
								Zoom inn
							</Button>
							<Button
								variant="subtle"
								iconVariant="only"
								icon={<SubtractIcon />}
								onClick={() => engineRef.current?.zoomBy(1 / 1.2)}
							>
								Zoom ut
							</Button>
							<Button
								variant="subtle"
								iconVariant="only"
								icon={<ExpandShowIcon />}
								onClick={() => {
									engineRef.current?.fit();
									setLive("Visning tilbakestilt til hele kartet.");
								}}
							>
								Tilbakestill visning til hele kartet
							</Button>
						</div>
					</div>
					<ScreenReaderOnly>
						Plantegning av møterommene. Romlisten navngir alle rommene som vises
						på kartet; å velge et rom panorerer og zoomer kartet til
						plasseringen.
					</ScreenReaderOnly>
				</figure>
			</main>

			<ScreenReaderOnly role="status" aria-live="polite">
				{live}
			</ScreenReaderOnly>
		</div>
	);
}
