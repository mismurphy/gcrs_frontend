import { useCallback, useEffect, useState } from 'react';
import { Checkbox, Empty, Input, Modal, Spin, Table, Typography } from 'antd';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';

import { approveMonth, closeMonth, errorMessages, getMonthlyRun, reopenMonth } from '../../service/gcrs/gcrsService';
import { toastError, toastSuccess } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import { PATHS } from './gcrsGuide';
import { Eyebrow, FS, FW, G, InfoTip, Note, Pill, StatCard } from './gcrsUi';

const { Text } = Typography;

const REASON_MIN = 5;
const REASON_MAX = 200;
const when = (d) => (d ? dayjs(d).format('DD MMM YYYY, hh:mm A') : '-');

// Close a month: shows what would be frozen and anything that needs a conscious yes.
function CloseModal({ month, onClose, onDone }) {
  const [sure, setSure] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const warnings = month.readiness?.warnings || [];

  const run = async () => {
    setSaving(true);
    setErrors([]);
    try {
      await closeMonth(month.month, warnings.length > 0);
      toastSuccess(`${month.label} closed`);
      onDone();
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onCancel={onClose}
      title={`Close ${month.label}`}
      okText="Close month"
      okButtonProps={{ disabled: warnings.length > 0 && !sure, loading: saving }}
      onOk={run}
    >
      <p>
        Closing takes a frozen copy of every person&apos;s Score Sheet for {month.label}. After that, targets, inputs and rules can no
        longer change the numbers; to change anything you must reopen the month.
      </p>
      {warnings.length > 0 && (
        <Note
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="Please read before closing"
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          }
        />
      )}
      {warnings.length > 0 && (
        <Checkbox checked={sure} onChange={(e) => setSure(e.target.checked)}>
          I have read these and want to close the month anyway
        </Checkbox>
      )}
      {errors.length > 0 && <Note style={{ marginTop: 12 }} type="error" showIcon message={errors[0]} />}
    </Modal>
  );
}

// Reopen: a reason is required and kept in the log.
function ReopenModal({ month, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const len = reason.trim().length;
  const valid = len >= REASON_MIN && len <= REASON_MAX;

  const run = async () => {
    setSaving(true);
    setErrors([]);
    try {
      await reopenMonth(month.month, reason.trim());
      toastSuccess(`${month.label} reopened`);
      onDone();
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onCancel={onClose}
      title={`Reopen ${month.label}`}
      okText="Reopen"
      okButtonProps={{ disabled: !valid, loading: saving, danger: true }}
      onOk={run}
    >
      <p>
        The frozen Score Sheets of {month.label} will be thrown away and the month goes back to live numbers. This is logged with your
        reason.
      </p>
      <Input.TextArea
        rows={3}
        maxLength={REASON_MAX}
        showCount
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why is this month being reopened?"
        status={len > 0 && !valid ? 'error' : undefined}
      />
      {len > 0 && len < REASON_MIN && <Text type="danger">At least {REASON_MIN} characters.</Text>}
      {errors.length > 0 && <Note style={{ marginTop: 12 }} type="error" showIcon message={errors[0]} />}
    </Modal>
  );
}

function ApproveModal({ month, onClose, onDone }) {
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);

  const run = async () => {
    setSaving(true);
    setErrors([]);
    try {
      const res = await approveMonth(month.month);
      toastSuccess(
        res?.data?.data?.quarter_completed
          ? `${month.label} approved. The quarter is now completed: start the next one in Settings.`
          : `${month.label} approved`
      );
      onDone();
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onCancel={onClose} title={`Approve ${month.label}`} okText="Approve (final)" okButtonProps={{ loading: saving }} onOk={run}>
      <p>Approving makes the {month.label} Score Sheets final and binding. An approved month cannot be reopened.</p>
      {errors.length > 0 && <Note type="error" showIcon message={errors[0]} />}
    </Modal>
  );
}

// the month's progress as three dots on a line: ready → closed → approved
function Track({ steps }) {
  return (
    <ol className="gcrs-track">
      {steps.map((s) => (
        <li key={s.title} className={s.done ? 'is-done' : s.now ? 'is-now' : ''}>
          <span className="gcrs-track__dot">{s.done ? <i className="ph ph-check" /> : null}</span>
          <span className="gcrs-track__title">{s.title}</span>
          {s.text && <span className="gcrs-track__text">{s.text}</span>}
        </li>
      ))}
    </ol>
  );
}

// "Right now": one bar split into qualify / below / incomplete, with the counts under it
function Split({ ready }) {
  const total = ready.people || 1;
  const parts = [
    { key: 'q', n: ready.qualified, label: 'Qualify', cls: 'done' },
    { key: 'b', n: ready.not_qualified, label: 'Below pass', cls: 'bad' },
    { key: 'i', n: ready.incomplete, label: 'Incomplete', cls: 'todo' }
  ];
  return (
    <div>
      <div className="gcrs-split" aria-hidden="true">
        {parts.map((p) => p.n > 0 && <span key={p.key} className={`gcrs-split--${p.cls}`} style={{ width: `${(p.n / total) * 100}%` }} />)}
      </div>
      <div className="gcrs-split__legend">
        {parts.map((p) => (
          <span key={p.key}>
            <i className={`gcrs-split--${p.cls}`} /> <b>{p.n}</b> {p.label}
          </span>
        ))}
        <span style={{ marginLeft: 'auto', color: G.muted }}>of {ready.people}</span>
      </div>
    </div>
  );
}

function MonthCard({ month, can, onAction, current }) {
  const ready = month.readiness;
  const blocked = ready?.blockers.length > 0;
  const warnings = ready?.warnings || [];
  const short = month.label.split(' ')[0];
  const pill =
    month.status === 'approved' ? (
      <Pill tone="done">Approved</Pill>
    ) : month.status === 'closed' ? (
      <Pill tone="info">Awaiting approval</Pill>
    ) : (
      <Pill tone={blocked ? 'idle' : 'todo'}>{blocked ? 'Waiting' : 'Open'}</Pill>
    );

  const steps = [
    { title: 'Ready', done: month.status !== 'open' || (!!ready && !blocked), now: month.status === 'open' },
    {
      title: 'Closed',
      done: month.status !== 'open',
      now: month.status === 'open' && !blocked,
      text: month.closed_at ? `${month.closed_by} · ${dayjs(month.closed_at).format('DD MMM')}` : null
    },
    ...(month.appeal_until && month.status === 'closed'
      ? [
          {
            title: 'Appeals',
            done: dayjs().format('YYYY-MM-DD') > month.appeal_until,
            now: true,
            text: `until ${dayjs(month.appeal_until).format('DD MMM')}`
          }
        ]
      : []),
    {
      title: 'Approved',
      done: month.status === 'approved',
      now: month.status === 'closed',
      text: month.approved_at ? `${month.approved_by} · ${dayjs(month.approved_at).format('DD MMM')}` : null
    }
  ];

  return (
    <div className={`card mb-0 h-100 gcrs-month-card ${current ? 'is-current' : ''} ${blocked ? 'is-waiting' : ''}`}>
      <div className="card-body d-flex flex-column gap-3">
        <div className="d-flex align-items-center justify-content-between gap-2">
          <div>
            {current && <div className="gcrs-month-card__now">Up next</div>}
            <div style={{ fontSize: FS.xl, fontWeight: FW.bold, color: G.ink }}>{month.label}</div>
          </div>
          {pill}
        </div>

        <Track steps={steps} />

        {month.status === 'open' && ready && <Split ready={ready} />}

        {month.status === 'open' && blocked && (
          <div className="gcrs-month-card__block">
            <i className="ph ph-lock-simple" aria-hidden="true" />
            <span>{ready.blockers[0]}</span>
            {ready.blockers.length > 1 && <InfoTip text={ready.blockers.slice(1).join(' · ')} />}
          </div>
        )}
        {month.status === 'open' && !blocked && warnings.length > 0 && (
          <div className="gcrs-month-card__warn">
            <i className="ph ph-warning-circle" aria-hidden="true" />
            <span>
              {warnings.length} {warnings.length === 1 ? 'thing' : 'things'} to check before closing
            </span>
            <InfoTip
              text={
                <ul style={{ margin: 0, paddingLeft: 16 }}>
                  {warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              }
            />
          </div>
        )}

        <div className="mt-auto d-flex flex-wrap gap-2 align-items-center">
          {month.status === 'open' && can.close && (
            <button
              type="button"
              disabled={blocked}
              onClick={() => onAction('close', month)}
              className={`btn ${blocked ? 'btn-light' : 'primary-btn'} gcrs-btn-icon flex-grow-1 justify-content-center`}
            >
              <i className={`ph ${blocked ? 'ph-lock-simple' : 'ph-lock-key'}`} aria-hidden="true" />
              Close {short}
            </button>
          )}
          {month.status === 'closed' && can.approve && (
            <button
              type="button"
              onClick={() => onAction('approve', month)}
              className="btn primary-btn gcrs-btn-icon flex-grow-1 justify-content-center"
            >
              <i className="ph ph-seal-check" aria-hidden="true" /> Approve {short}
            </button>
          )}
          {month.status === 'closed' && can.close && (
            <button type="button" onClick={() => onAction('reopen', month)} className="btn btn-outline-danger gcrs-btn-icon">
              <i className="ph ph-arrow-counter-clockwise" aria-hidden="true" /> Reopen
            </button>
          )}
          {month.status === 'approved' && (
            <span className="gcrs-text-done d-inline-flex align-items-center gap-1" style={{ fontSize: FS.sm, fontWeight: FW.bold }}>
              <i className="ph ph-seal-check" /> Final and binding
            </span>
          )}
          {month.status === 'open' && !can.close && (
            <span className="d-inline-flex align-items-center gap-1" style={{ fontSize: FS.sm, color: G.muted }}>
              <i className="ph ph-lock-simple" /> Closing needs the GCRS MONTH CLOSE right
            </span>
          )}
          {month.status === 'closed' && !can.approve && !can.close && (
            <span style={{ fontSize: FS.sm, color: G.muted }}>Waiting for approval</span>
          )}
        </div>
      </div>
    </div>
  );
}

const ACTION = {
  close: { tone: 'info', icon: 'ph-lock-key', text: 'Closed' },
  reopen: { tone: 'todo', icon: 'ph-arrow-counter-clockwise', text: 'Reopened' },
  approve: { tone: 'done', icon: 'ph-seal-check', text: 'Approved' }
};

export default function GcrsMonthlyRun() {
  const { reload: reloadHeader } = useGcrs();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [action, setAction] = useState(null); // { kind, month }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getMonthlyRun());
    } catch (err) {
      toastError(errorMessages(err)[0]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  if (!data) return <Empty description="Month run could not be loaded. Has sql/gcrs_settings.sql been run on this database?" />;

  const done = () => {
    setAction(null);
    load();
    reloadHeader(); // the month's status in the header changes too
  };
  const total = data.months.length;
  const closedCount = data.months.filter((m) => m.status !== 'open').length;
  const approvedCount = data.months.filter((m) => m.status === 'approved').length;
  const currentIdx = data.months.findIndex((m) => m.status !== 'approved');

  return (
    <div className="gcrs-dash d-flex flex-column gap-4">
      {/* ---- heading ---- */}
      <div className="d-flex align-items-center flex-wrap gap-3 justify-content-between">
        <div>
          <Eyebrow>Quarter {data.quarter.name} · months close in order</Eyebrow>
          <h4 className="mb-0 mt-1 d-flex align-items-center gap-2" style={{ fontSize: FS.xxl, fontWeight: FW.bold, color: G.ink }}>
            Month run
            <InfoTip
              text="Once a month's data is in and its KPIs look right, close it. Closing freezes every score sheet and locks that month's data and the quarter's rules. A closed month can be reopened with a reason until management approves it; approval is final."
              style={{ fontSize: FS.xl }}
            />
          </h4>
        </div>
        <button type="button" className="btn btn-outline-secondary gcrs-btn-icon" onClick={load} disabled={loading}>
          <i className={`ph ph-arrows-clockwise ${loading ? 'gcrs-spin' : ''}`} aria-hidden="true" />
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <div className="row g-3">
        <div className="col-6 col-xl-3">
          <StatCard icon="ph-calendar-check" tone={closedCount ? 'done' : 'idle'} value={closedCount} of={total} label="Months closed" />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard icon="ph-seal-check" tone={approvedCount ? 'done' : 'idle'} value={approvedCount} of={total} label="Approved" />
        </div>
        <div className="col-12 col-xl-6">
          <div className="gcrs-tile">
            <div className="gcrs-tile__label">
              <span className="gcrs-tile__icon gcrs-tile__icon--info">
                <i className="ph ph-flag-checkered" aria-hidden="true" />
              </span>
              Quarter progress
              <span style={{ marginLeft: 'auto', fontWeight: FW.bold, color: G.ink }}>
                {Math.round((approvedCount / (total || 1)) * 100)}%
              </span>
            </div>
            <div className="gcrs-qbar">
              {data.months.map((m) => (
                <span key={m.month} className={`gcrs-qbar__seg gcrs-qbar__seg--${m.status}`}>
                  {m.label.split(' ')[0]}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {data.quarter.status === 'frozen' && (
        <Note
          type="success"
          message="Quarter completed: every month is approved and final"
          action={
            <Link to={`${PATHS.settings}?tab=quarter`} className="gcrs-link" style={{ fontSize: FS.sm }}>
              Start next quarter <i className="ph ph-arrow-right" />
            </Link>
          }
        />
      )}

      {/* ---- one card per month ---- */}
      <div className="row g-3">
        {data.months.map((m, i) => (
          <div key={m.month} className="col-12 col-lg-4">
            <MonthCard
              month={m}
              current={i === currentIdx}
              can={{ close: data.can_close, approve: data.can_approve }}
              onAction={(kind, month) => setAction({ kind, month })}
            />
          </div>
        ))}
      </div>

      {/* ---- history ---- */}
      <div className="card mb-0">
        <div className="card-header">
          <h5 className="d-flex align-items-center gap-1">
            History
            <InfoTip text="Every close, reopen and approval, with who did it and why." />
          </h5>
        </div>
        <Table
          className="gcrs-table"
          rowKey={(r) => `${r.month_code}-${r.action}-${r.done_at}`}
          pagination={data.log.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
          dataSource={data.log}
          locale={{
            emptyText: (
              <div style={{ padding: '24px 0', color: G.muted }}>
                <i className="ph ph-clock-counter-clockwise" style={{ fontSize: 28, display: 'block', marginBottom: 6, color: G.idle }} />
                Nothing has been closed yet
              </div>
            )
          }}
          columns={[
            { title: 'When', dataIndex: 'done_at', width: 200, render: when },
            { title: 'Month', dataIndex: 'month_code', width: 110 },
            {
              title: 'Action',
              dataIndex: 'action',
              width: 140,
              render: (v) => {
                const a = ACTION[v] || { tone: 'idle', text: v };
                return (
                  <Pill tone={a.tone} icon={false}>
                    {a.icon && <i className={`ph ${a.icon}`} />} {a.text}
                  </Pill>
                );
              }
            },
            { title: 'By', dataIndex: 'done_by', width: 180 },
            { title: 'Note', dataIndex: 'note', render: (v) => v || <span style={{ color: G.idle }}>—</span> }
          ]}
        />
      </div>

      {action?.kind === 'close' && <CloseModal month={action.month} onClose={() => setAction(null)} onDone={done} />}
      {action?.kind === 'reopen' && <ReopenModal month={action.month} onClose={() => setAction(null)} onDone={done} />}
      {action?.kind === 'approve' && <ApproveModal month={action.month} onClose={() => setAction(null)} onDone={done} />}
    </div>
  );
}
