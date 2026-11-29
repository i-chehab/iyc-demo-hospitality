/** Original line icons for the amenities list (24×24, stroke = currentColor). */
const P: Record<string, React.ReactNode> = {
  pool: (
    <>
      <path d="M3 17c2 0 2-1.5 4.5-1.5S9.5 17 12 17s2.5-1.5 4.5-1.5S19 17 21 17" />
      <path d="M3 20.5c2 0 2-1.5 4.5-1.5S9.5 20.5 12 20.5s2.5-1.5 4.5-1.5S19 20.5 21 20.5" />
      <path d="M8 14V5.5a2 2 0 0 1 4 0M16 14V5.5a2 2 0 0 0-4 0M8 8.5h8M8 11.5h8" />
    </>
  ),
  spa: (
    <>
      <path d="M3 20h18" />
      <path d="M5 20a7 7 0 0 1 14 0" />
      <path d="M12 3c1.5 2.2 2.5 3.6 2.5 5a2.5 2.5 0 0 1-5 0c0-1.4 1-2.8 2.5-5z" />
    </>
  ),
  dining: (
    <>
      <path d="M3 9h18M5 9v11M19 9v11M3 9l2-4h14l2 4" />
      <path d="M9 13h6" />
    </>
  ),
  yoga: (
    <>
      <circle cx="12" cy="5" r="2" />
      <path d="M12 7v6M6 10l6 3 6-3M8 20l4-7 4 7M4 20h16" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" />
    </>
  ),
  boat: (
    <>
      <path d="M3 16l2 4h14l2-4z" />
      <path d="M12 3v13M12 4l6 9h-6M12 7l-4 6h4" />
    </>
  ),
  wifi: (
    <>
      <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0" />
      <circle cx="12" cy="19.5" r="1" />
    </>
  ),
  child: (
    <>
      <circle cx="8" cy="5" r="2" />
      <circle cx="16" cy="9" r="1.6" />
      <path d="M8 7v7M5 10h6M6 20l2-6 2 6M16 10.6v5M14 13h4M14.5 20l1.5-4.4 1.5 4.4" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  rotate: (
    <>
      <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" />
      <path d="M18 3v4h-4M6 21v-4h4" />
    </>
  ),
  reset: (
    <>
      <path d="M4 12a8 8 0 1 0 2.3-5.7" />
      <path d="M4 4v4h4" />
    </>
  ),
};

export function Icon({ name, size = 24, className }: { name: keyof typeof P | string; size?: number; className?: string }) {
  return (
    <svg
      className={["icon", className].filter(Boolean).join(" ")}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {P[name]}
    </svg>
  );
}
