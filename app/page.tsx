"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SeatDialog from "../components/SeatDialog";
import SeatTooltip from "../components/SeatTooltip";
import { useSeatStore, AMENITY_LABELS } from "../hooks/useSeatStore";

const SVG_PATH = "/floorplan.svg";
const SVG_VIEWBOX_W = 3255;
const SVG_VIEWBOX_H = 1159;
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.12;
const SEAT_ID_RE = /^seat1-id /;
const NS = "http://www.w3.org/2000/svg";

interface TooltipState {
  seatId: string;
  anchorRect: DOMRect;
}

export default function SeatMapPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const panStartClientRef = useRef({ x: 0, y: 0 });

  // We no longer store svgMarkup in state — we inject directly into the DOM
  // via svgWrapRef so React never re-renders over our injected hit rects.
  const svgLoadedRef = useRef(false);

  const [hitAreasReady, setHitAreasReady] = useState(false);
  const [svgReady, setSvgReady] = useState(false); // just for loading spinner
  const [zoom, setZoom] = useState(0.45);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const hasMovedRef = useRef(false);

  const [dialogSeatId, setDialogSeatId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const { seats, saveSeat, deleteSeat, getSeat } = useSeatStore();

  // ── 1. Fetch SVG and inject directly into DOM (bypasses React re-render) ──
  useEffect(() => {
    if (svgLoadedRef.current) return;
    svgLoadedRef.current = true;

    fetch(SVG_PATH)
      .then((r) => r.text())
      .then((markup) => {
        const wrap = svgWrapRef.current;
        if (!wrap) return;
        // Set innerHTML once — React will never touch this div again
        // because we removed dangerouslySetInnerHTML from JSX
        wrap.innerHTML = markup;
        console.log("[SeatMap] SVG injected into DOM, length:", markup.length);
        setSvgReady(true);
      })
      .catch((err) => console.error("[SeatMap] Failed to fetch SVG:", err));
  }, []);

  // ── 2. After SVG is in DOM: inject hit-area rects ─────────────────────────
  useEffect(() => {
    if (!svgReady) return;

    const timer = setTimeout(() => {
      const wrap = svgWrapRef.current;
      if (!wrap) return;
      const svgEl = wrap.querySelector("svg");
      if (!svgEl) {
        console.warn("[SeatMap] No <svg> found");
        return;
      }

      wrap.querySelectorAll(".seat-hit").forEach((el) => el.remove());

      const allGroups = Array.from(wrap.querySelectorAll<SVGGElement>("g[id]"));
      console.log("[SeatMap] Total g[id]:", allGroups.length);

      const groups = allGroups.filter((g) => {
        if (!SEAT_ID_RE.test(g.id)) return false;
        const parent = g.parentElement;
        return !(parent && SEAT_ID_RE.test(parent.id ?? ""));
      });

      console.log("[SeatMap] Seat groups matched:", groups.length);

      let injected = 0;
      groups.forEach((group) => {
        try {
          const bbox = group.getBBox();
          if (!bbox || bbox.width === 0 || bbox.height === 0) return;
          const rect = document.createElementNS(NS, "rect");
          rect.setAttribute("x", String(bbox.x));
          rect.setAttribute("y", String(bbox.y));
          rect.setAttribute("width", String(bbox.width));
          rect.setAttribute("height", String(bbox.height));
          rect.setAttribute("fill", "transparent");
          rect.setAttribute("stroke", "none");
          rect.setAttribute("data-seat-id", group.id);
          rect.classList.add("seat-hit");
          rect.style.cursor = "pointer";
          rect.style.pointerEvents = "all";
          group.appendChild(rect);
          injected++;
        } catch (err) {
          console.warn("[SeatMap] getBBox failed:", group.id, err);
        }
      });

      console.log("[SeatMap] Hit rects injected:", injected);
      console.log("[SeatMap] Hit rects in DOM after inject:", wrap.querySelectorAll(".seat-hit").length);
      setHitAreasReady(true);
    }, 300);

    return () => clearTimeout(timer);
  }, [svgReady]);

  // ── 3. Visual state: tint + indicator dot ─────────────────────────────────
  const applyVisualState = useCallback(() => {
    const wrap = svgWrapRef.current;
    if (!wrap) return;

    const groups = Array.from(wrap.querySelectorAll<SVGGElement>("g[id]")).filter((g) => {
      if (!SEAT_ID_RE.test(g.id)) return false;
      const parent = g.parentElement;
      return !(parent && SEAT_ID_RE.test(parent.id ?? ""));
    });

    groups.forEach((group) => {
      const configured = !!seats[group.id];

      group.querySelectorAll<SVGElement>("path, rect:not(.seat-hit)").forEach((el) => {
        const fill = el.getAttribute("fill");
        if (!fill || fill === "none") return;
        el.style.fill = configured ? "#e0e7ff" : "";
      });

      const existing = group.querySelector<SVGGElement>(".cfg-dot");
      if (configured && !existing) {
        const bbox = group.getBBox();
        if (!bbox || bbox.width === 0) return;
        const cx = bbox.x + bbox.width / 2;
        const cy = bbox.y + bbox.height / 2;

        const g2 = document.createElementNS(NS, "g");
        g2.classList.add("cfg-dot");
        g2.style.pointerEvents = "none";

        const circle = document.createElementNS(NS, "circle");
        circle.setAttribute("cx", String(cx));
        circle.setAttribute("cy", String(cy));
        circle.setAttribute("r", "16");
        circle.setAttribute("fill", "#6366f1");
        g2.appendChild(circle);

        const seat = seats[group.id];
        if (seat?.seatNumber) {
          const text = document.createElementNS(NS, "text");
          text.setAttribute("x", String(cx));
          text.setAttribute("y", String(cy + 4));
          text.setAttribute("text-anchor", "middle");
          text.setAttribute("fill", "white");
          text.setAttribute("font-size", "11");
          text.setAttribute("font-weight", "700");
          text.setAttribute("font-family", "system-ui, sans-serif");
          text.textContent =
            seat.seatNumber.length > 4
              ? seat.seatNumber.slice(0, 4)
              : seat.seatNumber;
          g2.appendChild(text);
        }

        const hitRect = group.querySelector(".seat-hit");
        if (hitRect) group.insertBefore(g2, hitRect);
        else group.appendChild(g2);
      } else if (!configured && existing) {
        existing.remove();
      }
    });
  }, [seats]);

  useEffect(() => {
    if (!hitAreasReady) return;
    applyVisualState();
  }, [hitAreasReady, seats, applyVisualState]);

  // ── 4. Click handler ──────────────────────────────────────────────────────
  const handleSvgClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    console.log("[SeatMap] click | hasMoved:", hasMovedRef.current);
    if (hasMovedRef.current) return;

    let el = e.target as Element | null;
    let depth = 0;
    while (el && el !== svgWrapRef.current) {
      const seatId = el.getAttribute("data-seat-id");
      console.log(`  depth=${depth} tag=${el.tagName} id="${el.id}" seatId="${seatId}"`);
      if (seatId) {
        console.log("[SeatMap] ✅ dialog for:", seatId);
        setTooltip(null);
        setDialogSeatId(seatId);
        return;
      }
      if (el.tagName === "g" && SEAT_ID_RE.test((el as SVGGElement).id)) {
        const parent = el.parentElement;
        if (!(parent && SEAT_ID_RE.test(parent.id ?? ""))) {
          console.log("[SeatMap] ✅ dialog via group fallback:", (el as SVGGElement).id);
          setTooltip(null);
          setDialogSeatId((el as SVGGElement).id);
          return;
        }
      }
      el = el.parentElement;
      depth++;
    }
    console.log("[SeatMap] ❌ no seat found");
  }, []);

  // ── 5. Hover tooltip ──────────────────────────────────────────────────────
  const handleSvgMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (hasMovedRef.current) return;

      let el = e.target as Element | null;
      while (el && el !== svgWrapRef.current) {
        const seatId = el.getAttribute("data-seat-id");
        if (seatId) {
          if (seats[seatId]) {
            const group = svgWrapRef.current?.querySelector<SVGGElement>(
              `g[id="${seatId}"]`
            );
            const svgEl = svgWrapRef.current?.querySelector(
              "svg"
            ) as SVGSVGElement | null;
            if (group && svgEl) {
              const ctm = svgEl.getScreenCTM();
              if (ctm) {
                const bbox = group.getBBox();
                const p1 = svgEl.createSVGPoint();
                p1.x = bbox.x; p1.y = bbox.y;
                const p2 = svgEl.createSVGPoint();
                p2.x = bbox.x + bbox.width; p2.y = bbox.y + bbox.height;
                const s1 = p1.matrixTransform(ctm);
                const s2 = p2.matrixTransform(ctm);
                const anchorRect = new DOMRect(s1.x, s1.y, s2.x - s1.x, s2.y - s1.y);
                setTooltip((prev) =>
                  prev?.seatId === seatId ? prev : { seatId, anchorRect }
                );
                return;
              }
            }
          } else {
            setTooltip(null);
            return;
          }
        }
        el = el.parentElement;
      }
      setTooltip(null);
    },
    [seats]
  );

  // ── 6. Wheel zoom (non-passive) ───────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
      setZoom((z) => {
        const nextZ = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z + delta));
        setPan((p) => ({
          x: mouseX - (mouseX - p.x) * (nextZ / z),
          y: mouseY - (mouseY - p.y) * (nextZ / z),
        }));
        return nextZ;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ── 7. Pan ────────────────────────────────────────────────────────────────
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      setIsPanning(true);
      hasMovedRef.current = false;
      panStartClientRef.current = { x: e.clientX, y: e.clientY };
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    },
    [pan]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning) {
        handleSvgMouseMove(e as React.MouseEvent<HTMLDivElement>);
        return;
      }
      const dx = e.clientX - panStartClientRef.current.x;
      const dy = e.clientY - panStartClientRef.current.y;
      if (!hasMovedRef.current && Math.hypot(dx, dy) > 4) {
        hasMovedRef.current = true;
      }
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
    },
    [isPanning, panStart, handleSvgMouseMove]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setTimeout(() => { hasMovedRef.current = false; }, 10);
  }, []);

  const zoomIn  = () => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP));
  const zoomOut = () => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP));
  const resetView = () => { setZoom(0.45); setPan({ x: 0, y: 0 }); };

  // ── Derived ───────────────────────────────────────────────────────────────
  const containerRect = containerRef.current?.getBoundingClientRect();
  const dialogSeat = dialogSeatId ? getSeat(dialogSeatId) : undefined;
  const configuredCount = Object.keys(seats).length;

  const recentSeats = useMemo(
    () =>
      Object.values(seats)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 6),
    [seats]
  );

  return (
    <div style={{ display: "flex", height: "100vh", background: "#f8f9fb", overflow: "hidden", fontFamily: "system-ui, sans-serif" }}>

      {/* ── Sidebar ───────────────────────────────────────────────────── */}
      <aside style={{ width: 268, flexShrink: 0, background: "white", borderRight: "1px solid #f0f0f2", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "20px 20px 16px", borderBottom: "1px solid #f3f4f6" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: 36, height: 36, borderRadius: "10px", background: "linear-gradient(135deg,#eef2ff,#e0e7ff)", border: "1.5px solid #c7d2fe", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "17px" }}>🏢</div>
            <div>
              <h1 style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", letterSpacing: "-0.03em", margin: 0 }}>Seat Map</h1>
              <p style={{ fontSize: "11px", color: "#94a3b8", margin: 0, fontWeight: 500 }}>Admin panel</p>
            </div>
          </div>
        </div>

        <div style={{ padding: "14px 16px", borderBottom: "1px solid #f3f4f6", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <div style={{ background: "#eef2ff", borderRadius: "12px", padding: "12px", textAlign: "center" }}>
            <p style={{ fontSize: "24px", fontWeight: 800, color: "#6366f1", margin: 0, letterSpacing: "-0.04em" }}>{configuredCount}</p>
            <p style={{ fontSize: "11px", color: "#818cf8", margin: 0, fontWeight: 600 }}>Configured</p>
          </div>
          <div style={{ background: "#f8f9fb", borderRadius: "12px", padding: "12px", textAlign: "center" }}>
            <p style={{ fontSize: "24px", fontWeight: 800, color: "#374151", margin: 0, letterSpacing: "-0.04em" }}>116</p>
            <p style={{ fontSize: "11px", color: "#9ca3af", margin: 0, fontWeight: 600 }}>Total</p>
          </div>
        </div>

        <div style={{ padding: "14px 16px", borderBottom: "1px solid #f3f4f6" }}>
          <p style={{ fontSize: "10.5px", fontWeight: 700, color: "#c4c9d4", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "10px" }}>How to use</p>
          {[
            { icon: "👆", text: "Click any seat to configure" },
            { icon: "🖱️", text: "Hover configured seats for details" },
            { icon: "🔵", text: "Blue dot = configured seat" },
            { icon: "⚙️", text: "Scroll to zoom, drag to pan" },
          ].map(({ icon, text }) => (
            <div key={text} style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginBottom: "7px" }}>
              <span style={{ fontSize: "12px", marginTop: "1px" }}>{icon}</span>
              <span style={{ fontSize: "12px", color: "#6b7280", fontWeight: 500 }}>{text}</span>
            </div>
          ))}
        </div>

        <div style={{ flex: 1, padding: "14px 16px", overflowY: "auto" }}>
          <p style={{ fontSize: "10.5px", fontWeight: 700, color: "#c4c9d4", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "10px" }}>Recently configured</p>
          {recentSeats.length === 0
            ? <p style={{ fontSize: "12px", color: "#c4c9d4", fontStyle: "italic" }}>No seats yet.</p>
            : recentSeats.map((s) => (
              <button key={s.seatId} onClick={() => setDialogSeatId(s.seatId)} style={{ width: "100%", textAlign: "left", borderRadius: "10px", border: "1.5px solid #f0f1f3", background: "#fafafa", padding: "9px 12px", marginBottom: "6px", cursor: "pointer", transition: "all 0.15s ease" }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#eef2ff"; (e.currentTarget as HTMLButtonElement).style.borderColor = "#c7d2fe"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "#fafafa"; (e.currentTarget as HTMLButtonElement).style.borderColor = "#f0f1f3"; }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <p style={{ fontSize: "13px", fontWeight: 600, color: "#111827", margin: 0 }}>{s.seatName}</p>
                    <p style={{ fontSize: "11px", color: "#9ca3af", margin: "1px 0 0" }}>#{s.seatNumber}</p>
                  </div>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#c4c9d4" strokeWidth="2.5"><path d="M9 18l6-6-6-6" /></svg>
                </div>
                {s.amenities.length > 0 && (
                  <p style={{ fontSize: "11px", color: "#9ca3af", margin: "5px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {s.amenities.slice(0, 4).map(a => AMENITY_LABELS[a].icon).join(" ")}
                    {s.amenities.length > 4 && ` +${s.amenities.length - 4}`}
                  </p>
                )}
              </button>
            ))
          }
        </div>
      </aside>

      {/* ── Main ──────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {/* Toolbar */}
        <div style={{ height: 48, background: "white", borderBottom: "1px solid #f0f0f2", display: "flex", alignItems: "center", padding: "0 16px", gap: "6px", flexShrink: 0 }}>
          {([["−", zoomOut, "Zoom out"], ["+", zoomIn, "Zoom in"]] as [string, () => void, string][]).map(([label, action, title]) => (
            <button key={label} onClick={action} title={title} style={{ width: 30, height: 30, borderRadius: "8px", border: "1.5px solid #f0f1f3", background: "white", cursor: "pointer", fontWeight: 700, fontSize: "16px", color: "#6b7280", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.15s" }}
              onMouseEnter={e => (e.currentTarget as HTMLButtonElement).style.background = "#f9fafb"}
              onMouseLeave={e => (e.currentTarget as HTMLButtonElement).style.background = "white"}
            >{label}</button>
          ))}
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#6b7280", minWidth: 44, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
          <div style={{ width: 1, height: 20, background: "#f0f1f3" }} />
          <button onClick={resetView} style={{ padding: "5px 12px", borderRadius: "8px", border: "1.5px solid #f0f1f3", background: "white", cursor: "pointer", fontSize: "12px", fontWeight: 600, color: "#6b7280", transition: "all 0.15s" }}
            onMouseEnter={e => (e.currentTarget as HTMLButtonElement).style.background = "#f9fafb"}
            onMouseLeave={e => (e.currentTarget as HTMLButtonElement).style.background = "white"}
          >Reset</button>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: "12px", color: "#c4c9d4", fontWeight: 500 }}>Drag to pan · Scroll to zoom · Click any seat to configure</span>
        </div>

        {/* Map canvas */}
        <div
          ref={containerRef}
          style={{ flex: 1, overflow: "hidden", position: "relative", cursor: isPanning ? "grabbing" : "default", background: "#f8f9fb", userSelect: "none" }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* ⚠️ NO dangerouslySetInnerHTML here — SVG is injected via useEffect */}
          {/* ⚠️ NO pointerEvents:none — clicks must reach SVG children        */}
          <div
            ref={svgWrapRef}
            onClick={handleSvgClick}
            onMouseLeave={() => setTooltip(null)}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "0 0",
              width: SVG_VIEWBOX_W,
              height: SVG_VIEWBOX_H,
              lineHeight: 0,
              // pointerEvents intentionally NOT set to none
            }}
          />

          {tooltip && seats[tooltip.seatId] && containerRect && (
            <SeatTooltip
              seatData={seats[tooltip.seatId]}
              anchorRect={tooltip.anchorRect}
              svgContainerRect={containerRect}
              zoom={zoom}
            />
          )}

          {!svgReady && (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ width: 36, height: 36, border: "3px solid #e0e7ff", borderTopColor: "#6366f1", borderRadius: "50%", animation: "spin 0.7s linear infinite", margin: "0 auto 12px" }} />
                <p style={{ fontSize: "13px", color: "#9ca3af", fontWeight: 500 }}>Loading floor plan…</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {dialogSeatId && (
        <SeatDialog
          seatId={dialogSeatId}
          existing={dialogSeat}
          onSave={saveSeat}
          onDelete={deleteSeat}
          onClose={() => setDialogSeatId(null)}
        />
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}