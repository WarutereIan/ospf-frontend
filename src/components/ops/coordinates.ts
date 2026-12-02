/** Shared, library-free helpers for centre locations (safe to import from any page). */
export interface CentrePin {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** Already formatted lines shown in the popup ("In stock: 1,000 kg"). */
  lines: string[];
}

/** "-1.3000,37.3500" or [lat, lng] or { lat, lng } → [lat, lng] when valid. */
export function parseCoordinates(value: unknown): [number, number] | null {
  let lat: number | undefined;
  let lng: number | undefined;
  if (typeof value === "string") {
    const parts = value.split(",").map((p) => Number(p.trim()));
    if (parts.length === 2) [lat, lng] = parts;
  } else if (Array.isArray(value) && value.length >= 2) {
    lat = Number(value[0]);
    lng = Number(value[1]);
  } else if (value && typeof value === "object") {
    const o = value as { lat?: unknown; lng?: unknown; latitude?: unknown; longitude?: unknown };
    lat = Number(o.lat ?? o.latitude);
    lng = Number(o.lng ?? o.longitude);
  }
  if (lat === undefined || lng === undefined || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return [lat, lng];
}


/** Tone of a centre status chip (OPERATIONAL / MAINTENANCE / CLOSED). */
export function centreStatusTone(status?: string | null): "success" | "warning" | "danger" | "neutral" {
  const s = String(status ?? "").toUpperCase();
  return s === "OPERATIONAL" ? "success" : s === "MAINTENANCE" ? "warning" : s === "CLOSED" ? "danger" : "neutral";
}
