import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Empty, Select, Spin, Tooltip } from 'antd';
import dayjs from 'dayjs';

import { errorMessages, getPersonStatement } from '../../service/gcrs/gcrsService';
import { toastError } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import { dataLink, kpiLink } from './gcrsGuide';
import { Card, FS, FW, G, InfoTip, KPI_COLORS, Meter, Pill } from './gcrsUi';

// Built from the same pieces as the Overview: the theme's card / card-header / table / btn classes,
// the shared Pill and Meter, and the gcrs-* classes in assets/scss/themes/pages/_gcrs.scss.
// Tones: done = full marks / qualifies, info = partly earned, todo = something to fix, idle = not yet.

const inr = (v) => `₹${(Number(v) || 0).toLocaleString('en-IN')}`;
const initials = (name = '') =>
  name
    .split(' ')
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

// the Data screen tab that fixes a KPI with typed-in numbers; the other KPIs are fixed on their own KPI screen
const fixLink = (code) => {
  const typed = { expense_discipline: 'salary', market_execution: 'market_execution_score', clean_conduct: 'red_line_case' };
  return typed[code] ? dataLink(typed[code]) : kpiLink(code);
};

const kpiState = (k) =>
  k.score === null
    ? { tone: 'todo', label: 'Waiting for data' }
    : k.score === k.max
      ? { tone: 'done', label: 'Full marks' }
      : { tone: 'info', label: 'Partly earned' };

function monthState(m) {
  if (!m) return null;
  if (m.source !== 'snapshot') return <Pill tone="todo">Open · live numbers</Pill>;
  return m.status === 'approved' ? <Pill tone="done">Approved</Pill> : <Pill tone="info">Closed</Pill>;
}

// one KPI icon each, the same as on the Overview
const KPI_ICON = {
  sales_target: 'ph-target',
  nbd_quality: 'ph-storefront',
  product_focus: 'ph-package',
  expense_discipline: 'ph-wallet',
  market_execution: 'ph-chart-line-up',
  overdue_support: 'ph-clock-countdown',
  clean_conduct: 'ph-shield-check'
};

// One person's statement: the score, the pass mark, the payout and, line by line, how every mark was worked out.
export default function GcrsStatement({ userId, people, onPick, onBack }) {
  const { month, setMonth } = useGcrs();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getPersonStatement(userId));
    } catch (err) {
      setData(null);
      toastError(errorMessages(err)[0]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const person = data?.person;
  const mon = data?.months.find((m) => m.month === month) || null;
  const row = mon?.row || null;
  const minScore = data?.quarter?.min_score ?? 65;
  const pending = useMemo(() => (row ? row.kpis.filter((k) => k.score === null).reduce((a, k) => a + k.max, 0) : 0), [row]);

  if (loading && !data)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  if (!data || !person) {
    return (
      <div className="card mb-0">
        <div className="card-body">
          <Empty description="You are not a participant in this quarter, so there is no statement for you." />
        </div>
      </div>
    );
  }

  const eligible = person.eligible && row && row.status !== 'not_eligible';
  const total = row ? row.total : 0;
  const kpiCount = row ? row.kpis.length : 7;
  const complete = !!row && row.missing.length === 0;
  const passed = total >= minScore;
  const share = mon?.month_share_pct ?? 0;

  // ---- person header ----
  const header = (
    <div className="card mb-0">
      <div className="card-body d-flex flex-wrap align-items-center gap-3">
        {onBack && (
          <button type="button" onClick={onBack} className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1">
            <i className="ph ph-arrow-left" aria-hidden="true" /> Team
          </button>
        )}
        <span className="gcrs-avatar">{initials(person.name)}</span>
        <div style={{ minWidth: 0, flex: '1 1 240px' }}>
          <div className="d-flex align-items-center flex-wrap gap-2">
            <span style={{ fontSize: FS.lg, fontWeight: FW.bold, color: G.ink }}>{person.name}</span>
            {monthState(mon)}
          </div>
          <div style={{ fontSize: FS.sm, color: G.muted, marginTop: 2 }}>
            {person.position}
            {person.reports_to ? ` · reports to ${person.reports_to}` : ''} · {person.dealers} dealers
          </div>
        </div>
        {people && (
          <Select
            showSearch={{ optionFilterProp: 'label' }}
            aria-label="Choose a person"
            style={{ width: 300, maxWidth: '100%' }}
            value={userId || undefined}
            onChange={onPick}
            options={people}
            suffixIcon={<i className="ph ph-users" />}
            placeholder="Choose a person"
          />
        )}
      </div>
    </div>
  );

  if (!eligible) {
    return (
      <div className="gcrs-dash d-flex flex-column gap-4">
        {header}
        <div className="gcrs-notice">
          <i className="ph ph-warning-circle" aria-hidden="true" />
          <div style={{ flex: '1 1 320px' }}>
            <b>{person.name} cannot earn a reward this quarter.</b>{' '}
            {person.issues?.length
              ? person.issues.map((i) => i.detail).join(' · ')
              : 'They joined after the cut-off date or hold a placeholder position.'}
          </div>
        </div>
      </div>
    );
  }

  const scoreTone = passed ? 'done' : 'todo';
  const payoutReady = row.payout !== null;

  return (
    <div className="gcrs-dash d-flex flex-column gap-4">
      {header}

      {/* ---- 1. the quarter: one tab per month (press to switch) ---- */}
      <div className="gcrs-qtabs" role="tablist" aria-label="Months of the quarter">
        {data.months.map((m) => {
          const r = m.row;
          const ok = r && r.status !== 'not_eligible';
          const fin = ok && r.missing.length === 0;
          const on = m.month === month;
          const tone = !ok ? 'idle' : fin ? (r.total >= minScore ? 'done' : 'todo') : 'todo';
          return (
            <button
              key={m.month}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setMonth(m.month)}
              className={`gcrs-qtab ${on ? 'is-on' : ''}`}
            >
              <span className="gcrs-qtab__name">
                {m.label}
                {m.source === 'snapshot' && <i className="ph ph-lock-simple" title={`Closed ${dayjs(m.closed_at).format('DD MMM')}`} />}
              </span>
              <span className="gcrs-qtab__value">{ok ? r.total : '—'}</span>
              <span className={`gcrs-qtab__state gcrs-text-${tone}`}>
                {!ok ? 'Not eligible' : fin ? (r.total >= minScore ? 'Qualifies' : 'Below pass mark') : `${r.missing.length} KPIs waiting`}
              </span>
            </button>
          );
        })}
        <div className="gcrs-qtab gcrs-qtab--end">
          <span className="gcrs-qtab__name">
            Quarter end
            <InfoTip
              text={`Each month counts ${share}% of the quarter payout; quarter end adds ${data.quarter.quarter_end_share_pct}%, paid after the quarter.`}
            />
          </span>
          <span className="gcrs-qtab__value">—</span>
          <span className="gcrs-qtab__state">{data.quarter.quarter_end_share_pct}% share</span>
        </div>
      </div>

      {/* ---- 2. the month in one card: score, pass mark, payout, and where the marks came from ---- */}
      <div className="card mb-0">
        <div className="gcrs-sum">
          <div className="gcrs-sum__cell">
            <div className="gcrs-sum__label">{complete ? 'Final score' : 'Score so far'}</div>
            <div className="d-flex align-items-center gap-3">
              <div className={`gcrs-ring gcrs-ring--sm gcrs-ring--${scoreTone}`} style={{ '--pct': Math.min(100, total) }}>
                <span>{Math.round(Math.min(100, total))}%</span>
              </div>
              <div className="gcrs-sum__value">
                {total}
                <small> / 100</small>
              </div>
            </div>
            <div className="gcrs-sum__note">
              {complete
                ? `All ${kpiCount} KPIs counted`
                : `${kpiCount - row.missing.length} of ${kpiCount} KPIs · ${pending} marks waiting`}
            </div>
          </div>

          <div className="gcrs-sum__cell">
            <div className="gcrs-sum__label">
              Pass mark {minScore}
              <InfoTip text="The dark line on the bar is the pass mark." />
            </div>
            <div className={`gcrs-sum__value gcrs-text-${scoreTone}`}>
              {passed ? 'Above pass mark' : `${Math.round((minScore - total) * 100) / 100} short`}
            </div>
            <Meter pct={total} mark={minScore} tone={scoreTone} />
            <div className="gcrs-sum__note">
              {passed ? 'Qualifies' : complete ? 'Under the pass mark' : `Up to ${pending} more marks can come in`}
            </div>
          </div>

          <div className="gcrs-sum__cell">
            <div className="gcrs-sum__label">
              {mon.label} payout
              <InfoTip
                text={
                  payoutReady
                    ? `${inr(row.monthly_max)} × ${total} ÷ 100`
                    : complete
                      ? passed
                        ? 'Counted when the month is closed.'
                        : `Below ${minScore}, so there is no payout.`
                      : `Worked out once all ${kpiCount} KPIs have marks. Waiting on ${row.missing.join(' and ')}.`
                }
              />
            </div>
            <div className="gcrs-sum__value">
              {payoutReady ? inr(row.payout) : complete ? (passed ? 'Not worked out' : inr(0)) : 'Not ready'}
            </div>
            <div>
              {payoutReady ? (
                <Pill tone="done">Ready</Pill>
              ) : complete && !passed ? (
                <Pill tone="idle">No payout</Pill>
              ) : (
                <Pill tone="todo">{row.missing.length} KPIs waiting</Pill>
              )}
            </div>
          </div>

          <div className="gcrs-sum__cell">
            <div className="gcrs-sum__label">
              Monthly maximum
              <InfoTip text={`${person.position} maximum × month share ${share}% × total ÷ 100. Below ${minScore} the payout is 0.`} />
            </div>
            <div className="gcrs-sum__value">{inr(row.monthly_max)}</div>
            <div className="gcrs-sum__note">× {share}% month share × total ÷ 100</div>
          </div>
        </div>

        <div className="gcrs-sum__bar">
          <div className="gcrs-sum__label mb-2">
            Where the marks came from
            <InfoTip text="Each block is marks earned, in the KPI's colour from the table below. The grey space is marks lost or still waiting for data. Full width = 100 marks." />
          </div>
          <div className="gcrs-stack" role="img" aria-label={`${total} of 100 marks`}>
            {row.kpis.map((k, i) =>
              k.score ? (
                <Tooltip key={k.code} title={`${k.name}: ${k.score} of ${k.max}`}>
                  <span style={{ width: `${k.score}%`, background: KPI_COLORS[i] }}>{k.score >= 5 ? k.score : ''}</span>
                </Tooltip>
              ) : null
            )}
          </div>
        </div>
      </div>

      {/* ---- 3. the KPIs, one row each ---- */}
      <Card title={`The ${kpiCount} KPIs`} sub="What was counted for each KPI, in plain words. Press a row to open the KPI." body={false}>
        <div className="table-responsive">
          <table className="table table-hover gcrs-kpi-table gcrs-clean-table">
            <thead>
              <tr>
                <th style={{ width: 260 }}>KPI</th>
                <th>How it was worked out</th>
                <th style={{ width: 210 }}>Marks</th>
                <th style={{ width: 130 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {row.kpis.map((k, i) => {
                const s = kpiState(k);
                const none = k.score === null;
                return (
                  <tr key={k.code} className="gcrs-row-link" onClick={() => navigate(none ? fixLink(k.code) : kpiLink(k.code))}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <span className="gcrs-kpi-icon" style={{ '--kpi': KPI_COLORS[i % KPI_COLORS.length] }}>
                          <i className={`ph ${KPI_ICON[k.code] || 'ph-chart-bar'}`} aria-hidden="true" />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div className="gcrs-kpi-name" style={{ marginBottom: 3 }}>
                            {k.name}
                          </div>
                          <Pill tone={s.tone}>{s.label}</Pill>
                        </div>
                      </div>
                    </td>
                    <td style={{ color: G.body, fontSize: FS.sm, lineHeight: 1.5, whiteSpace: 'normal' }}>{k.detail}</td>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <div style={{ flex: 1 }}>
                          <Meter pct={none ? 0 : (k.score / k.max) * 100} tone={s.tone} />
                        </div>
                        <span style={{ whiteSpace: 'nowrap', minWidth: 62, textAlign: 'right', fontWeight: FW.bold, color: G.ink }}>
                          {none ? '—' : k.score}
                          <span style={{ fontWeight: FW.normal, color: G.muted, fontSize: FS.sm }}> / {k.max}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <Link
                        to={none ? fixLink(k.code) : kpiLink(k.code)}
                        className={`btn btn-sm gcrs-fix-btn ${none ? '' : 'gcrs-fix-btn--ghost'}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {none ? 'Fix this' : 'Open KPI'}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
