// Shared period presets for My Score / Employee Score Report - used by both
// the report page's quick filter and Score Master's default-period setting,
// so the two stay in exact agreement about what "This Quarter" etc. means.
import dayjs from "dayjs";

export const SCORE_PERIOD_OPTIONS = [
  { label: "All Time", value: "all" },
  { label: "Last 7 Days", value: "week" },
  { label: "Last 1 Month", value: "month" },
  { label: "Quarter", value: "quarter" },
  { label: "Year", value: "year" }
];

// Current-period boundaries for each preset. Week/month are trailing windows
// ending today (e.g. "Last 1 Month" on 1 Sep = 1 Aug - 1 Sep) rather than the
// calendar week/month, so the score is calculated only over days that have
// actually happened, never days still in the future. Quarter/year stay
// calendar-based. Quarter is computed manually (Jan-Mar/Apr-Jun/...) rather
// than pulling in dayjs's quarterOfYear plugin for one calculation. Returns
// null for "all" (no filter) and "custom" (caller uses its own picked range).
export function getScorePeriodRange(period) {
  const now = dayjs();
  if (period === "week") return [now.subtract(1, "week").startOf("day"), now.endOf("day")];
  if (period === "month") return [now.subtract(1, "month").startOf("day"), now.endOf("day")];
  if (period === "quarter") {
    const quarterStartMonth = Math.floor(now.month() / 3) * 3;
    const start = now.month(quarterStartMonth).startOf("month");
    return [start, start.add(2, "month").endOf("month")];
  }
  if (period === "year") return [now.startOf("year"), now.endOf("year")];
  return null;
}
