import { useEffect, useMemo, useRef, useState } from "react";
import { Heading1, Heading2, Paragraph, ScreenReaderOnly } from "@sikt/sds-core";
import { Button } from "@sikt/sds-button";
import { Combobox } from "@sikt/sds-combobox";
import type { ComboboxItem } from "@sikt/sds-combobox";
import { AddIcon, SubtractIcon, ExpandShowIcon, ExportIcon, CopyIcon } from "@sikt/sds-icons";
import { MapEngine } from "./map-engine";
import { ROOMS, type Room } from "./rooms";
import mapSrc from "../floor-map.png";

const EDIT_MODE = window.location.hash.toLowerCase() === "#edit";

export default function App() {
  const [rooms, setRooms] = useState<Room[]>(ROOMS);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [live, setLive] = useState("");
  const [exportText, setExportText] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const markerLayerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const engineRef = useRef<MapEngine | null>(null);

  // Keep a live ref so engine callbacks (created once) read current rooms.
  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;

  // Create the engine once.
  useEffect(() => {
    if (!viewportRef.current || !wrapperRef.current || !markerLayerRef.current || !imgRef.current) {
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
          if (r) setLive(`Showing ${r.name} on the map.`);
        },
        onMapClick: (nx, ny) => {
          const name = window.prompt("Room name for this location:");
          if (!name) return;
          setRooms((prev) => [...prev, { name: name.trim(), x: +nx.toFixed(4), y: +ny.toFixed(4) }]);
        },
        onRoomMoved: (i, x, y) => {
          setRooms((prev) => prev.map((r, idx) => (idx === i ? { ...r, x, y } : r)));
        },
        onRoomDeleted: (i) => {
          const r = roomsRef.current[i];
          if (r && window.confirm(`Delete "${r.name}"?`)) {
            setRooms((prev) => prev.filter((_, idx) => idx !== i));
          }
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

  // Alphabetical view of rooms, keeping original indices for the engine.
  const sorted = useMemo(
    () =>
      rooms
        .map((room, index) => ({ room, index }))
        .sort((a, b) => a.room.name.localeCompare(b.room.name, "nb", { sensitivity: "base" })),
    [rooms],
  );

  const options = useMemo(
    () => sorted.map(({ room, index }) => ({ label: room.name, value: String(index) })),
    [sorted],
  );

  const onSelectedChange = (value: ComboboxItem | null) => {
    if (value && typeof value.value === "string") panTo(Number(value.value));
  };

  const handleExport = () => {
    const body = rooms.map((r) => `  { name: ${JSON.stringify(r.name)}, x: ${r.x}, y: ${r.y} },`).join("\n");
    setExportText(`export const ROOMS: Room[] = [\n${body}\n];`);
  };

  const handleCopy = async () => {
    if (!exportText) return;
    try {
      await navigator.clipboard.writeText(exportText);
      setLive("Room data copied to clipboard.");
    } catch {
      setLive("Copy failed — select the text and copy manually.");
    }
  };

  return (
    <div className="layout">
      <div className="sidebar">
        <header className="sidebar-head">
          <Heading1 variant="application" size="m">
            Meeting Room Finder
          </Heading1>
          <div className="search">
            <Combobox
              label="Search rooms"
              helpText="Type a name, then choose from the list"
              lang="nb"
              options={options}
              onSelectedChange={onSelectedChange as (value: ComboboxItem | null) => void}
            />
          </div>
        </header>

        {EDIT_MODE && (
          <section className="edit-panel" aria-label="Calibration mode">
            <Heading2 variant="application" size="xs">
              Calibration mode
            </Heading2>
            <Paragraph size="s">
              Click a spot on the map to add a room, then type its name. Drag a marker to reposition
              it. Shift-click a marker to delete it.
            </Paragraph>
            <Paragraph size="s" color="secondary">
              {rooms.length} room{rooms.length === 1 ? "" : "s"} defined.
            </Paragraph>
            <Button variant="subtle" size="small" icon={<ExportIcon />} iconVariant="left" onClick={handleExport}>
              Export room data
            </Button>
            {exportText !== null && (
              <div className="export-region">
                <label htmlFor="export-text" className="export-label">
                  Copy this and replace the ROOMS array in src/rooms.ts, then run npm run build
                </label>
                <textarea id="export-text" className="export-text" readOnly value={exportText} />
                <Button variant="subtle" size="small" icon={<CopyIcon />} iconVariant="left" onClick={handleCopy}>
                  Copy to clipboard
                </Button>
              </div>
            )}
          </section>
        )}

        <nav className="rooms" aria-label="All meeting rooms">
          <Heading2 variant="application" size="xs">
            All rooms
          </Heading2>
          <ul className="room-list">
            {sorted.map(({ room, index }) => (
              <li key={index}>
                <Button
                  className="room-button"
                  variant={activeIndex === index ? "strong" : "subtle"}
                  aria-current={activeIndex === index ? "true" : undefined}
                  onClick={() => panTo(index)}
                >
                  {room.name}
                </Button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <main className="map-main">
        <figure className="map-figure">
          <div
            className="map-viewport"
            ref={viewportRef}
            tabIndex={0}
            role="application"
            aria-label="Floor map. Drag to pan, scroll to zoom. Use arrow keys to pan and plus or minus to zoom. Select a room from the list or search to jump to it."
          >
            <div className="map-wrapper" ref={wrapperRef}>
              <img
                ref={imgRef}
                src={mapSrc}
                alt="Office floor map showing the locations of all meeting rooms. Use the room list to locate a specific room."
              />
            </div>
            <div className="marker-layer" ref={markerLayerRef} aria-hidden="true" />
            <div className="map-controls">
              <Button variant="subtle" iconVariant="only" icon={<AddIcon />} onClick={() => engineRef.current?.zoomBy(1.2)}>
                Zoom in
              </Button>
              <Button variant="subtle" iconVariant="only" icon={<SubtractIcon />} onClick={() => engineRef.current?.zoomBy(1 / 1.2)}>
                Zoom out
              </Button>
              <Button
                variant="subtle"
                iconVariant="only"
                icon={<ExpandShowIcon />}
                onClick={() => {
                  engineRef.current?.fit();
                  setLive("View reset to fit the whole map.");
                }}
              >
                Reset view to fit the whole map
              </Button>
            </div>
          </div>
          <ScreenReaderOnly>
            Floor map of the meeting rooms. The room list names every room shown on the map;
            selecting a room pans and zooms the map to its location.
          </ScreenReaderOnly>
        </figure>
      </main>

      <ScreenReaderOnly role="status" aria-live="polite">
        {live}
      </ScreenReaderOnly>
    </div>
  );
}
