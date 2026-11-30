import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Empty, Input, Segmented, Select, Spin, Table, Tabs, Tag, Tooltip, Typography } from 'antd';
import dayjs from 'dayjs';

import { COLORS } from '../../utils/gcrsHelpers';
import { Eyebrow, FS, FW, G, InfoTip, Note, Pill, StatCard } from './gcrsUi';
import { getHeads, getQuarterSetup, getScope } from '../../service/gcrs/gcrsService';
import { toastError } from '../../utils/alerts';

const { Text } = Typography;

const fmt = (v) => (Number(v) || 0).toLocaleString('en-IN');
const fmtDate = (v) => (v && dayjs(v).isValid() ? dayjs(v).format('DD MMM YYYY') : '-');
// Late joiners are listed for information; they are not a data mistake.
const isMistake = (i) => i.code !== 'late_joiner';

const initials = (name = '') =>
  String(name)
    .split(/\s+/)
    .filter((w) => /[a-z]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

// the data problems a person can have, in the order they are shown
const ISSUES = [
  { code: 'placeholder', label: 'Not a real employee', icon: 'ph-user-circle-dashed' },
  { code: 'no_bm', label: 'No BM / State Head above', icon: 'ph-tree-structure' },
  { code: 'designation_mismatch', label: 'Designation differs from position', icon: 'ph-identification-card' },
  { code: 'bad_joining_date', label: 'Wrong joining date', icon: 'ph-calendar-x' },
  { code: 'inactive', label: 'Employee is inactive', icon: 'ph-user-minus' }
];
const ISSUE_LABEL = Object.fromEntries(ISSUES.map((i) => [i.code, i.label]));

const POSITION_CLASS = { 'BM / State Head': 'bm', 'TSM / ASM': 'tsm', SE: 'se' };

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'eligible', label: 'Eligible' },
  { key: 'issues', label: 'With issues' }
];

// a person's problems: the first one as a tag, the rest behind "+n"
function IssueTags({ issues }) {
  if (!issues.length) return <span style={{ color: G.idle }}>—</span>;
  const [first, ...rest] = issues;
  return (
    <span className="d-inline-flex align-items-center gap-1" style={{ maxWidth: '100%' }}>
      <Tooltip title={first.detail}>
        <span className={`gcrs-issue-tag ${isMistake(first) ? '' : 'gcrs-issue-tag--info'}`}>{first.label}</span>
      </Tooltip>
      {rest.length > 0 && (
        <Tooltip title={rest.map((i) => i.label).join(' · ')}>
          <span className="gcrs-issue-tag gcrs-issue-tag--more">+{rest.length}</span>
        </Tooltip>
      )}
    </span>
  );
}

function ParticipantsTab({ participants, filter, setFilter, issue, setIssue }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => setPage(1), [filter, issue, search]);

  const counts = useMemo(
    () => ({
      all: participants.length,
      eligible: participants.filter((p) => p.eligible).length,
      issues: participants.filter((p) => p.issues.some(isMistake)).length
    }),
    [participants]
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (filter === 'eligible' && !p.eligible) return false;
      if (filter === 'issues' && !p.issues.some(isMistake)) return false;
      if (issue && !p.issues.some((i) => i.code === issue)) return false;
      return !q || `${p.name || ''} ${p.emp_id || ''}`.toLowerCase().includes(q);
    });
  }, [participants, filter, issue, search]);

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      width: 250,
      sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
      render: (v, p) => (
        <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
          <span className={`gcrs-avatar gcrs-avatar--sm ${p.eligible ? '' : 'gcrs-avatar--off'}`}>{initials(v)}</span>
          <div style={{ minWidth: 0 }}>
            <div className="text-truncate" style={{ fontWeight: FW.bold, color: G.ink }}>
              {v}
            </div>
            <div style={{ fontSize: FS.xs, color: G.muted }}>{p.emp_id ? `Emp ${p.emp_id}` : 'No employee ID'}</div>
          </div>
        </div>
      )
    },
    {
      title: 'Position',
      dataIndex: 'position',
      width: 150,
      filters: [...new Set(participants.map((p) => p.position))].map((v) => ({ text: v, value: v })),
      onFilter: (v, r) => r.position === v,
      render: (v) => <span className={`gcrs-pos gcrs-pos--${POSITION_CLASS[v] || 'se'}`}>{v}</span>
    },
    {
      title: 'Designation (HR)',
      dataIndex: 'designation',
      width: 170,
      render: (v) => (v ? <span style={{ textTransform: 'capitalize' }}>{String(v).toLowerCase()}</span> : '—')
    },
    { title: 'Reports to', dataIndex: 'reports_to', width: 170, render: (v) => v || <span style={{ color: G.idle }}>—</span> },
    { title: 'Joined', dataIndex: 'joining_date', width: 120, render: fmtDate },
    { title: 'Dealers', dataIndex: 'dealers', align: 'right', width: 90, sorter: (a, b) => a.dealers - b.dealers, render: fmt },
    {
      title: 'Status',
      dataIndex: 'eligible',
      width: 130,
      render: (v) => (v ? <Pill tone="done">Eligible</Pill> : <Pill tone="idle">Not eligible</Pill>)
    },
    { title: 'Issues', dataIndex: 'issues', width: 260, render: (issues) => <IssueTags issues={issues} /> }
  ];

  return (
    <>
      <div className="gcrs-toolbar">
        <div className="gcrs-filter" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={filter === f.key ? 'on' : ''}
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span>{counts[f.key]}</span>
            </button>
          ))}
        </div>
        {issue && (
          <button type="button" className="gcrs-active-filter" onClick={() => setIssue(null)} title="Clear this filter">
            {ISSUE_LABEL[issue]} <i className="ph ph-x" aria-hidden="true" />
          </button>
        )}
        <span className="gcrs-toolbar__count">
          {fmt(rows.length)} {rows.length === 1 ? 'person' : 'people'}
        </span>
        <Input
          allowClear
          className="gcrs-search"
          prefix={<i className="ph ph-magnifying-glass" style={{ color: G.idle }} />}
          placeholder="Search name or employee ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <Table
        className="gcrs-table"
        rowKey="user_id"
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1100 }}
        rowClassName={(p) => (p.eligible ? '' : 'gcrs-row-off')}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nobody matches" /> }}
        pagination={{
          current: page,
          pageSize,
          total: rows.length,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50, 100],
          showTotal: (t, [a, b]) => `${a}–${b} of ${t}`,
          onChange: (p, s) => {
            setPage(p);
            setPageSize(s);
          }
        }}
      />
    </>
  );
}

// ---- the reporting line, drawn as a chart ----
// BM / State Head at the top, the TSM / ASMs joined to them by lines, and each TSM's SEs stacked beneath it.
// A person who is not eligible this quarter is dashed and grey, with the reason, and is left out of the scope.

const LEVEL = {
  'BM / State Head': { color: COLORS.navy, label: 'BM / State Head' },
  'TSM / ASM': { color: COLORS.blue, label: 'TSM / ASM' },
  SE: { color: COLORS.blueLight, label: 'SE' }
};

// One person: name, their level and what they carry. Greyed with the reason when not eligible.
function PersonBox({ p, below }) {
  const level = LEVEL[p.position] || LEVEL.SE;
  const reason = p.eligible ? null : p.issues.map((i) => i.detail).join(' · ') || 'Not eligible';
  return (
    <div
      style={{
        minWidth: 190,
        maxWidth: 240,
        padding: '8px 10px',
        borderRadius: 4,
        border: p.eligible ? `1px solid ${COLORS.border}` : `1px dashed ${COLORS.muted}`,
        borderTopWidth: 4,
        borderTopStyle: 'solid',
        borderTopColor: p.eligible ? level.color : COLORS.muted,
        background: p.eligible ? '#fff' : G.chip,
        color: p.eligible ? COLORS.text : COLORS.muted,
        boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
      }}
    >
      <div style={{ fontWeight: FW.bold, lineHeight: 1.25 }}>{p.name}</div>
      <div style={{ fontSize: FS.xs, color: p.eligible ? level.color : COLORS.muted, fontWeight: FW.bold }}>{level.label}</div>
      <div style={{ fontSize: FS.xs, marginTop: 2 }}>
        {p.eligible ? (
          <>
            {fmt(p.dealers)} dealers
            {below > 0 && <> · {below} under them</>}
          </>
        ) : (
          reason
        )}
      </div>
      {!p.eligible && <Tag style={{ marginTop: 4 }}>Not eligible</Tag>}
    </div>
  );
}

function OrgChart({ person, tree }) {
  // a node that has SEs below it gets them stacked underneath; an SE straight under the BM is just a box in the row
  const eligibleBelow = (n) => n.children.filter((c) => c.eligible).length;
  return (
    <div className="gcrs-org">
      <ul>
        <li>
          <PersonBox p={person} below={tree.reduce((s, n) => s + 1 + n.children.length, 0)} />
          <ul>
            {tree.map((node) => (
              <li key={node.user_id}>
                <PersonBox p={node} below={eligibleBelow(node)} />
                {node.children.length > 0 && (
                  <ul className="gcrs-org-ses">
                    {node.children.map((se) => (
                      <li key={se.user_id}>
                        <PersonBox p={se} below={0} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </li>
      </ul>
    </div>
  );
}

// The same reporting line as an indented list, for a narrow screen.
function OrgList({ person, tree }) {
  const Row = ({ p, depth }) => (
    <div
      style={{
        marginLeft: depth * 24,
        borderLeft: depth ? `2px solid ${COLORS.border}` : 'none',
        paddingLeft: depth ? 10 : 0,
        marginBottom: 6
      }}
    >
      <PersonBox p={p} below={0} />
    </div>
  );
  return (
    <div>
      <Row p={person} depth={0} />
      {tree.map((node) => (
        <div key={node.user_id}>
          <Row p={node} depth={1} />
          {node.children.map((se) => (
            <Row key={se.user_id} p={se} depth={2} />
          ))}
        </div>
      ))}
    </div>
  );
}

function ScopeTab({ heads }) {
  const [headId, setHeadId] = useState(heads[0]?.user_id);
  const [view, setView] = useState('chart');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!headId) return;
    let cancelled = false;
    setLoading(true);
    getScope(headId)
      .then((d) => !cancelled && setData(d))
      .catch(() => toastError('Failed to load scope'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [headId]);

  if (!heads.length) return <Empty description="No BM / State Heads found in sales_teams" />;

  return (
    <>
      <Select
        showSearch
        style={{ width: '100%', maxWidth: 360, marginBottom: 12 }}
        value={headId}
        onChange={setHeadId}
        options={heads.map((h) => ({ label: `${h.name}${h.designation ? ` · ${h.designation}` : ''}`, value: h.user_id }))}
        filterOption={(input, option) => (option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
      />
      <Spin spinning={loading}>
        {data && (
          <>
            <Note
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message={`${data.person.name} · ${data.person.position}`}
              description={`${fmt(data.scope.mapped)} people below · ${fmt(data.scope.eligible)} eligible · ${fmt(data.scope.dealers)} dealers. Scope = the person plus everyone below them, at any depth. Not-eligible people (dashed) are left out.`}
            />
            {data.tree.length ? (
              <>
                <div style={{ marginBottom: 12 }}>
                  <Segmented
                    size="small"
                    value={view}
                    onChange={setView}
                    options={[
                      { label: 'Org chart', value: 'chart' },
                      { label: 'List', value: 'list' }
                    ]}
                  />
                  <Text type="secondary" style={{ marginInlineStart: 12, fontSize: FS.xs }}>
                    Each box reports to the box above it.
                  </Text>
                </div>
                {view === 'chart' ? <OrgChart person={data.person} tree={data.tree} /> : <OrgList person={data.person} tree={data.tree} />}
              </>
            ) : (
              <Empty description="Nobody is mapped below this person" />
            )}
          </>
        )}
      </Spin>
    </>
  );
}

export default function GcrsQuarterSetup() {
  const [loading, setLoading] = useState(true);
  const [setup, setSetup] = useState(null);
  const [heads, setHeads] = useState([]);
  const [tab, setTab] = useState('participants');
  const [filter, setFilter] = useState('all');
  const [issue, setIssue] = useState(null);
  const tableRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, h] = await Promise.all([getQuarterSetup(), getHeads()]);
      setSetup(s);
      setHeads(h);
    } catch {
      toastError('Failed to load quarter setup');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !setup)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  if (!setup) return <Empty description="No data" />;

  const { summary: s, participants } = setup;

  // a problem chip or the "Data problems" card: show those people in the table
  const showIssues = (code) => {
    setTab('participants');
    setFilter(code ? 'all' : 'issues');
    setIssue(code);
    requestAnimationFrame(() => tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <div className="gcrs-dash d-flex flex-column gap-4">
      {/* ---- heading ---- */}
      <div className="d-flex align-items-center flex-wrap gap-3 justify-content-between">
        <div>
          <Eyebrow>Quarter {setup.quarter.name} · read-only</Eyebrow>
          <h4 className="mb-0 mt-1 d-flex align-items-center gap-2" style={{ fontSize: FS.xxl, fontWeight: FW.bold, color: G.ink }}>
            People & scope
            <InfoTip
              text={`Built from the sales team mapping and HR records, so it cannot be edited here. Fix problems there, then press Refresh. Anyone who joined after ${setup.cutoff} is not eligible. The cut-off date and job titles are set in Settings.`}
              style={{ fontSize: FS.xl }}
            />
          </h4>
        </div>
        <button type="button" className="btn btn-outline-secondary gcrs-btn-icon" onClick={load} disabled={loading}>
          <i className={`ph ph-arrows-clockwise ${loading ? 'gcrs-spin' : ''}`} aria-hidden="true" />
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* ---- four number cards ---- */}
      <div className="row g-3">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-users-three"
            tone="info"
            value={fmt(s.total)}
            label="People in quarter"
            sub={`${fmt(s.by_position.bm)} BM · ${fmt(s.by_position.tsm)} TSM · ${fmt(s.by_position.se)} SE`}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-medal"
            tone="done"
            value={fmt(s.eligible)}
            of={fmt(s.total)}
            label="Eligible"
            sub="Real, active, joined in time"
            onClick={() => {
              setIssue(null);
              setFilter('eligible');
              setTab('participants');
              requestAnimationFrame(() => tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
            }}
            active={filter === 'eligible' && !issue}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-warning-circle"
            tone={s.with_issues ? 'todo' : 'done'}
            value={fmt(s.with_issues)}
            label="Data problems"
            sub={s.with_issues ? 'Fix in HR or the team mapping' : 'Nothing to fix'}
            onClick={s.with_issues ? () => showIssues(null) : undefined}
            active={filter === 'issues' && !issue}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-calendar-blank"
            tone="idle"
            value={fmtDate(setup.cutoff)}
            label="Cut-off date"
            sub="Joined later = not eligible"
          />
        </div>
      </div>

      {/* ---- the problems by type: each chip filters the table ---- */}
      <div className="card mb-0">
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
          <h5 className="d-flex align-items-center gap-1">
            Data problems by type
            <InfoTip text="Press a type to see those people in the table below." />
          </h5>
          {issue && (
            <button
              type="button"
              className="gcrs-link border-0 bg-transparent p-0"
              style={{ fontSize: FS.sm }}
              onClick={() => setIssue(null)}
            >
              Clear filter
            </button>
          )}
        </div>
        <div className="card-body gcrs-issue-chips">
          {ISSUES.map((it) => {
            const n = s.issue_counts[it.code] || 0;
            return (
              <button
                key={it.code}
                type="button"
                disabled={!n}
                aria-pressed={issue === it.code}
                className={`gcrs-issue-chip ${n ? '' : 'is-zero'} ${issue === it.code ? 'is-on' : ''}`}
                onClick={() => showIssues(issue === it.code ? null : it.code)}
              >
                <i className={`ph ${it.icon}`} aria-hidden="true" />
                <span className="gcrs-issue-chip__label">{it.label}</span>
                <b>{fmt(n)}</b>
              </button>
            );
          })}
        </div>
      </div>

      {!s.probation_status_available && (
        <Note
          type="warning"
          message="Probation / permanent status not available"
          description="employees_details has no field for it. HR needs to add a column or upload it."
        />
      )}

      {/* ---- the people ---- */}
      <div className="card mb-0" ref={tableRef} style={{ scrollMarginTop: 90 }}>
        <div className="card-body pt-2">
          <Tabs
            activeKey={tab}
            onChange={setTab}
            className="gcrs-tabs"
            items={[
              {
                key: 'participants',
                label: (
                  <span className="d-inline-flex align-items-center gap-2">
                    <i className="ph ph-list-bullets" /> All people
                  </span>
                ),
                children: (
                  <ParticipantsTab participants={participants} filter={filter} setFilter={setFilter} issue={issue} setIssue={setIssue} />
                )
              },
              {
                key: 'scope',
                label: (
                  <span className="d-inline-flex align-items-center gap-2">
                    <i className="ph ph-tree-structure" /> Who sits under whom
                  </span>
                ),
                children: <ScopeTab heads={heads} />
              }
            ]}
          />
        </div>
      </div>
    </div>
  );
}
