"use client";

import { MapPin, Navigation2, Star } from "lucide-react";
import type { PetrolPump } from "../calcDistance";

export type FinderStatus =
  | "loading-map"
  | "locating"
  | "searching"
  | "ready"
  | "location-error"
  | "error"
  | "missing-key";

interface LocationProps {
  pump: PetrolPump | null;
  status: FinderStatus;
  message: string | null;
  radiusKm: number;
}

const statusMessages: Record<FinderStatus, string> = {
  "loading-map": "Loading map…",
  locating: "Getting your current location…",
  searching: "Finding Indian Oil and BPCL pumps nearby…",
  ready: "No matching petrol pumps found within this radius.",
  "location-error": "Your location is needed to find nearby pumps.",
  error: "Petrol pump search could not be completed.",
  "missing-key": "Add a Google Maps API key to enable the interactive map.",
};

export function Location({ pump, status, message, radiusKm }: LocationProps) {
  if (!pump) {
    return (
      <section
        aria-label="Nearby petrol pump information"
        aria-live="polite"
        className="w-full rounded-2xl border border-[#E5EBE6] bg-white/95 p-3 shadow-lg backdrop-blur min-[375px]:p-4 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F7F9F7] text-[#176B45]">
            <MapPin size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-[#202923]">
              Nearby petrol pumps
            </h2>
            <p className="mt-1 text-sm leading-5 text-[#69756D]">
              {message ?? statusMessages[status]}
            </p>
            {status === "ready" && (
              <p className="mt-1 text-xs text-[#69756D]">
                Try a larger search radius than {radiusKm} km.
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${pump.latitude},${pump.longitude}`;

  return (
    <section
      aria-label="Selected petrol pump"
      aria-live="polite"
      className="w-full rounded-2xl border border-[#E5EBE6] bg-white/95 p-3 shadow-lg backdrop-blur min-[375px]:p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="hidden text-xs font-bold uppercase tracking-wide text-[#176B45] min-[601px]:block">
            {pump.brand}
          </p>
          <h2 className="line-clamp-2 break-words [overflow-wrap:anywhere] text-[15px] font-semibold leading-5 text-[#202923] min-[375px]:text-base min-[601px]:mt-1 sm:text-lg">
            {pump.name}
          </h2>
          <p className="mt-1 text-sm font-bold text-[#176B45] min-[601px]:text-base">
            {pump.distanceKm.toFixed(1)} km away
          </p>
          <div className="mt-1 hidden min-w-0 items-center gap-1.5 text-xs text-[#69756D] min-[601px]:flex">
            <MapPin className="shrink-0" size={14} aria-hidden="true" />
            <span className="min-w-0 truncate">{pump.address}</span>
            {typeof pump.rating === "number" && (
              <span className="inline-flex shrink-0 items-center gap-1">
                <Star
                  size={13}
                  className="fill-amber-400 text-amber-500"
                  aria-hidden="true"
                />
                {pump.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#176B45] px-3 text-sm font-semibold text-white transition hover:bg-[#105437] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B45] min-[375px]:px-4"
        >
          <Navigation2 size={16} aria-hidden="true" />
          Directions
        </a>
      </div>
    </section>
  );
}
