// App-wide horizontal scrolling for any container that is wide but not tall - antd table
// bodies, toolbars, tab strips, chip rows. Installed once at startup so every list gets it
// without opting in.
//
// One behaviour: edge pan - parking the pointer near a container's left/right edge pans it,
// with the speed ramping up the closer to the edge it gets.
//
// This deliberately does NOT touch the mouse wheel. An earlier version turned a vertical wheel
// sideways over any wide-but-not-tall container, and on a list page that container covers most
// of the viewport - so wheeling down anywhere over the table crawled it sideways instead of
// moving the page, which read as the page having lost its scrollbar. A vertical wheel is a
// request to move vertically, full stop. Sideways stays on edge pan, shift+wheel, trackpad
// sideways gestures and the scrollbar, all of which the user aims deliberately.

const SCROLLABLE_OVERFLOW = ['auto', 'scroll'];
const OPT_OUT_ATTR = 'data-no-hscroll';

const EDGE_ZONE = 110; // px from the edge where panning kicks in
const EDGE_MIN_SPEED = 2; // px/frame on entering the zone - a pure ratio would read as frozen
const EDGE_MAX_SPEED = 22; // px/frame right at the edge
const MAX_ZONE_RATIO = 0.25; // never let the hot zones swallow a narrow container

function canScrollHorizontally(el) {
  if (!(el instanceof HTMLElement)) return false;
  if (el.scrollWidth - el.clientWidth <= 1) return false;

  const { overflowX } = window.getComputedStyle(el);
  return SCROLLABLE_OVERFLOW.includes(overflowX);
}

// Nearest ancestor of the pointer that we are willing to scroll sideways.
//
// Opting out is checked with closest() rather than only on the candidate itself: a scroller can
// sit several levels inside an opted-out region (the sidebar's SimpleBar viewport inside the
// nav, say), and the upward walk would otherwise return it before ever reaching the marker.
//
// A container that also scrolls vertically is still a valid target: nothing native reacts to
// the pointer resting near a left/right edge, so panning one cannot fight a gesture the user
// is already making.
function findTarget(startNode) {
  let node = startNode instanceof HTMLElement ? startNode : startNode?.parentElement;

  while (node && node !== document.body) {
    if (node.hasAttribute(OPT_OUT_ATTR)) return null;

    if (canScrollHorizontally(node)) {
      if (node.closest(`[${OPT_OUT_ATTR}]`)) return null;
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

// ==============================|| EDGE PAN ||============================== //

let panTarget = null;
let speed = 0;
let rafId = null;
let lastLookupNode = null;
let lastLookupResult = null;

function step() {
  if (!speed || !panTarget || !panTarget.isConnected) {
    rafId = null;
    speed = 0;
    return;
  }

  const max = panTarget.scrollWidth - panTarget.clientWidth;
  const next = Math.min(max, Math.max(0, panTarget.scrollLeft + speed));
  panTarget.scrollLeft = next;

  // Hitting either end means there is nothing left to pan - stop instead of burning frames.
  // Compare against the range rather than "did scrollLeft change", since browsers may round a
  // sub-pixel step away and that would look like a dead end mid-table.
  if ((speed < 0 && next <= 0) || (speed > 0 && next >= max)) {
    rafId = null;
    speed = 0;
    return;
  }
  rafId = requestAnimationFrame(step);
}

function setSpeed(next) {
  speed = next;
  if (speed && rafId === null) rafId = requestAnimationFrame(step);
}

function stopPan() {
  panTarget = null;
  lastLookupNode = null;
  lastLookupResult = null;
  setSpeed(0);
}

// A table with a fixed header (`scroll={{ y }}`) splits the header into its own
// overflow:hidden element, so hovering the header finds nothing scrollable above it. Fall back
// to the scrolling body of the same table so the whole table pans, header included.
function findPanTarget(node) {
  const direct = findTarget(node);
  if (direct) return direct;

  const container = node instanceof HTMLElement ? node.closest('.ant-table-container') : null;
  if (!container || container.closest(`[${OPT_OUT_ATTR}]`)) return null;

  const body = container.querySelector('.ant-table-body, .ant-table-content');
  return body && canScrollHorizontally(body) ? body : null;
}

function onMouseMove(event) {
  // Held button means a drag (text selection, column resize) - panning underneath it fights
  // the user.
  if (event.buttons) return stopPan();

  // mousemove fires constantly and the lookup walks ancestors reading computed styles, so memo
  // the last node's answer - consecutive moves within one cell resolve without re-walking.
  // Keyed on the exact node so a nested scroller still wins over its parent.
  let target;
  if (event.target === lastLookupNode) {
    target = lastLookupResult;
  } else {
    target = findPanTarget(event.target);
    lastLookupNode = event.target;
    lastLookupResult = target;
  }
  if (!target || !target.isConnected) return stopPan();

  panTarget = target;

  const rect = target.getBoundingClientRect();
  const zone = Math.min(EDGE_ZONE, rect.width * MAX_ZONE_RATIO);
  const fromLeft = event.clientX - rect.left;
  const fromRight = rect.right - event.clientX;

  const rampFor = (distance) => EDGE_MIN_SPEED + ((zone - distance) / zone) * (EDGE_MAX_SPEED - EDGE_MIN_SPEED);

  if (fromRight >= 0 && fromRight < zone) {
    setSpeed(rampFor(fromRight));
  } else if (fromLeft >= 0 && fromLeft < zone) {
    setSpeed(-rampFor(fromLeft));
  } else {
    setSpeed(0);
  }
}

// ==============================|| INSTALL ||============================== //

export function initGlobalHorizontalScroll() {
  document.addEventListener('mousemove', onMouseMove, true);
  document.addEventListener('mouseleave', stopPan);
  window.addEventListener('blur', stopPan);

  return () => {
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('mouseleave', stopPan);
    window.removeEventListener('blur', stopPan);
    stopPan();
  };
}

export default initGlobalHorizontalScroll;
