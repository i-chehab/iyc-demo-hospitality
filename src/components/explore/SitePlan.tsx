import { BLOCKS, LEVELS, PERGOLA, SPOTS, STAIR, TREES, contourPoints, type SpotId } from "./geo";

/** SVG site plan generated from the same geometry as the 3D model (top-down, north up). */
const VB = { x: -16, z: -11, w: 29.3, h: 22 };

function path(pts: [number, number][]) {
  return pts.map(([x, z], i) => `${i ? "L" : "M"}${x.toFixed(2)},${z.toFixed(2)}`).join("") + "Z";
}

export function SitePlan({ title, selected, onSelect, labels }: { title: string; selected: SpotId; onSelect: (id: SpotId) => void; labels: Record<SpotId, string> }) {
  return (
    <svg className="site-plan" viewBox={`${VB.x} ${VB.z} ${VB.w} ${VB.h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-labelledby="site-plan-title">
      <title id="site-plan-title">{title}</title>
      <rect x={VB.x} y={VB.z} width={VB.w} height={VB.h} className="site-plan__sea" />
      {Array.from({ length: LEVELS }, (_, k) => (
        <path key={k} d={path(contourPoints(k))} className={`site-plan__level site-plan__level--${k % 2}`} />
      ))}
      {[...BLOCKS, ...STAIR].map((b) => (
        <rect key={b.id} x={b.x[0]} y={b.z[0]} width={b.x[1] - b.x[0]} height={b.z[1] - b.z[0]} className={`site-plan__block site-plan__block--${b.kind}`} />
      ))}
      <rect x={PERGOLA.x[0]} y={PERGOLA.z[0]} width={PERGOLA.x[1] - PERGOLA.x[0]} height={PERGOLA.z[1] - PERGOLA.z[0]} className="site-plan__pergola" />
      {TREES.map(([x, z]) => (
        <circle key={`${x},${z}`} cx={x} cy={z} r={0.3} className="site-plan__tree" />
      ))}
      {SPOTS.map((s, i) => (
        <g
          key={s.id}
          transform={`translate(${s.pos[0]} ${s.pos[2]})`}
          className="site-plan__spot"
          data-selected={selected === s.id ? "true" : "false"}
          onClick={() => onSelect(s.id)}
          aria-hidden="true"
        >
          <circle r={0.75} />
          <text y={0.32} textAnchor="middle">
            {i + 1}
          </text>
          <title>{labels[s.id]}</title>
        </g>
      ))}
      <g transform={`translate(${VB.x + VB.w - 2} ${VB.z + 2})`} className="site-plan__north" aria-hidden="true">
        <path d="M0 -1.2 L0.5 0.6 L0 0.2 L-0.5 0.6Z" />
      </g>
    </svg>
  );
}
