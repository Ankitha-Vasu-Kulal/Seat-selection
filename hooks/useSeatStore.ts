import { useState, useEffect, useCallback } from "react";

export type Amenity =
  | "monitor"
  | "standing_desk"
  | "whiteboard"
  | "phone"
  | "locker"
  | "window_view"
  | "ergonomic_chair"
  | "near_cafeteria"
  | "near_restroom"
  | "quiet_zone"
  | "collaboration_zone"
  | "power_outlet"
  | "usb_hub"
  | "cable_management";

export interface SeatData {
  seatId: string;
  seatName: string;
  seatNumber: string;
  amenities: Amenity[];
  notes?: string;
  assignedTo?: string;
  updatedAt: string;
}

export const AMENITY_LABELS: Record<Amenity, { label: string; icon: string }> = {
  monitor: { label: "Dual Monitor", icon: "🖥️" },
  standing_desk: { label: "Standing Desk", icon: "↕️" },
  whiteboard: { label: "Whiteboard", icon: "📋" },
  phone: { label: "Desk Phone", icon: "📞" },
  locker: { label: "Locker", icon: "🔒" },
  window_view: { label: "Window View", icon: "🪟" },
  ergonomic_chair: { label: "Ergonomic Chair", icon: "🪑" },
  near_cafeteria: { label: "Near Cafeteria", icon: "☕" },
  near_restroom: { label: "Near Restroom", icon: "🚻" },
  quiet_zone: { label: "Quiet Zone", icon: "🤫" },
  collaboration_zone: { label: "Collab Zone", icon: "🤝" },
  power_outlet: { label: "Power Outlet", icon: "🔌" },
  usb_hub: { label: "USB Hub", icon: "🔗" },
  cable_management: { label: "Cable Mgmt", icon: "🗂️" },
};

const STORAGE_KEY = "office-seat-map-data";

export function useSeatStore() {
  const [seats, setSeats] = useState<Record<string, SeatData>>({});

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setSeats(JSON.parse(stored));
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  const saveSeat = useCallback((data: Omit<SeatData, "updatedAt">) => {
    setSeats((prev) => {
      const updated = {
        ...prev,
        [data.seatId]: { ...data, updatedAt: new Date().toISOString() },
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
  }, []);

  const deleteSeat = useCallback((seatId: string) => {
    setSeats((prev) => {
      const updated = { ...prev };
      delete updated[seatId];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const getSeat = useCallback(
    (seatId: string): SeatData | undefined => {
      return seats[seatId];
    },
    [seats]
  );

  return { seats, saveSeat, deleteSeat, getSeat };
}