"use client";

/**
 * Clean neutral branded car silhouette rendered whenever a vehicle model lacks its own
 * verified exact-model photograph. Prevents cross-model or wrong-brand photo recycling.
 */
export function CarSilhouette({
  label,
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-teal-50/50 to-slate-100 text-teal-900/75 ${
        compact ? 'h-full w-full px-3 py-2' : 'h-32 w-full rounded-2xl border border-slate-200 px-4 py-3 sm:w-52'
      }`}
      role="img"
      aria-label={label ? `Car silhouette for ${label}` : 'Car silhouette'}
    >
      <svg
        viewBox="0 0 180 72"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={compact ? 'h-12 w-28' : 'h-14 w-32'}
        aria-hidden="true"
      >
        {/* Subtle ground shadow */}
        <ellipse cx="90" cy="60" rx="68" ry="4" fill="currentColor" opacity="0.12" />
        {/* Clean modern sedan/crossover silhouette */}
        <path
          d="M24 46L30 33C32.5 27.5 38 24 44.5 23.5L63 22L77 12.5C82 9.5 88 8 94.5 8H116C124 8 131.5 11.5 137 17.5L147 28L158 31C163 32.5 166 36.5 166 41.5V47C166 50 163.5 52 160.5 52H149.5C148 45.5 142.5 41 136 41C129.5 41 124 45.5 122.5 52H63.5C62 45.5 56.5 41 50 41C43.5 41 38 45.5 36.5 52H28.5C25.5 52 23 49.5 24 46Z"
          fill="currentColor"
          opacity="0.16"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Cabin window highlight */}
        <path
          d="M68 23L80 14.5C83.5 12.5 87.5 11.5 92 11.5H114C120 11.5 125.5 14 129.5 18.5L135 24.5H68V23Z"
          fill="currentColor"
          opacity="0.14"
        />
        {/* Wheels */}
        <circle cx="50" cy="52" r="9.5" fill="white" stroke="currentColor" strokeWidth="2.8" />
        <circle cx="50" cy="52" r="3.5" fill="currentColor" opacity="0.5" />
        <circle cx="136" cy="52" r="9.5" fill="white" stroke="currentColor" strokeWidth="2.8" />
        <circle cx="136" cy="52" r="3.5" fill="currentColor" opacity="0.5" />
      </svg>
      {label && (
        <span className="mt-1 line-clamp-1 max-w-full text-[11px] font-bold text-slate-600" dir="ltr">
          {label}
        </span>
      )}
    </div>
  );
}
