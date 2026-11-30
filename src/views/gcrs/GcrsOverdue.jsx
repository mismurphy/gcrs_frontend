import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Checkbox, Col, Empty, Input, Row, Segmented, Space, Spin, Table, Tag, Tooltip, Typography } from 'antd';
import dayjs from 'dayjs';

import { FS, GSection, Hero, Note } from './gcrsUi';
import { errorMessages, getOverdueKpi, saveOverdueFlags } from '../../service/gcrs/gcrsService';
import { toastError, toastSuccess } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import { KpiGuide } from './GcrsParts';

const { Text } = Typography;

const fmt = (v) => (Number(v) || 0).toLocaleString('en-IN');
const inr = (v) => `₹${fmt(v)}`;

const STATUS = {
  ok: { color: 'green', text: 'Scored' },
  not_eligible: { color: 'default', text: 'Not eligible' },
  no_sales: { color: 'orange', text: 'No sales in month' }
};

export default function GcrsOverdue() {
  const { month } = useGcrs();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState({}); // user_id -> { has_dispute, has_false_commitment } (only what was changed)
  const [errors, setErrors] = useState([]);
  const [position, setPosition] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await getOverdueKpi(month);
      setData(d);
      setDraft({});
      setErrors([]);
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to load overdue support KPI');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit = Boolean(data?.can_enter_flags) && !data?.locked;
  const current = (r, key) => (draft[r.user_id]?.[key] !== undefined ? draft[r.user_id][key] : r[key]);
  const changed = useMemo(() => {
    if (!data) return [];
    return data.rows.filter(
      (r) =>
        draft[r.user_id] && (current(r, 'has_dispute') !== r.has_dispute || current(r, 'has_false_commitment') !== r.has_false_commitment)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, draft]);

  const setFlag = (r, key, value) => setDraft((d) => ({ ...d, [r.user_id]: { ...d[r.user_id], [key]: value } }));

  const save = async () => {
    setSaving(true);
    setErrors([]);
    try {
      await saveOverdueFlags(
        data.month,
        changed.map((r) => ({
          user_id: r.user_id,
          has_dispute: current(r, 'has_dispute'),
          has_false_commitment: current(r, 'has_false_commitment')
        }))
      );
      toastSuccess('Flags saved');
      await load();
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
    } finally {
      setSaving(false);
    }
  };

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

  const flagColumn = (title, key, tip) => ({
    title: <Tooltip title={tip}>{title}</Tooltip>,
    width: 130,
    align: 'center',
    render: (_, r) => (
      <Checkbox checked={Boolean(current(r, key))} disabled={!canEdit || !r.eligible} onChange={(e) => setFlag(r, key, e.target.checked)} />
    )
  });

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      width: 190,
      sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
      render: (v) => <Text strong>{v}</Text>
    },
    { title: 'Position', dataIndex: 'position', width: 130 },
    { title: 'Net sales', dataIndex: 'net_sales', align: 'right', width: 120, sorter: (a, b) => a.net_sales - b.net_sales, render: inr },
    {
      title: 'Overdue',
      dataIndex: 'overdue_amount',
      align: 'right',
      width: 120,
      sorter: (a, b) => a.overdue_amount - b.overdue_amount,
      render: inr
    },
    {
      title: 'Overdue %',
      dataIndex: 'overdue_pct',
      align: 'right',
      width: 110,
      sorter: (a, b) => (a.overdue_pct ?? -1) - (b.overdue_pct ?? -1),
      render: (v) => (v === null ? <Text type="secondary">-</Text> : `${v}%`)
    },
    {
      title: 'Band marks',
      dataIndex: 'band_marks',
      align: 'right',
      width: 100,
      render: (v) => (v === null ? <Text type="secondary">-</Text> : v)
    },
    flagColumn('Dispute', 'has_dispute', 'A validated dispute this month: loses the "no dispute" marks'),
    flagColumn('False commitment', 'has_false_commitment', 'A false commitment this month: loses the "no false commitment" marks'),
    {
      title: 'Score',
      dataIndex: 'score',
      align: 'right',
      width: 100,
      sorter: (a, b) => (a.score ?? -1) - (b.score ?? -1),
      render: (v, r) =>
        v === null ? (
          <Text type="secondary">-</Text>
        ) : (
          <Text strong>
            {v} / {r.max_score}
          </Text>
        )
    },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 150,
      filters: Object.entries(STATUS).map(([value, s]) => ({ text: s.text, value })),
      onFilter: (v, r) => r.status === v,
      render: (v) => <Tag color={STATUS[v].color}>{STATUS[v].text}</Tag>
    }
  ];

  return (
    <div>
      <div style={{ padding: 16 }}>
        <KpiGuide code="overdue_support" />

        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size="large" />
          </div>
        ) : !data ? (
          <Empty description="No data" />
        ) : (
          <>
            <Hero
              title={`Overdue support · ${data.month_code}`}
              subtitle={`Worth ${data.kpi_max} of the 100 marks · overdue money as a % of sales, plus marks for no validated dispute and no false commitment`}
              loading={loading}
              onRefresh={load}
              stats={[
                { label: 'People scored', value: fmt(data.summary.scored), sub: `of ${fmt(data.summary.people)} people` },
                {
                  label: 'Average score',
                  value: data.summary.avg_score === null ? '-' : `${data.summary.avg_score} / ${data.kpi_max}`,
                  sub: 'scored people only',
                  accent: true
                },
                {
                  label: 'Disputes / false commitments',
                  value: `${fmt(data.summary.with_dispute)} / ${fmt(data.summary.with_false_commitment)}`,
                  sub: 'entered by hand below'
                },
                { label: 'Not eligible', value: fmt(data.summary.not_eligible), sub: 'placeholders, new joiners, inactive' }
              ]}
            />

            <Note
              style={{ marginTop: 12 }}
              type={data.snapshot_is_for_a_later_month ? 'error' : 'info'}
              showIcon
              message={
                data.snapshot_is_for_a_later_month
                  ? `Overdue below is as of ${dayjs(data.overdue_as_of).format('DD MMM YYYY')}, which is after this month. It is not this month's overdue.`
                  : `Overdue is as of ${data.overdue_as_of ? dayjs(data.overdue_as_of).format('DD MMM YYYY, hh:mm A') : '-'}`
              }
              description="The overdues table keeps only today's picture for each customer, not a history by month. For a final month score, read this screen at the month's close (a saved month-end snapshot is a later step)."
            />

            {data.dealers_with_negative_bucket > 0 && (
              <Note
                style={{ marginTop: 12 }}
                type="warning"
                showIcon
                message={`${fmt(data.dealers_with_negative_bucket)} customers have a negative aging bucket`}
                description="A negative amount is an advance or credit, not an overdue, so it counts as 0 here. Worth checking in the source data."
              />
            )}

            {!data.rules_confirmed && (
              <Note
                style={{ marginTop: 12 }}
                type="warning"
                showIcon
                message="Scoring rules not confirmed yet"
                description={`Overdue means the ${data.rules.from_bucket.replace(/_/g, ' ')} aging bucket and older. Overdue % bands: ${data.rules.bands.map((b) => `up to ${b.max_overdue_pct}% = ${b.marks}`).join(', ')}; plus ${data.rules.dispute_marks} for no dispute and ${data.rules.false_commitment_marks} for no false commitment. These come from Settings → Overdue support and management has not signed them off yet.`}
              />
            )}

            {errors.length > 0 && (
              <Note
                style={{ marginTop: 12 }}
                type="error"
                showIcon
                message="Flags not saved"
                description={
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {errors.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                }
              />
            )}

            <div style={{ marginTop: 12 }}>
              <GSection
                title="Score by person"
                sub={
                  <>
                    Overdue = the aging buckets from the rule above (and older), added up over every dealer mapped to the person; ticking
                    Dispute or False commitment removes those marks for this month only.
                  </>
                }
                extra={
                  canEdit ? (
                    <Space>
                      {changed.length > 0 && <Text type="secondary">{changed.length} unsaved</Text>}
                      <Button type="primary" size="small" loading={saving} disabled={!changed.length} onClick={save}>
                        Save flags
                      </Button>
                    </Space>
                  ) : (
                    <Text type="secondary">
                      {data.locked
                        ? 'Locked: this month is closed or the quarter is frozen'
                        : 'View only (flags need the GCRS DATA ENTRY right)'}
                    </Text>
                  )
                }
              >
                <Row gutter={[12, 12]} style={{ marginBottom: 12 }} align="middle">
                  <Col xs={24} md={12}>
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
                  </Col>
                  <Col xs={24} md={12}>
                    <Input.Search
                      allowClear
                      placeholder="Search name"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                    />
                  </Col>
                </Row>
                <Table
                  size="small"
                  rowKey="user_id"
                  loading={loading}
                  columns={columns}
                  dataSource={rows}
                  scroll={{ x: 1300 }}
                  pagination={{
                    current: page,
                    pageSize,
                    total: rows.length,
                    showSizeChanger: true,
                    pageSizeOptions: [10, 20, 50, 100],
                    onChange: (p, s) => {
                      setPage(p);
                      setPageSize(s);
                    }
                  }}
                />
              </GSection>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
