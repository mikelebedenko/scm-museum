/** Кругова стрілка з «10»: перемотування на 10 секунд (лише в плеєрі музею). */
export function SkipIcon({ forward = false }: { forward?: boolean }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform={forward ? "matrix(-1 0 0 1 24 0)" : undefined}
      >
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
      </g>
      <text x="12" y="15.2" textAnchor="middle" fontSize="8" fontWeight="700" fill="currentColor">
        10
      </text>
    </svg>
  )
}
