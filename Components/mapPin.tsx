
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
      className={`flex h-11 min-w-24 cursor-pointer items-center justify-center gap-1 rounded-full border px-2.5 shadow-md transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B45] sm:min-w-28 sm:gap-1.5 sm:px-3 ${
        isSelected
          ? "border-[#105437] bg-[#176B45] text-white"
          : "border-white bg-white text-[#202923] hover:bg-[#F7F9F7]"
      }`}
    >
      <Fuel aria-hidden="true" size={16} />
      <span className="text-xs font-bold">{data.brand === "Indian Oil" ? "IOCL" : "BPCL"}</span>
      <span className="text-xs font-semibold">{data.distance.toFixed(1)} km</span>
    </button>
  );
}