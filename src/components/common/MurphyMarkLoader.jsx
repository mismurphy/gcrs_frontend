import logo from 'assets/images/Logo_New.png';

// How long the mark takes to draw itself, in ms.
//
// 'A' is the pace we settled on. 'B' and 'C' are the slower options from the
// review, kept here so the timing can be changed in one place: whatever is
// picked, BrandOverlay derives how long it holds the screen from the same
// number, so the mark always gets to finish.
export const DRAW_PACE = {
  A: 2000, // brisk enough that logging out never feels like waiting on something
  B: 2600, // the mark unmistakably reads as being drawn
  C: 3300  // deliberate; the longest hold that still feels intentional
};

/**
 * The Murphy mark drawing itself while the wordmark holds still.
 *
 * This uses the real logo file rather than a traced copy. In the 180x84 source
 * the mark sits at x0-90, y0-45 and nothing else occupies that box, so the file
 * can be split with clip-path into a mark that animates and a wordmark that
 * does not. Every measurement in the CSS derives from --logo-w, so the only
 * size knob is the `width` prop.
 */
export default function MurphyMarkLoader({ pace = 'A', width = 200 }) {
  return (
    <div
      className="murphy-mark"
      style={{
        '--logo-w': `${width}px`,
        '--logo-src': `url(${logo})`,
        '--draw-ms': `${DRAW_PACE[pace] || DRAW_PACE.A}ms`
      }}
      role="img"
      aria-label="Murphy Lightings"
    >
      <span className="murphy-mark-word" />
      <span className="murphy-mark-m" />
    </div>
  );
}
