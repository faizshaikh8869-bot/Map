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
        className="w-full rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700">
            <MapPin size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-slate-900">
              Nearby petrol pumps
            </h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              {message ?? statusMessages[status]}
            </p>
            {status === "ready" && (
              <p className="mt-1 text-xs text-slate-500">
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
      className="w-full rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
            {pump.brand}
          </p>
          <h2 className="mt-1 break-words text-base font-semibold leading-5 text-slate-950 sm:text-lg">
            {pump.name}
          </h2>
          <p className="mt-1 flex items-start gap-1.5 text-sm leading-5 text-slate-600">
            <MapPin className="mt-0.5 shrink-0" size={15} aria-hidden="true" />
            <span className="break-words">{pump.address}</span>
          </p>
        </div>
        <div className="shrink-0 rounded-xl bg-blue-50 px-3 py-2 text-right text-blue-800">
          <p className="text-lg font-bold leading-5">{pump.distanceKm.toFixed(1)}</p>
          <p className="mt-0.5 text-[11px] font-medium">km away</p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex min-w-0 items-center gap-1.5 text-sm text-slate-600">
          {typeof pump.rating === "number" ? (
            <>
              <Star size={15} className="shrink-0 fill-amber-400 text-amber-500" aria-hidden="true" />
              <span>{pump.rating.toFixed(1)}</span>
              <span className="truncate">Google rating</span>
            </>
          ) : (
            <span>Within {radiusKm} km search radius</span>
          )}
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 text-sm font-semibold text-white transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <Navigation2 size={16} aria-hidden="true" />
          Directions
        </a>
      </div>
    </section>
  );
}
