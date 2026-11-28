import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  Col,
  DatePicker,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Spin,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography
} from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

import { FS, FW, G, GSection, H2, KPI_COLORS, Note, text } from './gcrsUi';
import {
  confirmInputKpiRules,
  confirmNbdRules,
  confirmSchemeRules,
  confirmOverdueRules,
  confirmPayoutRules,
  confirmSlabs,
  createQuarter,
  deleteQuarter,
  errorMessages,
  listQuarters,
  saveInputKpiRules,
  saveNbdRules,
  saveSchemeRules,
  saveOverdueRules,
  savePayoutRules,
  getConfig,
  saveCategories,
  saveDesignations,
  saveKpis,
  saveQuarter,
  saveSlabs,
  setSettingsQuarter,
  startQuarter
} from '../../service/gcrs/gcrsService';
import { toastError, toastSuccess } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';

const { Text } = Typography;

const fmt = (v) => (Number(v) || 0).toLocaleString('en-IN');
const twoDecimals = (n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
const BUCKET_LABEL = { led: 'LED', wire: 'Wire', mcb_others: 'MCB & others' };

// ---------------------------------------------------------------- layout pieces shared by every tab

// Top of a tab: its name and whether management has signed it off (or another status tag).
function PaneHead({ title, confirmed, status, children }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 16,
        paddingBottom: 14,
        marginBottom: 20,
        borderBottom: `1px solid ${G.line}`
      }}
    >
      <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <H2>{title}</H2>
        {children}
      </div>
      {status}
      {confirmed !== undefined &&
        (confirmed ? (
          <Tag color="green" style={{ marginInlineEnd: 0 }}>
            Confirmed
          </Tag>
        ) : (
          <Tag color="orange" style={{ marginInlineEnd: 0 }}>
            Not confirmed by management
          </Tag>
        ))}
    </div>
  );
}

// A titled, bordered group of related inputs.
function Box({ title, extra, note, children }) {
  return (
    <div style={{ border: `1px solid ${G.line}`, borderRadius: 6, padding: 16, boxSizing: 'border-box' }}>
      {(title || extra) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <span style={{ ...text('md', 'bold'), color: G.ink }}>{title}</span>
          {extra}
        </div>
      )}
      {children}
      {note && <div style={{ ...text('xs'), color: G.muted, marginTop: 10 }}>{note}</div>}
    </div>
  );
}

// A label + input (+ hint) outside an antd Form.
function Field({ label, help, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ ...text('sm', 'medium'), color: G.body, marginBottom: 6 }}>{label}</div>
      {children}
      {help && <div style={{ ...text('xs'), color: G.muted, marginTop: 4 }}>{help}</div>}
    </div>
  );
}

// Save / Confirm row closing a tab.
function Actions({ children }) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
        marginTop: 20,
        paddingTop: 16,
        borderTop: `1px solid ${G.line}`
      }}
    >
      {children}
    </div>
  );
}

function Problems({ list }) {
  if (!list.length) return null;
  return (
    <Note
      style={{ marginTop: 16 }}
      type="error"
      showIcon
      message={list.map((p) => (
        <div key={p}>{p}</div>
      ))}
    />
  );
}

// Small "Remove" link used in every editable band / slab table.
const removeCol = (onRemove) => ({
  title: '',
  width: 48,
  align: 'right',
  render: (_, __, i) => (
    <Tooltip title="Remove row">
      <Button size="small" type="text" className="gcrs-remove" icon={<DeleteOutlined />} onClick={() => onRemove(i)} />
    </Tooltip>
  )
});

// Shown above each tab's form: why it cannot be edited, then what the server rejected.
function Notices({ locked, canEdit, errors }) {
  return (
    <>
      {locked && (
        <Note
          style={{ marginBottom: 16 }}
          type="warning"
          showIcon
          message="This quarter is completed (all months approved). Its settings can no longer be changed."
        />
      )}
      {!locked && !canEdit && (
        <Note
          style={{ marginBottom: 16 }}
          type="info"
          showIcon
          message="View only"
          description="You need the GCRS SETTINGS right to change these."
        />
      )}
      {errors.length > 0 && (
        <Note
          style={{ marginBottom: 16 }}
          type="error"
          showIcon
          message="Not saved"
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          }
        />
      )}
    </>
  );
}

// Runs a save, reports the server's validation messages, and reloads the settings on success.
function useSaver(reload) {
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const run = async (fn, okText = 'Saved') => {
    setSaving(true);
    setErrors([]);
    try {
      await fn();
      toastSuccess(okText);
      await reload();
      return true;
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { saving, errors, run };
}

// ---------------------------------------------------------------- Quarter

function QuarterTab({ cfg, reload }) {
  const { quarter } = cfg;
  const [form] = Form.useForm();
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;

  useEffect(() => {
    form.setFieldsValue({
      name: quarter.name,
      start_month: dayjs(`${quarter.start_month}-01`),
      eligibility_cutoff: dayjs(quarter.eligibility_cutoff),
      min_score: quarter.min_score,
      placeholder_prefixes: quarter.placeholder_prefixes ? quarter.placeholder_prefixes.split(',') : []
    });
  }, [quarter, form]);

  const onFinish = (v) =>
    run(
      () =>
        saveQuarter({
          name: v.name,
          start_month: v.start_month.format('YYYY-MM'),
          eligibility_cutoff: v.eligibility_cutoff.format('YYYY-MM-DD'),
          min_score: v.min_score,
          placeholder_prefixes: (v.placeholder_prefixes || []).join(',')
        }),
      'Quarter saved'
    );

  return (
    <>
      <PaneHead title={`Quarter & cut-off · ${quarter.name}`} status={<PhaseTag phase={quarter.phase} />} />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Form form={form} layout="vertical" onFinish={onFinish} disabled={readOnly} style={{ maxWidth: 1100 }}>
        <Row gutter={24}>
          <Col xs={24} md={12} xl={8}>
            <Form.Item
              label="Quarter name"
              name="name"
              rules={[
                { required: true, message: 'Required' },
                { max: 100, message: 'Up to 100 characters' }
              ]}
            >
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} md={12} xl={8}>
            <Form.Item
              label="First month"
              name="start_month"
              extra="The quarter is this month and the next two"
              rules={[{ required: true, message: 'Required' }]}
            >
              <DatePicker picker="month" style={{ width: '100%' }} allowClear={false} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12} xl={8}>
            <Form.Item
              label="Eligibility cutoff"
              name="eligibility_cutoff"
              extra="People who joined after this date are left out"
              dependencies={['start_month']}
              rules={[
                { required: true, message: 'Required' },
                ({ getFieldValue }) => ({
                  validator: (_, value) => {
                    const start = getFieldValue('start_month');
                    if (value && start && value.isAfter(start.endOf('month')))
                      return Promise.reject(new Error('Cannot be after the first month of the quarter'));
                    return Promise.resolve();
                  }
                })
              ]}
            >
              <DatePicker style={{ width: '100%' }} allowClear={false} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12} xl={8}>
            <Form.Item
              label="Minimum score"
              name="min_score"
              extra="Below this score, the payout is 0"
              rules={[
                { required: true, message: 'Required' },
                { type: 'integer', min: 0, max: 100, message: 'Whole number from 0 to 100', transform: Number }
              ]}
            >
              <InputNumber min={0} max={100} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} xl={16}>
            <Form.Item
              label="Placeholder name prefixes"
              name="placeholder_prefixes"
              extra="sales_teams names starting with these are not real people"
              rules={[
                {
                  validator: (_, value) => {
                    const list = value || [];
                    if (list.length > 10) return Promise.reject(new Error('At most 10 prefixes'));
                    if (list.some((p) => !/^[A-Za-z0-9 _.-]{1,20}$/.test(p)))
                      return Promise.reject(new Error('Each prefix: 1 to 20 letters, digits, space, dot, dash or underscore'));
                    return Promise.resolve();
                  }
                }
              ]}
            >
              <Select mode="tags" tokenSeparators={[',']} placeholder="e.g. HO-, TBA" open={false} />
            </Form.Item>
          </Col>
        </Row>
        {!readOnly && (
          <Actions>
            <Button type="primary" htmlType="submit" loading={saving}>
              Save quarter
            </Button>
          </Actions>
        )}
      </Form>
    </>
  );
}

// ---------------------------------------------------------------- KPI marks

function KpisTab({ cfg, reload }) {
  const [marks, setMarks] = useState({});
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;

  useEffect(() => {
    setMarks(Object.fromEntries(cfg.kpis.map((k) => [k.kpi_code, k.max_marks])));
  }, [cfg.kpis]);

  const total = Object.values(marks).reduce((s, v) => s + (Number(v) || 0), 0);
  const invalid = cfg.kpis.some(
    (k) =>
      marks[k.kpi_code] === null ||
      marks[k.kpi_code] === undefined ||
      marks[k.kpi_code] < 0 ||
      marks[k.kpi_code] > 100 ||
      !twoDecimals(Number(marks[k.kpi_code]))
  );
  const totalOk = Math.abs(total - 100) < 1e-6;
  const dirty = cfg.kpis.some((k) => Number(marks[k.kpi_code]) !== k.max_marks);
  const scale = Math.max(total, 100);

  return (
    <>
      <PaneHead title="Marks per KPI" />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Row gutter={[24, 24]}>
        <Col xs={24} xl={13}>
          <Table
            size="small"
            rowKey="kpi_code"
            pagination={false}
            dataSource={cfg.kpis}
            columns={[
              {
                title: 'KPI',
                dataIndex: 'name',
                render: (v, _r, i) => (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: KPI_COLORS[i % KPI_COLORS.length] }} />
                    <Text strong>{v}</Text>
                  </span>
                )
              },
              {
                title: 'Marks',
                dataIndex: 'max_marks',
                width: 140,
                render: (_, r) => (
                  <InputNumber
                    size="small"
                    min={0}
                    max={100}
                    precision={2}
                    disabled={readOnly}
                    value={marks[r.kpi_code]}
                    onChange={(v) => setMarks((m) => ({ ...m, [r.kpi_code]: v }))}
                    style={{ width: 110 }}
                  />
                )
              }
            ]}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}>
                  <Text strong>Total (must be 100)</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1}>
                  <Tag color={totalOk ? 'green' : 'red'}>{Number(total.toFixed(2))}</Tag>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
        </Col>
        <Col xs={24} xl={11}>
          <Box title="How the 100 marks are split" extra={<Tag color={totalOk ? 'green' : 'red'}>{Number(total.toFixed(2))} / 100</Tag>}>
            <div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', background: G.track, marginBottom: 16 }}>
              {cfg.kpis.map((k, i) => (
                <div
                  key={k.kpi_code}
                  title={`${k.name}: ${Number(marks[k.kpi_code]) || 0}`}
                  style={{ width: `${((Number(marks[k.kpi_code]) || 0) / scale) * 100}%`, background: KPI_COLORS[i % KPI_COLORS.length] }}
                />
              ))}
            </div>
            {cfg.kpis.map((k, i) => {
              const v = Number(marks[k.kpi_code]) || 0;
              return (
                <div key={k.kpi_code} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span style={{ width: 150, ...text('sm'), color: G.body, flexShrink: 0 }}>{k.name}</span>
                  <div style={{ flex: 1, height: 6, background: G.track, borderRadius: 3 }}>
                    <div
                      style={{ width: `${Math.min(100, v)}%`, height: 6, borderRadius: 3, background: KPI_COLORS[i % KPI_COLORS.length] }}
                    />
                  </div>
                  <span style={{ width: 48, textAlign: 'right', ...text('sm', 'bold'), color: G.ink }}>{Number(v.toFixed(2))}</span>
                </div>
              );
            })}
          </Box>
        </Col>
      </Row>
      {!readOnly && (
        <Actions>
          <Button
            type="primary"
            loading={saving}
            disabled={!dirty || !totalOk || invalid}
            onClick={() =>
              run(() => saveKpis(cfg.kpis.map((k) => ({ kpi_code: k.kpi_code, max_marks: Number(marks[k.kpi_code]) }))), 'KPI marks saved')
            }
          >
            Save marks
          </Button>
          {!totalOk && <Text type="danger">The marks add up to {Number(total.toFixed(2))}, not 100.</Text>}
        </Actions>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Slabs

// Sales target may pay a bonus above its marks (scheme: 110 % and above earns up to 44 of 40), so its
// slabs may go up to 200 % of the marks. Same limit as the server.
const slabMarksMax = (kpiCode) => (kpiCode === 'sales_target' ? 200 : 100);

// Same rules the server enforces, so mistakes show while typing.
function slabProblems(rows) {
  const out = [];
  if (!rows.length) return ['Add at least one slab.'];
  if (rows.some((r) => r.from_pct === null || r.from_pct === undefined || r.marks_pct === null || r.marks_pct === undefined))
    return ['Fill in every "from %" and "marks %".'];
  const sorted = [...rows].sort((a, b) => a.from_pct - b.from_pct);
  if (sorted[0].from_pct !== 0) out.push('The first slab must start at 0%.');
  if (new Set(sorted.map((r) => r.from_pct)).size !== sorted.length) out.push('Two slabs start at the same %.');
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].marks_pct < sorted[i - 1].marks_pct) {
      out.push(
        `Higher achievement cannot earn fewer marks (${sorted[i].from_pct}% gives ${sorted[i].marks_pct}% but ${sorted[i - 1].from_pct}% gives ${sorted[i - 1].marks_pct}%).`
      );
      break;
    }
  }
  return out;
}

function SlabsTab({ cfg, reload }) {
  // These KPIs are not scored from a slab table; each has its own rules tab
  const NOT_SLAB_BASED = ['nbd_quality', 'overdue_support', 'expense_discipline', 'market_execution', 'clean_conduct'];
  const slabKpis = cfg.kpis.filter((k) => !NOT_SLAB_BASED.includes(k.kpi_code));
  const [kpiCode, setKpiCode] = useState(slabKpis[0].kpi_code);
  const [rows, setRows] = useState([]);
  const [sample, setSample] = useState(90.5);
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;
  const kpi = cfg.kpis.find((k) => k.kpi_code === kpiCode);
  const saved = cfg.slabs[kpiCode] || [];

  useEffect(() => {
    setRows((cfg.slabs[kpiCode] || []).map((s) => ({ ...s })));
  }, [cfg.slabs, kpiCode]);

  const problems = useMemo(() => (rows.length ? slabProblems(rows) : []), [rows]);
  const dirty = JSON.stringify(rows.map((r) => [r.from_pct, r.marks_pct])) !== JSON.stringify(saved.map((r) => [r.from_pct, r.marks_pct]));
  const reached = [...rows]
    .filter((r) => r.from_pct !== null)
    .sort((a, b) => b.from_pct - a.from_pct)
    .find((r) => sample >= r.from_pct);
  const update = (i, key, v) => setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, [key]: v } : r)));

  return (
    <>
      <PaneHead title="Sales & Product slabs" confirmed={kpi.slabs_confirmed}>
        <Segmented
          value={kpiCode}
          onChange={setKpiCode}
          options={slabKpis.map((k) => ({ label: `${k.name} · ${k.max_marks} marks`, value: k.kpi_code }))}
        />
      </PaneHead>
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Row gutter={[24, 24]}>
        <Col xs={24} xl={14}>
          <Box
            title={`${kpi.name} slabs`}
            extra={
              !readOnly && (
                <Button size="small" onClick={() => setRows((rs) => [...rs, { from_pct: null, marks_pct: null }])}>
                  + Add slab
                </Button>
              )
            }
          >
            <Table
              size="small"
              rowKey={(_, i) => i}
              pagination={false}
              dataSource={rows}
              scroll={{ y: 380 }}
              columns={[
                {
                  title: 'From achievement %',
                  render: (_, r, i) => (
                    <InputNumber
                      size="small"
                      min={0}
                      max={1000}
                      precision={2}
                      disabled={readOnly}
                      value={r.from_pct}
                      onChange={(v) => update(i, 'from_pct', v)}
                      style={{ width: 120 }}
                    />
                  )
                },
                {
                  title: 'Marks %',
                  render: (_, r, i) => (
                    <InputNumber
                      size="small"
                      min={0}
                      max={slabMarksMax(kpiCode)}
                      precision={2}
                      disabled={readOnly}
                      value={r.marks_pct}
                      onChange={(v) => update(i, 'marks_pct', v)}
                      style={{ width: 100 }}
                    />
                  )
                },
                {
                  title: 'Marks earned',
                  render: (_, r) =>
                    r.marks_pct === null || r.marks_pct === undefined ? (
                      <Text type="secondary">-</Text>
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ flex: 1, height: 6, background: G.track, borderRadius: 3, minWidth: 60 }}>
                          <span
                            style={{
                              display: 'block',
                              width: `${Math.min(100, r.marks_pct)}%`,
                              height: 6,
                              borderRadius: 3,
                              background: G.tealEdge
                            }}
                          />
                        </span>
                        <span style={{ width: 56, textAlign: 'right', ...text('sm'), color: G.body }}>
                          {Number(((kpi.max_marks * r.marks_pct) / 100).toFixed(2))}
                          <span style={{ color: G.idle }}> / {kpi.max_marks}</span>
                        </span>
                      </span>
                    )
                },
                ...(readOnly ? [] : [removeCol((i) => setRows((rs) => rs.filter((_r, idx) => idx !== i)))])
              ]}
            />
            {!rows.length && <Problems list={['Add at least one slab.']} />}
          </Box>
        </Col>
        <Col xs={24} xl={10}>
          <Box title="Try it" note="Changes as you edit the table, before saving.">
            <Field label="Achievement %">
              <InputNumber
                min={0}
                max={1000}
                precision={2}
                value={sample}
                onChange={(v) => setSample(v ?? 0)}
                suffix="%"
                style={{ width: 180 }}
              />
            </Field>
            <div style={{ background: G.tealSoft, border: `1px solid ${G.tealEdge}`, borderRadius: 6, padding: '12px 14px' }}>
              {reached ? (
                <>
                  <div style={{ ...text('xxl', 'bold'), color: G.teal }}>
                    {Number(((kpi.max_marks * reached.marks_pct) / 100).toFixed(2))}
                    <span style={{ ...text('md'), color: G.muted }}> / {kpi.max_marks} marks</span>
                  </div>
                  <div style={{ ...text('sm'), color: G.body, marginTop: 2 }}>
                    Slab from {reached.from_pct}% → {reached.marks_pct}% of the marks
                  </div>
                </>
              ) : (
                <div style={{ ...text('md', 'bold'), color: G.muted }}>No slab reached</div>
              )}
            </div>
          </Box>
        </Col>
      </Row>
      <Problems list={problems} />
      {!readOnly && (
        <Actions>
          <Button
            type="primary"
            loading={saving}
            disabled={!dirty || problems.length > 0 || !rows.length}
            onClick={() => run(() => saveSlabs(kpiCode, rows), 'Slabs saved')}
          >
            Save slabs
          </Button>
          <Button
            loading={saving}
            disabled={dirty || kpi.slabs_confirmed || !saved.length}
            onClick={() => run(() => confirmSlabs(kpiCode), 'Slabs confirmed')}
            title={dirty ? 'Save your changes first' : undefined}
          >
            Confirm these slabs
          </Button>
        </Actions>
      )}
    </>
  );
}

// ---------------------------------------------------------------- NBD rules

const NBD_FIELDS = [
  {
    name: 'new_dealer_points',
    label: 'Points for a new dealer',
    help: 'For each new dealer added this month',
    min: 0,
    max: 50,
    precision: 0
  },
  {
    name: 'first_invoice_min_amount',
    label: 'Minimum first invoice (₹)',
    help: 'Without GST. Below this, no first-invoice points',
    min: 0,
    max: 10000000,
    precision: 2
  },
  {
    name: 'first_invoice_points',
    label: 'Points for first invoice',
    help: 'When the first invoice reaches the minimum',
    min: 0,
    max: 50,
    precision: 0
  },
  {
    name: 'repeat_invoice_points',
    label: 'Points per repeat invoice',
    help: 'For every next invoice of a new dealer',
    min: 0,
    max: 50,
    precision: 0
  },
  {
    name: 'max_repeat_per_dealer',
    label: 'Max repeat invoices per dealer',
    help: 'In one month. Extra invoices get no points',
    min: 0,
    max: 20,
    precision: 0
  },
  {
    name: 'new_dealer_window_days',
    label: 'Days a dealer counts as new',
    help: 'E.g. 30: a dealer added up to 30 days before the month still earns points',
    min: 1,
    max: 365,
    precision: 0
  },
  {
    name: 'marks_per_point',
    label: 'Marks per point',
    help: "Score = a person's points × this",
    min: 0.01,
    max: 10,
    precision: 2
  }
];

function NbdTab({ cfg, reload }) {
  const [form] = Form.useForm();
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;
  const confirmed = cfg.kpis.find((k) => k.kpi_code === 'nbd_quality')?.slabs_confirmed;
  const watched = Form.useWatch([], form);
  const dirty = NBD_FIELDS.some((f) => watched && Number(watched[f.name]) !== cfg.nbd_rules[f.name]);

  useEffect(() => {
    form.setFieldsValue(cfg.nbd_rules);
  }, [cfg.nbd_rules, form]);

  return (
    <>
      <PaneHead title="NBD quality" confirmed={confirmed} />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Form
        form={form}
        layout="vertical"
        disabled={readOnly}
        onFinish={(v) => run(() => saveNbdRules(v), 'NBD rules saved')}
        style={{ maxWidth: 1100 }}
      >
        <Row gutter={24}>
          {NBD_FIELDS.map((f) => (
            <Col key={f.name} xs={24} md={12} xl={8}>
              <Form.Item
                name={f.name}
                label={f.label}
                extra={f.help || undefined}
                rules={[
                  { required: true, message: 'Required' },
                  { type: 'number', min: f.min, max: f.max, message: `Between ${f.min} and ${f.max}` }
                ]}
              >
                <InputNumber min={f.min} max={f.max} precision={f.precision} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          ))}
        </Row>
        {!readOnly && (
          <Actions>
            <Button type="primary" htmlType="submit" loading={saving} disabled={!dirty}>
              Save rules
            </Button>
            <Button
              loading={saving}
              disabled={dirty || confirmed}
              onClick={() => run(() => confirmNbdRules(), 'NBD rules confirmed')}
              title={dirty ? 'Save your changes first' : undefined}
            >
              Confirm these rules
            </Button>
          </Actions>
        )}
      </Form>
      <NbdSchemeRules cfg={cfg} reload={reload} />
    </>
  );
}

// Scheme rules (PDF v3.2) that belong to NBD: the nbd_* keys of cfg.scheme_rules. The backend saves all
// scheme rules together, so the other (non-NBD) values are sent back unchanged.
const NBD_LADDER_STEPS = [
  'nbd_repeat_points_1',
  'nbd_repeat_points_2',
  'nbd_repeat_points_3',
  'nbd_repeat_points_4',
  'nbd_repeat_points_5'
];
const NBD_SCHEME_ORDER = [
  'nbd_order_cycle',
  'nbd_order_gap_days',
  'nbd_repeat_min_amount',
  'nbd_dealer_max_points',
  'nbd_cap_at_max',
  'nbd_repeat_ladder',
  ...NBD_LADDER_STEPS
];
const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th'];

// Short label + one-line hint per rule, so the form reads like the section above it.
const NBD_SCHEME_TEXT = {
  nbd_order_cycle: { label: 'One order per half-month', hint: 'Count only 1 order per dealer in 1–15 and 1 in 16–end' },
  nbd_order_gap_days: { label: 'Days between two orders', hint: 'E.g. 5: after an order on the 1st, the next counts from the 6th' },
  nbd_repeat_min_amount: { label: 'Minimum repeat invoice (₹)', hint: 'Smaller invoices earn no points. 0 = any amount' },
  nbd_dealer_max_points: { label: 'Max points per dealer', hint: 'Lifetime limit for one dealer. 0 = no limit' },
  nbd_cap_at_max: { label: 'Cap score at KPI marks', hint: 'Score cannot go above the marks of this KPI' },
  nbd_repeat_ladder: {
    label: 'Different points per repeat order',
    hint: 'On: points by order number (below). Off: same points for every repeat'
  },
  ...Object.fromEntries(
    NBD_LADDER_STEPS.map((k, i) => [
      k,
      {
        label: `Points for ${ORDINAL[i]} repeat order`,
        hint: i === NBD_LADDER_STEPS.length - 1 ? '6th order onwards: no points' : undefined
      }
    ])
  )
};

function NbdSchemeRules({ cfg, reload }) {
  const [form] = Form.useForm();
  const { saving, errors, run } = useSaver(reload);
  const scheme = cfg.scheme_rules;
  const readOnly = cfg.locked || !cfg.can_edit;
  const keys = scheme ? NBD_SCHEME_ORDER.filter((k) => scheme.limits[k]) : [];
  const watched = Form.useWatch([], form);
  const dirty = keys.some((k) => watched && Number(watched[k]) !== Number(scheme.values[k]));
  const cycleOff = watched ? Number(watched.nbd_order_cycle) !== 1 : true;
  const ladderOff = watched ? Number(watched.nbd_repeat_ladder) !== 1 : Number(scheme?.values?.nbd_repeat_ladder) !== 1;

  useEffect(() => {
    if (scheme) form.setFieldsValue(Object.fromEntries(keys.map((k) => [k, Number(scheme.values[k])])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme, form]);

  if (!keys.length) return null;

  return (
    <div style={{ marginTop: 32 }}>
      <PaneHead title="NBD scheme rules" confirmed={scheme.confirmed} />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Form
        form={form}
        layout="vertical"
        disabled={readOnly}
        onFinish={(v) => run(() => saveSchemeRules({ ...scheme.values, ...v }), 'NBD scheme rules saved')}
        style={{ maxWidth: 1100 }}
      >
        <Row gutter={24}>
          {keys.map((k) => {
            const lim = scheme.limits[k];
            const onOff = lim.integer && lim.min === 0 && lim.max === 1;
            const text = NBD_SCHEME_TEXT[k] || { label: lim.label };
            // ladder steps stay in the form (so their values are saved) but are hidden while the ladder is off
            const hidden = ladderOff && NBD_LADDER_STEPS.includes(k);
            return (
              <Col key={k} xs={24} md={12} xl={8} style={hidden ? { display: 'none' } : undefined}>
                <Form.Item
                  name={k}
                  label={text.label}
                  rules={[
                    { required: true, message: 'Required' },
                    { type: 'number', min: lim.min, max: lim.max, message: `Between ${lim.min} and ${lim.max}` }
                  ]}
                  extra={k === 'nbd_order_gap_days' && cycleOff ? 'Works only when "One order per half-month" is On' : text.hint}
                >
                  {onOff ? (
                    <Select
                      options={[
                        { value: 1, label: 'Yes / On' },
                        { value: 0, label: 'No / Off' }
                      ]}
                    />
                  ) : (
                    <InputNumber min={lim.min} max={lim.max} precision={lim.integer ? 0 : 2} style={{ width: '100%' }} />
                  )}
                </Form.Item>
              </Col>
            );
          })}
        </Row>
        {!readOnly && (
          <Actions>
            <Button type="primary" htmlType="submit" loading={saving} disabled={!dirty}>
              Save scheme rules
            </Button>
            <Button
              loading={saving}
              disabled={dirty || scheme.confirmed}
              onClick={() => run(() => confirmSchemeRules(), 'Scheme rules confirmed')}
              title={dirty ? 'Save your changes first' : undefined}
            >
              Confirm scheme rules
            </Button>
          </Actions>
        )}
      </Form>
    </div>
  );
}

// ---------------------------------------------------------------- Overdue rules

const BUCKET_TEXT = {
  less_than_30_days: 'Less than 30 days and older (everything)',
  over_30_days: '30 days and older',
  over_45_days: '45 days and older',
  over_60_days: '60 days and older',
  over_90_days: 'Over 90 days only'
};

// Same checks as the server, so mistakes show while typing.
function overdueProblems(rules, kpiMax) {
  const out = [];
  const { bands } = rules;
  if (!bands.length) return ['Add at least one band.'];
  if (bands.some((b) => b.max_overdue_pct === null || b.max_overdue_pct === undefined || b.marks === null || b.marks === undefined))
    return ['Fill in every "overdue %" and "marks".'];
  const sorted = [...bands].sort((a, b) => a.max_overdue_pct - b.max_overdue_pct);
  if (new Set(sorted.map((b) => b.max_overdue_pct)).size !== sorted.length) out.push('Two bands have the same overdue %.');
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].marks > sorted[i - 1].marks) {
      out.push(
        `A higher overdue % cannot earn more marks (up to ${sorted[i].max_overdue_pct}% gives ${sorted[i].marks} but up to ${sorted[i - 1].max_overdue_pct}% gives ${sorted[i - 1].marks}).`
      );
      break;
    }
  }
  const best = Math.max(...sorted.map((b) => b.marks));
  const total = best + (rules.dispute_marks || 0) + (rules.false_commitment_marks || 0);
  if (total > kpiMax + 1e-6)
    out.push(`The best band (${best}) plus the two flag marks makes ${Number(total.toFixed(2))}, more than the KPI's ${kpiMax} marks.`);
  return out;
}

function OverdueTab({ cfg, reload }) {
  const [rules, setRules] = useState(null);
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;
  const kpi = cfg.kpis.find((k) => k.kpi_code === 'overdue_support');

  useEffect(() => {
    setRules(JSON.parse(JSON.stringify(cfg.overdue_rules)));
  }, [cfg.overdue_rules]);

  const problems = useMemo(() => (rules ? overdueProblems(rules, kpi.max_marks) : []), [rules, kpi]);
  const dirty = rules && JSON.stringify(rules) !== JSON.stringify(cfg.overdue_rules);
  if (!rules) return null;

  const setBand = (i, key, v) => setRules((r) => ({ ...r, bands: r.bands.map((b, idx) => (idx === i ? { ...b, [key]: v } : b)) }));

  return (
    <>
      <PaneHead title="Overdue support" confirmed={kpi.slabs_confirmed} />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Row gutter={[24, 24]}>
        <Col xs={24} xl={10}>
          <Box title="What is counted">
            <Field label="What counts as overdue">
              <Select
                style={{ width: '100%' }}
                disabled={readOnly}
                value={rules.from_bucket}
                onChange={(v) => setRules((r) => ({ ...r, from_bucket: v }))}
                options={cfg.options.overdue_buckets.map((b) => ({ label: BUCKET_TEXT[b], value: b }))}
              />
            </Field>
            <Row gutter={16}>
              <Col span={12}>
                <Field label="Marks for no dispute">
                  <InputNumber
                    min={0}
                    max={5}
                    precision={2}
                    disabled={readOnly}
                    value={rules.dispute_marks}
                    onChange={(v) => setRules((r) => ({ ...r, dispute_marks: v }))}
                    style={{ width: '100%' }}
                  />
                </Field>
              </Col>
              <Col span={12}>
                <Field label="Marks for no false commitment">
                  <InputNumber
                    min={0}
                    max={5}
                    precision={2}
                    disabled={readOnly}
                    value={rules.false_commitment_marks}
                    onChange={(v) => setRules((r) => ({ ...r, false_commitment_marks: v }))}
                    style={{ width: '100%' }}
                  />
                </Field>
              </Col>
            </Row>
          </Box>
        </Col>
        <Col xs={24} xl={14}>
          <Box
            title="Overdue % bands"
            note="A scope whose overdue % is above every band earns 0 for this part."
            extra={
              !readOnly && (
                <Button
                  size="small"
                  onClick={() => setRules((r) => ({ ...r, bands: [...r.bands, { max_overdue_pct: null, marks: null }] }))}
                >
                  + Add band
                </Button>
              )
            }
          >
            <Table
              size="small"
              rowKey={(_, i) => i}
              pagination={false}
              dataSource={rules.bands}
              scroll={{ y: 380 }}
              columns={[
                {
                  title: 'Overdue % up to',
                  render: (_, b, i) => (
                    <InputNumber
                      size="small"
                      min={0}
                      max={100}
                      precision={2}
                      disabled={readOnly}
                      value={b.max_overdue_pct}
                      onChange={(v) => setBand(i, 'max_overdue_pct', v)}
                      style={{ width: 120 }}
                    />
                  )
                },
                {
                  title: 'Marks',
                  render: (_, b, i) => (
                    <InputNumber
                      size="small"
                      min={0}
                      max={5}
                      precision={2}
                      disabled={readOnly}
                      value={b.marks}
                      onChange={(v) => setBand(i, 'marks', v)}
                      style={{ width: 100 }}
                    />
                  )
                },
                ...(readOnly ? [] : [removeCol((i) => setRules((r) => ({ ...r, bands: r.bands.filter((_b, idx) => idx !== i) })))])
              ]}
            />
          </Box>
        </Col>
      </Row>
      <Problems list={problems} />
      {!readOnly && (
        <Actions>
          <Button
            type="primary"
            loading={saving}
            disabled={!dirty || problems.length > 0}
            onClick={() => run(() => saveOverdueRules(rules), 'Overdue rules saved')}
          >
            Save rules
          </Button>
          <Button
            loading={saving}
            disabled={dirty || kpi.slabs_confirmed}
            onClick={() => run(() => confirmOverdueRules(), 'Overdue rules confirmed')}
            title={dirty ? 'Save your changes first' : undefined}
          >
            Confirm these rules
          </Button>
        </Actions>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Market execution / Expense discipline / Clean conduct

function InputKpiTab({ cfg, reload }) {
  const [rules, setRules] = useState(null);
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;
  const maxOf = (code) => cfg.kpis.find((k) => k.kpi_code === code)?.max_marks;
  const confirmed = ['expense_discipline', 'market_execution', 'clean_conduct'].every(
    (c) => cfg.kpis.find((k) => k.kpi_code === c)?.slabs_confirmed
  );
  const { limits } = cfg.input_kpi_rules;

  useEffect(() => {
    setRules({ params: { ...cfg.input_kpi_rules.params }, cost_bands: cfg.input_kpi_rules.cost_bands.map((b) => ({ ...b })) });
  }, [cfg.input_kpi_rules]);

  const problems = useMemo(() => {
    if (!rules) return [];
    const out = [];
    const { params, cost_bands: bands } = rules;
    if (params.conduct_marks_with_case > maxOf('clean_conduct'))
      out.push(`Marks kept with a case cannot be more than the KPI's ${maxOf('clean_conduct')} marks.`);
    if (!bands.length) return [...out, 'Add at least one expense band.'];
    if (bands.some((b) => b.max_cost_pct === null || b.max_cost_pct === undefined || b.marks === null || b.marks === undefined))
      return [...out, 'Fill in every "cost %" and "marks".'];
    const sorted = [...bands].sort((a, b) => a.max_cost_pct - b.max_cost_pct);
    if (new Set(sorted.map((b) => b.max_cost_pct)).size !== sorted.length) out.push('Two bands have the same cost %.');
    if (bands.some((b) => b.marks > maxOf('expense_discipline')))
      out.push(`A band cannot earn more than the KPI's ${maxOf('expense_discipline')} marks.`);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].marks > sorted[i - 1].marks) {
        out.push(
          `A higher cost % cannot earn more marks (up to ${sorted[i].max_cost_pct}% gives ${sorted[i].marks} but up to ${sorted[i - 1].max_cost_pct}% gives ${sorted[i - 1].marks}).`
        );
        break;
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rules, cfg.kpis]);

  const dirty =
    rules && JSON.stringify(rules) !== JSON.stringify({ params: cfg.input_kpi_rules.params, cost_bands: cfg.input_kpi_rules.cost_bands });
  if (!rules) return null;

  const setBand = (i, key, v) =>
    setRules((r) => ({ ...r, cost_bands: r.cost_bands.map((b, idx) => (idx === i ? { ...b, [key]: v } : b)) }));
  const setParam = (key, v) => setRules((r) => ({ ...r, params: { ...r.params, [key]: v } }));

  return (
    <>
      <PaneHead title="Expense, Execution & Conduct" confirmed={confirmed} />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Row gutter={[24, 24]}>
        <Col xs={24} xl={10}>
          <Box title="Market execution & Clean conduct">
            <Field label={limits.market_execution_input_max.label} help={`Market execution is worth ${maxOf('market_execution')} marks`}>
              <InputNumber
                min={limits.market_execution_input_max.min}
                max={limits.market_execution_input_max.max}
                precision={2}
                disabled={readOnly}
                value={rules.params.market_execution_input_max}
                onChange={(v) => setParam('market_execution_input_max', v)}
                style={{ width: '100%' }}
              />
            </Field>
            <Field label={limits.conduct_marks_with_case.label} help={`Clean conduct is worth ${maxOf('clean_conduct')} marks`}>
              <InputNumber
                min={limits.conduct_marks_with_case.min}
                max={limits.conduct_marks_with_case.max}
                precision={2}
                disabled={readOnly}
                value={rules.params.conduct_marks_with_case}
                onChange={(v) => setParam('conduct_marks_with_case', v)}
                style={{ width: '100%' }}
              />
            </Field>
          </Box>
        </Col>
        <Col xs={24} xl={14}>
          <Box
            title="Expense discipline: scope cost as a % of net sales"
            note="A scope whose cost % is above every band earns 0."
            extra={
              !readOnly && (
                <Button
                  size="small"
                  onClick={() => setRules((r) => ({ ...r, cost_bands: [...r.cost_bands, { max_cost_pct: null, marks: null }] }))}
                >
                  + Add band
                </Button>
              )
            }
          >
            <Table
              size="small"
              rowKey={(_, i) => i}
              pagination={false}
              dataSource={rules.cost_bands}
              scroll={{ y: 380 }}
              columns={[
                {
                  title: 'Cost % up to',
                  render: (_, b, i) => (
                    <InputNumber
                      size="small"
                      min={0}
                      max={100}
                      precision={2}
                      disabled={readOnly}
                      value={b.max_cost_pct}
                      onChange={(v) => setBand(i, 'max_cost_pct', v)}
                      style={{ width: 120 }}
                    />
                  )
                },
                {
                  title: `Marks (of ${maxOf('expense_discipline')})`,
                  render: (_, b, i) => (
                    <InputNumber
                      size="small"
                      min={0}
                      max={maxOf('expense_discipline')}
                      precision={2}
                      disabled={readOnly}
                      value={b.marks}
                      onChange={(v) => setBand(i, 'marks', v)}
                      style={{ width: 100 }}
                    />
                  )
                },
                ...(readOnly
                  ? []
                  : [removeCol((i) => setRules((r) => ({ ...r, cost_bands: r.cost_bands.filter((_b, idx) => idx !== i) })))])
              ]}
            />
          </Box>
        </Col>
      </Row>
      <Problems list={problems} />
      {!readOnly && (
        <Actions>
          <Button
            type="primary"
            loading={saving}
            disabled={!dirty || problems.length > 0}
            onClick={() => run(() => saveInputKpiRules(rules), 'Rules saved')}
          >
            Save rules
          </Button>
          <Button
            loading={saving}
            disabled={dirty || confirmed}
            onClick={() => run(() => confirmInputKpiRules(), 'Rules confirmed')}
            title={dirty ? 'Save your changes first' : undefined}
          >
            Confirm these rules
          </Button>
        </Actions>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Payout rules

const SPLIT_LABELS = [
  { key: 'split_month_1', label: 'Month 1' },
  { key: 'split_month_2', label: 'Month 2' },
  { key: 'split_month_3', label: 'Month 3' },
  { key: 'split_quarter_end', label: 'Quarter end' }
];

function PayoutTab({ cfg, reload }) {
  const [rules, setRules] = useState(null);
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;
  const saved = cfg.payout_rules;

  useEffect(() => {
    setRules({ splits: { ...saved.splits }, role_pay: saved.role_pay.map((p) => ({ ...p })) });
  }, [saved]);

  const total = rules ? SPLIT_LABELS.reduce((s, f) => s + (Number(rules.splits[f.key]) || 0), 0) : 0;
  const totalOk = Math.abs(total - 100) < 1e-6;
  const payInvalid = rules ? rules.role_pay.some((p) => !(Number(p.quarter_total) > 0)) : false;
  const dirty = rules && JSON.stringify(rules) !== JSON.stringify({ splits: saved.splits, role_pay: saved.role_pay });
  if (!rules) return null;

  const setSplit = (key, v) => setRules((r) => ({ ...r, splits: { ...r.splits, [key]: v } }));
  const setPay = (pool, v) =>
    setRules((r) => ({ ...r, role_pay: r.role_pay.map((p) => (p.pool === pool ? { ...p, quarter_total: v } : p)) }));

  return (
    <>
      <PaneHead title="Payout" confirmed={saved.confirmed} />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      <Row gutter={[24, 24]}>
        <Col xs={24} xl={9}>
          <Box
            title="How the quarter's amount is shared"
            extra={<Tag color={totalOk ? 'green' : 'red'}>{Number(total.toFixed(2))} / 100</Tag>}
            note="The four shares must add up to 100."
          >
            <Row gutter={16}>
              {SPLIT_LABELS.map((f) => (
                <Col span={12} key={f.key}>
                  <Field label={f.label}>
                    <InputNumber
                      min={0}
                      max={100}
                      precision={2}
                      disabled={readOnly}
                      value={rules.splits[f.key]}
                      onChange={(v) => setSplit(f.key, v)}
                      suffix="%"
                      style={{ width: '100%' }}
                    />
                  </Field>
                </Col>
              ))}
            </Row>
          </Box>
        </Col>
        <Col xs={24} xl={15}>
          <Box title="Most a person can earn in the quarter">
            <Table
              size="small"
              rowKey="pool"
              pagination={false}
              dataSource={rules.role_pay}
              columns={[
                { title: 'Pool', dataIndex: 'pool', render: (v) => <Text strong>{v}</Text> },
                {
                  title: 'Full quarter (₹)',
                  render: (_, p) => (
                    <InputNumber
                      size="small"
                      min={1}
                      max={10000000}
                      precision={2}
                      disabled={readOnly}
                      value={p.quarter_total}
                      onChange={(v) => setPay(p.pool, v)}
                      style={{ width: 140 }}
                    />
                  )
                },
                {
                  title: 'Month 1 / 2 / 3 (₹)',
                  render: (_, p) => (
                    <Text type="secondary">
                      {[rules.splits.split_month_1, rules.splits.split_month_2, rules.splits.split_month_3]
                        .map((s) => fmt(Math.round(((Number(p.quarter_total) || 0) * (Number(s) || 0)) / 100)))
                        .join(' / ')}
                    </Text>
                  )
                },
                {
                  title: 'Quarter end (₹)',
                  align: 'right',
                  render: (_, p) => (
                    <Text type="secondary">
                      {fmt(Math.round(((Number(p.quarter_total) || 0) * (Number(rules.splits.split_quarter_end) || 0)) / 100))}
                    </Text>
                  )
                }
              ]}
            />
          </Box>
        </Col>
      </Row>
      {!totalOk && <Problems list={[`The four shares add up to ${Number(total.toFixed(2))}, not 100.`]} />}
      {!readOnly && (
        <Actions>
          <Button
            type="primary"
            loading={saving}
            disabled={!dirty || !totalOk || payInvalid}
            onClick={() => run(() => savePayoutRules(rules), 'Payout rules saved')}
          >
            Save rules
          </Button>
          <Button
            loading={saving}
            disabled={dirty || saved.confirmed}
            onClick={() => run(() => confirmPayoutRules(), 'Payout rules confirmed')}
            title={dirty ? 'Save your changes first' : undefined}
          >
            Confirm these rules
          </Button>
        </Actions>
      )}
    </>
  );
}

// ---------------------------------------------------------------- generic "pick one value per row" tab

// needsMapping(row): the rows that count as "still to map" — the same rule the menu's count uses.
function MappingTab({ cfg, reload, title, rows, keyField, nameField, columns, valueField, options, onSave, emptyText, needsMapping }) {
  const [draft, setDraft] = useState({});
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const { saving, errors, run } = useSaver(reload);
  const readOnly = cfg.locked || !cfg.can_edit;

  useEffect(() => setDraft({}), [rows]);
  const current = (r) => (draft[r[keyField]] !== undefined ? draft[r[keyField]] : r[valueField]);
  const changed = rows.filter((r) => draft[r[keyField]] !== undefined && draft[r[keyField]] !== r[valueField]);
  // filter on the saved value, so a row does not vanish the moment a pool is picked for it
  const todo = rows.filter(needsMapping);
  const q = search.trim().toLowerCase();
  const shown = (filter === 'todo' ? todo : rows).filter((r) => !q || String(r[nameField]).toLowerCase().includes(q));

  return (
    <>
      <PaneHead title={title} />
      <Notices locked={cfg.locked} canEdit={cfg.can_edit} errors={errors} />
      {!rows.length ? (
        <Empty description={emptyText} />
      ) : (
        <div style={{ maxWidth: 1000 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { label: `All (${rows.length})`, value: 'all' },
                { label: `To map (${todo.length})`, value: 'todo' }
              ]}
            />
            <Input.Search
              allowClear
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 260 }}
            />
            {changed.length > 0 && (
              <Text type="warning" style={{ marginLeft: 'auto' }}>
                {changed.length} unsaved change{changed.length > 1 ? 's' : ''}
              </Text>
            )}
          </div>
          <Table
            size="small"
            rowKey={keyField}
            dataSource={shown}
            pagination={false}
            scroll={{ y: 480 }}
            locale={{ emptyText: filter === 'todo' && !q ? 'Everything is mapped' : 'No match' }}
            rowClassName={(r) => (draft[r[keyField]] !== undefined && draft[r[keyField]] !== r[valueField] ? 'gcrs-row-changed' : '')}
            columns={[
              {
                ...columns[0],
                render: (v, r) => (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span
                      title={needsMapping(r) ? 'Needs a mapping' : undefined}
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        flexShrink: 0,
                        background: needsMapping(r) && !current(r) ? G.orangeFill : 'transparent'
                      }}
                    />
                    <span style={{ color: G.ink }}>{v}</span>
                  </span>
                )
              },
              ...columns.slice(1),
              {
                title: 'Maps to',
                width: 240,
                render: (_, r) => (
                  <Select
                    size="small"
                    allowClear
                    disabled={readOnly}
                    placeholder="Choose…"
                    style={{ width: '100%' }}
                    value={current(r) || undefined}
                    options={options}
                    onChange={(v) => setDraft((d) => ({ ...d, [r[keyField]]: v ?? null }))}
                  />
                )
              }
            ]}
          />
          {!readOnly && (
            <Actions>
              <Button
                type="primary"
                loading={saving}
                disabled={!changed.length}
                onClick={() =>
                  run(() => onSave(changed.map((r) => ({ [keyField]: r[keyField], [valueField]: draft[r[keyField]] || null }))), 'Saved')
                }
              >
                Save {changed.length ? `${changed.length} change${changed.length > 1 ? 's' : ''}` : 'changes'}
              </Button>
            </Actions>
          )}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- quarters: draft -> active -> completed

const PHASE = {
  draft: { color: 'gold', text: 'Being prepared' },
  active: { color: 'green', text: 'Running' },
  completed: { color: 'default', text: 'Completed' }
};
function PhaseTag({ phase }) {
  const p = PHASE[phase] || { color: 'default', text: phase };
  return (
    <Tag color={p.color} style={{ marginInlineEnd: 0 }}>
      {p.text}
    </Tag>
  );
}

// "New quarter": everything is optional; the server fills the first month after the running quarter,
// the cutoff for the months of service, and a name like "Dec 2026 to Feb 2027".
function NewQuarterModal({ onClose, onDone }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);

  const submit = async () => {
    const v = form.getFieldsValue();
    setSaving(true);
    setErrors([]);
    try {
      const q = await createQuarter({
        name: v.name || undefined,
        start_month: v.start_month ? v.start_month.format('YYYY-MM') : undefined,
        eligibility_cutoff: v.eligibility_cutoff ? v.eligibility_cutoff.format('YYYY-MM-DD') : undefined,
        min_score: v.min_score ?? undefined
      });
      toastSuccess(`"${q.name}" created. Review and confirm its rules, then start it.`);
      onDone(q);
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onCancel={onClose} title="New quarter" okText="Create quarter" okButtonProps={{ loading: saving }} onOk={submit}>
      <p style={{ color: G.body }}>
        The new quarter gets a copy of the running quarter&apos;s settings (marks, slabs, rules, payout). Every rule set needs
        management&apos;s confirmation again. Leave a field empty to use the suggested value.
      </p>
      <Form form={form} layout="vertical">
        <Form.Item label="Quarter name" name="name" extra="Empty: e.g. “Dec 2026 to Feb 2027”">
          <Input maxLength={100} />
        </Form.Item>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item label="First month" name="start_month" extra="Empty: the month after the running quarter">
              <DatePicker picker="month" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Eligibility cutoff" name="eligibility_cutoff" extra="Empty: leaves the months of service (3 unless set)">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item label="Minimum score" name="min_score" extra="Empty: same as the running quarter">
          <InputNumber min={0} max={100} precision={0} style={{ width: 160 }} />
        </Form.Item>
      </Form>
      {errors.length > 0 && <Note type="error" showIcon message={list(errors)} />}
    </Modal>
  );
}

const list = (items) => (
  <ul style={{ margin: 0, paddingLeft: 18 }}>
    {items.map((e) => (
      <li key={e}>{e}</li>
    ))}
  </ul>
);

// Starting a draft: what happens, and the server's reasons if it cannot start yet.
function StartQuarterModal({ quarter, running, onClose, onDone }) {
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);

  const submit = async () => {
    setSaving(true);
    setErrors([]);
    try {
      const res = await startQuarter(quarter.id);
      toastSuccess(`"${res.started.name}" is now running`);
      (res.warnings || []).forEach((w) => toastError(w));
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
    <Modal open onCancel={onClose} title={`Start ${quarter.name}`} okText="Start quarter" okButtonProps={{ loading: saving }} onOk={submit}>
      <p>Starting makes this the running quarter:</p>
      <ul style={{ paddingLeft: 18, color: G.body }}>
        {running && <li>“{running.name}” steps aside (it must be completed: all its months approved).</li>}
        <li>Every screen (data entry, KPIs, score sheets, month run) moves to {quarter.months.map((m) => m.label).join(', ')}.</li>
        <li>The scope is frozen with today&apos;s sales_teams.</li>
        <li>All its rule sets must already be confirmed.</li>
      </ul>
      {errors.length > 0 && <Note type="error" showIcon message="Cannot start yet" description={list(errors)} />}
    </Modal>
  );
}

// Above the tabs: which quarter the settings belong to, its phase, and the lifecycle actions.
function QuarterBar({ quarters, selectedId, onSelect, canEdit, onChanged }) {
  const [modal, setModal] = useState(null);
  const running = quarters.find((q) => q.is_active);
  const draft = quarters.find((q) => q.phase === 'draft');
  const shown = quarters.find((q) => q.id === selectedId) || running;

  const remove = async () => {
    try {
      await deleteQuarter(draft.id);
      toastSuccess(`"${draft.name}" deleted`);
      onChanged(null);
    } catch (err) {
      toastError(errorMessages(err)[0]);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
        paddingBottom: 16,
        marginBottom: 16,
        borderBottom: `1px solid ${G.line}`
      }}
    >
      <span style={{ ...text('sm', 'medium'), color: G.muted }}>Settings of</span>
      <Select
        style={{ minWidth: 300 }}
        value={shown?.id}
        onChange={(id) => onSelect(id === running?.id ? null : id)}
        options={quarters.map((q) => ({
          value: q.id,
          label: (
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span>{q.name}</span>
              <PhaseTag phase={q.phase} />
            </span>
          )
        }))}
      />
      {shown && <span style={{ ...text('sm'), color: G.muted }}>{shown.months.map((m) => m.label).join(' · ')}</span>}
      <span style={{ flex: 1 }} />
      {canEdit && !draft && (
        <Button type="primary" ghost onClick={() => setModal('new')}>
          + New quarter
        </Button>
      )}
      {/* while the running quarter still has months to approve, the draft cannot start: show nothing here */}
      {canEdit && draft && running?.phase !== 'active' && (
        <>
          <Button type="primary" onClick={() => setModal('start')}>
            Start {draft.name}
          </Button>
          <Popconfirm title={`Delete "${draft.name}" and its copied settings?`} onConfirm={remove}>
            <Button danger type="text" size="small">
              Delete draft
            </Button>
          </Popconfirm>
        </>
      )}
      {modal === 'new' && (
        <NewQuarterModal
          onClose={() => setModal(null)}
          onDone={(q) => {
            setModal(null);
            onChanged(q.id);
          }}
        />
      )}
      {modal === 'start' && draft && (
        <StartQuarterModal
          quarter={draft}
          running={running}
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            onChanged(null);
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- page

const MENU_TAG = { marginInlineEnd: 0, fontSize: 11, lineHeight: '18px', flexShrink: 0 };

// A rule set's sign-off, shown on its tab so it is clear what still needs management's yes.
function Sign({ ok }) {
  return (
    <Tag color={ok ? 'green' : 'orange'} style={MENU_TAG}>
      {ok ? 'confirmed' : 'not confirmed'}
    </Tag>
  );
}

// One tab's label: the name on the left (wraps if long), its status (if any) pushed to the right.
function TabLabel({ text: label, extra }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%' }}>
      <span style={{ minWidth: 0, whiteSpace: 'normal', lineHeight: 1.35 }}>{label}</span>
      {extra}
    </span>
  );
}

export default function GcrsSettings() {
  const { reload: reloadHeader } = useGcrs();
  const [params, setParams] = useSearchParams();
  const [cfg, setCfg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quarters, setQuarters] = useState([]);
  // the quarter whose settings are shown: null = the running one (a draft or a past quarter otherwise)
  const [quarterId, setQuarterId] = useState(() => Number(params.get('quarter')) || null);
  const screens = Grid.useBreakpoint();

  const loadConfig = useCallback(async () => {
    try {
      setSettingsQuarter(quarterId);
      setCfg(await getConfig());
    } catch (err) {
      toastError(errorMessages(err)[0]);
    } finally {
      setLoading(false);
    }
  }, [quarterId]);

  const loadQuarters = useCallback(async () => {
    try {
      setQuarters(await listQuarters());
    } catch {
      setQuarters([]); // an older server without quarters: the page still works on the running quarter
    }
  }, []);

  // after any save the header's "rules confirmed" count has to move too
  const reload = useCallback(async () => {
    await Promise.all([loadConfig(), loadQuarters()]);
    reloadHeader();
  }, [loadConfig, loadQuarters, reloadHeader]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    loadQuarters();
    return () => setSettingsQuarter(null); // other screens always work on the running quarter
  }, [loadQuarters]);

  // keep the chosen quarter in the URL next to the tab, so a reload stays on it
  const chooseQuarter = (id) => {
    setQuarterId(id);
    const next = new URLSearchParams(params);
    if (id) next.set('quarter', id);
    else next.delete('quarter');
    setParams(next, { replace: true });
  };

  // after a quarter is created / started / deleted: refresh everything and show the given quarter
  const onQuarterChanged = async (id) => {
    chooseQuarter(id);
    await loadQuarters();
    reloadHeader();
  };

  if (loading && !cfg)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  if (!cfg) return <Empty description="Settings could not be loaded. Has sql/gcrs_settings.sql been run on this database?" />;

  const unmappedDesignations = cfg.designations.filter((d) => !d.pool && d.employees > 0).length;
  const unmappedCategories = cfg.categories.filter((c) => !c.bucket).length;
  const signed = (code) => Boolean(cfg.kpis.find((k) => k.kpi_code === code)?.slabs_confirmed);
  const TAB_KEYS = ['quarter', 'kpis', 'slabs', 'nbd', 'overdue', 'inputkpis', 'payout', 'designations', 'categories'];
  const active = TAB_KEYS.includes(params.get('tab')) ? params.get('tab') : 'quarter';
  const side = screens.lg;

  return (
    <div style={{ padding: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <GSection>
        <style>{`
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav { margin-right: 0; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav .ant-tabs-nav-list { gap: 2px; padding-right: 12px; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav .ant-tabs-tab {
            margin: 0 !important;
            padding: 9px 12px;
            border-radius: 6px;
            color: ${G.body};
            white-space: normal;
            transition: background 0.15s;
          }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav .ant-tabs-tab:hover { background: ${G.rule}; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav .ant-tabs-tab-active { background: ${G.tealSoft}; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav .ant-tabs-tab-active .ant-tabs-tab-btn { font-weight: ${FW.bold}; color: ${G.teal}; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav .ant-tabs-ink-bar { display: none; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-nav .ant-tabs-tab-btn { width: 100%; text-align: left; font-size: ${FS.md}px; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-content-holder { padding-left: 28px; border-left: 1px solid ${G.line}; min-width: 0; }
          .gcrs-settings-tabs.ant-tabs-left > .ant-tabs-content-holder > .ant-tabs-content > .ant-tabs-tabpane { padding-left: 0 !important; }

          /* Tables on this page are small editing grids: light header, compact rows, no heavy navy band. */
          .gcrs-settings-tabs .ant-table { border: 1px solid ${G.line}; border-radius: 6px; overflow: hidden; }
          .gcrs-settings-tabs .ant-table-thead > tr > th,
          .gcrs-settings-tabs .ant-table-thead > tr > td {
            background: #f7f8fa !important;
            color: ${G.muted} !important;
            font-size: ${FS.xs}px !important;
            font-weight: ${FW.bold} !important;
            text-transform: uppercase;
            letter-spacing: .03em;
            padding: 9px 12px !important;
            border-bottom: 1px solid ${G.line} !important;
          }
          .gcrs-settings-tabs .ant-table-thead > tr > th::before { display: none !important; }
          .gcrs-settings-tabs .ant-table-tbody > tr > td,
          .gcrs-settings-tabs .ant-table-summary td {
            padding: 6px 12px !important;
            border-bottom: 1px solid ${G.rule} !important;
            font-size: ${FS.md}px;
          }
          .gcrs-settings-tabs .ant-table-tbody > tr:last-child > td { border-bottom: none !important; }
          .gcrs-settings-tabs .ant-table-tbody > tr:hover > td { background: #fafbfc !important; }
          .gcrs-settings-tabs .ant-table-tbody > tr.gcrs-row-changed > td { background: ${G.tealSoft} !important; }
          .gcrs-settings-tabs .ant-table-summary td { background: #f7f8fa !important; border-top: 1px solid ${G.line} !important; }
          .gcrs-settings-tabs .gcrs-remove { color: ${G.idle}; }
          .gcrs-settings-tabs .gcrs-remove:hover { color: ${G.red} !important; background: ${G.redSoft} !important; }
        `}</style>
        {quarters.length > 0 && (
          <QuarterBar
            quarters={quarters}
            selectedId={quarterId}
            onSelect={chooseQuarter}
            canEdit={cfg.can_edit}
            onChanged={onQuarterChanged}
          />
        )}
        <Tabs
          className="gcrs-settings-tabs"
          activeKey={active}
          onChange={(k) => {
            const next = new URLSearchParams(params);
            next.set('tab', k);
            setParams(next, { replace: true });
          }}
          tabPosition={side ? 'left' : 'top'}
          tabBarStyle={side ? { width: 290 } : undefined}
          items={[
            { key: 'quarter', label: <TabLabel text="Quarter & cut-off" />, children: <QuarterTab cfg={cfg} reload={reload} /> },
            { key: 'kpis', label: <TabLabel text="Marks per KPI" />, children: <KpisTab cfg={cfg} reload={reload} /> },
            {
              key: 'slabs',
              label: <TabLabel text="Sales & Product slabs" extra={<Sign ok={signed('sales_target') && signed('product_focus')} />} />,
              children: <SlabsTab cfg={cfg} reload={reload} />
            },
            {
              key: 'nbd',
              label: <TabLabel text="NBD quality" extra={<Sign ok={signed('nbd_quality')} />} />,
              children: <NbdTab cfg={cfg} reload={reload} />
            },
            {
              key: 'overdue',
              label: <TabLabel text="Overdue support" extra={<Sign ok={signed('overdue_support')} />} />,
              children: <OverdueTab cfg={cfg} reload={reload} />
            },
            {
              key: 'inputkpis',
              label: (
                <TabLabel
                  text="Expense, Execution & Conduct"
                  extra={<Sign ok={signed('expense_discipline') && signed('market_execution') && signed('clean_conduct')} />}
                />
              ),
              children: <InputKpiTab cfg={cfg} reload={reload} />
            },
            {
              key: 'payout',
              label: <TabLabel text="Payout" extra={<Sign ok={cfg.payout_rules.confirmed} />} />,
              children: <PayoutTab cfg={cfg} reload={reload} />
            },
            {
              key: 'designations',
              label: (
                <TabLabel
                  text="Job titles → pool"
                  extra={
                    unmappedDesignations ? (
                      <Tag color="orange" style={MENU_TAG}>
                        {unmappedDesignations} unmapped
                      </Tag>
                    ) : null
                  }
                />
              ),
              children: (
                <MappingTab
                  cfg={cfg}
                  reload={reload}
                  title="Job titles → pool"
                  nameField="name"
                  needsMapping={(d) => !d.pool && d.employees > 0}
                  rows={cfg.designations}
                  keyField="designation_id"
                  valueField="pool"
                  options={cfg.options.pools.map((p) => ({ label: p, value: p }))}
                  onSave={saveDesignations}
                  emptyText="No designations"
                  columns={[
                    { title: 'Designation', dataIndex: 'name', render: (v) => <Text strong>{v}</Text> },
                    { title: 'Active employees', dataIndex: 'employees', width: 140, align: 'right', render: fmt }
                  ]}
                />
              )
            },
            {
              key: 'categories',
              label: (
                <TabLabel
                  text="Product categories → bucket"
                  extra={
                    unmappedCategories ? (
                      <Tag color="orange" style={MENU_TAG}>
                        {unmappedCategories} unmapped
                      </Tag>
                    ) : null
                  }
                />
              ),
              children: (
                <MappingTab
                  cfg={cfg}
                  reload={reload}
                  title="Product categories → bucket"
                  nameField="category_name"
                  needsMapping={(c) => !c.bucket}
                  rows={cfg.categories}
                  keyField="category_name"
                  valueField="bucket"
                  options={cfg.options.buckets.map((b) => ({ label: BUCKET_LABEL[b], value: b }))}
                  onSave={saveCategories}
                  emptyText="No categories found in sales_report"
                  columns={[
                    { title: 'Category code', dataIndex: 'category_name', render: (v) => <Text strong>{v}</Text> },
                    { title: 'Sales rows', dataIndex: 'rows', width: 120, align: 'right', render: fmt }
                  ]}
                />
              )
            }
          ]}
        />
      </GSection>
    </div>
  );
}
