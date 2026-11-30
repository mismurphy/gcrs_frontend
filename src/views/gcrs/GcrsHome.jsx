import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spin } from 'antd';

import { useGcrs } from './GcrsContext';
import { KPI_GUIDE, KPI_ORDER, PATHS, dataLink, kpiLink } from './gcrsGuide';
import { errorMessages, getMonthOverview, getScoreSheet } from '../../service/gcrs/gcrsService';
import { toastError } from '../../utils/alerts';
import { Eyebrow, FS, FW, G, InfoTip, KPI_COLORS, Meter, Note, Pill, StatCard } from './gcrsUi';

// The Overview is built from the theme's own pieces (card, card-header, table, btn, primary-btn) plus
// the gcrs-* classes in assets/scss/themes/pages/_gcrs.scss. Status colours mean one thing each:
// done = green, todo (action needed) = orange, info = blue, idle (not reached yet) = grey.
// Everything that looks like a card or a row can be clicked; the one next action is the orange button.

const fmt = (v) => (Number(v) || 0).toLocaleString('en-IN');
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;

// The link that fixes a KPI with a gap: typed-in KPIs go to the Data screen, the rest to their KPI board.
const FIX = {
  sales_target: { text: 'Add targets', to: kpiLink('sales_target') },
  nbd_quality: { text: 'Check NBD data', to: kpiLink('nbd_quality') },
  product_focus: { text: 'Add targets', to: kpiLink('product_focus') },
  expense_discipline: { text: 'Enter salary', to: dataLink('salary') },
  market_execution: { text: 'Enter ratings', to: dataLink('market_execution_score') },
  overdue_support: { text: 'Check overdue', to: kpiLink('overdue_support') },
  clean_conduct: { text: 'Add cases', to: dataLink('red_line_case') }
};

// one icon per KPI, used in the coverage table
const KPI_ICON = {
  sales_target: 'ph-target',
  nbd_quality: 'ph-storefront',
  product_focus: 'ph-package',
  expense_discipline: 'ph-wallet',
  market_execution: 'ph-chart-line-up',
  overdue_support: 'ph-clock-countdown',
  clean_conduct: 'ph-shield-check'
};

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'todo', label: 'Needs data' },
  { key: 'done', label: 'Complete' }
];

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

// one step tab: number, title and a one-line summary; pressing it opens the step's panel below
function StepTab({ n, step, selected, current, onSelect }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={`gcrs-steptab ${selected ? 'is-sel' : ''} ${current ? 'is-now' : ''}`}
      onClick={onSelect}
    >
      <span className={`gcrs-step-no gcrs-step-no--${step.status}`}>{step.status === 'done' ? <i className="ph ph-check" /> : n}</span>
      <span style={{ minWidth: 0 }}>
        <span className="gcrs-steptab__title">{step.title}</span>
        <span className={`gcrs-steptab__sum gcrs-text-${step.status === 'todo' ? 'todo' : step.status === 'done' ? 'done' : 'idle'}`}>
          {step.summary}
        </span>
      </span>
    </button>
  );
}

export default function GcrsHome() {
  const { overview, month, months } = useGcrs();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [picked, setPicked] = useState(null); // the step tab the user opened (null = the current step)
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setSheet(null);
    setPicked(null);
    getMonthOverview(month)
      .then((d) => !cancelled && setData(d))
      .catch((err) => toastError(errorMessages(err)[0]));
    // the best scores need the all-sheets right; without it the card is simply left out
    getScoreSheet(month)
      .then((s) => !cancelled && setSheet(s))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [month]);

  const monthLabel = months.find((m) => m.value === month)?.label || month;
  const monthName = monthLabel.split(' ')[0];
  const rules = overview.rules;

  const view = useMemo(() => {
    if (!data) return null;
    const open = data.status === 'open';
    const kpiById = Object.fromEntries(data.kpis.map((k) => [k.code, k]));
    const ready = data.kpis.filter((k) => k.scored >= k.of).length;
    const typedGaps = data.inputs.filter((i) => i.entered < i.expected);
    const blockers = KPI_ORDER.map((c) => kpiById[c])
      .filter((k) => k && k.scored < k.of)
      .map((k) => ({ ...k, missing: k.of - k.scored }))
      .sort((a, b) => b.missing - a.missing)
      .slice(0, 4);
    const top = sheet?.view_all
      ? sheet.rows
          .filter((r) => r.status !== 'not_eligible')
          .sort((a, b) => b.total - a.total)
          .slice(0, 6)
      : [];
    return { open, ready, typedGaps, blockers, top, kpiById };
  }, [data, sheet]);

  if (!data || !view)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );

  const complete = data.sheets.qualified + data.sheets.not_qualified;
  const eligible = data.setup.eligible;
  const minScore = overview.quarter.min_score;
  const issues = data.setup.with_issues || 0;
  const unconfirmed = rules.unconfirmed.length;
  const kpiCount = data.kpis.length;
  const rulesBlock = data.status === 'open' && unconfirmed > 0;

  // ---- the four steps, each with one status and a one-line summary ----
  const dataDone = view.ready === kpiCount;
  const scoresDone = eligible > 0 && complete === eligible;
  const steps = [
    {
      title: 'People',
      status: 'done',
      label: 'Done',
      summary: issues ? `${plural(issues, 'data problem', 'data problems')}` : `${fmt(eligible)} can earn`,
      text: `${fmt(data.setup.people)} people loaded, ${fmt(eligible)} can earn a reward.`,
      detail: issues ? `${plural(issues, 'person has', 'people have')} data problems to fix in HR or the team mapping.` : null,
      cta: 'View people',
      to: PATHS.people
    },
    {
      title: 'Data',
      status: dataDone ? 'done' : view.open ? 'todo' : 'idle',
      label: dataDone ? 'Complete' : view.open ? 'Action needed' : 'Locked',
      summary: view.typedGaps.length
        ? `${plural(view.typedGaps.length, 'input', 'inputs')} missing`
        : `${view.ready} / ${kpiCount} KPIs ready`,
      text: view.typedGaps.length ? 'Still to enter this month:' : 'All typed-in numbers are entered.',
      items: view.typedGaps.map((i) => ({ label: i.label, value: `${fmt(i.entered)} / ${fmt(i.expected)}`, to: dataLink(i.key) })),
      cta: view.open ? 'Fill missing data' : 'View data',
      to: PATHS.data
    },
    {
      title: 'Check scores',
      status: scoresDone ? 'done' : complete > 0 ? 'todo' : 'idle',
      label: scoresDone ? 'Complete' : complete > 0 ? 'In progress' : 'Not started',
      summary: `${fmt(complete)} / ${fmt(eligible)} complete`,
      text: `A person is paid only when all ${kpiCount} KPIs have marks.`,
      cta: 'Open score sheet',
      to: PATHS.sheet
    },
    {
      title: 'Close and approve',
      status: data.status === 'approved' ? 'done' : data.status === 'closed' ? 'info' : rulesBlock || scoresDone ? 'todo' : 'idle',
      label:
        data.status === 'approved'
          ? 'Approved'
          : data.status === 'closed'
            ? 'Awaiting approval'
            : rulesBlock
              ? 'Blocked'
              : scoresDone
                ? 'Ready'
                : 'Not started',
      summary: rulesBlock
        ? `${plural(unconfirmed, 'rule', 'rules')} to confirm`
        : data.status === 'open'
          ? 'Not started'
          : data.status === 'closed'
            ? 'Awaiting approval'
            : 'Approved',
      text: 'Closing freezes the numbers. Approving makes them the payout list.',
      detail: rulesBlock ? `Confirm ${plural(unconfirmed, 'rule set', 'rule sets')} in Settings first.` : null,
      cta: rulesBlock ? 'Review rules' : 'Month run',
      to: rulesBlock ? PATHS.settings : PATHS.run
    }
  ];
  // the first step that is not done is the one to work on now
  const current = steps.findIndex((s) => s.status !== 'done');
  const stepNow = current === -1 ? steps.length : current + 1;
  const sel = picked ?? (current === -1 ? steps.length - 1 : current);
  const open = steps[sel];
  const next = current === -1 ? null : steps[current];

  const monthPill =
    data.status === 'approved' ? (
      <Pill tone="done">Approved</Pill>
    ) : data.status === 'closed' ? (
      <Pill tone="info">Closed</Pill>
    ) : (
      <Pill tone="todo">Open</Pill>
    );
  const headline =
    data.status === 'approved'
      ? `${monthName} is approved and final`
      : data.status === 'closed'
        ? `${monthName} is closed, waiting for approval`
        : `${monthName} is open · step ${stepNow} of 4`;

  // ---- KPI rows, with the filter tabs ----
  const kpiRows = KPI_ORDER.map((code, i) => ({ code, i, k: view.kpiById[code] })).filter((r) => r.k);
  const isFull = (k) => k.scored >= k.of;
  const counts = { all: kpiRows.length, todo: kpiRows.filter((r) => !isFull(r.k)).length, done: kpiRows.filter((r) => isFull(r.k)).length };
  const shown = kpiRows.filter((r) => filter === 'all' || (filter === 'done') === isFull(r.k));

  return (
    <div className="gcrs-dash d-flex flex-column gap-4">
      {/* ---- heading + the one next action ---- */}
      <div className="d-flex align-items-center flex-wrap gap-3 justify-content-between">
        <div>
          <Eyebrow>
            Quarter {overview.quarter.name} · pass mark {minScore} / 100
          </Eyebrow>
          <div className="d-flex align-items-center flex-wrap gap-2 mt-1">
            <h4 className="mb-0" style={{ fontSize: FS.xxl, fontWeight: FW.bold, color: G.ink }}>
              {headline}
            </h4>
            {monthPill}
          </div>
        </div>
        {next && next.status === 'todo' && (
          <Link to={next.to} className="btn primary-btn gcrs-next">
            <span className="gcrs-next__label">Next</span>
            {next.cta} <i className="ph ph-arrow-right" />
          </Link>
        )}
      </div>

      {/* ---- rules notice, one line (the header chip is hidden on this screen) ---- */}
      {unconfirmed > 0 && (
        <Note
          type="warning"
          title={`${plural(unconfirmed, 'rule set is', 'rule sets are')} not confirmed`}
          description={`Scores still show, but ${monthName} cannot be closed until each one is confirmed in Settings.`}
          action={
            <Link to={PATHS.settings} className="gcrs-link" style={{ fontSize: FS.sm }}>
              Review rules <i className="ph ph-arrow-right" />
            </Link>
          }
        />
      )}

      {/* ---- four number cards (each opens its screen) ---- */}
      <div className="row g-3">
        <div className="col-6 col-xl-3">
          <StatCard icon="ph-users-three" tone="info" value={fmt(data.setup.people)} label="People in quarter" to={PATHS.people} />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard icon="ph-medal" tone="done" value={fmt(eligible)} label="Can earn a reward" to={PATHS.people} />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-list-checks"
            tone={dataDone ? 'done' : 'todo'}
            value={view.ready}
            of={kpiCount}
            label="KPIs with full data"
            to={PATHS.kpis}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="ph-check-square-offset"
            tone={scoresDone ? 'done' : 'idle'}
            value={fmt(complete)}
            of={fmt(eligible)}
            label="Scores complete"
            to={PATHS.sheet}
          />
        </div>
      </div>

      {/* ---- the month's four steps: tabs + one panel ---- */}
      <div className="card mb-0">
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
          <h5 className="d-flex align-items-center gap-1">
            {monthName} close-out
            <InfoTip text="Four steps, in order. Press a step to see what it needs." />
          </h5>
          <span style={{ fontSize: FS.sm, color: G.muted }}>
            Step <b style={{ color: G.ink }}>{Math.min(stepNow, 4)}</b> of 4
          </span>
        </div>
        <div className="gcrs-steptabs" role="tablist">
          {steps.map((s, i) => (
            <StepTab key={s.title} n={i + 1} step={s} selected={i === sel} current={i === current} onSelect={() => setPicked(i)} />
          ))}
        </div>
        <div className="gcrs-steppanel" role="tabpanel">
          <div style={{ minWidth: 0, flex: '1 1 380px' }}>
            <div className="d-flex align-items-center gap-2 mb-1">
              <span style={{ fontSize: FS.lg, fontWeight: FW.bold, color: G.ink }}>{open.title}</span>
              <Pill tone={open.status}>{open.label}</Pill>
            </div>
            <div style={{ fontSize: FS.md, color: G.body }}>{open.text}</div>
            {open.detail && (
              <div className="gcrs-text-todo mt-1" style={{ fontSize: FS.sm, fontWeight: FW.bold }}>
                {open.detail}
              </div>
            )}
            {open.items?.length > 0 && (
              <div className="d-flex flex-wrap gap-2 mt-2">
                {open.items.map((it) => (
                  <Link key={it.label} to={it.to || open.to} className="gcrs-chip">
                    {it.label} <b>{it.value}</b>
                  </Link>
                ))}
              </div>
            )}
          </div>
          <Link to={open.to} className={`btn ${sel === current ? 'primary-btn' : 'btn-outline-secondary'} gcrs-steppanel__cta`}>
            {open.cta} <i className="ph ph-arrow-right" />
          </Link>
        </div>
      </div>

      {/* ---- KPI coverage ---- */}
      <div className="card mb-0">
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
          <h5 className="d-flex align-items-center gap-1">
            KPI data coverage
            <InfoTip
              text={`How many of the ${fmt(eligible)} people who can earn have marks for each KPI. Marks add up to 100; ${minScore} or more qualifies. Press a row to open the KPI.`}
            />
          </h5>
          <div className="d-flex align-items-center gap-3 flex-wrap">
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
            <Link to={`${PATHS.home}/how-it-works`} className="gcrs-link" style={{ fontSize: FS.sm }}>
              How scoring works <i className="ph ph-arrow-right" />
            </Link>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-hover gcrs-kpi-table gcrs-clean-table gcrs-fixed-table">
            <colgroup>
              <col style={{ width: '28%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '31%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '17%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>KPI</th>
                <th>Weight</th>
                <th>Coverage</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: G.muted, padding: 24 }}>
                    Nothing here
                  </td>
                </tr>
              )}
              {shown.map(({ code, i, k }) => {
                const pct = pctOf(k.scored, k.of);
                const full = isFull(k);
                const tone = full ? 'done' : 'todo';
                return (
                  <tr key={code} className="gcrs-row-link" onClick={() => navigate(kpiLink(code))}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <span className="gcrs-kpi-icon" style={{ '--kpi': KPI_COLORS[i % KPI_COLORS.length] }}>
                          <i className={`ph ${KPI_ICON[code]}`} aria-hidden="true" />
                        </span>
                        <span className="gcrs-kpi-name text-truncate">{KPI_GUIDE[code].label}</span>
                        <span onClick={(e) => e.stopPropagation()} role="presentation">
                          <InfoTip text={KPI_GUIDE[code].measures} />
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="gcrs-weight">{k.max}</span>
                      <span style={{ fontSize: FS.sm, color: G.muted }}> marks</span>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <div style={{ flex: 1 }}>
                          <Meter pct={pct} tone={tone} />
                        </div>
                        <span style={{ fontSize: FS.sm, whiteSpace: 'nowrap', minWidth: 90, textAlign: 'right' }}>
                          <b style={{ color: G.ink, fontWeight: FW.bold }}>{k.scored}</b>
                          <span style={{ color: G.muted }}>
                            {' '}
                            / {k.of} · {pct}%
                          </span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <Pill tone={tone}>{full ? 'Complete' : k.scored === 0 ? 'No data' : 'Partial'}</Pill>
                    </td>
                    <td>
                      <Link
                        to={full ? kpiLink(code) : FIX[code].to}
                        className={`btn btn-sm gcrs-fix-btn ${full ? 'gcrs-fix-btn--ghost' : ''}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {full ? 'View' : FIX[code].text}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ---- blockers and best scores ---- */}
      <div className="row g-4">
        <div className={view.top.length ? 'col-12 col-xl-5' : 'col-12'}>
          <div className="card mb-0 h-100">
            <div className="card-header">
              <h5 className="d-flex align-items-center gap-1">
                What blocks payout
                <InfoTip text="Eligible people still missing marks, by KPI. Press a row to fix it." />
              </h5>
            </div>
            <div className="card-body gcrs-list">
              {view.blockers.length === 0 && (
                <div className="d-flex align-items-center gap-2">
                  <Pill tone="done">Clear</Pill>
                  <span style={{ color: G.body }}>Every KPI has marks for everyone.</span>
                </div>
              )}
              {view.blockers.map((b) => (
                <Link key={b.code} to={FIX[b.code].to} className="gcrs-list-row">
                  <span className="gcrs-count">
                    <b>{b.missing}</b>
                    <small>{b.missing === 1 ? 'person' : 'people'}</small>
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: FW.bold, color: G.ink }}>{KPI_GUIDE[b.code].label}</div>
                    <div style={{ fontSize: FS.sm, color: G.muted }}>
                      {b.missing === b.of ? 'Everyone eligible is missing it' : `${b.missing} of ${b.of} eligible people`}
                    </div>
                  </div>
                  <span className="gcrs-link" style={{ fontSize: FS.sm }}>
                    {FIX[b.code].text} <i className="ph ph-arrow-right" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {view.top.length > 0 && (
          <div className="col-12 col-xl-7">
            <div className="card mb-0 h-100">
              <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
                <h5 className="d-flex align-items-center gap-1">
                  Top scores so far
                  <InfoTip text="Provisional, from the marks counted today. Press a row to open the person." />
                </h5>
                <div className="d-flex align-items-center gap-3">
                  <span style={{ fontSize: FS.xs, color: G.muted }} className="d-inline-flex align-items-center gap-1">
                    <span style={{ width: 2, height: 12, background: G.ink, display: 'inline-block' }} /> pass mark {minScore}
                  </span>
                  <Link to={PATHS.sheet} className="gcrs-link" style={{ fontSize: FS.sm }}>
                    All scores <i className="ph ph-arrow-right" />
                  </Link>
                </div>
              </div>
              <div className="table-responsive">
                <table className="table table-hover gcrs-kpi-table gcrs-clean-table">
                  <thead>
                    <tr>
                      <th style={{ width: 60 }}>Rank</th>
                      <th>Name</th>
                      <th style={{ width: '38%' }}>Score</th>
                      <th style={{ width: 90 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {view.top.map((r, i) => {
                      const pass = r.total >= minScore;
                      return (
                        <tr key={r.user_id} className="gcrs-row-link" onClick={() => navigate(`${PATHS.sheet}?person=${r.user_id}`)}>
                          <td>
                            <span className={`gcrs-rank ${i < 3 ? `gcrs-rank--${i + 1}` : ''}`}>{i + 1}</span>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                              <span className="gcrs-avatar gcrs-avatar--sm">{initials(r.name)}</span>
                              <div style={{ minWidth: 0 }}>
                                <div className="text-truncate" style={{ fontWeight: FW.bold, color: G.ink }}>
                                  {r.name}
                                </div>
                                <div className="text-truncate" style={{ fontSize: FS.xs, color: G.muted }}>
                                  {r.position}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <Meter pct={r.total} mark={minScore} tone={pass ? 'done' : 'todo'} />
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className={pass ? 'gcrs-text-done' : 'gcrs-text-todo'} style={{ fontWeight: FW.bold, fontSize: FS.lg }}>
                              {Number(r.total).toFixed(1)}
                            </span>
                            <span style={{ color: G.muted, fontSize: FS.xs }}> /100</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
