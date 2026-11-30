import { useCallback, useEffect, useMemo, useState } from 'react';
import { Col, Empty, Input, Progress, Row, Segmented, Spin, Table, Tag, Tooltip, Typography } from 'antd';

import { COLORS } from '../../utils/gcrsHelpers';
import { FS, GSection, Hero, Note } from './gcrsUi';
import { getSalesTargetKpi } from '../../service/gcrs/gcrsService';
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

export default function GcrsSalesTarget() {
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
      const d = await getSalesTargetKpi(month);
      setData(d);
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to load sales target KPI');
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

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
      render: (v) => <Text strong>{v}</Text>
    },
    { title: 'Position', dataIndex: 'position', width: 130 },
    {
      title: 'Dealers',
      dataIndex: 'dealers',
      align: 'right',
      width: 110,
      sorter: (a, b) => a.dealers - b.dealers,
      render: (v, r) => (
        <Tooltip title="Billed in the month / mapped to this person">
          {fmt(r.billed_dealers)} / {fmt(v)}
        </Tooltip>
      )
    },
    { title: 'Net sales', dataIndex: 'net_sales', align: 'right', sorter: (a, b) => a.net_sales - b.net_sales, render: inr },
    {
      title: 'Target',
      dataIndex: 'target',
      align: 'right',
      sorter: (a, b) => (a.target ?? 0) - (b.target ?? 0),
      render: (v, r) =>
        v === null ? (
          <Text type="secondary">-</Text>
        ) : r.target_note ? (
          <Tooltip title={r.target_note}>
            <span>
              {inr(v)}
              {r.target_match === 'approximate' && <span style={{ color: COLORS.orange }}> *</span>}
            </span>
          </Tooltip>
        ) : (
          inr(v)
        )
    },
    {
      title: 'Achievement',
      dataIndex: 'achievement_pct',
      width: 170,
      sorter: (a, b) => (a.achievement_pct ?? -1) - (b.achievement_pct ?? -1),
      render: (v) =>
        v === null ? (
          <Text type="secondary">-</Text>
        ) : (
          <Progress
            percent={Math.min(100, Math.round(v))}
            size="small"
            strokeColor={v >= 100 ? COLORS.blue : v >= 70 ? COLORS.orange : COLORS.red}
            format={() => `${v}%`}
          />
        )
    },
    { title: 'Slab', dataIndex: 'slab_pct', align: 'right', width: 70, render: (v) => (v === null ? '-' : `${v}%`) },
    {
      title: 'Score',
      dataIndex: 'score',
      align: 'right',
      width: 90,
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
          <Tag color={STATUS[v].color}>{STATUS[v].text}</Tag>
        </Tooltip>
      )
    }
  ];

  return (
    <div>
      <div style={{ padding: 16 }}>
        <KpiGuide code="sales_target" />

        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size="large" />
          </div>
        ) : !data ? (
          <Empty description="No data" />
        ) : (
          <>
            <Hero
              title={`Sales target · ${data.month_code}`}
              subtitle={`Worth ${data.kpi_max} of the 100 marks · each person’s net sales (excluding GST) against their monthly target`}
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
                description="These marks use the slab table in Settings → Slabs, which management has not signed off yet. Treat them as a preview."
              />
            )}

            {data.unmatched_targets.length > 0 && (
              <Note
                style={{ marginTop: 12 }}
                type="error"
                showIcon
                message={`${data.unmatched_targets.length} target row(s) could not be matched to a person`}
                description={data.unmatched_targets
                  .map(
                    (t) =>
                      `${t.target_name} (${t.target_type}, ${inr(t.target)}, ${t.reason === 'none' ? 'no such person in that role' : t.reason})`
                  )
                  .join(' · ')}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <GSection
                title="Score by person"
                sub={
                  <>
                    <span style={{ color: COLORS.orange }}>*</span> target matched by a similar name (the target sheet spells names
                    loosely). A BM / State Head has no target row; it is the sum of their direct reports&apos; targets and is scored only
                    when every direct report has one. A BM / SH&apos;s net sales and dealers count everyone under them.
                  </>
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
                  scroll={{ x: 1000 }}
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
