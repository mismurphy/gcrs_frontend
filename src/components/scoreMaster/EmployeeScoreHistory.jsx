// One employee's Score History panel - "This Period" summary, All-Time
// summary, weekly snapshot history (table / cards / graph) and the
// late/delayed/pending task list behind the period counts.
//
// Shared by the Employee Score Report drill-down modal (admin, any employee)
// and the profile page's My Score section (the logged-in user's own data), so
// the two never drift apart. Pure presentation: the caller fetches the data
// and passes it in.
import { useMemo, useState } from "react";
import { Card, Col, Empty, Row, Segmented, Spin, Table, Tag, Typography } from "antd";
import { AppstoreOutlined, LineChartOutlined, TableOutlined } from "@ant-design/icons";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import dayjs from "dayjs";
import ScoreSpeedometer from "../common/ScoreSpeedometer";

const { Text } = Typography;

export function scoreColor(score) {
  if (score === null || score === undefined) return "default";
  if (score >= -40) return "green";
  if (score >= -70) return "orange";
  return "red";
}

const NO_SNAPSHOTS = "No weekly snapshots yet - the first one is written by next Monday's cron run.";

function StatBlock({ label, value }) {
  return (
    <div style={{ minWidth: 72 }}>
      <Text type="secondary" style={{ fontSize: 12, display: "block" }}>{label}</Text>
      <Text strong style={{ fontSize: 18 }}>{value}</Text>
    </div>
  );
}

function SummaryBand({ title, stats, highlight }) {
  const score = stats?.score;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12,
        padding: 16,
        marginBottom: highlight ? 12 : 20,
        background: highlight ? "#f0f5ff" : "#fafafa",
        border: `1px solid ${highlight ? "#adc6ff" : "#f0f0f0"}`,
        borderRadius: 8,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, paddingRight: 16, borderRight: `1px solid ${highlight ? "#adc6ff" : "#e8e8e8"}` }}>
        <ScoreSpeedometer score={score ?? 0} width={72} height={54} />
        <div>
          <Text type="secondary" style={{ fontSize: 12, display: "block" }}>{title}</Text>
          <Tag color={scoreColor(score ?? 0)} style={{ fontSize: 16, padding: "2px 10px", marginTop: 4 }}>
            {score ?? 0}%
          </Tag>
          {(score === null || score === undefined) && (
            <Text type="secondary" style={{ fontSize: 11, display: "block" }}>no tracked work</Text>
          )}
        </div>
      </div>
      <StatBlock label="Total" value={stats?.total} />
      <StatBlock label="On Time" value={stats?.completed_on_time} />
      <StatBlock label="Late" value={stats?.completed_late} />
      <StatBlock label="Delayed" value={stats?.delayed_pending} />
      <StatBlock label="Pending" value={stats?.pending_not_due} />
    </div>
  );
}

/**
 * @param {object}  props
 * @param {object}  props.periodStats     this-period counts: { score, total, completed_on_time, completed_late, delayed_pending, pending_not_due }
 * @param {object}  props.historyData     { email, overall: {...same keys...}, weekly_history: [...] }
 * @param {string}  props.periodLabel     e.g. "Last 7 Days (08 Sep 2026 - 15 Sep 2026)"
 * @param {Array}   props.taskDetailItems late/delayed/pending rows for the period
 * @param {boolean} props.taskDetailLoading
 * @param {boolean} props.showEmail       render historyData.email above the bands (default true)
 */
export default function EmployeeScoreHistory({
  periodStats,
  historyData,
  periodLabel,
  taskDetailItems = [],
  taskDetailLoading = false,
  showEmail = true,
}) {
  const [viewMode, setViewMode] = useState("table");

  // weekly_history comes back most-recent-first (matches the table view's
  // reading order), but a trend chart needs chronological (oldest-first) so
  // the X-axis reads left-to-right in time.
  const weeklyChartData = useMemo(() => {
    const weeks = historyData?.weekly_history || [];
    return [...weeks].reverse().map((r) => ({
      ...r,
      week: dayjs(r.period_start).format("DD MMM"),
      weekLabel: `${dayjs(r.period_start).format("DD MMM")} - ${dayjs(r.period_end).format("DD MMM YYYY")}`,
    }));
  }, [historyData]);

  if (!historyData) return null;

  const weeklyHistory = historyData.weekly_history || [];

  return (
    <>
      {showEmail && historyData.email && (
        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>{historyData.email}</Text>
      )}

      <SummaryBand title={`This Period (${periodLabel})`} stats={periodStats} highlight />
      <SummaryBand title="All-Time Score" stats={historyData.overall} />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <Text strong>Weekly History</Text>
        <Segmented
          size="small"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { label: "Table", value: "table", icon: <TableOutlined /> },
            { label: "Cards", value: "card", icon: <AppstoreOutlined /> },
            { label: "Graph", value: "graph", icon: <LineChartOutlined /> },
          ]}
        />
      </div>

      {viewMode === "table" && (
        <Table
          size="small"
          rowKey={(r) => `${r.period_start}_${r.period_end}`}
          dataSource={weeklyHistory}
          pagination={false}
          tableLayout="fixed"
          scroll={{ x: 660, y: 280 }}
          locale={{ emptyText: NO_SNAPSHOTS }}
          columns={[
            {
              title: "Week",
              key: "week",
              width: 170,
              render: (_, r) => `${dayjs(r.period_start).format("DD MMM")} - ${dayjs(r.period_end).format("DD MMM YYYY")}`,
            },
            {
              title: "Score",
              dataIndex: "score",
              width: 90,
              align: "center",
              render: (score) => <Tag color={scoreColor(score ?? 0)}>{score ?? 0}%</Tag>,
            },
            { title: "Total", dataIndex: "total", width: 80, align: "right" },
            { title: "On Time", dataIndex: "completed_on_time", width: 90, align: "right" },
            { title: "Late", dataIndex: "completed_late", width: 70, align: "right" },
            { title: "Delayed", dataIndex: "delayed_pending", width: 80, align: "right" },
            { title: "Pending", dataIndex: "pending_not_due", width: 80, align: "right" },
          ]}
        />
      )}

      {viewMode === "card" && (
        weeklyHistory.length === 0 ? (
          <Empty description={NO_SNAPSHOTS} />
        ) : (
          <Row gutter={[12, 12]} style={{ maxHeight: 320, overflowY: "auto", margin: 0 }}>
            {weeklyHistory.map((r) => (
              <Col key={`${r.period_start}_${r.period_end}`} xs={24} sm={12}>
                <Card size="small" styles={{ body: { padding: 12 } }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <Text style={{ fontSize: 12 }}>
                      {dayjs(r.period_start).format("DD MMM")} - {dayjs(r.period_end).format("DD MMM YYYY")}
                    </Text>
                    <Tag color={scoreColor(r.score ?? 0)}>{r.score ?? 0}%</Tag>
                  </div>
                  <Row gutter={[8, 4]}>
                    {[
                      ["Total", r.total],
                      ["On Time", r.completed_on_time],
                      ["Late", r.completed_late],
                      ["Delayed", r.delayed_pending],
                      ["Pending", r.pending_not_due],
                    ].map(([label, value]) => (
                      <Col key={label} span={8}>
                        <Text type="secondary" style={{ fontSize: 11, display: "block" }}>{label}</Text>
                        <Text strong>{value}</Text>
                      </Col>
                    ))}
                  </Row>
                </Card>
              </Col>
            ))}
          </Row>
        )
      )}

      {viewMode === "graph" && (
        weeklyChartData.length === 0 ? (
          <Empty description={NO_SNAPSHOTS} />
        ) : (
          <div style={{ width: "100%", height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={weeklyChartData} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f2" />
                <XAxis dataKey="week" />
                <YAxis width={50} domain={[-100, 0]} tickFormatter={(v) => `${v}%`} />
                <RechartsTooltip
                  formatter={(value, name) => [name === "score" ? `${value}%` : value, name === "score" ? "Score" : name]}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.weekLabel || ""}
                />
                <Line type="monotone" dataKey="score" name="score" stroke="#1677ff" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )
      )}

      <div style={{ marginTop: 24, marginBottom: 8 }}>
        <Text strong>Late / Delayed / Pending Tasks ({periodLabel})</Text>
      </div>
      <Spin spinning={taskDetailLoading}>
        <Table
          size="small"
          rowKey={(_, index) => index}
          dataSource={taskDetailItems}
          pagination={{ pageSize: 5, size: "small" }}
          tableLayout="fixed"
          scroll={{ x: 640 }}
          locale={{ emptyText: taskDetailLoading ? "Loading..." : "No late/delayed/pending tasks for this period." }}
          columns={[
            { title: "Category", dataIndex: "category", key: "category", width: 80 },
            {
              title: "Task",
              key: "reference",
              ellipsis: true,
              render: (_, r) => (
                <>
                  <div>{r.reference}</div>
                  {r.detail && <Text type="secondary" style={{ fontSize: 11, display: "block" }}>{r.detail}</Text>}
                  {r.category === "O2D" && (r.order_number || r.dn_number) && (
                    <Text type="secondary" style={{ fontSize: 11, display: "block" }}>
                      {r.order_number && `Order: ${r.order_number}`}
                      {r.order_number && r.dn_number && " · "}
                      {r.dn_number && `DN: ${r.dn_number}`}
                    </Text>
                  )}
                </>
              ),
            },
            {
              title: "Due",
              dataIndex: "due_at",
              key: "due_at",
              width: 100,
              render: (v) => (v ? dayjs(v).format("DD MMM YYYY") : "-"),
            },
            {
              title: "Status",
              dataIndex: "status",
              key: "status",
              width: 100,
              align: "center",
              render: (status, r) => (
                <Tag color={status === "Delayed" ? "red" : status === "Late" ? "orange" : "gold"}>
                  {r.days_overdue > 0 ? `${status} (${r.days_overdue}d)` : status}
                </Tag>
              ),
            },
          ]}
        />
      </Spin>

      <div style={{ marginTop: 20, padding: 12, background: "#f6f8fa", border: "1px solid #eee", borderRadius: 8 }}>
        <Text strong style={{ display: "block", marginBottom: 6, fontSize: 12 }}>Score Formula</Text>
        <code style={{ display: "block", fontSize: 12 }}>
          Score = round( Σ(count in status × Score Master weight for that category+status) ÷ Total × 100 )
        </code>
        <code style={{ display: "block", fontSize: 12, marginTop: 4 }}>
          This period: {periodStats?.total ?? 0} total · {periodStats?.completed_late ?? 0} late ·{" "}
          {periodStats?.delayed_pending ?? 0} delayed · {periodStats?.pending_not_due ?? 0} pending → Score ={" "}
          {periodStats?.score ?? 0}%
        </code>
      </div>
    </>
  );
}
