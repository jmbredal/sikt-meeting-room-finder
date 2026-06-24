import type { Room } from "./rooms";

export interface MapEngineCallbacks {
  /** A room became the active/highlighted one (jump-to, search, list click). */
  onActivate?: (index: number) => void;
  /** Edit mode: the user clicked an empty spot on the map (normalised x/y). */
  onMapClick?: (nx: number, ny: number) => void;
  /** Edit mode: a marker was dragged to a new normalised position. */
  onRoomMoved?: (index: number, x: number, y: number) => void;
  /** Edit mode: a marker was shift-clicked to delete. */
  onRoomDeleted?: (index: number) => void;
  /** Edit mode: a marker was alt-clicked to switch its group. */
  onRoomRegrouped?: (index: number) => void;
}

const MIN_SCALE_FACTOR = 0.8; // relative to fit scale
const MAX_SCALE = 8;
const ZOOM_TO_ROOM_FACTOR = 4; // jump-to-room zoom = fit * 4 (user-tuned)

/**
 * Imperative pan/zoom + marker engine. React owns the room data; this engine
 * owns the transform and the marker DOM for 60fps panning without re-renders.
 */
export class MapEngine {
  private viewport: HTMLDivElement;
  private wrapper: HTMLDivElement;
  private markerLayer: HTMLDivElement;
  private img: HTMLImageElement;
  private cb: MapEngineCallbacks;

  private imgW = 0;
  private imgH = 0;
  private scale = 1;
  private tx = 0;
  private ty = 0;
  private fitScale = 1;

  private rooms: Room[] = [];
  private markerEls = new Map<number, HTMLDivElement>();
  private activeIndex = -1;
  private editMode = false;
  private reduceMotion = false;

  private dragging = false;
  private movedDuringDrag = false;
  private lastX = 0;
  private lastY = 0;
  private markerDrag: { index: number; el: HTMLElement } | null = null;
  private animId: number | null = null;

  constructor(
    viewport: HTMLDivElement,
    wrapper: HTMLDivElement,
    markerLayer: HTMLDivElement,
    img: HTMLImageElement,
    cb: MapEngineCallbacks = {},
  ) {
    this.viewport = viewport;
    this.wrapper = wrapper;
    this.markerLayer = markerLayer;
    this.img = img;
    this.cb = cb;
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.attach();
  }

  // ---- lifecycle ----------------------------------------------------------
  private attach() {
    this.viewport.addEventListener("wheel", this.onWheel, { passive: false });
    this.viewport.addEventListener("pointerdown", this.onPointerDown);
    this.viewport.addEventListener("pointermove", this.onPointerMove);
    this.viewport.addEventListener("pointerup", this.onPointerUp);
    this.viewport.addEventListener("pointercancel", this.onPointerUp);
    this.viewport.addEventListener("click", this.onClick);
    this.viewport.addEventListener("keydown", this.onKeyDown);
    this.markerLayer.addEventListener("pointerdown", this.onMarkerPointerDown);
    this.markerLayer.addEventListener("pointermove", this.onMarkerPointerMove);
    this.markerLayer.addEventListener("pointerup", this.onMarkerPointerUp);
    window.addEventListener("resize", this.onResize);
  }

  destroy() {
    this.viewport.removeEventListener("wheel", this.onWheel);
    this.viewport.removeEventListener("pointerdown", this.onPointerDown);
    this.viewport.removeEventListener("pointermove", this.onPointerMove);
    this.viewport.removeEventListener("pointerup", this.onPointerUp);
    this.viewport.removeEventListener("pointercancel", this.onPointerUp);
    this.viewport.removeEventListener("click", this.onClick);
    this.viewport.removeEventListener("keydown", this.onKeyDown);
    this.markerLayer.removeEventListener("pointerdown", this.onMarkerPointerDown);
    this.markerLayer.removeEventListener("pointermove", this.onMarkerPointerMove);
    this.markerLayer.removeEventListener("pointerup", this.onMarkerPointerUp);
    window.removeEventListener("resize", this.onResize);
    if (this.animId) cancelAnimationFrame(this.animId);
  }

  /** Call once the image has loaded so natural dimensions are known. */
  init() {
    this.imgW = this.img.naturalWidth;
    this.imgH = this.img.naturalHeight;
    this.wrapper.style.width = this.imgW + "px";
    this.wrapper.style.height = this.imgH + "px";
    this.buildMarkers();
    this.fit();
  }

  setEditMode(on: boolean) {
    this.editMode = on;
  }

  // ---- transform ----------------------------------------------------------
  private apply() {
    this.wrapper.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
    this.updateMarkers();
  }

  private size() {
    const r = this.viewport.getBoundingClientRect();
    return { w: r.width, h: r.height, left: r.left, top: r.top };
  }

  private computeFit() {
    const { w, h } = this.size();
    if (this.imgW && this.imgH && w && h) {
      this.fitScale = Math.min(w / this.imgW, h / this.imgH);
    }
  }

  private clampScale(s: number) {
    return Math.max(this.fitScale * MIN_SCALE_FACTOR, Math.min(MAX_SCALE, s));
  }

  private clampPan() {
    const { w, h } = this.size();
    const sw = this.imgW * this.scale;
    const sh = this.imgH * this.scale;
    const margin = 80;
    if (sw <= w) this.tx = (w - sw) / 2;
    else this.tx = Math.min(margin, Math.max(w - sw - margin, this.tx));
    if (sh <= h) this.ty = (h - sh) / 2;
    else this.ty = Math.min(margin, Math.max(h - sh - margin, this.ty));
  }

  fit() {
    this.computeFit();
    this.scale = this.fitScale;
    this.clampPan();
    this.apply();
  }

  private zoomAt(px: number, py: number, factor: number) {
    const ns = this.clampScale(this.scale * factor);
    if (ns === this.scale) return;
    const imgX = (px - this.tx) / this.scale;
    const imgY = (py - this.ty) / this.scale;
    this.scale = ns;
    this.tx = px - imgX * this.scale;
    this.ty = py - imgY * this.scale;
    this.clampPan();
    this.apply();
  }

  zoomBy(factor: number) {
    const { w, h } = this.size();
    this.zoomAt(w / 2, h / 2, factor);
  }

  // ---- markers ------------------------------------------------------------
  setRooms(rooms: Room[]) {
    this.rooms = rooms;
    this.buildMarkers();
  }

  private buildMarkers() {
    this.markerLayer.innerHTML = "";
    this.markerEls.clear();
    this.rooms.forEach((room, i) => {
      const el = document.createElement("div");
      el.className = "marker";
      el.classList.add(room.group === "team" ? "marker--team" : "marker--room");
      el.dataset.index = String(i);
      const label = document.createElement("span");
      label.className = "marker__label";
      label.textContent = room.name;
      const pin = document.createElement("span");
      pin.className = "marker__pin";
      el.appendChild(label);
      el.appendChild(pin);
      this.markerLayer.appendChild(el);
      this.markerEls.set(i, el);
    });
    if (this.activeIndex >= this.rooms.length) this.activeIndex = -1;
    this.updateMarkers();
  }

  private updateMarkers() {
    const { w, h } = this.size();
    this.rooms.forEach((room, i) => {
      const el = this.markerEls.get(i);
      if (!el) return;
      const x = this.tx + room.x * this.imgW * this.scale;
      const y = this.ty + room.y * this.imgH * this.scale;
      const onScreen = x >= -40 && x <= w + 40 && y >= -40 && y <= h + 40;
      el.style.display = onScreen ? "block" : "none";
      el.style.left = x + "px";
      el.style.top = y + "px";
      el.classList.toggle("marker--edit", this.editMode);
    });
  }

  // ---- animated jump-to ---------------------------------------------------
  private easeInOut(t: number) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  private animateTo(tS: number, tTx: number, tTy: number) {
    if (this.animId) cancelAnimationFrame(this.animId);
    if (this.reduceMotion) {
      this.scale = tS;
      this.tx = tTx;
      this.ty = tTy;
      this.apply();
      return;
    }
    const sS = this.scale;
    const sTx = this.tx;
    const sTy = this.ty;
    const dur = 450;
    let start: number | null = null;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const k = Math.min(1, (ts - start) / dur);
      const e = this.easeInOut(k);
      this.scale = sS + (tS - sS) * e;
      this.tx = sTx + (tTx - sTx) * e;
      this.ty = sTy + (tTy - sTy) * e;
      this.apply();
      if (k < 1) this.animId = requestAnimationFrame(step);
    };
    this.animId = requestAnimationFrame(step);
  }

  panToRoom(i: number) {
    const room = this.rooms[i];
    if (!room) return;
    const { w, h } = this.size();
    const targetScale = this.clampScale(Math.max(this.scale, this.fitScale * ZOOM_TO_ROOM_FACTOR));
    const tTx = w / 2 - room.x * this.imgW * targetScale;
    const tTy = h / 2 - room.y * this.imgH * targetScale;
    this.animateTo(targetScale, tTx, tTy);
    this.setActive(i);
    this.cb.onActivate?.(i);
  }

  setActive(i: number) {
    this.activeIndex = i;
    this.markerEls.forEach((el, idx) => {
      if (idx === i) {
        el.classList.remove("marker--active");
        void el.offsetWidth; // retrigger pulse animation
        el.classList.add("marker--active");
      } else {
        el.classList.remove("marker--active");
      }
    });
  }

  // ---- pointer / wheel / keyboard handlers --------------------------------
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const { left, top } = this.size();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    this.zoomAt(e.clientX - left, e.clientY - top, factor);
  };

  private onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest(".map-controls")) return;
    if (this.editMode && target.closest(".marker")) return; // marker drag handled separately
    this.dragging = true;
    this.movedDuringDrag = false;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.viewport.classList.add("is-dragging");
    this.viewport.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) this.movedDuringDrag = true;
    this.tx += dx;
    this.ty += dy;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.clampPan();
    this.apply();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;
    this.viewport.classList.remove("is-dragging");
    try {
      this.viewport.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  private onClick = (e: MouseEvent) => {
    if (!this.editMode || this.movedDuringDrag) return;
    const target = e.target as HTMLElement;
    if (target.closest(".map-controls") || target.closest(".marker")) return;
    const { left, top } = this.size();
    const nx = (e.clientX - left - this.tx) / (this.imgW * this.scale);
    const ny = (e.clientY - top - this.ty) / (this.imgH * this.scale);
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
    this.cb.onMapClick?.(nx, ny);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const step = 60;
    switch (e.key) {
      case "ArrowUp":
        this.ty += step;
        break;
      case "ArrowDown":
        this.ty -= step;
        break;
      case "ArrowLeft":
        this.tx += step;
        break;
      case "ArrowRight":
        this.tx -= step;
        break;
      case "+":
      case "=":
        this.zoomBy(1.2);
        return;
      case "-":
      case "_":
        this.zoomBy(1 / 1.2);
        return;
      default:
        return;
    }
    e.preventDefault();
    this.clampPan();
    this.apply();
  };

  private onResize = () => {
    this.computeFit();
    this.clampPan();
    this.apply();
  };

  // ---- edit-mode marker drag / delete ------------------------------------
  private onMarkerPointerDown = (e: PointerEvent) => {
    if (!this.editMode) return;
    const el = (e.target as HTMLElement).closest(".marker") as HTMLElement | null;
    if (!el) return;
    const i = Number(el.dataset.index);
    if (e.shiftKey) {
      this.cb.onRoomDeleted?.(i);
      return;
    }
    if (e.altKey) {
      this.cb.onRoomRegrouped?.(i);
      return;
    }
    this.markerDrag = { index: i, el };
    el.setPointerCapture(e.pointerId);
    e.stopPropagation();
  };

  private onMarkerPointerMove = (e: PointerEvent) => {
    if (!this.markerDrag) return;
    const { left, top } = this.size();
    const nx = Math.min(1, Math.max(0, (e.clientX - left - this.tx) / (this.imgW * this.scale)));
    const ny = Math.min(1, Math.max(0, (e.clientY - top - this.ty) / (this.imgH * this.scale)));
    // Move the marker live; commit on pointer-up.
    const el = this.markerDrag.el;
    el.style.left = this.tx + nx * this.imgW * this.scale + "px";
    el.style.top = this.ty + ny * this.imgH * this.scale + "px";
    el.dataset.dragX = String(+nx.toFixed(4));
    el.dataset.dragY = String(+ny.toFixed(4));
  };

  private onMarkerPointerUp = (e: PointerEvent) => {
    if (!this.markerDrag) return;
    const { index, el } = this.markerDrag;
    try {
      el.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const x = el.dataset.dragX ? Number(el.dataset.dragX) : this.rooms[index].x;
    const y = el.dataset.dragY ? Number(el.dataset.dragY) : this.rooms[index].y;
    this.markerDrag = null;
    this.cb.onRoomMoved?.(index, x, y);
  };
}
