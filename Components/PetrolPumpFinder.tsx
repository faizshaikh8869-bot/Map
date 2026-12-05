"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { createRoot, type Root } from "react-dom/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Distance } from "./distComp";
import { Location, type FinderStatus } from "./LocationCard";
import { MapPin } from "./mapPin";
import type { Coordinates, PetrolPump } from "../calcDistance";
import { filterPumpsWithinRadius } from "../calcDistance";

declare namespace google {
  namespace maps {
    interface LatLngLiteral {
      lat: number;
      lng: number;
    }

    interface Point {
      x: number;
      y: number;
    }

    class LatLng {
      constructor(lat: number, lng: number);
    }

    class Map {
      constructor(element: HTMLElement, options: Record<string, unknown>);
      setCenter(center: LatLngLiteral): void;
      setZoom(zoom: number): void;
    }

    class Circle {
      constructor(options: Record<string, unknown>);
      setMap(map: Map | null): void;
      setOptions(options: Record<string, unknown>): void;
      setCenter(center: LatLngLiteral): void;
    }

    class OverlayView {
      setMap(map: Map | null): void;
      getPanes(): { overlayMouseTarget: HTMLElement } | null;
      getProjection(): { fromLatLngToDivPixel(point: LatLng): Point | null };
    }

    const ControlPosition: { readonly RIGHT_CENTER: number };

    interface MapsLibrary {
      Map: typeof Map;
    }

    interface Place {
      id: string;
      displayName?: string;
      formattedAddress?: string;
      location?: LatLng;
      rating?: number;
    }

    interface PlacesLibrary {
      Place: {
        searchByText(options: Record<string, unknown>): Promise<{ places: Place[] }>;
      };
      SearchByTextRankPreference: { readonly DISTANCE: number };
    }

    namespace places {
      type Place = google.maps.Place;
    }
  }
}

const INDIA_CENTER: google.maps.LatLngLiteral = {
  lat: 20.5937,
  lng: 78.9629,
};
const MAX_SEARCH_RADIUS_METERS = 20_000;

interface GoogleMapsLibraries {
  maps: google.maps.MapsLibrary;
  places: google.maps.PlacesLibrary;
}

let mapsLibrariesPromise: Promise<GoogleMapsLibraries> | null = null;

function loadGoogleMaps(apiKey: string): Promise<GoogleMapsLibraries> {
  if (!mapsLibrariesPromise) {
    setOptions({ key: apiKey, v: "weekly" });
    mapsLibrariesPromise = Promise.all([
      importLibrary("maps"),
      importLibrary("places"),
    ]).then(([maps, places]) => ({ maps, places }));
  }
  return mapsLibrariesPromise;
}

function createPumpPinOverlayClass() {
  return class PumpPinOverlay extends google.maps.OverlayView {
    private readonly element = document.createElement("div");
    private root: Root | null = null;
    private data: { distance: number; brand: PetrolPump["brand"] };
    private isSelected: boolean;
    private onSelect: () => void;

    constructor(
      private readonly pump: PetrolPump,
      map: google.maps.Map,
      isSelected: boolean,
      onSelect: () => void
    ) {
      super();
      this.data = { distance: pump.distanceKm, brand: pump.brand };
      this.isSelected = isSelected;
      this.onSelect = onSelect;
      this.element.style.position = "absolute";
      this.element.style.transform = "translate(-50%, -100%)";
      this.element.style.pointerEvents = "auto";
      this.setMap(map);
    }

    onAdd() {
      this.getPanes()?.overlayMouseTarget.appendChild(this.element);
      this.root = createRoot(this.element);
      this.renderPin();
    }

    draw() {
      const projection = this.getProjection();
      const point = projection.fromLatLngToDivPixel(
        new google.maps.LatLng(this.pump.latitude, this.pump.longitude)
      );
      if (point) {
        this.element.style.left = `${point.x}px`;
        this.element.style.top = `${point.y}px`;
      }
    }

    onRemove() {
      const root = this.root;
      this.root = null;
      this.element.remove();
      if (root) {
        queueMicrotask(() => root.unmount());
      }
    }

    private renderPin() {
      this.root?.render(
        <MapPin
          data={this.data}
          isSelected={this.isSelected}
          onSelect={this.onSelect}
        />
      );
    }
  };
}

function searchBrand(
  placesLibrary: google.maps.PlacesLibrary,
  location: Coordinates,
  textQuery: string
): Promise<google.maps.places.Place[]> {
  return placesLibrary.Place.searchByText({
    fields: ["id", "displayName", "formattedAddress", "location", "rating"],
    includedType: "gas_station",
    locationBias: {
      center: new google.maps.LatLng(location.latitude, location.longitude),
      radius: MAX_SEARCH_RADIUS_METERS,
    },
    maxResultCount: 20,
    rankPreference: placesLibrary.SearchByTextRankPreference.DISTANCE,
    region: "IN",
    textQuery,
    useStrictTypeFiltering: true,
  }).then(({ places }) => places);
}

async function findNearbyPumps(
  placesLibrary: google.maps.PlacesLibrary,
  location: Coordinates
): Promise<PetrolPump[]> {
  const [indianOilResults, bpclResults] = await Promise.all([
    searchBrand(placesLibrary, location, "Indian Oil petrol pump"),
    searchBrand(placesLibrary, location, "BPCL petrol pump"),
  ]);
  const places = new Map<string, PetrolPump>();

  for (const place of [...indianOilResults, ...bpclResults]) {
    const name = place.displayName?.trim();
    const coordinates = place.location;
    if (!name || !coordinates) continue;

    const normalizedName = name.toLowerCase().replace(/\s+/g, "");
    const brand: PetrolPump["brand"] | null =
      /indianoil|iocl/.test(normalizedName)
        ? "Indian Oil"
        : /bpcl|bharatpetroleum/.test(normalizedName)
          ? "BPCL"
          : null;
    if (!brand) continue;

    const id = place.id;
    places.set(id, {
      id,
      name,
      brand,
      address: place.formattedAddress ?? "Address unavailable",
      rating: place.rating ?? undefined,
      latitude: coordinates.lat(),
      longitude: coordinates.lng(),
      distanceKm: 0,
    });
  }

  return Array.from(places.values());
}

interface PetrolPumpFinderProps {
  apiKey?: string;
}

export function PetrolPumpFinder({ apiKey }: PetrolPumpFinderProps) {
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const searchRadiusCircleRef = useRef<google.maps.Circle | null>(null);
  const userLocationCircleRef = useRef<google.maps.Circle | null>(null);
  const pinOverlaysRef = useRef<google.maps.OverlayView[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [status, setStatus] = useState<FinderStatus>(
    apiKey ? "loading-map" : "missing-key"
  );
  const [message, setMessage] = useState<string | null>(
    apiKey
      ? null
      : "Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY and enable Maps JavaScript API, Places API, and Places API (New)."
  );
  const [radiusKm, setRadiusKm] = useState(5);
  const radiusKmRef = useRef(radiusKm);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [pumps, setPumps] = useState<PetrolPump[]>([]);
  const [selectedPumpId, setSelectedPumpId] = useState<string | null>(null);

  const filteredPumps = useMemo(
    () =>
      userLocation
        ? filterPumpsWithinRadius(pumps, userLocation, radiusKm)
        : [],
    [pumps, radiusKm, userLocation]
  );
  const effectiveSelectedPumpId = filteredPumps.some(
    (pump) => pump.id === selectedPumpId
  )
    ? selectedPumpId
    : (filteredPumps[0]?.id ?? null);
  const selectedPump =
    filteredPumps.find((pump) => pump.id === effectiveSelectedPumpId) ?? null;

  useEffect(() => {
    if (!apiKey) {
      return;
    }

    let cancelled = false;

    loadGoogleMaps(apiKey)
      .then(({ maps, places }) => {
        if (cancelled || !mapElementRef.current) return;

        const map = new maps.Map(mapElementRef.current, {
          center: INDIA_CENTER,
          zoom: 5,
          cameraControl: false,
          clickableIcons: false,
          fullscreenControl: false,
          mapTypeControl: false,
          rotateControl: false,
          streetViewControl: false,
          gestureHandling: "greedy",
          zoomControl: true,
          zoomControlOptions: {
            position: google.maps.ControlPosition.RIGHT_CENTER,
          },
        });
        mapRef.current = map;
        setMapReady(true);
        setStatus("locating");

        if (!navigator.geolocation) {
          setStatus("location-error");
          setMessage("Geolocation is not supported by this browser.");
          return;
        }

        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (cancelled) return;
            const location = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            };
            setUserLocation(location);
            map.setCenter({
              lat: location.latitude,
              lng: location.longitude,
            });
            map.setZoom(13);
            setStatus("searching");

            findNearbyPumps(places, location)
              .then((nearbyPumps) => {
                if (cancelled) return;
                setPumps(nearbyPumps);
                const initialResults = filterPumpsWithinRadius(
                  nearbyPumps,
                  location,
                  radiusKmRef.current
                );
                setSelectedPumpId(
                  (currentId) =>
                    (initialResults.some((pump) => pump.id === currentId)
                      ? currentId
                      : initialResults[0]?.id) ?? null
                );
                setStatus("ready");
              })
              .catch((error: unknown) => {
                if (cancelled) return;
                setPumps([]);
                setStatus("error");
                setMessage(
                  error instanceof Error
                    ? error.message
                    : "An unexpected error occurred while searching for petrol pumps."
                );
              });
          },
          (error) => {
            if (cancelled) return;
            setStatus("location-error");
            setMessage(
              error.code === error.PERMISSION_DENIED
                ? "Location access was denied. Allow location access in your browser and reload to find nearby pumps."
                : error.code === error.TIMEOUT
                  ? "Your location could not be determined in time. Try again or check your device location settings."
                  : "Your location is unavailable. Check your device location settings and reload."
            );
          },
          { enableHighAccuracy: true, maximumAge: 60_000, timeout: 15_000 }
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setMessage(
          error instanceof Error
            ? `Google Maps could not be loaded: ${error.message}`
            : "Google Maps could not be loaded. Check your API key and network connection."
        );
      });

    return () => {
      cancelled = true;
      pinOverlaysRef.current.forEach((overlay) => overlay.setMap(null));
      pinOverlaysRef.current = [];
      searchRadiusCircleRef.current?.setMap(null);
      userLocationCircleRef.current?.setMap(null);
      mapRef.current = null;
    };
  }, [apiKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) return;

    const center = {
      lat: userLocation.latitude,
      lng: userLocation.longitude,
    };
    if (!searchRadiusCircleRef.current) {
      searchRadiusCircleRef.current = new google.maps.Circle({
        map,
        center,
        radius: radiusKm * 1000,
        clickable: false,
        fillColor: "#2563EB",
        fillOpacity: 0.1,
        strokeColor: "#2563EF",
        strokeOpacity: 0.75,
        strokeWeight: 2,
      });
    } else {
      searchRadiusCircleRef.current.setOptions({
        center,
        radius: radiusKm * 1000,
      });
    }

    if (!userLocationCircleRef.current) {
      userLocationCircleRef.current = new google.maps.Circle({
        map,
        center,
        radius: 18,
        clickable: false,
        fillColor: "#176B45",
        fillOpacity: 1,
        strokeColor: "#ffffff",
        strokeOpacity: 1,
        strokeWeight: 3,
        zIndex: 2,
      });
    } else {
      userLocationCircleRef.current.setCenter(center);
    }
  }, [mapReady, radiusKm, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    pinOverlaysRef.current.forEach((overlay) => overlay.setMap(null));
    const PumpPinOverlay = createPumpPinOverlayClass();
    pinOverlaysRef.current = filteredPumps.map(
      (pump) =>
        new PumpPinOverlay(
          pump,
          map,
          pump.id === effectiveSelectedPumpId,
          () => setSelectedPumpId(pump.id)
        )
    );

    return () => {
      pinOverlaysRef.current.forEach((overlay) => overlay.setMap(null));
      pinOverlaysRef.current = [];
    };
  }, [effectiveSelectedPumpId, filteredPumps, mapReady]);

  const statusSummary =
    status === "ready"
      ? `${filteredPumps.length} pump${filteredPumps.length === 1 ? "" : "s"} within ${radiusKm} km`
      : status === "searching"
        ? "Searching within 20 km…"
        : status === "locating"
          ? "Finding your location…"
          : status === "error" || status === "location-error" || status === "missing-key"
            ? "Map search unavailable"
            : "Loading map…";

  const handleDistanceChange = (nextRadiusKm: number) => {
    radiusKmRef.current = nextRadiusKm;
    const nextResults = userLocation
      ? filterPumpsWithinRadius(pumps, userLocation, nextRadiusKm)
      : [];
    setSelectedPumpId((currentId) =>
      (nextResults.some((pump) => pump.id === currentId)
        ? currentId
        : nextResults[0]?.id) ?? null
    );
    setRadiusKm(nextRadiusKm);
  };

  return (
    <main className="relative h-dvh min-h-[100svh] overflow-hidden bg-slate-100">
      <div
        ref={mapElementRef}
        aria-label="Interactive map showing nearby petrol pumps"
        className="absolute inset-0 bg-slate-100"
      />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] min-[375px]:p-3 min-[375px]:pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-5 sm:pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto mx-auto max-w-3xl rounded-2xl border border-white/80 bg-white/95 p-1.5 shadow-lg backdrop-blur min-[375px]:p-2 sm:p-3 min-[601px]:p-5">
          <div className="hidden items-start justify-between gap-3 min-[601px]:flex">
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-slate-950 sm:text-2xl">
                Petrol pumps nearby
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 sm:mt-1 sm:text-sm">
                Indian Oil and BPCL · {statusSummary}
              </p>
            </div>
            <span className="mt-0.5 flex shrink-0 items-center gap-1.5 rounded-full bg-[#EAF2ED] px-2.5 py-1.5 text-[11px] font-semibold text-[#176B45] sm:px-3 sm:text-xs">
              <span
                className={`h-2 w-2 rounded-full ${status === "ready"
                    ? "bg-emerald-500"
                    : status === "error" ||
                      status === "location-error" ||
                      status === "missing-key"
                      ? "bg-rose-500"
                      : "animate-pulse bg-amber-500"
                  }`}
              />
              {status === "ready" ? "Live results" : "Finder"}
            </span>
          </div>
          <div className="mt-0 min-[601px]:mt-4">
            <Distance
              selectedDistance={radiusKm}
              onDistanceChange={handleDistanceChange}
            />
          </div>
        </div>
      </header>

      <section className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] min-[375px]:p-3 min-[375px]:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5 sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto mx-auto max-w-2xl">
          <Location
            pump={selectedPump}
            status={status}
            message={message}
            radiusKm={radiusKm}
          />
        </div>
      </section>
    </main>
  );
}
