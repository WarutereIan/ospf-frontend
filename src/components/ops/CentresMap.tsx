/**
 * Map of collection centres (leaflet). Load it through `LazyCentresMap` so the
 * map library only downloads when the map is shown. Markers are drawn pins
 * (no image files), each with a text popup; the list next to the map carries
 * the same facts for people who cannot use the map.
 */
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useT } from "@/i18n";
import "@/i18n/ns/ops";

export type { CentrePin } from "./coordinates";
import type { CentrePin } from "./coordinates";

const pinIcon = L.divIcon({
  className: "",
  html: `<svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true" focusable="false"><path d="M15 39C15 39 28 23.5 28 14A13 13 0 0 0 2 14C2 23.5 15 39 15 39Z" fill="#A84300" stroke="#fff" stroke-width="2.5"/><circle cx="15" cy="14" r="5" fill="#fff"/></svg>`,
  iconSize: [30, 40],
  iconAnchor: [15, 39],
  popupAnchor: [0, -34],
});

function FitBounds({ pins }: { pins: CentrePin[] }) {
  const map = useMap();
  useEffect(() => {
    if (pins.length === 0) return;
    if (pins.length === 1) map.setView([pins[0].lat, pins[0].lng], 11);
    else map.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number])), { padding: [40, 40] });
  }, [map, pins]);
  return null;
}

/** Zoom buttons and credit line in the screen's language (Leaflet's defaults are English). */
function LocalControls() {
  const map = useMap();
  const t = useT();
  useEffect(() => {
    const zoom = L.control.zoom({ zoomInTitle: t("ops.desk3.map.zoomIn"), zoomOutTitle: t("ops.desk3.map.zoomOut") }).addTo(map);
    map.attributionControl?.setPrefix(false);
    return () => {
      zoom.remove();
    };
  }, [map, t]);
  return null;
}

export function CentresMap({ pins, label }: { pins: CentrePin[]; label: string }) {
  const first = pins[0];
  return (
    <div role="region" aria-label={label} className="relative isolate h-80 overflow-hidden rounded-xl border border-border md:h-96">
      {/* react-leaflet's prop types do not resolve with this leaflet typing; same pattern as DeliveryTrackingMap. */}
      <MapContainer {...({ center: first ? [first.lat, first.lng] : [-1.29, 37.35], zoom: 10, scrollWheelZoom: false, zoomControl: false } as object)} className="z-0 size-full">
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          {...({ attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' } as object)}
        />
        <LocalControls />
        <FitBounds pins={pins} />
        {pins.map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]} {...({ icon: pinIcon, title: p.name, alt: p.name } as object)}>
            <Popup>
              <strong>{p.name}</strong>
              {p.lines.map((l) => (
                <div key={l}>{l}</div>
              ))}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

export default CentresMap;
