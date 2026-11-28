import { createPortal } from 'react-dom';
import MurphyMarkLoader, { DRAW_PACE } from './MurphyMarkLoader';

// The pace the login / logout screens run at. Change this one letter to switch
// between the three reviewed speeds - OVERLAY_MIN_MS follows it automatically.
export const OVERLAY_PACE = 'A';

// How long a flow must keep the overlay up. Anything faster cuts the mark off
// part-drawn, which reads as a glitch rather than a transition, so callers wait
// out the remainder even when the API answers immediately.
export const OVERLAY_MIN_MS = DRAW_PACE[OVERLAY_PACE] + 250;

/**
 * Full-screen branded hold for the login and logout transitions.
 *
 * Portalled to document.body rather than rendered in place. The header is
 * position:fixed with z-index 1025, which makes it a stacking context, so an
 * overlay rendered inside it can never paint above the sidebar at 1026 however
 * high its own z-index goes - it would cover the page but leave the sidebar
 * showing. In the body it joins the root stacking context and 2000 wins.
 *
 * Announced politely so a screen reader says what is happening while the mark
 * draws.
 */
export default function BrandOverlay({ open, title, subtitle }) {
  if (!open) return null;

  return createPortal(
    <div className="murphy-overlay" role="status" aria-live="polite">
      <div className="murphy-overlay-inner">
        <MurphyMarkLoader pace={OVERLAY_PACE} width={210} />
        {title ? <p className="murphy-overlay-title">{title}</p> : null}
        {subtitle ? <p className="murphy-overlay-sub">{subtitle}</p> : null}
      </div>
    </div>,
    document.body
  );
}
