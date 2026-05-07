"use client";

import { useEffect, useRef, useState } from "react";
import { SeatData, Amenity, AMENITY_LABELS } from "../hooks/useSeatStore";

interface SeatDialogProps {
  seatId: string;
  existing?: SeatData;
  onSave: (data: Omit<SeatData, "updatedAt">) => void;
  onDelete: (seatId: string) => void;
  onClose: () => void;
}

const AMENITY_CATEGORIES: Record<string, Amenity[]> = {
  Equipment: ["monitor", "standing_desk", "phone", "usb_hub", "cable_management", "power_outlet"],
  Environment: ["window_view", "ergonomic_chair", "locker", "whiteboard"],
  Zone: ["quiet_zone", "collaboration_zone", "near_cafeteria", "near_restroom"],
};

export default function SeatDialog({ seatId, existing, onSave, onDelete, onClose }: SeatDialogProps) {
  const [seatName, setSeatName] = useState(existing?.seatName ?? "");
  const [seatNumber, setSeatNumber] = useState(existing?.seatNumber ?? "");
  const [assignedTo, setAssignedTo] = useState(existing?.assignedTo ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [selectedAmenities, setSelectedAmenities] = useState<Set<Amenity>>(new Set(existing?.amenities ?? []));
  const [errors, setErrors] = useState<{ name?: string; number?: string }>({});
  const [activeTab, setActiveTab] = useState<"details" | "amenities">("details");
  const [saving, setSaving] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstInputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const toggleAmenity = (amenity: Amenity) => {
    setSelectedAmenities((prev) => {
      const next = new Set(prev);
      next.has(amenity) ? next.delete(amenity) : next.add(amenity);
      return next;
    });
  };

  const validate = () => {
    const e: typeof errors = {};
    if (!seatName.trim()) e.name = "Seat name is required";
    if (!seatNumber.trim()) e.number = "Seat number is required";
    return e;
  };

  const handleSave = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      if (activeTab === "amenities") setActiveTab("details");
      return;
    }
    setSaving(true);
    await new Promise((r) => setTimeout(r, 300));
    onSave({
      seatId,
      seatName: seatName.trim(),
      seatNumber: seatNumber.trim(),
      assignedTo: assignedTo.trim() || undefined,
      notes: notes.trim() || undefined,
      amenities: Array.from(selectedAmenities),
    });
    onClose();
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  const displayId = seatId.replace("seat1-id ", "");

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700&display=swap');
        .sd * { box-sizing: border-box; font-family: 'Geist', system-ui, sans-serif; }
        .sd-input {
          width: 100%; padding: 10px 14px;
          border: 1.5px solid #e5e7eb; border-radius: 10px;
          font-size: 14px; font-weight: 500; color: #111827;
          background: #fafafa; outline: none; transition: all 0.15s ease;
        }
        .sd-input::placeholder { color: #c9d0da; font-weight: 400; }
        .sd-input:hover { border-color: #c9cfe0; background: #f9fafb; }
        .sd-input:focus { border-color: #818cf8; background: #fff; box-shadow: 0 0 0 3px rgba(129,140,248,0.1); }
        .sd-input.error { border-color: #fca5a5; background: #fff7f7; }
        .sd-amenity {
          display: flex; align-items: center; gap: 8px;
          padding: 9px 12px; border-radius: 10px;
          border: 1.5px solid #f0f1f3; background: #fafafa;
          font-size: 13px; font-weight: 500; color: #6b7280;
          cursor: pointer; transition: all 0.15s ease; width: 100%; text-align: left;
        }
        .sd-amenity:hover { border-color: #c7d2fe; background: #f5f7ff; color: #4f46e5; }
        .sd-amenity.active { border-color: #a5b4fc; background: #eef2ff; color: #4338ca; }
        .sd-tab {
          flex: 1; padding: 7px 0; border-radius: 8px; border: none;
          font-size: 13px; font-weight: 600; cursor: pointer;
          transition: all 0.15s ease; background: transparent; color: #9ca3af;
          letter-spacing: -0.01em;
        }
        .sd-tab.active { background: white; color: #111827; box-shadow: 0 1px 3px rgba(0,0,0,0.08), 0 1px 1px rgba(0,0,0,0.04); }
        .sd-save {
          padding: 10px 22px; border-radius: 10px; border: none;
          background: #111827; color: white; font-size: 14px; font-weight: 600;
          cursor: pointer; transition: all 0.18s ease; letter-spacing: -0.02em;
          display: flex; align-items: center; gap: 7px;
        }
        .sd-save:hover:not(:disabled) { background: #1e2939; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(17,24,39,0.18); }
        .sd-save:disabled { opacity: 0.55; cursor: not-allowed; transform: none; box-shadow: none; }
        .sd-cancel {
          padding: 10px 18px; border-radius: 10px;
          border: 1.5px solid #e5e7eb; background: white; color: #6b7280;
          font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.15s ease; letter-spacing: -0.01em;
        }
        .sd-cancel:hover { background: #f9fafb; border-color: #d1d5db; color: #374151; }
        .sd-delete {
          display: flex; align-items: center; gap: 6px;
          padding: 8px 12px; border-radius: 8px; border: none;
          background: transparent; color: #ef4444; font-size: 13px; font-weight: 500;
          cursor: pointer; transition: all 0.15s ease;
        }
        .sd-delete:hover { background: #fff1f1; }
        .sd-spinner {
          width: 13px; height: 13px; border: 2px solid rgba(255,255,255,0.25);
          border-top-color: white; border-radius: 50%; animation: sd-spin 0.55s linear infinite;
        }
        @keyframes sd-spin { to { transform: rotate(360deg); } }
        @keyframes sd-in {
          from { opacity: 0; transform: scale(0.97) translateY(8px); }
          to   { opacity: 1; transform: scale(1)    translateY(0); }
        }
        .sd-card { animation: sd-in 0.22s cubic-bezier(0.16,1,0.3,1) both; }
        .sd-badge {
          display: inline-flex; align-items: center; justify-content: center;
          min-width: 18px; height: 18px; padding: 0 5px;
          background: #6366f1; color: white; font-size: 10px; font-weight: 700;
          border-radius: 99px; margin-left: 6px; letter-spacing: 0;
        }
        .sd-scrollbar::-webkit-scrollbar { width: 4px; }
        .sd-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .sd-scrollbar::-webkit-scrollbar-thumb { background: #e5e7eb; border-radius: 99px; }
      `}</style>

      <div
        ref={overlayRef}
        onClick={handleOverlayClick}
        className="sd"
        style={{
          position: "fixed", inset: 0, zIndex: 9999,
          display: "flex", alignItems: "center", justifyContent: "center",
          background: "rgba(15,23,42,0.4)", backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)", padding: "16px",
        }}
      >
        <div
          className="sd-card"
          style={{
            width: "100%", maxWidth: "500px",
            background: "white", borderRadius: "20px",
            boxShadow: "0 32px 72px rgba(0,0,0,0.1), 0 8px 24px rgba(0,0,0,0.06), 0 0 0 1px rgba(0,0,0,0.05)",
            overflow: "hidden",
          }}
        >
          {/* ── Header ── */}
          <div style={{ padding: "22px 22px 0" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div style={{
                  width: 40, height: 40, borderRadius: "12px",
                  background: "linear-gradient(145deg, #f5f7ff 0%, #ebe8ff 100%)",
                  border: "1.5px solid #e0e7ff",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "18px", flexShrink: 0,
                }}>🪑</div>
                <div>
                  <p style={{ fontSize: "10.5px", fontWeight: 700, color: "#a5b4fc", letterSpacing: "0.09em", textTransform: "uppercase", marginBottom: "1px" }}>
                    Seat Configuration
                  </p>
                  <h2 style={{ fontSize: "17px", fontWeight: 700, color: "#0f172a", letterSpacing: "-0.03em", margin: 0 }}>
                    Seat ID — {displayId}
                  </h2>
                </div>
              </div>
              <button
                onClick={onClose}
                style={{
                  width: 30, height: 30, borderRadius: "8px",
                  border: "1.5px solid #f0f1f3", background: "white",
                  cursor: "pointer", display: "flex", alignItems: "center",
                  justifyContent: "center", color: "#9ca3af", transition: "all 0.15s", flexShrink: 0,
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#f9fafb"; (e.currentTarget as HTMLButtonElement).style.color = "#374151"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "white"; (e.currentTarget as HTMLButtonElement).style.color = "#9ca3af"; }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Tabs */}
            <div style={{ display: "flex", gap: "3px", background: "#f3f4f6", padding: "3px", borderRadius: "10px" }}>
              <button className={`sd-tab${activeTab === "details" ? " active" : ""}`} onClick={() => setActiveTab("details")}>
                Details
              </button>
              <button className={`sd-tab${activeTab === "amenities" ? " active" : ""}`} onClick={() => setActiveTab("amenities")}>
                Amenities
                {selectedAmenities.size > 0 && <span className="sd-badge">{selectedAmenities.size}</span>}
              </button>
            </div>
          </div>

          {/* Divider */}
          <div style={{ height: "1px", background: "#f3f4f6", margin: "16px 0 0" }} />

          {/* ── Body ── */}
          <div className="sd-scrollbar" style={{ padding: "18px 22px", maxHeight: "52vh", overflowY: "auto" }}>

            {activeTab === "details" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "5px" }}>
                      Seat Name <span style={{ color: "#f87171" }}>*</span>
                    </label>
                    <input
                      ref={firstInputRef}
                      type="text"
                      value={seatName}
                      onChange={(e) => { setSeatName(e.target.value); if (errors.name) setErrors(p => ({ ...p, name: undefined })); }}
                      placeholder="e.g. Window A"
                      className={`sd-input${errors.name ? " error" : ""}`}
                    />
                    {errors.name && <p style={{ color: "#ef4444", fontSize: "11px", marginTop: "4px", fontWeight: 500 }}>{errors.name}</p>}
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "5px" }}>
                      Seat Number <span style={{ color: "#f87171" }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={seatNumber}
                      onChange={(e) => { setSeatNumber(e.target.value); if (errors.number) setErrors(p => ({ ...p, number: undefined })); }}
                      placeholder="e.g. A-01"
                      className={`sd-input${errors.number ? " error" : ""}`}
                    />
                    {errors.number && <p style={{ color: "#ef4444", fontSize: "11px", marginTop: "4px", fontWeight: 500 }}>{errors.number}</p>}
                  </div>
                </div>

                {/* <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "5px" }}>
                    Assigned To
                  </label>
                  <div style={{ position: "relative" }}>
                    <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#c9d0da", pointerEvents: "none" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                      </svg>
                    </span>
                    <input
                      type="text"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      placeholder="Employee name (optional)"
                      className="sd-input"
                      style={{ paddingLeft: "34px" }}
                    />
                  </div>
                </div> */}

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#374151", marginBottom: "5px" }}>
                    Notes
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any additional details about this seat..."
                    rows={3}
                    className="sd-input"
                    style={{ resize: "none", lineHeight: "1.55" }}
                  />
                </div>
              </div>
            )}

            {activeTab === "amenities" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                {Object.entries(AMENITY_CATEGORIES).map(([category, amenities]) => (
                  <div key={category}>
                    <p style={{
                      fontSize: "10.5px", fontWeight: 700, color: "#9ca3af",
                      letterSpacing: "0.09em", textTransform: "uppercase", marginBottom: "7px",
                    }}>
                      {category}
                    </p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px" }}>
                      {amenities.map((amenity) => {
                        const { label, icon } = AMENITY_LABELS[amenity];
                        const active = selectedAmenities.has(amenity);
                        return (
                          <button key={amenity} type="button" onClick={() => toggleAmenity(amenity)} className={`sd-amenity${active ? " active" : ""}`}>
                            <span style={{ fontSize: "14px", lineHeight: 1, flexShrink: 0 }}>{icon}</span>
                            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
                            {active && (
                              <svg style={{ flexShrink: 0, color: "#6366f1", marginLeft: "auto" }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Footer ── */}
          <div style={{
            padding: "14px 22px",
            borderTop: "1px solid #f3f4f6",
            display: "flex", alignItems: "center", justifyContent: "space-between",
            background: "#fafafa",
          }}>
            <div>
              {existing && (
                <button className="sd-delete" onClick={() => { onDelete(seatId); onClose(); }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M10 11v6M14 11v6" />
                    <path d="M9 6V4h6v2" />
                  </svg>
                  Clear data
                </button>
              )}
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <button className="sd-cancel" onClick={onClose}>Cancel</button>
              <button className="sd-save" onClick={handleSave} disabled={saving}>
                {saving
                  ? <span className="sd-spinner" />
                  : (
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )
                }
                {saving ? "Saving…" : "Save Seat"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}