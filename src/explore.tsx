import { useState, useEffect, useRef } from "react";
import { Navigation, Camera, MapPin, ArrowUpRight } from "lucide-react";
import type { Option, Place } from "./decision";
import { maps } from "./planner";
import "leaflet/dist/leaflet.css";
import { api } from "./client";
type Photo = {
  url: string;
  title: string;
  author: string;
  license: string;
  file: string;
};
function Area({ p }: { p: Place }) {
  const [images, show] = useState<Photo[]>([]),
    [state, note] = useState("");
  async function search() {
    note("Finding photographs…");
    try {
      const result = await api<{ photos: Photo[] }>("photos", undefined, {
        lat: p.lat,
        lon: p.lon,
      });
      show(result.photos);
      note(result.photos.length ? "" : "No attributed photographs nearby.");
    } catch {
      note("Photos unavailable right now.");
    }
  }
  return (
    <div>
      {!images.length ? (
        <button
          type="button"
          className="icon tiny"
          disabled={state.includes("…")}
          onClick={search}
        >
          <Camera size={17} />
          {state || "Show photos nearby"}
        </button>
      ) : (
        <>
          <p className="tiny">
            Nearby scenes · within 1 km. Photos may show the surrounding area.
          </p>
          <div className="photos">
            {images.map((x) => (
              <a key={x.url} href={x.file} target="_blank" rel="noreferrer">
                <img src={x.url} loading="lazy" alt={x.title} />
                <span>
                  {x.title} · {x.author} · {x.license} ↗
                </span>
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
function Explorer({ items }: { items: Option[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [active, focus] = useState(0),
    [error, fail] = useState(false);
  const o = items[active] || items[0],
    p = o.place!;
  useEffect(() => {
    let dispose = () => {},
      gone = false;
    async function install() {
      const L = await import("leaflet");
      if (gone || !container.current) return;
      const m = L.map(container.current, {
        scrollWheelZoom: false,
        attributionControl: false,
      });
      dispose = () => m.remove();
      const layer = L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        { maxZoom: 19, referrerPolicy: "origin" },
      ).addTo(m);
      layer.on("tileerror", () => fail(true));
      const pins: [number, number][] = [];
      items.forEach((a, i) => {
        const coords: [number, number] = [a.place!.lat, a.place!.lon];
        pins.push(coords);
        const marker = L.marker(coords, {
          alt: "Select " + a.label,
          icon: L.divIcon({
            html: String(i + 1),
            className: "pin " + (a === o ? "chosen" : ""),
            iconSize: [32, 32],
          }),
        }).addTo(m);
        marker.on("click", () => focus(i));
      });
      if (o.next) {
        const coords: [number, number] = [o.next.lat, o.next.lon];
        pins.push(coords);
        L.marker(coords, {
          icon: L.divIcon({
            html: "B",
            className: "pin endPin",
            iconSize: [30, 30],
          }),
        }).addTo(m);
        L.polyline([[p.lat, p.lon], coords], {
          color: "#6637c3",
          weight: 4,
          dashArray: "6,8",
        }).addTo(m);
      }
      m.fitBounds(pins, { padding: [28, 28], maxZoom: 16 });
      const resize = new ResizeObserver(() => m.invalidateSize());
      resize.observe(container.current);
      dispose = () => {
        resize.disconnect();
        m.remove();
      };
    }
    install().catch(() => fail(true));
    return () => {
      gone = true;
      dispose();
    };
  }, [
    items.map((i) => i.place?.source + "-" + i.next?.source).join(","),
    active,
  ]);
  return (
    <div className="explore stack">
      <div className="templates">
        {items.map((item, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={item === o}
            onClick={() => focus(i)}
          >
            {i + 1} · {item.label}
          </button>
        ))}
      </div>
      <div className="street" ref={container} aria-label="Venue map" />
      <a
        className="tiny"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap contributors ↗
      </a>
      {error && (
        <p className="tiny">
          Some map tiles could not load. Use the directions link instead.
        </p>
      )}
      <div className="stop">
        <MapPin size={19} />
        <div>
          <b>{p.name}</b>
          <p className="tiny">{p.address}</p>
        </div>
      </div>
      {o.next && (
        <>
          <div className="stop">
            <Navigation size={18} />
            <b>{o.next.name}</b>
          </div>
          <p className="tiny">
            Dashed line connects stops. Follow directions for the route.
          </p>
        </>
      )}
      <div className="actions">
        <a
          href={maps(p, o.next)}
          className="btn small"
          target="_blank"
          rel="noreferrer"
        >
          Open in Maps <ArrowUpRight size={17} />
        </a>
        <a
          className="textlink tiny"
          href={"https://www.openstreetmap.org/" + p.source}
          target="_blank"
          rel="noreferrer"
        >
          Listing details ↗
        </a>
      </div>
      <Area key={p.source} p={p} />
    </div>
  );
}
export function MapPanel({ options }: { options: Option[] }) {
  const items = options.filter((o) => o.place);
  const [open, toggle] = useState(false);
  return items.length ? (
    <div className="mapPanel">
      <button
        type="button"
        className="icon"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <MapPin size={20} />
        {open ? "Hide map" : "Explore map"} · {items.length}{" "}
        {items.length === 1 ? "place" : "places"}
      </button>
      {open && <Explorer items={items} />}
    </div>
  ) : null;
}
