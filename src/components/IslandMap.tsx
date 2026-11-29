/** Illustrative map of the fictional island of Calvessa — coastline generated from a few sine terms. */

const W = 600;
const H = 480;

function coast(scale = 1, phase = 0): string {
  const pts: [number, number][] = [];
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r =
      150 +
      28 * Math.sin(2 * a + 0.6 + phase) +
      18 * Math.sin(3 * a + 1.9) +
      9 * Math.sin(7 * a + 0.3) +
      4 * Math.sin(13 * a + 2.1);
    pts.push([W / 2 + 10 + Math.cos(a) * r * 1.25 * scale, H / 2 + Math.sin(a) * r * 0.92 * scale]);
  }
  // Catmull-Rom → cubic Bézier for a smooth closed outline
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}

const POS: Record<string, [number, number]> = {
  aelvora: [118, 230],
  harbour: [470, 300],
  lighthouse: [150, 110],
  caves: [112, 330],
  village: [420, 200],
};

export function IslandMap({ title, places, compass }: { title: string; places: { id: string; name: string; detail: string }[]; compass: string }) {
  return (
    <svg className="island-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="island-map-title">
      <title id="island-map-title">{title}</title>
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="0.6" opacity="0.25" />
        </pattern>
      </defs>
      <g aria-hidden="true">
        {[1.22, 1.12, 1.05].map((s, i) => (
          <path key={s} d={coast(s, i * 0.1)} fill="none" stroke="var(--sea-line)" strokeWidth="0.8" strokeDasharray={i === 0 ? "2 5" : undefined} opacity={0.5 - i * 0.1} />
        ))}
        <path d={coast(1)} fill="var(--land)" stroke="var(--ink)" strokeWidth="1.2" />
        <path d={coast(0.72, 0.4)} fill="url(#hatch)" stroke="var(--ink)" strokeWidth="0.5" opacity="0.6" />
        <path d={coast(0.45, 0.8)} fill="none" stroke="var(--ink)" strokeWidth="0.5" opacity="0.45" />
        <path d="M118 230 C 220 250, 330 230, 420 200 S 460 260 470 300" fill="none" stroke="var(--terracotta)" strokeWidth="1.2" strokeDasharray="3 4" />
        <g transform="translate(540 60)">
          <circle r="18" fill="none" stroke="var(--ink)" strokeWidth="0.8" />
          <path d="M0 -14 L4 0 L0 14 L-4 0Z" fill="var(--ink)" opacity="0.8" />
          <text y="-24" textAnchor="middle" className="island-map__compass">
            {compass}
          </text>
        </g>
        {places.map((p) => {
          const [x, y] = POS[p.id] ?? [W / 2, H / 2];
          const here = p.id === "aelvora";
          const left = x > W / 2;
          return (
            <g key={p.id} transform={`translate(${x} ${y})`}>
              {here && <circle r="14" fill="var(--terracotta)" opacity="0.18" />}
              <circle r={here ? 6 : 4} fill={here ? "var(--terracotta)" : "var(--paper)"} stroke="var(--ink)" strokeWidth="1.2" />
              <text x={left ? -12 : 12} y="4" textAnchor={left ? "end" : "start"} className={here ? "island-map__label island-map__label--here" : "island-map__label"}>
                {p.name}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
