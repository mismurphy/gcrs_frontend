import { useCallback, useEffect, useMemo, useState } from 'react';
import { Col, Empty, Input, Row, Segmented, Spin, Table, Tag, Tooltip, Typography } from 'antd';

import { COLORS } from '../../utils/gcrsHelpers';
import { FS, GSection, Hero, Note } from './gcrsUi';
import { getProductFocusKpi } from '../../service/gcrs/gcrsService';
import { toastError } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import { KpiGuide } from './GcrsParts';

const { Text } = Typography;

const fmt = (v) => (Number(v) || 0).toLocaleString('en-IN');
const inr = (v) => `₹${fmt(v)}`;

const STATUS = {
  ok: { color: 'green', text: 'Scored' },
  no_target: { color: 'red', text: 'No target' },
  partial_target: { color: 'orange', text: 'Partial target' },
  not_eligible: { color: 'default', text: 'Not eligible' }
};

// One bucket's cell: what was sold against the target, the achievement, and the marks it earned.
function BucketCell({ b }) {
  if (b.target === null || b.target === 0) return <Text type="secondary">No target</Text>;
  const pctColor = b.achievement_pct >= 95 ? COLORS.blue : b.achievement_pct >= 70 ? COLORS.orange : COLORS.red;
  return (
    <Tooltip title={`${inr(b.sales)} sold against a ${inr(b.target)} target`}>
      <div style={{ lineHeight: 1.35 }}>
        <div>
          <b style={{ color: pctColor }}>{b.achievement_pct}%</b>{' '}
          <Text type="secondary" style={{ fontSize: FS.xs }}>
            {inr(b.sales)} / {inr(b.target)}
          </Text>
        </div>
        <Text style={{ fontSize: FS.xs }}>{b.marks === null ? '-' : `${b.marks} of ${b.marks_max} marks`}</Text>
      </div>
    </Tooltip>
  );
}

export default function GcrsProductFocus() {
  const { month } = useGcrs();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [position, setPosition] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await getProductFocusKpi(month);
      setData(d);
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to load product focus KPI');
    } finally {
      setLoading(false);
    }
  }, [month]);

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

  const bucketColumns = (data?.rows[0]?.buckets || []).map((b, i) => ({
    title: b.label,
    key: b.bucket,
    width: 210,
    render: (_, r) => <BucketCell b={r.buckets[i]} />
  }));

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      width: 190,
      sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
      render: (v) => <Text strong>{v}</Text>
    },
    { title: 'Position', dataIndex: 'position', width: 130 },
    ...bucketColumns,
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
      width: 130,
      filters: Object.entries(STATUS).map(([value, s]) => ({ text: s.text, value })),
      onFilter: (v, r) => r.status === v,
      render: (v, r) => (
        <Tooltip title={r.target_note || undefined}>
          <Tag color={STATUS[v].color}>
            {STATUS[v].text}
            {r.target_match === 'approximate' ? ' *' : ''}
          </Tag>
        </Tooltip>
      )
    }
  ];

  return (
    <div>
      <div style={{ padding: 16 }}>
        <KpiGuide code="product_focus" />

        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size="large" />
          </div>
        ) : !data ? (
          <Empty description="No data" />
        ) : (
          <>
            <Hero
              title={`Product focus · ${data.month_code}`}
              subtitle={`Worth ${data.kpi_max} of the 100 marks · LED, Wire and MCB & others sold, each against its own target`}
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
                  label: 'No / partial target',
                  value: fmt(data.summary.no_target + data.summary.partial_target),
                  sub: `${fmt(data.summary.no_target)} none · ${fmt(data.summary.partial_target)} partial`
                },
                { label: 'Not eligible', value: fmt(data.summary.not_eligible), sub: 'placeholders, new joiners, inactive' }
              ]}
            />

            {!data.slabs_confirmed && (
              <Note
                style={{ marginTop: 12 }}
                type="warning"
                showIcon
                message="Slab table not confirmed yet"
                description="These marks use the slab table in Settings → Sales & Product slabs, which management has not signed off yet. Treat them as a preview."
              />
            )}

            {data.unmapped_categories.length > 0 && (
              <Note
                style={{ marginTop: 12 }}
                type="error"
                showIcon
                message="Some product categories are not mapped to a bucket, so their sales are not counted"
                description={`${data.unmapped_categories.map((c) => `${c.category_name} (${inr(c.net_sales)})`).join(' · ')}. Map them in Settings → Product categories → bucket.`}
              />
            )}

            {data.unmatched_targets.length > 0 && (
              <Note
                style={{ marginTop: 12 }}
                type="error"
                showIcon
                message={`${data.unmatched_targets.length} target row(s) could not be matched to a person`}
                description={data.unmatched_targets
                  .map((t) => `${t.target_name} (${t.target_type}, ${t.reason === 'none' ? 'no such person in that role' : t.reason})`)
                  .join(' · ')}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <GSection
                title="Score by person"
                sub="The KPI's marks are shared between the buckets in proportion to the person's targets (a bucket with no target carries no marks); each bucket then earns marks through the slab table. A BM / State Head's targets are the sum of their direct reports' and are scored only when every direct report has one."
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
                  scroll={{ x: 1100 }}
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
                <Text type="secondary" style={{ fontSize: FS.xs }}>
                  * target matched by a similar name
                </Text>
              </GSection>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
