// The Sales Reward screens use the app's own theme (assets/scss/settings): the same font (Open Sans),
// page background, greys, card shadow, corner radius and button colours as every other screen.
// Each value below is copied from those SCSS settings; change the theme there first, then here.
// Meaning on these screens: primary blue = done / selected, orange = something to do, red = error.
//
// Text rule: admins scan, they do not read paragraphs. A screen shows a title, numbers and one short
// line at most; any explanation goes behind an ⓘ (InfoTip). Only errors and must-read lists stay open.

import { Link } from 'react-router-dom';
import { Tooltip } from 'antd';

export const G = {
  ground: '#f4f7fa', // $body-bg
  ink: '#1d2630', // $gray-800
  body: '#3e4853', // $gray-700
  muted: '#5b6b79', // $gray-600
  line: '#dbe0e5', // $gray-300
  rule: '#f3f5f7', // $gray-200
  track: '#f3f5f7', // $gray-200
  chip: '#f3f5f7', // $gray-200
  idle: '#8996a4', // $gray-500
  teal: '#0387c4', // $primary shaded 20% ($blue-600) so it reads as text
  tealDark: '#356eaf', // .update-btn
  tealSoft: '#e6f6fe', // .bg-light-primary
  tealEdge: '#9bdcfb',
  orange: '#e07a45', // .primary-btn hover (readable as text)
  orangeFill: '#f18752', // .primary-btn
  amberSoft: '#fef3ec',
  amberEdge: '#f9c9ae',
  amberInk: '#8a3c12',
  red: '#f44236', // $red
  redSoft: '#fde3e1',
  redEdge: '#f9b3ad',
  dark: '#2c3e50', // .header_bg / table header
  nav: '#3f4d67' // --pc-sidebar-background: every button and selected tab uses the sidebar colour
};

// ---- Type: one font, one size scale, three weights -------------------------------------------
// The font is the theme's Open Sans (set on body; antd is made to inherit it in _gcrs.scss), so no
// screen sets a font family. Sizes come only from FS, weights only from FW.
// The theme's base size is 14px ($font-size-base 0.875rem). Open Sans is loaded at 400/500/600 only
// (index.jsx), so 600 is the boldest weight; 700 would be faked by the browser.
export const FS = {
  xs: 12, // table notes, captions, small labels
  sm: 13, // secondary text under a title
  md: 14, // body text (theme base)
  lg: 16, // card and section titles
  xl: 18, // small headline numbers, icons in text
  xxl: 22, // page title, headline numbers
  display: 28 // the one big score on a statement
};
export const FW = { normal: 400, medium: 500, bold: 600 };
// style shortcut: <div style={{ ...text('sm', 'bold'), color: G.muted }}>
export const text = (size = 'md', weight = 'normal') => ({ fontSize: FS[size], fontWeight: FW[weight] });
// one colour per KPI, same order as the KPIs everywhere
export const KPI_COLORS = ['#04a9f5', '#356eaf', '#3ebfea', '#8a6fb0', '#e07a45', '#1aa884', '#5c6bc0'];

export const page = { color: G.ink, minHeight: 'calc(100vh - 80px)' };

// the app's card: white, no border, soft shadow, 6px corners
export function Panel({ children, style, pad = 20, tone }) {
  const t =
    tone === 'amber'
      ? { background: G.amberSoft, borderColor: G.amberEdge, boxShadow: 'none' }
      : tone === 'teal'
        ? { background: G.tealSoft, borderColor: G.tealEdge, boxShadow: 'none' }
        : tone === 'dark'
          ? { background: G.dark, borderColor: G.dark, color: '#fff' }
          : {};
  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid transparent',
        borderRadius: 6,
        boxShadow: 'var(--pc-card-box-shadow)',
        padding: pad,
        boxSizing: 'border-box',
        ...t,
        ...style
      }}
    >
      {children}
    </div>
  );
}

// One number card (Flick style): small icon + label, the big value, an optional short line.
// With `to` it is a link, with `onClick` a button (both lift on hover); otherwise plain.
export function StatCard({ icon, tone = 'idle', value, of, label, sub, to, onClick, active }) {
  const body = (
    <>
      <div className="gcrs-tile__label">
        <span className={`gcrs-tile__icon gcrs-tile__icon--${tone}`}>
          <i className={`ph ${icon}`} aria-hidden="true" />
        </span>
        {label}
        {(to || onClick) && <i className={`ph ${to ? 'ph-arrow-up-right' : 'ph-funnel'} gcrs-tile__go`} aria-hidden="true" />}
      </div>
      <div className="gcrs-tile__value">
        {value}
        {of != null && <small> / {of}</small>}
      </div>
      {sub && <div className="gcrs-tile__sub">{sub}</div>}
    </>
  );
  if (to)
    return (
      <Link to={to} className="gcrs-tile gcrs-tile--link">
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={`gcrs-tile gcrs-tile--link ${active ? 'is-on' : ''}`}>
        {body}
      </button>
    );
  return <div className="gcrs-tile">{body}</div>;
}

// a small ⓘ that shows the explanation on hover / tap; renders nothing when there is no text
export function InfoTip({ text, style }) {
  if (!text) return null;
  return (
    <Tooltip title={text} placement="bottomLeft" styles={{ root: { maxWidth: 420 } }}>
      <i className="ph ph-info gcrs-info" tabIndex={0} role="img" aria-label="More information" style={style} />
    </Tooltip>
  );
}

// "Worth 40 of the 100 marks · long explanation" -> shows only the part before the first " · "
const firstPart = (s) => (typeof s === 'string' && s.includes(' · ') ? s.split(' · ')[0] : null);

// One-line notice in place of antd's Alert (same props: type, title/message, description, action, style).
// A plain-text description goes behind an ⓘ; errors and lists (must-read) stay open, as does `open`.
export function Note({ type = 'info', title, message, description, action, style, open }) {
  const head = title ?? message;
  const inline = description && (open || type === 'error' || typeof description !== 'string');
  const icon = { error: 'ph-x-circle', warning: 'ph-warning-circle', success: 'ph-check-circle', info: 'ph-info' }[type] || 'ph-info';
  return (
    <div className={`gcrs-note gcrs-note--${type}`} role={type === 'error' ? 'alert' : 'status'} style={style}>
      <i className={`ph ${icon} gcrs-note__icon`} aria-hidden="true" />
      <div className="gcrs-note__body">
        <div className="gcrs-note__head">
          <span>{head}</span>
          {!inline && <InfoTip text={description} />}
        </div>
        {inline && <div className="gcrs-note__desc">{description}</div>}
      </div>
      {action && <div className="gcrs-note__action">{action}</div>}
    </div>
  );
}

export const H1 = ({ children, style }) => (
  <h1 style={{ margin: 0, fontSize: FS.xxl, lineHeight: 1.25, fontWeight: FW.bold, color: G.ink, ...style }}>{children}</h1>
);
export const H2 = ({ children, style }) => (
  <h2 style={{ margin: 0, fontSize: FS.lg, fontWeight: FW.bold, color: G.ink, ...style }}>{children}</h2>
);
export const Eyebrow = ({ children }) => (
  <div style={{ fontSize: FS.xs, color: G.muted, fontWeight: FW.bold, letterSpacing: '.04em', textTransform: 'uppercase' }}>{children}</div>
);

// the buttons: primary and warn = filled in the sidebar colour, plain = outline
export const btn = (kind = 'plain') => ({
  minHeight: 38,
  padding: '0 16px',
  borderRadius: 4,
  fontWeight: FW.bold,
  fontSize: FS.md,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none',
  boxSizing: 'border-box',
  ...(kind === 'primary' || kind === 'warn'
    ? { background: G.nav, color: '#fff', border: `1px solid ${G.nav}` }
    : { background: '#fff', color: G.ink, border: `1px solid ${G.line}` })
});

// ---- Status: one look on every screen (classes in assets/scss/themes/pages/_gcrs.scss) ---------
// tone means one thing everywhere: done = green, todo (action needed) = orange, info = blue, idle = grey.
const PILL_ICON = { done: 'ph-check-circle', todo: 'ph-warning-circle', info: 'ph-clock', idle: 'ph-circle-dashed' };

// a small status label
export function Pill({ tone = 'idle', children, icon = true, style }) {
  return (
    <span className={`gcrs-pill gcrs-pill--${tone}`} style={style}>
      {icon && <i className={`ph ${PILL_ICON[tone]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

// a thin progress bar; `mark` draws the pass-mark line at that percent
export function Meter({ pct, tone = 'info', mark }) {
  return (
    <div className={`gcrs-meter gcrs-meter--${tone}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      {mark != null && <i style={{ left: `${mark}%` }} />}
    </div>
  );
}

// a card with the theme's header (title + one muted line + optional right side) and body
export function Card({ title, sub, extra, children, body = true, className = '' }) {
  return (
    <div className={`card mb-0 ${className}`}>
      {(title || extra) && (
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
          <h5 className="d-flex align-items-center gap-1">
            {title}
            <InfoTip text={sub} />
          </h5>
          {extra}
        </div>
      )}
      {body ? <div className="card-body">{children}</div> : children}
    </div>
  );
}

export function Bar({ pct, color = G.teal, height = 8, mark }) {
  return (
    <div style={{ position: 'relative', height, background: G.track, borderRadius: height / 2 }}>
      <div style={{ height, width: `${Math.max(0, Math.min(100, pct))}%`, background: color, borderRadius: height / 2 }} />
      {mark != null && (
        <div style={{ position: 'absolute', left: `${mark}%`, top: -4, width: 2, height: height + 8, background: G.orange }} />
      )}
    </div>
  );
}

// the Sep / Oct / Nov switch: a button group, the chosen month in the theme's dark header colour
export function MonthSwitch({ months, value, onChange }) {
  return (
    <div style={{ display: 'flex', border: `1px solid ${G.line}`, borderRadius: 4, overflow: 'hidden', background: '#fff' }}>
      {months.map((m, i) => {
        const on = m.value === value;
        return (
          <button
            key={m.value}
            type="button"
            onClick={() => onChange(m.value)}
            style={{
              minHeight: 36,
              padding: '0 14px',
              border: 0,
              borderLeft: i ? `1px solid ${G.line}` : 0,
              background: on ? G.nav : 'transparent',
              color: on ? '#fff' : G.body,
              fontWeight: FW.bold,
              fontSize: FS.md,
              cursor: 'pointer'
            }}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

// a filter button (role, status, KPI): dark when selected
export function Choice({ on, onClick, children, style }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        minHeight: 36,
        padding: '0 14px',
        border: `1px solid ${on ? G.nav : G.line}`,
        borderRadius: 4,
        background: on ? G.nav : '#fff',
        color: on ? '#fff' : G.body,
        fontWeight: FW.bold,
        fontSize: FS.md,
        cursor: 'pointer',
        ...style
      }}
    >
      {children}
    </button>
  );
}

export const searchBox = {
  width: '100%',
  boxSizing: 'border-box',
  minHeight: 38,
  border: `1px solid ${G.line}`,
  borderRadius: 4,
  padding: '0 12px',
  fontSize: FS.md,
  color: G.ink,
  background: '#fff'
};

// A titled white card for a block of a screen.
export function GSection({ title, sub, extra, children, style }) {
  return (
    <Panel style={style}>
      {(title || extra) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 14
          }}
        >
          <H2 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {title}
            <InfoTip text={sub} />
          </H2>
          {extra}
        </div>
      )}
      {!title && !extra && sub && (
        <div style={{ marginBottom: 14 }}>
          <InfoTip text={sub} />
        </div>
      )}
      {children}
    </Panel>
  );
}

// One number with its label, as a small card.
export function GTile({ label, value, sub, tone }) {
  const color = tone === 'bad' ? G.red : tone === 'warn' ? G.orange : tone === 'good' ? G.teal : G.ink;
  return (
    <Panel pad="10px 16px" style={{ minWidth: 130 }}>
      <div style={{ fontSize: FS.xxl, fontWeight: FW.bold, color, lineHeight: 1.2 }}>{value}</div>
      <div style={{ fontSize: FS.sm, color: G.muted }}>{label}</div>
      {sub && <div style={{ fontSize: FS.xs, color: G.muted, marginTop: 2 }}>{sub}</div>}
    </Panel>
  );
}

// The top of a screen: a title, one plain sentence, a row of numbers and a Refresh button.
export function GHead({ title, sub, stats = [], onRefresh, loading }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 32px', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <div style={{ flex: '1 1 360px' }}>
        <H1 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {title}
          <InfoTip text={sub} style={{ fontSize: FS.xl }} />
        </H1>
        {firstPart(sub) && <div style={{ marginTop: 4, fontSize: FS.md, color: G.muted }}>{firstPart(sub)}</div>}
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'stretch' }}>
        {stats.map((s) => (
          <GTile key={s.label} label={s.label} value={s.value} sub={s.sub} tone={s.tone || (s.accent ? 'warn' : undefined)} />
        ))}
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={loading} style={{ ...btn(), alignSelf: 'center' }}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        )}
      </div>
    </div>
  );
}

// the one short line under a screen's title (keep it to one line)
export function GIntro({ children }) {
  return <div style={{ fontSize: FS.sm, color: G.muted, lineHeight: 1.5 }}>{children}</div>;
}

// drop-in for the old dark Hero banner on the detailed KPI boards
export function Hero({ title, subtitle, stats, onRefresh, loading }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <GHead title={title} sub={subtitle} stats={stats} onRefresh={onRefresh} loading={loading} />
    </div>
  );
}
