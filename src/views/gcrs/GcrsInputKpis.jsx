import { useCallback, useEffect, useMemo, useState } from 'react';
import { Empty, Input, Segmented, Spin, Table, Tag, Tooltip, Typography } from 'antd';

import { FS, GSection, Hero, Note } from './gcrsUi';
import { errorMessages, getConductKpi, getExpenseKpi, getMarketExecutionKpi } from '../../service/gcrs/gcrsService';
import { toastError } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import { KpiGuide } from './GcrsParts';

const { Text } = Typography;

const fmt = (v) => (Number(v) || 0).toLocaleString('en-IN');
const inr = (v) => `₹${fmt(v)}`;
const dash = <Text type="secondary">-</Text>;

const STATUS = {
  ok: { color: 'green', text: 'Scored' },
  incomplete: { color: 'orange', text: 'Incomplete' },
  no_input: { color: 'red', text: 'No input' },
  no_sales: { color: 'orange', text: 'No sales in month' },
  no_field_members: { color: 'default', text: 'No field members' },
  not_eligible: { color: 'default', text: 'Not eligible' }
};

const statusCol = (extra) => ({
  title: 'Status',
  dataIndex: 'status',
  width: 150,
  filters: Object.entries(STATUS).map(([value, s]) => ({ text: s.text, value })),
  onFilter: (v, r) => r.status === v,
  render: (v, r) => (
    <Tooltip title={extra ? extra(r) : undefined}>
      <Tag color={STATUS[v].color}>{STATUS[v].text}</Tag>
    </Tooltip>
  )
});

const nameCols = [
  {
    title: 'Name',
    dataIndex: 'name',
    width: 190,
    sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
    render: (v) => <Text strong>{v}</Text>
  },
  { title: 'Position', dataIndex: 'position', width: 130 }
];

const scoreCol = {
  title: 'Score',
  dataIndex: 'score',
  align: 'right',
  width: 100,
  sorter: (a, b) => (a.score ?? -1) - (b.score ?? -1),
  render: (v, r) =>
    v === null ? (
      dash
    ) : (
      <Text strong>
        {v} / {r.max_score}
      </Text>
    )
};

const SOURCE = {
  lines: { color: 'blue', text: 'Expenses upload' },
  typed: { color: 'gold', text: 'Typed in' },
  none: { color: 'default', text: 'None' }
};

// How one scope's cost was added up: each field member's salary + field expense.
function MemberCost({ rows = [] }) {
  return (
    <Table
      size="small"
      rowKey={(m, i) => `${m.name}-${i}`}
      pagination={false}
      dataSource={rows}
      columns={[
        { title: 'Member', dataIndex: 'name', render: (v, m) => (m.counted ? v : <Text type="secondary">{v}</Text>) },
        { title: 'Position', dataIndex: 'position', width: 130 },
        {
          title: 'Salary',
          dataIndex: 'salary',
          align: 'right',
          width: 120,
          render: (v) => (v === null ? <Tag color="red">Not entered</Tag> : inr(v))
        },
        { title: 'Field expense', dataIndex: 'field_expense', align: 'right', width: 120, render: inr },
        {
          title: 'Expense from',
          dataIndex: 'expense_source',
          width: 170,
          render: (v, m) => (
            <Tag color={SOURCE[v].color}>
              {SOURCE[v].text}
              {v === 'lines' ? ` · ${m.expense_lines} lines` : ''}
            </Tag>
          )
        },
        {
          title: 'Counted',
          dataIndex: 'counted',
          width: 150,
          render: (v) => (v ? 'Yes' : <Text type="secondary">No, salary missing</Text>)
        }
      ]}
    />
  );
}

const KPIS = {
  market: {
    label: 'Market execution',
    guide: 'market_execution',
    load: getMarketExecutionKpi,
    title: (d) => `Market execution · ${d.month_code}`,
    subtitle: (d) => `Worth ${d.kpi_max} of the 100 marks · the average rating (0 to ${d.scale}) of the field members in each team`,
    columns: () => [
      ...nameCols,
      { title: 'Field members', dataIndex: 'field_members', align: 'right', width: 120, render: fmt },
      { title: 'Rated', dataIndex: 'rated_members', align: 'right', width: 90, render: fmt },
      {
        title: 'Average rating',
        dataIndex: 'average_rating',
        align: 'right',
        width: 130,
        sorter: (a, b) => (a.average_rating ?? -1) - (b.average_rating ?? -1),
        render: (v) => (v === null ? dash : v)
      },
      scoreCol,
      statusCol((r) => (r.missing_members?.length ? `Not rated: ${r.missing_members.join(', ')}` : undefined))
    ],
    note: 'A team with some members not yet rated is scored on the ones that are rated and marked Incomplete.'
  },
  expense: {
    label: 'Expense discipline',
    guide: 'expense_discipline',
    load: getExpenseKpi,
    title: (d) => `Expense discipline · ${d.month_code}`,
    subtitle: (d) =>
      `Worth ${d.kpi_max} of the 100 marks · what the team's field members cost (salary + field expense) as a % of its sales`,
    columns: () => [
      ...nameCols,
      {
        title: 'Members with cost',
        dataIndex: 'members_with_cost',
        align: 'right',
        width: 140,
        render: (v, r) => `${fmt(v)} / ${fmt(r.field_members)}`
      },
      { title: 'Salary', dataIndex: 'scope_salary', align: 'right', width: 120, render: inr },
      { title: 'Field expense', dataIndex: 'scope_field_expense', align: 'right', width: 120, render: inr },
      {
        title: 'Scope cost',
        dataIndex: 'scope_cost',
        align: 'right',
        width: 120,
        sorter: (a, b) => a.scope_cost - b.scope_cost,
        render: inr
      },
      { title: 'Net sales', dataIndex: 'net_sales', align: 'right', width: 120, sorter: (a, b) => a.net_sales - b.net_sales, render: inr },
      {
        title: 'Cost %',
        dataIndex: 'cost_pct',
        align: 'right',
        width: 100,
        sorter: (a, b) => (a.cost_pct ?? -1) - (b.cost_pct ?? -1),
        render: (v) => (v === null ? dash : `${v}%`)
      },
      scoreCol,
      statusCol((r) => (r.missing_members?.length ? `No salary entered for: ${r.missing_members.join(', ')}` : undefined))
    ],
    note: 'Scope cost counts only members whose salary is entered. Field expense is the total of the lines on the Expenses screen; a typed value is used only for a member with no lines. Open a row to see each member. The prototype also relaxes the cost by NBD performance; that rule is not known, so it is not applied here.',
    expand: (r) => <MemberCost rows={r.members} />
  },
  conduct: {
    label: 'Clean conduct',
    guide: 'clean_conduct',
    load: getConductKpi,
    title: (d) => `Clean conduct · ${d.month_code}`,
    subtitle: (d) =>
      `Worth ${d.kpi_max} of the 100 marks · full marks unless a validated red-line case is recorded (then ${d.marks_with_case})`,
    columns: () => [
      ...nameCols,
      {
        title: 'Red-line case',
        dataIndex: 'has_case',
        width: 130,
        render: (v) => (v ? <Tag color="red">Validated case</Tag> : <Tag>None</Tag>)
      },
      scoreCol,
      statusCol()
    ],
    note: 'Nobody is marked down without an entry.'
  }
};

// One of the three input-based KPIs (market / expense / conduct), for the month chosen at the top of the module.
export default function KpiView({ kpiKey }) {
  const kpi = KPIS[kpiKey];
  const { month } = useGcrs();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [position, setPosition] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await kpi.load(month));
    } catch (err) {
      toastError(errorMessages(err)[0]);
    } finally {
      setLoading(false);
    }
  }, [kpi, month]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.rows.filter(
      (r) =>
        (position === 'all' || r.position === position) &&
        (!q ||
          String(r.name || '')
            .toLowerCase()
            .includes(q))
    );
  }, [data, position, search]);

  if (loading && !data)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  if (!data) return <Empty description="No data" />;
  const s = data.summary;

  return (
    <>
      <KpiGuide code={kpi.guide} />
      <Hero
        title={kpi.title(data)}
        subtitle={kpi.subtitle(data)}
        loading={loading}
        onRefresh={load}
        stats={[
          { label: 'People scored', value: fmt(s.scored), sub: `of ${fmt(s.people)} people` },
          {
            label: 'Average score',
            value: s.avg_score === null ? '-' : `${s.avg_score} / ${data.kpi_max}`,
            sub: 'scored people only',
            accent: true
          },
          { label: 'Incomplete / no input', value: `${fmt(s.incomplete)} / ${fmt(s.no_input)}`, sub: 'inputs still to enter' },
          { label: 'Not eligible', value: fmt(s.not_eligible), sub: 'placeholders, new joiners, inactive' }
        ]}
      />
      {!data.rules_confirmed && (
        <Note
          style={{ marginTop: 12 }}
          type="warning"
          showIcon
          message="Rules not confirmed yet"
          description="The marks, bands and scale behind these scores are in Settings → Expense, Execution & Conduct, and management has not signed them off yet."
        />
      )}
      <div style={{ marginTop: 12 }}>
        <GSection title="Score by person" sub={kpi.note}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
            <div style={{ overflowX: 'auto' }}>
              <Segmented
                value={position}
                onChange={(v) => {
                  setPosition(v);
                  setPage(1);
                }}
                options={[
                  { label: 'All', value: 'all' },
                  { label: 'BM / SH', value: 'BM / State Head' },
                  { label: 'TSM / ASM', value: 'TSM / ASM' },
                  { label: 'SE', value: 'SE' }
                ]}
              />
            </div>
            <Input.Search
              allowClear
              placeholder="Search name"
              style={{ maxWidth: 280 }}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Table
            size="small"
            rowKey="user_id"
            loading={loading}
            columns={kpi.columns(data)}
            dataSource={rows}
            expandable={kpi.expand ? { expandedRowRender: kpi.expand, rowExpandable: (r) => Boolean(r.members?.length) } : undefined}
            scroll={{ x: 1000 }}
            pagination={{ current: page, pageSize: 20, total: rows.length, onChange: setPage, showSizeChanger: false }}
          />
        </GSection>
      </div>
    </>
  );
}
