import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Spin } from 'antd';

import { getScoreSheet } from '../../service/gcrs/gcrsService';
import { useGcrs } from './GcrsContext';
import { KPI_GUIDE, KPI_ORDER, dataLink, kpiLink } from './gcrsGuide';
import GcrsSalesTarget from './GcrsSalesTarget';
import GcrsNbd from './GcrsNbd';
import GcrsNbdDealers from './GcrsNbdDealers';
import GcrsProductFocus from './GcrsProductFocus';
import GcrsOverdue from './GcrsOverdue';
import KpiView from './GcrsInputKpis';
import { Bar, btn, Choice, FS, FW, G, H1, Panel, searchBox } from './gcrsUi';

// the detailed screen behind each KPI (dealers behind a number, typed-in flags, and so on)
const PANELS = {
  sales_target: <GcrsSalesTarget />,
  nbd_quality: <GcrsNbd />,
  product_focus: <GcrsProductFocus />,
  expense_discipline: <KpiView kpiKey="expense" />,
  market_execution: <KpiView kpiKey="market" />,
  overdue_support: <GcrsOverdue />,
  clean_conduct: <KpiView kpiKey="conduct" />
};

// the link that fixes a gap in a KPI
const FIX = {
  sales_target: { text: 'Add targets', to: kpiLink('sales_target') },
  nbd_quality: { text: 'Check NBD data', to: kpiLink('nbd_quality') },
  product_focus: { text: 'Add product targets', to: kpiLink('product_focus') },
  expense_discipline: { text: 'Enter salary', to: dataLink('salary') },
  market_execution: { text: 'Enter ratings', to: dataLink('market_execution_score') },
  overdue_support: { text: 'Check overdue', to: kpiLink('overdue_support') },
  clean_conduct: { text: 'Add red-line cases', to: dataLink('red_line_case') }
};

const ROLES = ['All', 'BM / State Head', 'TSM / ASM', 'SE'];
const ROLE_SHORT = { 'BM / State Head': 'BM', 'TSM / ASM': 'TSM', SE: 'SE' };

// The seven KPIs: pick one, see everyone's mark with the working beside it, then open the detailed board below.
export default function GcrsKpis() {
  const { month, months } = useGcrs();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState('All');
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  // NBD only: the person whose dealers and invoices are open under their row
  const [openId, setOpenId] = useState(null);
  // two views of one KPI: everyone's marks, or the detailed board (dealers, flags, inputs); kept in the URL
  const detail = params.get('view') === 'detail';
  const setView = (v) => {
    const next = new URLSearchParams(params);
    if (v === 'detail') next.set('view', 'detail');
    else next.delete('view');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getScoreSheet(month)
      .then((s) => !cancelled && setSheet(s))
      .catch(() => !cancelled && setSheet(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [month]);

  const code = KPI_ORDER.includes(params.get('kpi')) ? params.get('kpi') : KPI_ORDER[0];
  const ki = KPI_ORDER.indexOf(code);
  const guide = KPI_GUIDE[code];
  const monthLabel = months.find((m) => m.value === month)?.label || month;

  const eligible = useMemo(() => (sheet?.view_all ? sheet.rows.filter((r) => r.status !== 'not_eligible') : []), [sheet]);
  const cov = useMemo(
    () => KPI_ORDER.map((c) => eligible.filter((r) => r.kpis.find((k) => k.code === c)?.score !== null).length),
    [eligible]
  );
  const kpiOf = (r) => r.kpis.find((k) => k.code === code);
  const max = eligible[0] ? kpiOf(eligible[0]).max : null;

  const list = useMemo(
    () =>
      eligible
        .filter((r) => (role === 'All' || r.position === role) && r.name.toLowerCase().includes(q.trim().toLowerCase()))
        .sort((a, b) => (kpiOf(b).score ?? -1) - (kpiOf(a).score ?? -1)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eligible, role, q, code]
  );
  const shown = all ? list : list.slice(0, 10);
  const missing = eligible.filter((r) => kpiOf(r).score === null);
  const n = eligible.length;
  const good = n > 0 && missing.length === 0;

  const pick = (c) => {
    setParams(detail ? { kpi: c, view: 'detail' } : { kpi: c }, { replace: true });
    setAll(false);
  };

  return (
    <div style={{ padding: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {KPI_ORDER.map((c, i) => {
          const on = c === code;
          return (
            <button
              key={c}
              type="button"
              onClick={() => pick(c)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'center',
                minHeight: 56,
                padding: '6px 16px',
                borderRadius: 6,
                background: on ? G.ink : '#fff',
                color: on ? '#fff' : G.ink,
                border: `1px solid ${on ? G.ink : G.line}`,
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              <span style={{ fontWeight: FW.bold, fontSize: FS.md }}>{KPI_GUIDE[c].label}</span>
              <span style={{ fontSize: FS.sm, opacity: 0.85 }}>{n ? `${cov[i]} of ${n}` : ''}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ flex: '1 1 420px' }}>
          <H1>
            {guide.label}{' '}
            <span style={{ fontWeight: FW.medium, color: G.muted, fontSize: FS.xl }}>
              {max ? `${max} marks · ` : ''}
              {monthLabel}
            </span>
          </H1>
          <div style={{ marginTop: 6, fontSize: FS.md, color: G.body }}>{guide.measures}</div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {guide.links.map((l) => (
            <Link key={l.to} to={l.to} style={btn()}>
              {l.text}
            </Link>
          ))}
          {n > 0 && !good && (
            <Link to={FIX[code].to} style={btn('primary')}>
              {FIX[code].text}
            </Link>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 0, borderBottom: `1px solid ${G.line}` }}>
        {[
          { v: 'marks', text: 'Everyone’s marks' },
          { v: 'detail', text: 'Dealers, flags & inputs' }
        ].map((t) => {
          const on = (t.v === 'detail') === detail;
          return (
            <button
              key={t.v}
              type="button"
              onClick={() => setView(t.v)}
              style={{
                background: 'transparent',
                border: 0,
                borderBottom: `3px solid ${on ? G.teal : 'transparent'}`,
                marginBottom: -1,
                padding: '10px 18px',
                cursor: 'pointer',
                fontSize: FS.md,
                fontWeight: on ? FW.bold : FW.medium,
                color: on ? G.teal : G.muted
              }}
            >
              {t.text}
            </button>
          );
        })}
      </div>

      {detail ? (
        <Panel>{PANELS[code]}</Panel>
      ) : loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin />
        </div>
      ) : !sheet?.view_all ? (
        <Panel>Everyone’s marks need the GCRS SCORE SHEET ALL right. The “Dealers, flags &amp; inputs” view still works.</Panel>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
          <Panel pad={0} style={{ flex: '999 1 640px', minWidth: 0, overflow: 'hidden' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                alignItems: 'center',
                padding: '14px 16px',
                borderBottom: `1px solid ${G.rule}`
              }}
            >
              <label style={{ flex: 1, minWidth: 200, display: 'block' }}>
                <span style={{ position: 'absolute', left: -9999 }}>Search a name</span>
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setAll(false);
                  }}
                  placeholder="Search a name"
                  style={searchBox}
                />
              </label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {ROLES.map((r) => (
                  <Choice
                    key={r}
                    on={role === r}
                    onClick={() => {
                      setRole(r);
                      setAll(false);
                    }}
                  >
                    {ROLE_SHORT[r] || r} {eligible.filter((x) => r === 'All' || x.position === r).length}
                  </Choice>
                ))}
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <div style={{ minWidth: 760 }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,3fr) minmax(0,1.4fr) 70px',
                    gap: 14,
                    padding: '10px 16px',
                    background: G.ground,
                    fontSize: FS.sm,
                    fontWeight: FW.bold,
                    color: G.muted,
                    textTransform: 'uppercase',
                    letterSpacing: '.03em'
                  }}
                >
                  <div>Person</div>
                  <div>How it was worked out</div>
                  <div>Marks bar</div>
                  <div style={{ textAlign: 'right' }}>Marks</div>
                </div>
                {shown.map((r) => {
                  const k = kpiOf(r);
                  const none = k.score === null;
                  return (
                    <div
                      key={r.user_id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,3fr) minmax(0,1.4fr) 70px',
                        gap: 14,
                        padding: '12px 16px',
                        borderTop: `1px solid ${G.rule}`,
                        alignItems: 'center'
                      }}
                    >
                      <div>
                        <Link
                          to={`/sales-reward/score-sheet?person=${r.user_id}`}
                          style={{ fontWeight: FW.bold, fontSize: FS.md, color: G.ink }}
                        >
                          {r.name}
                        </Link>
                        <div style={{ fontSize: FS.sm, color: G.muted }}>{r.position}</div>
                      </div>
                      <div style={{ fontSize: FS.md, lineHeight: 1.45, color: none ? G.red : G.body }}>{k.detail}</div>
                      <Bar pct={none ? 0 : (k.score / k.max) * 100} color={k.score === k.max ? G.teal : G.orange} />
                      <div style={{ textAlign: 'right', fontWeight: FW.bold, fontSize: FS.lg, color: none ? G.red : G.ink }}>
                        {none ? 'No data' : k.score}
                      </div>
                      {code === 'nbd_quality' && (
                        <div style={{ gridColumn: '1 / -1' }}>
                          <button
                            type="button"
                            onClick={() => setOpenId(openId === r.user_id ? null : r.user_id)}
                            style={{
                              background: 'transparent',
                              border: 0,
                              padding: 0,
                              cursor: 'pointer',
                              color: G.teal,
                              fontSize: FS.sm,
                              fontWeight: FW.medium
                            }}
                          >
                            {openId === r.user_id ? 'Hide dealers & invoices' : 'Show dealers & invoices'}
                          </button>
                          {openId === r.user_id && (
                            <div style={{ marginTop: 10 }}>
                              <GcrsNbdDealers month={month} userId={r.user_id} />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 16px',
                borderTop: `1px solid ${G.rule}`,
                fontSize: FS.md,
                color: G.muted
              }}
            >
              <span>
                Showing {shown.length} of {list.length} people
              </span>
              {list.length > 10 && (
                <button type="button" onClick={() => setAll(!all)} style={{ ...btn(), fontSize: FS.md }}>
                  {all ? 'Show first 10' : `Show all ${list.length}`}
                </button>
              )}
            </div>
          </Panel>

          <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Panel pad={18} tone={good ? 'teal' : 'amber'}>
              <div style={{ fontWeight: FW.bold, fontSize: FS.lg, color: good ? G.tealDark : G.amberInk }}>
                {good ? 'Everyone has marks' : `${missing.length} people have no marks here`}
              </div>
              <div style={{ fontSize: FS.md, lineHeight: 1.5, color: good ? G.tealDark : G.amberInk, marginTop: 6 }}>
                {good ? 'Nothing to chase for this KPI.' : 'Their total stays incomplete, so they cannot be paid.'}
              </div>
              {!good && (
                <div style={{ fontSize: FS.md, marginTop: 10, color: G.amberInk }}>
                  {missing
                    .slice(0, 5)
                    .map((r) => r.name)
                    .join(' · ')}
                  {missing.length > 5 ? ` · and ${missing.length - 5} more` : ''}
                </div>
              )}
            </Panel>
            <Panel pad={18}>
              <div style={{ fontWeight: FW.bold, fontSize: FS.lg }}>How this KPI works</div>
              <div style={{ fontSize: FS.md, color: G.muted, margin: '8px 0 4px' }}>Where the numbers come from</div>
              <div style={{ fontSize: FS.md, lineHeight: 1.5 }}>{guide.from}</div>
              <div style={{ fontSize: FS.md, color: G.muted, margin: '10px 0 4px' }}>What you need to do</div>
              <div style={{ fontSize: FS.md, lineHeight: 1.5 }}>{guide.todo}</div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
