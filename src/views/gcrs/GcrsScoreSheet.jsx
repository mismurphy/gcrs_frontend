import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Empty, Input, Select, Spin, Tooltip } from 'antd';
import dayjs from 'dayjs';

import { errorMessages, getScoreSheet } from '../../service/gcrs/gcrsService';
import { toastError } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import GcrsStatement from './GcrsStatement';
import { PATHS } from './gcrsGuide';
import { Eyebrow, FS, FW, G, InfoTip, Meter, Note, Pill, StatCard } from './gcrsUi';

const inr = (v) => `₹${(Number(v) || 0).toLocaleString('en-IN')}`;

const PILL = {
  incomplete: ['Needs data', 'todo'],
  qualified: ['Qualifies', 'done'],
  not_qualified: ['Below pass mark', 'todo'],
  not_eligible: ['Not eligible', 'idle']
};
const ROLES = [
  { label: 'All', value: 'all' },
  { label: 'BM', value: 'BM / State Head' },
  { label: 'TSM', value: 'TSM / ASM' },
  { label: 'SE', value: 'SE' }
];
const SHORT = {
  sales_target: 'Sales',
  nbd_quality: 'NBD',
  product_focus: 'Product',
  expense_discipline: 'Expense',
  market_execution: 'Market',
  overdue_support: 'Overdue',
  clean_conduct: 'Conduct'
};
const GRID = 'minmax(0,2.4fr) repeat(7,minmax(0,0.62fr)) 104px 150px 96px';

const initials = (name = '') =>
  String(name)
    .split(/\s+/)
    .filter((w) => /[a-z]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

// Score sheet: the team in one table (press a row, then open the statement), or one person's statement.
export default function GcrsScoreSheet() {
  const { month, months } = useGcrs();
  const [params, setParams] = useSearchParams();
  const person = params.get('person') || '';
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('all');
  const [role, setRole] = useState('all');
  const [missingKpi, setMissingKpi] = useState('any');
  const [search, setSearch] = useState('');
  const [desc, setDesc] = useState(true);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState('');
  const [live, setLive] = useState(false); // someone with the all-sheets right can compare a closed month with the live numbers

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getScoreSheet(month, live));
    } catch (err) {
      toastError(errorMessages(err)[0]);
    } finally {
      setLoading(false);
    }
  }, [month, live]);

  useEffect(() => {
    if (month) load();
  }, [load, month]);

  const openPerson = (id) => setParams(id ? { person: id } : {});
  const kpiList = useMemo(() => data?.rows[0]?.kpis || [], [data]);

  const counts = useMemo(() => {
    const c = { all: 0, qualified: 0, not_qualified: 0, incomplete: 0, not_eligible: 0 };
    (data?.rows || []).forEach((r) => {
      c.all += 1;
      c[r.status] += 1;
    });
    return c;
  }, [data]);

  const list = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const ki = kpiList.findIndex((k) => k.code === missingKpi);
    return data.rows
      .filter(
        (r) =>
          (status === 'all' || r.status === status) &&
          (role === 'all' || r.position === role) &&
          (missingKpi === 'any' || (r.status !== 'not_eligible' && ki >= 0 && r.kpis[ki].score === null)) &&
          (!q ||
            String(r.name || '')
              .toLowerCase()
              .includes(q))
      )
      .sort((a, b) => (desc ? b.total - a.total : a.total - b.total));
  }, [data, status, role, missingKpi, search, kpiList, desc]);

  const people = useMemo(
    () =>
      data?.view_all
        ? data.rows
            .filter((r) => r.status !== 'not_eligible')
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((r) => ({ value: r.user_id, label: `${r.name} (${r.position})` }))
        : null,
    [data]
  );

  if (loading && !data)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  if (!data)
    return (
      <div style={{ padding: 32 }}>
        <Empty description="No data" />
      </div>
    );

  // your own statement, or the one picked from the team table
  if (!data.view_all || person) {
    return (
      <GcrsStatement
        userId={data.view_all ? person : undefined}
        people={people}
        onPick={openPerson}
        onBack={data.view_all ? () => openPerson('') : null}
      />
    );
  }

  const shown = all ? list : list.slice(0, 12);
  const unconfirmed = data.confirmations.filter((c) => !c.confirmed).map((c) => c.name);
  const monthLabel = months.find((m) => m.value === month)?.label || data.month_code;
  const minScore = data.quarter.min_score;
  const pickStatus = (key) => {
    setStatus(status === key && key !== 'all' ? 'all' : key);
    setAll(false);
  };

  const sourcePill =
    data.source === 'snapshot' ? (
      <Pill tone={data.run.status === 'approved' ? 'done' : 'info'}>
        {data.run.status === 'approved'
          ? `Approved by ${data.run.approved_by} · ${dayjs(data.run.approved_at).format('DD MMM YYYY')}`
          : `Closed by ${data.run.closed_by} · ${dayjs(data.run.closed_at).format('DD MMM YYYY')}`}
      </Pill>
    ) : (
      <Pill tone="todo">Open · live numbers</Pill>
    );

  return (
    <div className="gcrs-dash d-flex flex-column gap-4">
      {/* ---- heading ---- */}
      <div className="d-flex align-items-center flex-wrap gap-3 justify-content-between">
        <div>
          <Eyebrow>
            Pass mark {minScore} / 100 · this month pays {data.month_share_pct}% of the quarter
          </Eyebrow>
          <div className="d-flex align-items-center flex-wrap gap-2 mt-1">
            <h4 className="mb-0 d-flex align-items-center gap-2" style={{ fontSize: FS.xxl, fontWeight: FW.bold, color: G.ink }}>
              Team scores · {monthLabel}
              <InfoTip
                text="Every person in one table. Press a row to see what is missing, then open their statement. A person is paid only when all seven KPIs have a mark; a missing one is never counted as 0."
                style={{ fontSize: FS.xl }}
              />
            </h4>
            {sourcePill}
          </div>
        </div>
        <div className="d-flex align-items-center gap-3 flex-wrap">
          {(data.source === 'snapshot' || live) && (
            <div className="gcrs-filter" role="tablist" aria-label="Which numbers">
              <button type="button" role="tab" aria-selected={!live} className={!live ? 'on' : ''} onClick={() => setLive(false)}>
                Closed sheet
              </button>
              <button type="button" role="tab" aria-selected={live} className={live ? 'on' : ''} onClick={() => setLive(true)}>
                Live numbers
              </button>
            </div>
          )}
          <div className="gcrs-payout">
            <span>Payout this month</span>
            <b>{inr(data.summary.total_payout)}</b>
          </div>
        </div>
      </div>

      {unconfirmed.length > 0 && (
        <Note
          type="warning"
          title={`${unconfirmed.length} rule sets not confirmed · marks and payouts are a preview`}
          description={`Not confirmed: ${unconfirmed.join(', ')}. Sign them off in Settings.`}
          action={
            <Link to={PATHS.settings} className="gcrs-link" style={{ fontSize: FS.sm }}>
              Review rules <i className="ph ph-arrow-right" />
            </Link>
          }
        />
      )}

      {/* ---- status cards: each one filters the table ---- */}
      <div className="row g-3">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-users-three"
            tone="info"
            value={counts.all}
            label="All people"
            onClick={() => pickStatus('all')}
            active={status === 'all'}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-hourglass-medium"
            tone={counts.incomplete ? 'todo' : 'done'}
            value={counts.incomplete}
            label="Need data"
            onClick={() => pickStatus('incomplete')}
            active={status === 'incomplete'}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-trophy"
            tone="done"
            value={counts.qualified}
            label="Qualify"
            onClick={() => pickStatus('qualified')}
            active={status === 'qualified'}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-trend-down"
            tone={counts.not_qualified ? 'bad' : 'idle'}
            value={counts.not_qualified}
            label="Below pass mark"
            onClick={() => pickStatus('not_qualified')}
            active={status === 'not_qualified'}
          />
        </div>
      </div>

      {/* ---- the team ---- */}
      <div className="card mb-0">
        <div className="card-body pb-0">
          <div className="gcrs-toolbar">
            <div className="gcrs-filter" role="tablist" aria-label="Position">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  role="tab"
                  aria-selected={role === r.value}
                  className={role === r.value ? 'on' : ''}
                  onClick={() => {
                    setRole(r.value);
                    setAll(false);
                  }}
                >
                  {r.label} <span>{data.rows.filter((x) => r.value === 'all' || x.position === r.value).length}</span>
                </button>
              ))}
            </div>
            <Select
              value={missingKpi}
              onChange={(v) => {
                setMissingKpi(v);
                setAll(false);
              }}
              style={{ width: 230 }}
              options={[
                { value: 'any', label: 'Missing: any KPI' },
                ...kpiList.map((k) => ({ value: k.code, label: `Missing: ${k.name}` }))
              ]}
            />
            <button type="button" className="btn btn-sm btn-outline-secondary gcrs-btn-icon" onClick={() => setDesc(!desc)}>
              <i className={`ph ${desc ? 'ph-sort-descending' : 'ph-sort-ascending'}`} aria-hidden="true" />
              {desc ? 'Highest first' : 'Lowest first'}
            </button>
            {status !== 'all' && (
              <button type="button" className="gcrs-active-filter" onClick={() => pickStatus('all')} title="Clear this filter">
                {PILL[status][0]} <i className="ph ph-x" aria-hidden="true" />
              </button>
            )}
            <Input
              allowClear
              className="gcrs-search"
              prefix={<i className="ph ph-magnifying-glass" style={{ color: G.idle }} />}
              placeholder="Search a name"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setAll(false);
              }}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div className="gcrs-sheet" style={{ minWidth: 1040 }}>
            <div className="gcrs-sheet__head" style={{ gridTemplateColumns: GRID }}>
              <div>Person</div>
              {kpiList.map((k) => (
                <Tooltip key={k.code} title={k.name}>
                  <div style={{ textAlign: 'center' }}>
                    {SHORT[k.code]}
                    <small> /{k.max}</small>
                  </div>
                </Tooltip>
              ))}
              <div>Total</div>
              <div>Status</div>
              <div style={{ textAlign: 'right' }}>Payout</div>
            </div>

            {shown.length === 0 && (
              <div style={{ padding: 32 }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nobody matches" />
              </div>
            )}

            {shown.map((r) => {
              const p = PILL[r.status];
              const isOpen = open === r.user_id;
              const na = r.status === 'not_eligible';
              const pass = r.total >= minScore;
              return (
                <div key={r.user_id} className={`gcrs-sheet__item ${isOpen ? 'is-open' : ''} ${na ? 'is-off' : ''}`}>
                  <button
                    type="button"
                    className="gcrs-sheet__row"
                    style={{ gridTemplateColumns: GRID }}
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? '' : r.user_id)}
                  >
                    <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                      <i className={`ph ph-caret-right gcrs-sheet__caret`} aria-hidden="true" />
                      <span className={`gcrs-avatar gcrs-avatar--sm ${na ? 'gcrs-avatar--off' : ''}`}>{initials(r.name)}</span>
                      <div style={{ minWidth: 0 }}>
                        <div className="text-truncate" style={{ fontWeight: FW.bold, color: G.ink }}>
                          {r.name}
                        </div>
                        <div style={{ fontSize: FS.xs, color: G.muted }}>{r.position}</div>
                      </div>
                    </div>
                    {r.kpis.map((k) => (
                      <div key={k.code} style={{ textAlign: 'center' }}>
                        {na ? null : k.score === null ? (
                          <span className="gcrs-score gcrs-score--missing" title={`${k.name}: no data yet`}>
                            —
                          </span>
                        ) : (
                          <span className={`gcrs-score ${k.score === k.max ? 'gcrs-score--full' : ''}`}>{k.score}</span>
                        )}
                      </div>
                    ))}
                    <div>
                      {na ? (
                        <span style={{ color: G.idle }}>—</span>
                      ) : (
                        <>
                          <div className={pass ? 'gcrs-text-done' : 'gcrs-text-todo'} style={{ fontWeight: FW.bold, fontSize: FS.lg }}>
                            {r.total}
                          </div>
                          <Meter pct={r.total} mark={minScore} tone={pass ? 'done' : 'todo'} />
                        </>
                      )}
                    </div>
                    <div>
                      <Pill tone={p[1]}>{p[0]}</Pill>
                    </div>
                    <div style={{ textAlign: 'right', fontWeight: FW.bold, color: r.payout ? G.ink : G.idle }}>
                      {r.payout === null ? '—' : inr(r.payout)}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="gcrs-sheet__more">
                      <div style={{ flex: '1 1 420px', minWidth: 0 }}>
                        {na ? (
                          <span style={{ color: G.body }}>
                            Cannot earn a reward this quarter (joined after the cut-off, or a placeholder).
                          </span>
                        ) : r.missing.length ? (
                          <div className="d-flex align-items-center flex-wrap gap-2">
                            <span style={{ color: G.body, fontWeight: FW.bold }}>Waiting on</span>
                            {r.missing.map((m) => (
                              <span key={m} className="gcrs-chip">
                                {m}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="gcrs-text-done" style={{ fontWeight: FW.bold }}>
                            <i className="ph ph-check-circle" /> All 7 KPIs have marks
                          </span>
                        )}
                      </div>
                      {!na && (
                        <button type="button" className="btn btn-sm primary-btn gcrs-btn-icon" onClick={() => openPerson(r.user_id)}>
                          Open statement <i className="ph ph-arrow-right" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="gcrs-sheet__foot">
          <span>
            Showing <b>{shown.length}</b> of <b>{list.length}</b>
          </span>
          {list.length > 12 && (
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setAll(!all)}>
              {all ? 'Show first 12' : `Show all ${list.length}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
