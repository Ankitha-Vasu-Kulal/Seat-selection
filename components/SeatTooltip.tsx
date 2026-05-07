"use client";

import { useEffect, useRef, useState } from "react";
import { SeatData, AMENITY_LABELS } from "../hooks/useSeatStore";

interface SeatTooltipProps {
  seatData: SeatData;
  anchorRect: DOMRect;
  svgContainerRect: DOMRect;
  zoom: number;
}

export default function SeatTooltip({ seatData, anchorRect, svgContainerRect, zoom }: SeatTooltipProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [side, setSide] = useState<"top" | "bottom">("top");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const tt = tooltipRef.current;
    if (!tt) return;

    const ttH = tt.offsetHeight;
    const ttW = tt.offsetWidth;
    const anchorCenterX = anchorRect.left + anchorRect.width / 2;
    const anchorCenterY = anchorRect.top + anchorRect.height / 2;
    const relX = anchorCenterX - svgContainerRect.left;
    const relY = anchorCenterY - svgContainerRect.top;

    let top = relY - ttH - 14;
    let placement: "top" | "bottom" = "top";
    if (top < 4) { top = relY + anchorRect.height / 2 + 14; placement = "bottom"; }

    let left = relX - ttW / 2;
    if (left < 4) left = 4;
    if (left + ttW > svgContainerRect.width - 4) left = svgContainerRect.width - ttW - 4;

    setPosition({ top, left });
    setSide(placement);
    // Slight delay for smooth entrance
    requestAnimationFrame(() => setVisible(true));
  }, [anchorRect, svgContainerRect, zoom]);

  const formattedDate = new Date(seatData.updatedAt).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });

  const hasDetails = seatData.assignedTo || seatData.amenities.length > 0 || seatData.notes;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap');
        .st-wrap * { font-family: 'Geist', system-ui, sans-serif; box-sizing: border-box; }
        @keyframes st-in {
          from { opacity: 0; transform: translateY(6px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)   scale(1); }
        }
        .st-visible { animation: st-in 0.18s cubic-bezier(0.16,1,0.3,1) both; }
        .st-pill {
          display: inline-flex; align-items: center; gap: 4px;
          background: #f5f7ff; border: 1px solid #e0e7ff;
          border-radius: 7px; padding: 3px 7px;
          font-size: 11.5px; font-weight: 500; color: #4f46e5;
        }
      `}</style>

      <div
        ref={tooltipRef}
        className="st-wrap"
        style={{
          position: "absolute",
          zIndex: 40,
          pointerEvents: "none",
          top: position.top,
          left: position.left,
          opacity: visible ? 1 : 0,
          transition: "opacity 0.12s ease",
        }}
      >
        <div
          className={visible ? "st-visible" : ""}
          style={{
            background: "white",
            borderRadius: "14px",
            boxShadow: "0 16px 48px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.06), 0 0 0 1px rgba(0,0,0,0.05)",
            width: "240px",
            overflow: "hidden",
          }}
        >
          {/* Arrow */}
          <div style={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            width: 0, height: 0,
            ...(side === "bottom"
              ? { top: -7, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderBottom: "7px solid white", filter: "drop-shadow(0 -1px 1px rgba(0,0,0,0.06))" }
              : { bottom: -7, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: "7px solid white", filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.06))" }
            ),
          }} />

          {/* Header strip */}
          <div style={{
            padding: "12px 14px 10px",
            borderBottom: hasDetails ? "1px solid #f3f4f6" : "none",
          }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "8px" }}>
              <div style={{ minWidth: 0 }}>
                <p style={{
                  fontSize: "14px", fontWeight: 700, color: "#0f172a",
                  letterSpacing: "-0.025em", margin: 0, lineHeight: 1.3,
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>
                  {seatData.seatName}
                </p>
                <p style={{ fontSize: "12px", color: "#94a3b8", margin: "2px 0 0", fontWeight: 500 }}>
                  #{seatData.seatNumber}
                </p>
              </div>
              <span style={{
                flexShrink: 0,
                display: "inline-flex", alignItems: "center", gap: "3px",
                background: "#f0fdf4", border: "1px solid #bbf7d0",
                color: "#16a34a", fontSize: "10.5px", fontWeight: 700,
                padding: "2px 7px", borderRadius: "99px", letterSpacing: "0.02em",
              }}>
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#22c55e", display: "inline-block" }} />
                Active
              </span>
            </div>

            {seatData.assignedTo && (
              <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "8px" }}>
                <div style={{
                  width: 22, height: 22, borderRadius: "50%",
                  background: "linear-gradient(135deg, #e0e7ff, #ede9fe)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "10px", flexShrink: 0,
                }}>
                  {seatData.assignedTo.charAt(0).toUpperCase()}
                </div>
                <span style={{ fontSize: "12.5px", fontWeight: 500, color: "#374151" }}>{seatData.assignedTo}</span>
              </div>
            )}
          </div>

          {/* Amenities */}
          {seatData.amenities.length > 0 && (
            <div style={{ padding: "10px 14px", borderBottom: seatData.notes ? "1px solid #f3f4f6" : "none" }}>
              <p style={{ fontSize: "10px", fontWeight: 700, color: "#c4c9d4", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "7px" }}>
                Amenities
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                {seatData.amenities.slice(0, 6).map((a) => (
                  <span key={a} className="st-pill">
                    <span style={{ fontSize: "12px" }}>{AMENITY_LABELS[a].icon}</span>
                    {AMENITY_LABELS[a].label}
                  </span>
                ))}
                {seatData.amenities.length > 6 && (
                  <span className="st-pill" style={{ background: "#f9fafb", borderColor: "#e5e7eb", color: "#6b7280" }}>
                    +{seatData.amenities.length - 6} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          {seatData.notes && (
            <div style={{ padding: "9px 14px", borderBottom: "1px solid #f3f4f6" }}>
              <p style={{ fontSize: "12px", color: "#6b7280", margin: 0, lineHeight: 1.5, fontStyle: "italic",
                overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as const }}>
                "{seatData.notes}"
              </p>
            </div>
          )}

          {/* Footer */}
          <div style={{ padding: "7px 14px", display: "flex", alignItems: "center", gap: "4px" }}>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#c4c9d4" strokeWidth="2">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
            <span style={{ fontSize: "11px", color: "#c4c9d4", fontWeight: 500 }}>Updated {formattedDate}</span>
          </div>
        </div>
      </div>
    </>
  );
}