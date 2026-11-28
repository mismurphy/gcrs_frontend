import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useGcrs } from './GcrsContext';
import { KPI_GUIDE, KPI_ORDER, PATHS, dataLink } from './gcrsGuide';
import { getMonthOverview } from '../../service/gcrs/gcrsService';
import { FS, FW, G, H1, H2, KPI_COLORS, Panel } from './gcrsUi';

const MUTED = G.muted;

// where each KPI's numbers come from, in the words the team uses
const SOURCES = {
  sales_target: { text: 'Invoices minus returns, and the monthly target', typed: false },
  nbd_quality: { text: 'New dealers, first and repeat invoices', typed: false },
  product_focus: { text: 'LED, Wire and MCB sales, and their targets', typed: false },
  expense_discipline: { text: 'Salary typed in each month, field expense from the uploaded expense lines', typed: true },
  market_execution: { text: 'Manager rating of dealer visits, typed in each month', typed: true },
  overdue_support: { text: 'Overdue list and net sales, plus two typed-in flags', typed: false },
  clean_conduct: { text: 'Red-line cases, typed in', typed: true }
};

const box = {
  border: `1px solid ${G.line}`,
  borderRadius: 6,
  padding: '10px 12px',
  background: '#fff',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  fontSize: FS.sm,
  lineHeight: 1.35
};
const arrow = (
  <div style={{ color: G.idle, fontSize: FS.xl, textAlign: 'center' }} aria-hidden="true">
    →
  </div>
);

// How a score and a payout are made, as one picture. Reads the live maximum marks so it never drifts from Settings.
export default function GcrsHowItWorks() {
  const { overview, month } = useGcrs();
  const [data, setData] = useState(null);

  useEffect(() => {
    getMonthOverview(month)
      .then(setData)
      .catch(() => {});
  }, [month]);

  const minScore = overview.quarter.min_score;
  const maxOf = (code) => data?.kpis.find((k) => k.code === code)?.max;
  const share = data?.payout.month_share_pct;

  return (
    <div style={{ padding: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <H1>How a score and a payout are made</H1>
        <div style={{ marginTop: 6, fontSize: FS.md, color: G.body }}>
          Read left to right. Every number on the Score sheet comes from one of these seven rows.
        </div>
      </div>

      <Panel style={{ overflowX: 'auto' }}>
        <div
          style={{
            minWidth: 1020,
            display: 'grid',
            gridTemplateColumns: '1.5fr 28px 1.1fr 28px 0.7fr 28px 1fr 28px 1.2fr',
            gap: '10px 0',
            alignItems: 'stretch'
          }}
        >
          {['Where the data comes from', '', 'The 7 KPIs (100 marks)', '', 'Add up', '', 'Pass mark', '', 'Money and sign-off'].map(
            (h, i) => (
              <div key={i} style={{ fontSize: FS.xs, fontWeight: FW.bold, color: G.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {h}
              </div>
            )
          )}

          {KPI_ORDER.map((code, i) => {
            const s = SOURCES[code];
            const total =
              i === 0 ? (
                <div
                  key="total"
                  style={{
                    ...box,
                    gridRow: 'span 7',
                    gridColumn: 5,
                    background: G.dark,
                    color: '#fff',
                    borderColor: G.dark,
                    flexDirection: 'column',
                    fontSize: FS.md
                  }}
                >
                  <b>TOTAL</b>
                  <span>out of 100</span>
                  <span style={{ marginTop: 10, fontSize: FS.xs, color: G.line }}>marks of the 7 KPIs added</span>
                </div>
              ) : null;
            return [
              <div
                key={`s${code}`}
                style={{ ...box, gridColumn: 1, background: s.typed ? G.amberSoft : '#fff', borderColor: s.typed ? G.amberEdge : G.line }}
              >
                {s.text}
              </div>,
              <div key={`a${code}`} style={{ gridColumn: 2 }}>
                {arrow}
              </div>,
              <div
                key={`k${code}`}
                style={{
                  ...box,
                  gridColumn: 3,
                  background: KPI_COLORS[i],
                  borderColor: KPI_COLORS[i],
                  color: '#fff',
                  flexDirection: 'column'
                }}
              >
                <b>{KPI_GUIDE[code].label}</b>
                <span>{maxOf(code) ?? ''} marks</span>
              </div>,
              <div key={`b${code}`} style={{ gridColumn: 4 }}>
                {arrow}
              </div>,
              total
            ];
          })}

          {/* right-hand side, spans the seven rows */}
          <div style={{ gridColumn: 6, gridRow: '2 / span 7', display: 'flex', alignItems: 'center' }}>{arrow}</div>
          <div
            style={{ gridColumn: 7, gridRow: '2 / span 7', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}
          >
            <div
              style={{ ...box, background: G.tealSoft, borderColor: G.tealEdge, color: G.tealDark, fontWeight: FW.bold, fontSize: FS.md }}
            >
              {minScore} or more?
            </div>
            <div style={{ ...box, background: G.redSoft, borderColor: G.redEdge, fontSize: FS.sm }}>
              No: payout 0, the score is still shown
            </div>
          </div>
          <div style={{ gridColumn: 8, gridRow: '2 / span 7', display: 'flex', alignItems: 'center' }}>{arrow}</div>
          <div
            style={{ gridColumn: 9, gridRow: '2 / span 7', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}
          >
            <div style={{ ...box, background: G.tealSoft, borderColor: G.tealEdge, flexDirection: 'column' }}>
              <b>Yes: payout is worked out</b>
              <span>monthly max × {share ?? '…'}% month share × total ÷ 100</span>
              <span style={{ color: MUTED }}>only if all 7 KPIs have marks</span>
            </div>
            <div style={{ textAlign: 'center', color: G.idle }} aria-hidden="true">
              ↓
            </div>
            <div style={box}>
              <b>Close month</b>&nbsp;· numbers are frozen
            </div>
            <div style={{ textAlign: 'center', color: G.idle }} aria-hidden="true">
              ↓
            </div>
            <div style={{ ...box, background: G.tealDark, borderColor: G.tealDark, color: '#fff' }}>
              <b>Approve</b>&nbsp;· becomes the payout list
            </div>
          </div>
        </div>
        <div style={{ marginTop: 14, fontSize: FS.md, color: G.muted }}>
          Orange cards are typed in on the <Link to={dataLink('salary')}>Data screen</Link>. White cards come from the sales and ledger data
          already in the system. A person with any KPI missing is shown as Incomplete and gets no payout; a missing KPI is never counted as
          0.
        </div>
      </Panel>

      <Panel>
        <H2 style={{ marginBottom: 6 }}>Who sits under whom</H2>
        <div style={{ fontSize: FS.md, color: G.body }}>
          The Sales Reward hierarchy (BM / State Head, then TSM / ASM, then SE) is drawn on the <Link to={PATHS.people}>People</Link>{' '}
          screen. A person’s total includes their team’s results, so the manager above is always the one to ask when a score looks wrong.
        </div>
      </Panel>
    </div>
  );
}
