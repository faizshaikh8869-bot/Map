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
    <section
      aria-label="Search radius"
      className="w-full rounded-2xl border border-[#E5EBE6] bg-[#F7F9F7] p-1.5 sm:rounded-xl sm:border-0 sm:bg-transparent sm:p-0"
    >
      <div className="overflow-x-auto pb-0.5 sm:overflow-visible sm:pb-0">
        <div className="grid min-w-[21rem] grid-cols-6 gap-2 sm:min-w-0">
          {distances.map((distance) => (
            <button
              key={distance}
              type="button"
              aria-label={`${distance} kilometer radius`}
              aria-pressed={selectedDistance === distance}
              onClick={() => onDistanceChange(distance)}
              className={`min-h-11 min-w-12 rounded-xl border px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B45] sm:px-3 sm:text-sm ${
                selectedDistance === distance
                  ? "border-[#176B45] bg-[#176B45] text-white shadow-sm"
                  : "border-[#E5EBE6] bg-white text-[#202923] hover:border-[#176B45] hover:bg-[#F7F9F7]"
              }`}
            >
              {distance} km
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
