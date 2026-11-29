/** Aelvora mark: an arch over a horizon line with the sun setting into it. Original drawing. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d="M8 34V18a12 12 0 0 1 24 0v16" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 34h32" stroke="currentColor" strokeWidth="1.6" />
      <path d="M13 34a7 7 0 0 1 14 0" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.8" />
      <path d="M11 30h18M14 26.5h12" stroke="currentColor" strokeWidth="0.9" opacity="0.55" />
    </svg>
  );
}
