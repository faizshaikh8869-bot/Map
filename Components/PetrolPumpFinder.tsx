"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { createRoot, type Root } from "react-dom/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Distance } from "./distComp";
import { Location, type FinderStatus } from "./LocationCard";
import { MapPin } from "./mapPin";
import type { Coordinates, PetrolPump } from "../calcDistance";
import { filterPumpsWithinRadius } from "../calcDistance";

declare const google: any;

type LatLngLiteral = { lat: number; lng: number };
type GoogleMap = any;
type GoogleCircle = any;
type GoogleOverlayView = any;
type PlacesService = any;
type PlaceResult = any;

const INDIA_CENTER: LatLngLiteral = {
  lat: 20.5937,
  lng: 78.9629,
};
const MAX_SEARCH_RADIUS_METERS = 20_000;

let mapsLibrariesPromise: Promise<void> | null = null;

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (!mapsLibrariesPromise) {
    setOptions({ key: apiKey, v: "weekly" });
    mapsLibrariesPromise = Promise.all([
      importLibrary("maps"),
      importLibrary("places"),
    ]).then(() => undefined);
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
      map: GoogleMap,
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
      this.root?.unmount();
      this.root = null;
      this.element.remove();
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
  service: PlacesService,
  location: Coordinates,
  keyword: string
): Promise<PlaceResult[]> {
  return new Promise((resolve, reject) => {
    service.nearbySearch(
      {
        location: new google.maps.LatLng(
          location.latitude,
          location.longitude
        ),
        radius: MAX_SEARCH_RADIUS_METERS,
        type: "gas_station",
        keyword,
      },
      (
        results: PlaceResult[] | null,
        status: any
      ) => {
        if (status === google.maps.places.PlacesServiceStatus.OK) {
          resolve(results ?? []);
        } else if (status === google.maps.places.PlacesServiceStatus.ZERO_RESULTS) {
          resolve([]);
        } else {
          reject(new Error(`Google Places search failed: ${status}.`));
        }
      }
    );
  });
}

async function findNearbyPumps(
  service: PlacesService,
  location: Coordinates
): Promise<PetrolPump[]> {
  const [indianOilResults, bpclResults] = await Promise.all([
    searchBrand(service, location, "Indian Oil petrol pump"),
    searchBrand(service, location, "BPCL petrol pump"),
  ]);
  const places = new Map<string, PetrolPump>();

  for (const place of [...indianOilResults, ...bpclResults]) {
    const name = place.name?.trim();
    const coordinates = place.geometry?.location;
    if (!name || !coordinates) continue;

    const normalizedName = name.toLowerCase().replace(/\s+/g, "");
    const brand: PetrolPump["brand"] | null =
      /indianoil|iocl/.test(normalizedName)
        ? "Indian Oil"
        : /bpcl|bharatpetroleum/.test(normalizedName)
          ? "BPCL"
          : null;
    if (!brand) continue;

    const id =
      place.place_id ??
      `${coordinates.lat().toFixed(6)},${coordinates.lng().toFixed(6)}`;
    places.set(id, {
      id,
      name,
      brand,
      address:
        place.vicinity ?? place.formatted_address ?? "Address unavailable",
      rating: place.rating,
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
  const mapRef = useRef<GoogleMap | null>(null);
  const searchRadiusCircleRef = useRef<GoogleCircle | null>(null);
  const userLocationCircleRef = useRef<GoogleCircle | null>(null);
  const pinOverlaysRef = useRef<GoogleOverlayView[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [status, setStatus] = useState<FinderStatus>(
    apiKey ? "loading-map" : "missing-key"
  );
  const [message, setMessage] = useState<string | null>(
    apiKey
      ? null
      : "Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY and enable Maps JavaScript API and Places API."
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
      .then(() => {
        if (cancelled || !mapElementRef.current) return;

        const map = new google.maps.Map(mapElementRef.current, {
          center: INDIA_CENTER,
          zoom: 5,
          clickableIcons: false,
          fullscreenControl: false,
          mapTypeControl: false,
          streetViewControl: false,
          gestureHandling: "greedy",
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

            const service = new google.maps.places.PlacesService(map);
            findNearbyPumps(service, location)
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
        fillColor: "#2563eb",
        fillOpacity: 0.1,
        strokeColor: "#2563eb",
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
        fillColor: "#2563eb",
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
    <main className="relative h-svh min-h-[560px] overflow-hidden bg-slate-100">
      <div
        ref={mapElementRef}
        aria-label="Interactive map showing nearby petrol pumps"
        className="absolute inset-0 bg-slate-100"
      />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-5 sm:pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto mx-auto max-w-3xl rounded-2xl border border-white/80 bg-white/95 p-3 shadow-lg backdrop-blur sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-slate-950 sm:text-2xl">
                Petrol pumps nearby
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 sm:mt-1 sm:text-sm">
                Indian Oil and BPCL · {statusSummary}
              </p>
            </div>
            <span className="mt-0.5 flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800 sm:px-3 sm:text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  status === "ready"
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
          <div className="mt-3 sm:mt-4">
            <Distance
              selectedDistance={radiusKm}
              onDistanceChange={handleDistanceChange}
            />
          </div>
        </div>
      </header>

      <section className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5 sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto mx-auto max-w-3xl">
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
