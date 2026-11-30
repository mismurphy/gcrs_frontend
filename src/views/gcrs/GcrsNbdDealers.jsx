import { useEffect, useState } from 'react';
import { Spin } from 'antd';

import { getNbdDealers } from '../../service/gcrs/gcrsService';
import { FS, FW, G } from './gcrsUi';

// full amount with paise, e.g. ₹ 40,05,60,456.54
const money = (v) => `₹ ${(Number(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }) : '';

const cell = { padding: '6px 10px', borderTop: `1px solid ${G.rule}`, fontSize: FS.sm };
const head = { ...cell, borderTop: 0, color: G.muted, fontWeight: FW.bold, textAlign: 'left' };

// What each dealer earned and why: shown under a person's row on the NBD quality marks list.
export default function GcrsNbdDealers({ month, userId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    getNbdDealers(month, userId)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err?.response?.data?.message || 'Could not load the dealers'));
    return () => {
      cancelled = true;
    };
  }, [month, userId]);

  if (error) return <div style={{ color: G.red, fontSize: FS.sm }}>{error}</div>;
  if (!data) return <Spin size="small" />;
  if (!data.dealers.length) return <div style={{ color: G.muted, fontSize: FS.sm }}>No new dealer has anything this month.</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {data.dealers.map((d) => (
        <div key={d.dealer_id} style={{ border: `1px solid ${G.line}`, borderRadius: 6, background: '#fff' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 10px',
              background: G.ground,
              borderRadius: '6px 6px 0 0'
            }}
          >
            <div>
              <span style={{ fontWeight: FW.bold, fontSize: FS.md, color: G.ink }}>{d.name}</span>
              <span style={{ fontSize: FS.sm, color: G.muted }}>
                {' '}
                · created {day(d.created_at)}
                {d.se_name ? ` · SE ${d.se_name}` : ''}
              </span>
            </div>
            <div style={{ fontSize: FS.sm, color: G.body }}>
              {d.created_this_month ? 'New dealer · ' : ''}
              {d.first ? 'First invoice · ' : ''}
              {d.repeat ? `${d.repeat} repeat · ` : ''}
              <b>{d.points} points</b>
              {d.earlier_points ? ` (${d.earlier_points} earned in earlier months)` : ''}
              {d.capped ? ' · cut by the per-dealer limit' : ''}
            </div>
          </div>

          {d.first_invoice && !d.first_invoice.in_month && (
            <div style={{ padding: '6px 10px', fontSize: FS.sm, color: G.muted }}>
              First invoice {d.first_invoice.invoice_number} on {day(d.first_invoice.date)} for {money(d.first_invoice.amount)} was in an
              earlier month, so this month&apos;s invoices are repeats.
            </div>
          )}

          {d.invoices.length === 0 ? (
            <div style={{ padding: '6px 10px', fontSize: FS.sm, color: G.muted }}>No invoice this month.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={head}>Invoice</th>
                  <th style={head}>Date</th>
                  <th style={{ ...head, textAlign: 'right' }}>Value</th>
                  <th style={head}>Counted?</th>
                </tr>
              </thead>
              <tbody>
                {d.invoices.map((inv) => (
                  <tr key={inv.invoice_id}>
                    <td style={cell}>{inv.invoice_number}</td>
                    <td style={cell}>{day(inv.date)}</td>
                    <td style={{ ...cell, textAlign: 'right' }}>{money(inv.amount)}</td>
                    <td style={{ ...cell, color: inv.counted ? G.tealDark : G.muted }}>
                      {inv.counted ? (inv.kind === 'first' ? 'Yes, first invoice' : 'Yes, repeat invoice') : `No: ${inv.reason}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
      <div style={{ fontSize: FS.sm, color: G.muted }}>Total {data.total_points} points from these dealers.</div>
    </div>
  );
}
