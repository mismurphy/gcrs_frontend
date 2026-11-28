// Profile > My Score - the logged-in user's own Score History, rendered with
// the same EmployeeScoreHistory panel the admin Employee Score Report opens
// per employee. Identity is never sent: every call here hits a /my-* endpoint
// that the backend scopes to the auth token.
//
// Period handling mirrors EmployeeScoreReport: seeded from Score Master's
// admin default, switchable via the preset chips (no custom range picker on
// the profile - presets are enough here and keep the section compact).
import { useEffect, useState } from "react";
import { Alert, Segmented, Spin } from "antd";
import dayjs from "dayjs";
import { scoreMasterApi } from "../../api/Api_Routes/scoreMasterApi";
import { SCORE_PERIOD_OPTIONS, getScorePeriodRange } from "../../utils/scorePeriod";
import EmployeeScoreHistory from "./EmployeeScoreHistory";

export default function MyScoreHistory() {
  const [period, setPeriod] = useState("all");
  const [customRange, setCustomRange] = useState(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [periodStats, setPeriodStats] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [taskItems, setTaskItems] = useState([]);

  const activeRange = period === "custom" ? customRange : getScorePeriodRange(period);
  const periodLabel =
    period === "all"
      ? "All Time"
      : activeRange
        ? `${period === "custom" ? "Custom" : SCORE_PERIOD_OPTIONS.find((o) => o.value === period)?.label} (${activeRange[0].format("DD MMM YYYY")} - ${activeRange[1].format("DD MMM YYYY")})`
        : "All Time";

  // Seed from the admin default so the profile opens on the same period the
  // header gauge and the report use; fall back to "All Time" on any error.
  useEffect(() => {
    (async () => {
      try {
        const res = await scoreMasterApi.getScoreSettings();
        const setting = res.data;
        if (setting?.period_type === "custom" && setting.custom_start_date && setting.custom_end_date) {
          setCustomRange([dayjs(setting.custom_start_date), dayjs(setting.custom_end_date)]);
          setPeriod("custom");
        } else if (["week", "month", "quarter", "year"].includes(setting?.period_type)) {
          setPeriod(setting.period_type);
        }
      } catch {
        // keep "all"
      } finally {
        setSettingsLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      const rangeParams = {
        period,
        startDate: activeRange?.[0]?.startOf("day").toISOString(),
        endDate: activeRange?.[1]?.endOf("day").toISOString(),
      };
      try {
        const [overallRes, detailRes, tasksRes] = await Promise.all([
          scoreMasterApi.getMyOverallScore(rangeParams),
          scoreMasterApi.getMyScoreDetail(),
          scoreMasterApi.getMyTaskDetails(rangeParams),
        ]);
        if (cancelled) return;
        setPeriodStats(overallRes.data);
        setHistoryData(detailRes.data);
        setTaskItems(tasksRes.data || []);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load your score history");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsLoaded, period, customRange]);

  // "custom" only ever comes from the admin default; it's not a chip the user
  // can pick, so show the presets and let the user switch away from it.
  const segmentedValue = period === "custom" ? undefined : period;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
        <Segmented
          size="small"
          value={segmentedValue}
          onChange={(val) => setPeriod(val)}
          options={SCORE_PERIOD_OPTIONS}
        />
      </div>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}

      <Spin spinning={loading}>
        {historyData ? (
          <EmployeeScoreHistory
            periodStats={periodStats}
            historyData={historyData}
            periodLabel={periodLabel}
            taskDetailItems={taskItems}
            taskDetailLoading={loading}
            showEmail={false}
          />
        ) : (
          // Keep the spinner box from collapsing to zero height on first load.
          <div style={{ minHeight: 120 }} />
        )}
      </Spin>
    </div>
  );
}
