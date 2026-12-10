"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { inValencia, type LatLng } from "@/lib/booking";
import { addressFrom, bestPlace, loadMaps, type AddressParts, type Geocoder, type GMap, type GMarker } from "@/lib/maps";

const VALENCIA = { lat: 39.4699, lng: -0.3763 };
export type Point = { at: LatLng; address: AddressParts | null };

type Props = { start: LatLng | null; onAccept: (p: Point) => void; onClose: () => void };

/** Mapa a pantalla completa para marcar dónde recogemos al perro. No es un <dialog> porque taparía las sugerencias de Google. */
export function MapPicker({ start, onAccept, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const g = useRef<{ map: GMap; marker: GMarker; geocoder: Geocoder } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [point, setPoint] = useState<Point | null>(null);
  const [msg, setMsg] = useState("");
  const [finding, setFinding] = useState(false);

  const show = (p: Point) => {
    setPoint(p);
    if (p.address?.cp && !inValencia(p.address.cp)) setMsg("Esa dirección está fuera de la ciudad de Valencia. De momento solo paseamos aquí.");
    const m = g.current;
    if (!m) return;
    m.marker.setPosition(p.at);
    m.marker.setVisible(true);
    m.map.panTo(p.at);
    if (m.map.getZoom() < 15) m.map.setZoom(18);
  };

  const locate = async (at: LatLng) => {
    if (!g.current) return;
    setMsg("");
    try {
      const { results } = await g.current.geocoder.geocode({ location: at });
      const address = addressFrom(bestPlace(results));
      show({ at, address });
      if (address && search.current) search.current.value = address.calle;
    } catch (e) {
      console.error(e);
      show({ at, address: null });
      setMsg("Hemos guardado el punto. Al aceptar tendrás que escribir la dirección.");
    }
  };

  const onPoint = useEffectEvent(locate);
  const onPlace = useEffectEvent(show);
  const onEscape = useEffectEvent(onClose);
  const first = useEffectEvent(() => start && locate(start));

  useEffect(() => {
    const input = search.current;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onEscape();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    input?.focus();

    let alive = true;
    loadMaps(() => alive && setState("error"))
      .then((maps) => {
        if (!alive || !box.current || !input) return;
        const map = new maps.Map(box.current, { center: VALENCIA, zoom: 13, disableDefaultUI: true, zoomControl: true, clickableIcons: false, gestureHandling: "greedy" });
        const marker = new maps.Marker({ map, draggable: true, visible: false, title: "Dónde recogemos a tu perro" });
        g.current = { map, marker, geocoder: new maps.Geocoder() };
        const pick = (e: { latLng?: { lat(): number; lng(): number } }) => e.latLng && onPoint({ lat: e.latLng.lat(), lng: e.latLng.lng() });
        map.addListener("click", pick);
        marker.addListener("dragend", pick);

        const auto = new maps.places.Autocomplete(input, {
          componentRestrictions: { country: "es" },
          bounds: { north: 39.53, south: 39.40, east: -0.28, west: -0.43 },
          fields: ["address_components", "geometry"],
          types: ["address"],
        });
        auto.addListener("place_changed", () => {
          const place = auto.getPlace();
          const at = place.geometry?.location;
          if (!at) return setMsg("Elige una dirección de la lista.");
          setMsg("");
          onPlace({ at: { lat: at.lat(), lng: at.lng() }, address: addressFrom(place) });
        });
        setState("ready");
        first();
      })
      .catch((e) => {
        console.error(e);
        if (alive) setState("error");
      });
    return () => {
      alive = false;
      g.current = null;
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", key);
      document.querySelectorAll(".pac-container").forEach((n) => n.remove());
    };
  }, []);

  const findMe = () => {
    setFinding(true);
    setMsg("");
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        await locate({ lat: p.coords.latitude, lng: p.coords.longitude });
        setFinding(false);
      },
      () => {
        setMsg("No hemos podido saber dónde estás. Busca tu dirección o toca el mapa.");
        setFinding(false);
      },
      { timeout: 10_000, enableHighAccuracy: true },
    );
  };

  const outside = Boolean(point?.address?.cp && !inValencia(point.address.cp));

  return (
    <div className="mapper" role="dialog" aria-modal="true" aria-label="Dónde recogemos a tu perro">
      <div ref={box} className="mapper-map" />
      <div className="mapper-top">
        <input ref={search} className="mapper-search" placeholder="Busca tu calle y número" aria-label="Buscar dirección" />
        <button type="button" className="mapper-close" onClick={onClose} aria-label="Cerrar el mapa"><Icon name="close" stroke={2} /></button>
      </div>
      <div className="mapper-foot">
        {state === "loading" && <p role="status">Cargando el mapa…</p>}
        {state === "error" && <p role="alert">El mapa no está disponible ahora. Cierra y escribe tu dirección a mano.</p>}
        {msg && <p role="alert">{msg}</p>}
        {point?.address && !msg && <p role="status">{[point.address.calle, point.address.cp].filter(Boolean).join(", ")}</p>}
        <button type="button" className="link" disabled={state !== "ready" || finding} onClick={findMe}>{finding ? "Buscándote…" : "Usar mi ubicación actual"}</button>
        <button type="button" className="btn btn-gold" disabled={!point || outside} onClick={() => point && onAccept(point)}>Recoger aquí</button>
      </div>
    </div>
  );
}
