// Shared MIS-score gauge - originally lived only in the dashboard Header (the
// "My Score" widget) and is now also used by the Employee Score Report's
// per-employee history modal, so it's extracted here to avoid duplicating the
// SVG dial math in both places.
export function getScoreColor(score) {
  if (score >= -40) return '#198754';
  if (score >= -70) return '#fd7e14';
  return '#dc3545';
}

// Continuous red -> orange -> yellow -> green sweep (mirrored: dial value 0 = right/red,
// dial value 100 = left/green, matching getScoreColor's thresholds). SVG has no native
// conic/angular gradient, so the dial is built from many thin arc segments, each stroked
// with a color interpolated between these stops.
// Dial values line up with score thresholds (dial = score + 100): 0 -> score -100,
// 30 -> score -70, 60 -> score -40, 100 -> score 0 - matching getScoreColor exactly,
// with a yellow blend in between so the sweep still reads as one smooth gradient.
const GAUGE_COLOR_STOPS = [
  { stop: 0, rgb: [220, 38, 38] },
  { stop: 30, rgb: [249, 115, 22] },
  { stop: 45, rgb: [250, 204, 21] },
  { stop: 60, rgb: [22, 163, 74] },
  { stop: 100, rgb: [22, 163, 74] }
];

function gaugeSegmentColor(value) {
  const v = Math.max(0, Math.min(100, value));
  for (let i = 0; i < GAUGE_COLOR_STOPS.length - 1; i++) {
    const a = GAUGE_COLOR_STOPS[i];
    const b = GAUGE_COLOR_STOPS[i + 1];
    if (v <= b.stop) {
      const t = (v - a.stop) / (b.stop - a.stop);
      const rgb = a.rgb.map((c, idx) => Math.round(c + (b.rgb[idx] - c) * t));
      return `rgb(${rgb.join(',')})`;
    }
  }
  return `rgb(${GAUGE_COLOR_STOPS[GAUGE_COLOR_STOPS.length - 1].rgb.join(',')})`;
}

const GAUGE_SEGMENTS = 48;
const GAUGE_TICKS = 24;

// Mirrored left/right: value 0 -> right, value 100 -> left (the gradient, ticks
// and needle all share this, so red/green swapping sides stays consistent with
// the needle still pointing into the matching color).
function scoreGaugePoint(cx, cy, r, value) {
  const angle = (Math.PI * (180 * (value / 100))) / 180;
  return { x: cx + r * Math.cos(angle), y: cy - r * Math.sin(angle) };
}

// Base geometry the dial was originally designed at (the header's 90x66 "My
// Score" widget) - every other size renders by scaling these proportionally,
// so the arc/ticks/needle always stay inside the viewBox instead of
// overflowing it (they used to be hardcoded, which clipped the gauge at any
// size smaller than 90x66).
const BASE_WIDTH = 90;
const BASE_HEIGHT = 66;
const BASE_R = 34;
const BASE_STROKE = 8;

// score defaults to 0 (best possible) so an employee/user with no tracked
// work yet still gets a dial instead of a blank gap where the gauge would be.
export default function ScoreSpeedometer({ score = 0, width = BASE_WIDTH, height = BASE_HEIGHT }) {
  const scale = Math.min(width / BASE_WIDTH, height / BASE_HEIGHT);
  const cx = width / 2;
  const cy = height - 21 * scale;
  const r = BASE_R * scale;
  const strokeWidth = BASE_STROKE * scale;

  const safeScore = score ?? 0;

  // Dial/needle are positioned on a 0-100 scale; score itself runs 0 to -100
  // (0 delays = 0, worst = -100), so shift it back onto the dial's range.
  const gaugeValue = safeScore + 100;
  const needleAngle = (Math.PI * (180 * (gaugeValue / 100))) / 180;
  const needleLength = r - strokeWidth / 2 - 2;
  const needleTip = { x: cx + needleLength * Math.cos(needleAngle), y: cy - needleLength * Math.sin(needleAngle) };
  const baseHalfWidth = 2.2 * scale;
  const perpAngle = needleAngle + Math.PI / 2;
  const needleBaseL = { x: cx + baseHalfWidth * Math.cos(perpAngle), y: cy - baseHalfWidth * Math.sin(perpAngle) };
  const needleBaseR = { x: cx - baseHalfWidth * Math.cos(perpAngle), y: cy + baseHalfWidth * Math.sin(perpAngle) };

  const segments = [];
  for (let i = 0; i < GAUGE_SEGMENTS; i++) {
    const from = (i / GAUGE_SEGMENTS) * 100;
    const to = ((i + 1) / GAUGE_SEGMENTS) * 100;
    const start = scoreGaugePoint(cx, cy, r, from);
    const end = scoreGaugePoint(cx, cy, r, to);
    segments.push(
      <path
        key={i}
        d={`M ${start.x} ${start.y} A ${r} ${r} 0 0 0 ${end.x} ${end.y}`}
        fill="none"
        stroke={gaugeSegmentColor((from + to) / 2)}
        strokeWidth={strokeWidth}
      />
    );
  }

  const ticks = [];
  const tickInner = r + strokeWidth / 2 + 1 * scale;
  const tickOuter = r + strokeWidth / 2 + 4 * scale;
  for (let i = 0; i <= GAUGE_TICKS; i++) {
    const value = (i / GAUGE_TICKS) * 100;
    const inner = scoreGaugePoint(cx, cy, tickInner, value);
    const outer = scoreGaugePoint(cx, cy, tickOuter, value);
    ticks.push(
      <line
        key={i}
        x1={inner.x}
        y1={inner.y}
        x2={outer.x}
        y2={outer.y}
        stroke="#fff"
        strokeWidth={scale}
        strokeLinecap="round"
        opacity={0.85}
      />
    );
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`MIS Score: ${safeScore} percent`}>
      <defs>
        <linearGradient id="scoreNeedleGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
      </defs>
      {segments}
      {ticks}
      <polygon
        points={`${needleBaseL.x},${needleBaseL.y} ${needleBaseR.x},${needleBaseR.y} ${needleTip.x},${needleTip.y}`}
        fill="url(#scoreNeedleGradient)"
      />
      <circle cx={cx} cy={cy} r={5 * scale} fill="#cbd5e1" stroke="#94a3b8" strokeWidth={0.75 * scale} />
      <circle cx={cx} cy={cy} r={2.6 * scale} fill="#374151" />
      <text x={cx} y={cy + 15 * scale} textAnchor="middle" fontSize={12 * scale} fontWeight="700" fill={getScoreColor(safeScore)}>
        {safeScore}
      </text>
    </svg>
  );
}
