import { Grid, Tooltip } from "antd";

const { useBreakpoint } = Grid;

/**
 * A Tooltip that is simply not there on phones and tablets.
 *
 * antd triggers a tooltip on hover, and a touch device turns a tap into a hover - so
 * tapping a truncated cell opens a tooltip that then sits over the row until something
 * else is tapped. On those widths the tooltip is dropped and the children are rendered
 * on their own; on lg and up it behaves exactly as before.
 *
 * Drop-in replacement: import it in place of antd's Tooltip, same props.
 */
const ResponsiveTooltip = ({ children, ...props }) => {
  const screens = useBreakpoint();

  // Undefined on the first render, before the media queries have been read - treated
  // as desktop so the markup does not flip on the way in.
  const isSmallScreen = screens.lg === false;

  if (isSmallScreen) return children;

  return <Tooltip {...props}>{children}</Tooltip>;
};

export default ResponsiveTooltip;
