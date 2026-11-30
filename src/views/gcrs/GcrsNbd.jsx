import { useCallback, useEffect, useMemo, useState } from 'react';
import { Col, Empty, Input, Row, Segmented, Spin, Table, Tag, Tooltip, Typography } from 'antd';

import { FS, GSection, Hero, Note } from './gcrsUi';
import { getNbdKpi } from '../../service/gcrs/gcrsService';
import { toastError } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import { KpiGuide } from './GcrsParts';

const { Text } = Typography;

const fmt = (v) => (Number(v) || 0).toLocaleString('en-IN');

const STATUS = {
  ok: { color: 'green', text: 'Scored' },
  not_eligible: { color: 'default', text: 'Not eligible' },
  no_field_members: { color: 'orange', text: 'No field members' }
};

export default function GcrsNbd() {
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
      const d = await getNbdKpi(month);
      setData(d);
    } catch (err) {
      toastError(err?.response?.data?.message || 'Failed to load NBD quality KPI');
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
      width: 190,
      sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
      render: (v) => <Text strong>{v}</Text>
    },
    { title: 'Position', dataIndex: 'position', width: 130 },
    {
      title: 'New dealers',
      dataIndex: 'new_dealers',
      align: 'right',
      width: 100,
      sorter: (a, b) => a.new_dealers - b.new_dealers,
      render: fmt
    },
    {
      title: 'First invoices',
      dataIndex: 'first_invoices',
      align: 'right',
      width: 110,
      sorter: (a, b) => a.first_invoices - b.first_invoices,
      render: fmt
    },
    {
      title: 'Repeat invoices',
      dataIndex: 'repeat_invoices',
      align: 'right',
      width: 120,
      sorter: (a, b) => a.repeat_invoices - b.repeat_invoices,
      render: fmt
    },
    { title: 'Points', dataIndex: 'points', align: 'right', width: 80, sorter: (a, b) => a.points - b.points, render: fmt },
    {
      title: 'Field members',
      dataIndex: 'field_members',
      align: 'right',
      width: 120,
      render: (v) => (
        <Tooltip title="Eligible TSM / ASM and SE in the scope (a BM / State Head is office-based and not counted)">{fmt(v)}</Tooltip>
      )
    },
    {
      title: 'Points / member',
      dataIndex: 'points_per_member',
      align: 'right',
      width: 130,
      sorter: (a, b) => (a.points_per_member ?? -1) - (b.points_per_member ?? -1),
      render: (v) => (v === null ? <Text type="secondary">-</Text> : v)
    },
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
      width: 140,
      filters: Object.entries(STATUS).map(([value, s]) => ({ text: s.text, value })),
      onFilter: (v, r) => r.status === v,
      render: (v) => <Tag color={STATUS[v].color}>{STATUS[v].text}</Tag>
    }
  ];

  return (
    <div>
      <div style={{ padding: 16 }}>
        <KpiGuide code="nbd_quality" />

        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size="large" />
          </div>
        ) : !data ? (
          <Empty description="No data" />
        ) : (
          <>
            <Hero
              title={`NBD quality · ${data.month_code}`}
              subtitle={`Worth ${data.kpi_max} of the 100 marks · points for new dealers and their invoices, shared across the field members of each team`}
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
                  label: 'New dealers created',
                  value: fmt(data.summary.new_dealers_created),
                  sub: `${fmt(data.summary.new_dealers_without_owner)} have no owner in sales_teams`
                },
                { label: 'Not eligible', value: fmt(data.summary.not_eligible), sub: 'placeholders, new joiners, inactive' }
              ]}
            />

            {!data.rules_confirmed && (
              <Note
                style={{ marginTop: 12 }}
                type="warning"
                showIcon
                message="Scoring rules not confirmed yet"
                description={`Points: new dealer ${data.rules.new_dealer_points}, first invoice of ₹${fmt(data.rules.first_invoice_min_amount)}+ ${data.rules.first_invoice_points}, each repeat invoice ${data.rules.repeat_invoice_points} (up to ${data.rules.max_repeat_per_dealer} per dealer), for ${data.rules.new_dealer_window_days} days after the dealer is created. These come from Settings → NBD rules and have not been signed off by management yet.`}
              />
            )}

            {data.unowned_dealers.length > 0 && (
              <Note
                style={{ marginTop: 12 }}
                type="error"
                showIcon
                message={`${data.unowned_dealers.length} new dealer(s) earned points but have no owner in sales_teams, so nobody gets them`}
                description={`${data.unowned_dealers
                  .slice(0, 12)
                  .map((d) => `${d.name} (${d.points_lost} pts)`)
                  .join(
                    ' · '
                  )}${data.unowned_dealers.length > 12 ? ` · and ${data.unowned_dealers.length - 12} more` : ''}. Map them to a salesperson in sales_teams.`}
              />
            )}

            <div style={{ marginTop: 12 }}>
              <GSection
                title="Score by person"
                sub={
                  <>
                    A person&apos;s points are those of every dealer mapped to them in sales_teams (a TSM / ASM carries their SEs&apos;
                    dealers). Score = points ÷ eligible field members × marks per point, up to {data.kpi_max}.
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
                  scroll={{ x: 1200 }}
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
