import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
export interface Place { id: string; name: string; kind: string; tags: string; rating: string; eta: string; lat: number; lng: number }

interface Props {
  center: [number, number];
  places: Place[];
  activeId: string | null;
  onSelect: (id: string) => void;
  showMe: boolean;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function FoodMap({ center, places, activeId, onSelect, showMe }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  // نعملو الخريطة مرة وحدة وننحّيوها كي الكمبونونت يتسكر.
  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false, zoomControl: true }).setView(center, 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("click", () => map.current?.scrollWheelZoom.enable());
    return () => { map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { map.current?.setView(center, 15); }, [center]);

  useEffect(() => {
    const p = places.find((x) => x.id === activeId);
    if (p) map.current?.setView([p.lat, p.lng], 16);
  }, [activeId, places]);

  // كل ما تتبدل المطاعم ولا الاختيار، نفرغو العلامات القديمة ونرسمو الجدد.
  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    places.forEach((p) => {
      const icon = L.divIcon({
        className: "",
        html: `<div class="fm-pin ${p.id === activeId ? "active" : ""}" style="position:relative">${p.kind === "bakery" ? "🥐" : "🍽️"} ${esc(p.name)}</div>`,
        iconSize: [0, 0],
      });
      L.marker([p.lat, p.lng], { icon })
        .on("click", () => onSelect(p.id))
        .bindPopup(`<b>${esc(p.name)}</b><br/>${esc(p.tags)}<br/>★ ${esc(p.rating)} · ${esc(p.eta)}`, { offset: [0, -30] })
        .addTo(g);
    });
    if (showMe) {
      L.marker(center, { icon: L.divIcon({ className: "", html: '<div class="fm-me"></div>', iconSize: [18, 18] }) }).addTo(g);
    }
  }, [places, activeId, center, showMe, onSelect]);

  return <div ref={el} className="h-full w-full" />;
}
