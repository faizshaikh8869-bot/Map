"use client";

const distances = [1, 2, 5, 10, 15, 20];

interface DistanceProps {
  selectedDistance: number;
  onDistanceChange: (distance: number) => void;
}

export function Distance({
  selectedDistance,
  onDistanceChange,
}: DistanceProps) {
  return (
    <section aria-label="Search radius" className="w-full">
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {distances.map((distance) => (
          <button
            key={distance}
            type="button"
            aria-pressed={selectedDistance === distance}
            onClick={() => onDistanceChange(distance)}
            className={`min-h-10 rounded-xl border px-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:min-h-11 sm:px-3 sm:text-sm ${
              selectedDistance === distance
                ? "border-blue-700 bg-blue-700 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
            }`}
          >
            {distance} km
          </button>
        ))}
      </div>
    </section>
  );
}
