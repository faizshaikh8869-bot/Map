
"use client";

import { Fuel } from "lucide-react";

export interface pinData {
  distance: number;
  brand: "Indian Oil" | "BPCL";
}

export interface MapPinProps {
  data: pinData;
  isSelected?: boolean;
  onSelect?: () => void;
}

export function MapPin({ data, isSelected = false, onSelect }: MapPinProps) {
  return (
    <button
      type="button"
      aria-label={`${data.brand} petrol pump, ${data.distance.toFixed(1)} km away`}
      aria-pressed={isSelected}
      onClick={onSelect}
      className={`flex h-11 min-w-28 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 shadow-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
        isSelected
          ? "border-blue-700 bg-blue-700 text-white"
          : "border-white bg-white text-slate-800 hover:bg-blue-50"
      }`}
    >
      <Fuel aria-hidden="true" size={16} />
      <span className="text-xs font-bold">{data.brand === "Indian Oil" ? "IOCL" : "BPCL"}</span>
      <span className="text-xs font-semibold">{data.distance.toFixed(1)} km</span>
    </button>
  );
}