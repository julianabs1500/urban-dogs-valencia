import type { LatLng } from "./booking";

// Solo lo que se usa de Google Maps
export type Place = { address_components?: { long_name: string; short_name: string; types: string[] }[]; geometry?: { location?: { lat(): number; lng(): number } } };
type Listener = { addListener(event: string, fn: (e: { latLng?: { lat(): number; lng(): number } }) => void): void };
export type GMap = Listener & { panTo(p: LatLng): void; setZoom(z: number): void; getZoom(): number };
export type GMarker = Listener & { setPosition(p: LatLng): void; setVisible(v: boolean): void };
export type Geocoder = { geocode(req: { location: LatLng }): Promise<{ results: Place[] }> };
export type Maps = {
  Map: new (el: HTMLElement, o: object) => GMap;
  Marker: new (o: object) => GMarker;
  Geocoder: new () => Geocoder;
  places: { Autocomplete: new (input: HTMLInputElement, o: object) => Listener & { getPlace(): Place } };
};
declare global {
  interface Window {
    google?: { maps: Maps };
    urbanDogsMaps?: () => void;
    gm_authFailure?: () => void;
  }
}

export const hasMaps = () => Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY);

let loading: Promise<Maps> | null = null;

/** onDenied: Google avisa después de cargar si la clave no vale para esta web. */
export function loadMaps(onDenied: () => void): Promise<Maps> {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
  if (!key) return Promise.reject(new Error("Falta NEXT_PUBLIC_GOOGLE_MAPS_KEY en .env.local"));
  window.gm_authFailure = onDenied;
  loading ??= new Promise<Maps>((ok, fail) => {
    window.urbanDogsMaps = () => ok(window.google!.maps);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places&language=es&region=ES&loading=async&callback=urbanDogsMaps`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      fail(new Error("No se pudo cargar Google Maps"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Google puede devolver primero una estación o un barrio: se prefiere un portal y, si no, una calle. */
export const bestPlace = (results: Place[]): Place | undefined => {
  const has = (p: Place, type: string) => p.address_components?.some((c) => c.types.includes(type));
  return results.find((p) => has(p, "street_number") && has(p, "route")) ?? results.find((p) => has(p, "route")) ?? results[0];
};

export type AddressParts = { calle: string; cp: string };

/** Saca la dirección de un resultado de Google. null si no está en España. */
export function addressFrom(place: Place | undefined): AddressParts | null {
  const find = (type: string) => place?.address_components?.find((x) => x.types.includes(type));
  if (find("country")?.short_name !== "ES") return null;
  return {
    calle: [find("route")?.long_name, find("street_number")?.long_name].filter(Boolean).join(" "),
    cp: find("postal_code")?.long_name ?? "",
  };
}
