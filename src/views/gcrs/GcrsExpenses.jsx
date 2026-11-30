import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AutoComplete,
  Button,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  TimePicker,
  Typography
} from 'antd';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';

import { FS, GHead, GSection, Note } from './gcrsUi';
import {
  addExpenseLine,
  deleteExpenseLine,
  deleteExpenses,
  errorMessages,
  getExpenseLines,
  getExpensePlaces,
  getExpenses,
  importExpenses,
  searchExpenseEmployees
} from '../../service/gcrs/gcrsService';
import { toastError, toastSuccess } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';
import { onlyNumberKeys } from '../../utils/gcrsHelpers';

const { Text } = Typography;

// Excel heading -> row key. Headings are matched ignoring case, spaces and dots.
const HEADINGS = [
  ['emp_id', ['empno', 'empid', 'employeeid', 'employeeno']],
  ['month', ['month', 'period']],
  ['date', ['date']],
  ['from', ['from']],
  ['from_time', ['fromtime']],
  ['to', ['to']],
  ['to_time', ['totime']],
  ['market', ['market', 'marketworked']],
  ['mode', ['mode', 'modeoftransport']],
  ['km', ['km', 'kmcovered']],
  ['local', ['localconveyance']],
  ['outstation', ['outstation', 'outstationtravel']],
  ['hotel', ['hotel', 'hotellodging']],
  ['meal', ['meal', 'mealfood']],
  ['other', ['other', 'otherifany']],
  ['total', ['total']],
  ['remarks', ['remarks', 'remark']]
];
const TEMPLATE_HEAD = [
  'Emp No',
  'Month',
  'Date',
  'From',
  'From Time',
  'To',
  'To Time',
  'Market',
  'Mode',
  'KM',
  'Local Conveyance',
  'Outstation',
  'Hotel',
  'Meal',
  'Other',
  'Total',
  'Remarks'
];

const key = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
const pad = (n) => String(n).padStart(2, '0');
const rupees = (n) => `₹ ${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const qty = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

// a typed Excel date comes in as a serial number (read from the serial so no timezone shifts the day);
// text like "2026-07" / "2026-07-13" is kept as it is
const serial = (v) => (typeof v === 'number' && v > 20000 ? XLSX.SSF.parse_date_code(v) : null);
const asMonth = (v) => {
  const d = serial(v);
  return d ? `${d.y}-${pad(d.m)}` : String(v ?? '').trim();
};
const asDate = (v) => {
  const d = serial(v);
  return d ? `${d.y}-${pad(d.m)}-${pad(d.d)}` : String(v ?? '').trim();
};
// a typed Excel time is a fraction of a day (8:30 = 0.354); text like "8:30" is kept as it is
const asTime = (v) => {
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const mins = Math.round(v * 24 * 60);
    return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
  }
  return String(v ?? '').trim();
};

function readRows(wb) {
  const sheet = wb.Sheets[wb.SheetNames.find((n) => key(n) === 'data') || wb.SheetNames[0]];
  const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });
  const head = (grid[0] || []).map(key);
  const col = {};
  HEADINGS.forEach(([k, names]) => {
    const i = head.findIndex((h) => names.includes(h));
    if (i >= 0) col[k] = i;
  });
  const missing = ['emp_id', 'month', 'total'].filter((k) => col[k] === undefined);
  if (missing.length) return { error: `The first row must have the headings ${TEMPLATE_HEAD.join(', ')}. Missing: ${missing.join(', ')}.` };

  const rows = [];
  grid.slice(1).forEach((r, i) => {
    if (!r || r.every((v) => v === null || String(v).trim() === '')) return;
    const get = (k) => (col[k] === undefined ? null : r[col[k]]);
    rows.push({
      row: i + 2,
      emp_id: get('emp_id'),
      month: asMonth(get('month')),
      date: asDate(get('date')),
      from: get('from'),
      from_time: asTime(get('from_time')),
      to: get('to'),
      to_time: asTime(get('to_time')),
      market: get('market'),
      mode: get('mode'),
      km: get('km'),
      local: get('local'),
      outstation: get('outstation'),
      hotel: get('hotel'),
      meal: get('meal'),
      other: get('other'),
      total: get('total'),
      remarks: get('remarks')
    });
  });
  return { rows };
}

function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    TEMPLATE_HEAD,
    [602, '2026-07', '2026-07-01', 'HANUMANGARH', '08:30', 'NOHAR', '10:00', 'MAIN MARKET', 'BUS', 170, 0, 210, 0, 0, 0, 210, ''],
    [602, '2026-07', '', '', '', '', '', '', '', 0, 5000, 0, 0, 0, 0, 5000, 'Local conveyance for the month']
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, 'field_expense_template.xlsx');
}

// Upload: the file is read in the browser, checked by the server (nothing saved), then saved on a second click.
function Upload({ onSaved }) {
  const fileRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState(null);
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setRows(null);
    setPreview(null);
    setErrors([]);
    setFileName('');
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    reset();
    setFileName(file.name);
    setBusy(true);
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const res = readRows(wb);
      if (res.error) {
        setErrors([res.error]);
        return;
      }
      const p = await importExpenses(res.rows, true);
      setRows(res.rows);
      setPreview(p);
      setErrors(p.errors || []);
    } catch (err) {
      setErrors(err?.response ? errorMessages(err) : ['This file could not be read. Use an .xlsx file.']);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const p = await importExpenses(rows, false);
      toastSuccess(`${p.lines} lines saved`);
      const months = [...new Set(p.groups.map((g) => g.month))];
      reset();
      onSaved(months);
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
    } finally {
      setBusy(false);
    }
  };

  const replacing = preview ? preview.groups.filter((g) => g.existing_lines > 0).length : 0;

  return (
    <GSection
      title="Upload Excel"
      sub={
        <>
          One row = one day. Columns: <b>{TEMPLATE_HEAD.join(', ')}</b>. The monthly local conveyance is its own row with an empty Date. The{' '}
          <b>Data</b> sheet made by the claim-sheet converter can be uploaded as it is. Uploading an employee + month again replaces what
          was saved for them.
        </>
      }
      extra={
        <Space wrap>
          <Button onClick={downloadTemplate}>Download template</Button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={onFile} />
          <Button type="primary" loading={busy && !preview} onClick={() => fileRef.current?.click()}>
            Choose file
          </Button>
        </Space>
      }
    >
      {errors.length > 0 && (
        <Note
          style={{ marginBottom: 12 }}
          type="error"
          showIcon
          title={`${fileName}: ${errors.length} problem(s). Fix the file and choose it again; nothing was saved.`}
          description={
            <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 240, overflow: 'auto' }}>
              {errors.slice(0, 100).map((m) => (
                <li key={m}>{m}</li>
              ))}
              {errors.length > 100 && <li>…and {errors.length - 100} more</li>}
            </ul>
          }
        />
      )}
      {preview && errors.length === 0 && (
        <>
          <Note
            style={{ marginBottom: 12 }}
            type={replacing ? 'warning' : 'info'}
            open
            title={`${fileName}: ${preview.lines} lines, ${preview.groups.length} employee-month(s), ${rupees(preview.total)}. Nothing is saved yet.`}
            description={replacing ? `${replacing} employee-month(s) already have lines; saving replaces them.` : undefined}
          />
          <Table
            size="small"
            rowKey={(g) => `${g.emp_id}|${g.month}`}
            dataSource={preview.groups}
            pagination={false}
            scroll={{ x: 700 }}
            columns={[
              { title: 'Emp No', dataIndex: 'emp_id', width: 90 },
              { title: 'Name', dataIndex: 'name' },
              { title: 'Month', dataIndex: 'month', width: 100 },
              { title: 'Lines', dataIndex: 'lines', width: 80, align: 'right' },
              { title: 'KM', dataIndex: 'km', width: 100, align: 'right', render: qty },
              { title: 'Total', dataIndex: 'total', width: 140, align: 'right', render: rupees },
              {
                title: '',
                dataIndex: 'existing_lines',
                width: 170,
                render: (v) => (v ? <Tag color="orange">replaces {v} saved lines</Tag> : <Tag color="green">new</Tag>)
              }
            ]}
          />
          <Space style={{ marginTop: 12 }}>
            <Button type="primary" loading={busy} onClick={save}>
              Save {preview.lines} lines
            </Button>
            <Button disabled={busy} onClick={reset}>
              Cancel
            </Button>
          </Space>
        </>
      )}
    </GSection>
  );
}

const AMOUNTS = [
  ['local', 'Local conveyance'],
  ['outstation', 'Outstation travel'],
  ['hotel', 'Hotel & lodging'],
  ['meal', 'Meal & food'],
  ['other', 'Other']
];
const MODES = ['BIKE', 'BUS', 'TRAIN', 'CAR', 'AUTO', 'OTHER'].map((value) => ({ value, label: value }));
const tight = { marginBottom: 12 };

const matchPlaces = (places, q) => {
  const part = String(q || '')
    .trim()
    .toUpperCase();
  return part
    ? places
        .filter((p) => p.includes(part))
        .slice(0, 20)
        .map((p) => ({ value: p }))
    : [];
};

// One place: city dropdown that also takes free text.
function PlaceInput({ value, onChange, places, placeholder }) {
  return <AutoComplete value={value} onChange={onChange} options={matchPlaces(places, value)} placeholder={placeholder} allowClear />;
}

// Several places, each a chip with a cross. Enter (or a pick from the list) adds one; any typed name is allowed.
function PlaceTags({ value, onChange, places, placeholder }) {
  const [q, setQ] = useState('');
  const clean = (list) => [...new Set(list.map((x) => String(x).trim().toUpperCase()).filter(Boolean))];
  return (
    <Select
      mode="tags"
      value={value || []}
      onChange={(v) => {
        onChange(clean(v));
        setQ('');
      }}
      searchValue={q}
      onSearch={setQ}
      filterOption={false}
      tokenSeparators={[',']}
      options={matchPlaces(places, q)}
      placeholder={placeholder}
      notFoundContent={null}
      allowClear
    />
  );
}

// Adds ONE line. Unlike an upload it never replaces what is already saved for the month.
function AddEntry({ open, month, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [places, setPlaces] = useState([]);
  const [emps, setEmps] = useState([]);
  const [saving, setSaving] = useState(false);
  const searchSeq = useRef(0);
  const empRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => empRef.current?.focus(), 150);
    if (!places.length)
      getExpensePlaces()
        .then(setPlaces)
        .catch(() => {});
  }, [open, places.length]);

  const findEmps = async (q) => {
    const seq = ++searchSeq.current;
    if (!q.trim()) return setEmps([]);
    try {
      const list = await searchExpenseEmployees(q);
      if (seq === searchSeq.current) setEmps(list);
    } catch {
      /* the picker just shows nothing */
    }
  };

  const values = Form.useWatch([], form) || {};
  const total = AMOUNTS.reduce((s, [k]) => s + (Number(values[k]) || 0), 0);
  // From / To / Mode are needed only for a travel line (Outstation travel filled)
  const travel = Number(values.outstation) > 0;
  const travelRule = (message) => ({
    validator: (_, v) => {
      const empty = Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim();
      return Number(form.getFieldValue('outstation')) > 0 && empty ? Promise.reject(new Error(message)) : Promise.resolve();
    }
  });

  const save = async () => {
    let v;
    try {
      v = await form.validateFields();
    } catch {
      return;
    }
    if (!(total > 0)) {
      toastError('Enter at least one amount');
      return;
    }
    setSaving(true);
    try {
      const m = v.date.format('YYYY-MM');
      const res = await addExpenseLine({
        emp_id: v.emp_id,
        month: m,
        date: v.date.format('YYYY-MM-DD'),
        from: v.from,
        from_time: v.from_time ? v.from_time.format('HH:mm') : '',
        to: (v.to || []).join(', '),
        to_time: v.to_time ? v.to_time.format('HH:mm') : '',
        market: v.market,
        mode: v.mode,
        km: v.km,
        ...Object.fromEntries(AMOUNTS.map(([k]) => [k, v[k]])),
        total: Math.round(total * 100) / 100,
        remarks: v.remarks
      });
      toastSuccess(`Saved ${rupees(res.total)} for ${res.name || res.emp_id}`);
      onSaved(m);
      form.resetFields();
      onClose();
    } catch (err) {
      toastError(errorMessages(err)[0]);
    } finally {
      setSaving(false);
    }
  };

  const money = (k, label) => (
    <Col xs={12} md={6} key={k}>
      <Form.Item name={k} label={label} style={tight}>
        <InputNumber min={0} max={10000000} precision={2} style={{ width: '100%' }} onKeyDown={onlyNumberKeys} placeholder="0" />
      </Form.Item>
    </Col>
  );

  return (
    <Modal
      open={open}
      title="Add expense entry"
      width={820}
      centered
      onCancel={onClose}
      forceRender
      footer={
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div style={{ marginRight: 'auto', fontSize: FS.xl }}>
            Total <b>{rupees(total)}</b>
          </div>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="primary" onClick={save} loading={saving}>
            Save
          </Button>
        </div>
      }
    >
      <Form form={form} layout="vertical" requiredMark>
        <Row gutter={12}>
          <Col xs={24} md={12}>
            <Form.Item name="emp_id" label="Employee" style={tight} rules={[{ required: true, message: 'Choose the employee' }]}>
              <Select
                ref={empRef}
                showSearch
                filterOption={false}
                onSearch={findEmps}
                placeholder="Name or Emp No"
                notFoundContent={null}
                options={emps.map((e) => ({ value: e.emp_id, label: `${e.emp_id} - ${e.name}` }))}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item name="date" label="Date" style={tight} rules={[{ required: true, message: 'Choose the date' }]}>
              <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} defaultPickerValue={dayjs(`${month}-01`)} />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item
              name="mode"
              label="Mode"
              style={tight}
              dependencies={['outstation']}
              required={travel}
              rules={[travelRule('Choose the mode')]}
            >
              <Select options={MODES} placeholder="Select" allowClear />
            </Form.Item>
          </Col>
          <Col xs={16} md={9}>
            <Form.Item
              name="from"
              label="From"
              style={tight}
              dependencies={['outstation']}
              required={travel}
              rules={[travelRule('Enter where the trip started')]}
            >
              <PlaceInput places={places} placeholder="City" />
            </Form.Item>
          </Col>
          <Col xs={8} md={3}>
            <Form.Item name="from_time" label="Time" style={tight}>
              <TimePicker
                format="HH:mm"
                minuteStep={5}
                needConfirm={false}
                suffixIcon={null}
                style={{ width: '100%' }}
                placeholder="08:30"
              />
            </Form.Item>
          </Col>
          <Col xs={16} md={9}>
            <Form.Item
              name="to"
              label="To"
              style={tight}
              dependencies={['outstation']}
              required={travel}
              rules={[travelRule('Add at least one place')]}
            >
              <PlaceTags places={places} placeholder="City" />
            </Form.Item>
          </Col>
          <Col xs={8} md={3}>
            <Form.Item
              name="to_time"
              label="Time"
              style={tight}
              dependencies={['from_time']}
              rules={[
                {
                  validator: (_, v) => {
                    const from = form.getFieldValue('from_time');
                    return v && from && v.format('HH:mm') <= from.format('HH:mm')
                      ? Promise.reject(new Error(`Must be after ${from.format('HH:mm')}`))
                      : Promise.resolve();
                  }
                }
              ]}
            >
              <TimePicker
                format="HH:mm"
                minuteStep={5}
                needConfirm={false}
                suffixIcon={null}
                style={{ width: '100%' }}
                placeholder="10:00"
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={18}>
            <Form.Item name="market" label="Market worked" style={tight}>
              <Input maxLength={255} placeholder="MAIN MARKET" />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item name="km" label="KM covered" style={tight}>
              <InputNumber min={0} max={10000000} precision={2} style={{ width: '100%' }} onKeyDown={onlyNumberKeys} placeholder="0" />
            </Form.Item>
          </Col>
          {AMOUNTS.map(([k, label]) => money(k, label))}
          <Col xs={24} md={18}>
            <Form.Item name="remarks" label="Remarks" style={tight}>
              <Input maxLength={255} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}

const NOWRAP = { whiteSpace: 'nowrap' };
const DASH = <Text type="secondary">—</Text>;
// money cell: an empty amount shows a dash so the real spend stands out
const amt = (v) => (Number(v) ? <span style={NOWRAP}>{rupees(v)}</span> : DASH);

// a place with its time underneath
function Place({ name, time }) {
  return (
    <div>
      <div>{name || DASH}</div>
      {time && (
        <Text type="secondary" style={{ fontSize: FS.xs }}>
          {time}
        </Text>
      )}
    </div>
  );
}

function Lines({ month, empId, canEnter, onChanged }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => {
    getExpenseLines(month, empId)
      .then(setRows)
      .catch((err) => {
        toastError(errorMessages(err)[0]);
        setRows([]);
      });
  }, [month, empId]);
  useEffect(() => {
    load();
  }, [load]);

  const remove = async (r) => {
    try {
      await deleteExpenseLine(r.id);
      toastSuccess('Line deleted');
      load();
      onChanged();
    } catch (err) {
      toastError(errorMessages(err)[0]);
    }
  };

  if (!rows) return <Spin size="small" />;
  return (
    <Table
      size="small"
      rowKey="id"
      dataSource={rows}
      pagination={false}
      scroll={{ x: 1400 }}
      columns={[
        {
          title: 'Date',
          dataIndex: 'expense_date',
          width: 105,
          render: (v) => <span style={NOWRAP}>{v ? dayjs(v).format('DD-MM-YYYY') : <Text type="secondary">Month</Text>}</span>
        },
        { title: 'From', dataIndex: 'from_place', width: 150, render: (v, r) => <Place name={v} time={r.from_time} /> },
        {
          title: 'To',
          dataIndex: 'to_place',
          width: 230,
          render: (v, r) => (
            <Place
              name={
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {String(v || '')
                    .split(',')
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((p) => (
                      <Tag key={p} style={{ margin: 0 }}>
                        {p}
                      </Tag>
                    ))}
                </span>
              }
              time={r.to_time}
            />
          )
        },
        { title: 'Market', dataIndex: 'market_area', width: 130, ellipsis: true },
        { title: 'Mode', dataIndex: 'transport_mode', width: 70 },
        { title: 'KM', dataIndex: 'km', width: 65, align: 'right', render: (v) => (Number(v) ? qty(v) : DASH) },
        { title: 'Local', dataIndex: 'local_conveyance', width: 90, align: 'right', render: amt },
        { title: 'Outstation', dataIndex: 'outstation_amount', width: 100, align: 'right', render: amt },
        { title: 'Hotel', dataIndex: 'hotel_amount', width: 85, align: 'right', render: amt },
        { title: 'Meal', dataIndex: 'meal_amount', width: 85, align: 'right', render: amt },
        { title: 'Other', dataIndex: 'other_amount', width: 85, align: 'right', render: amt },
        { title: 'Total', dataIndex: 'total_amount', width: 100, align: 'right', render: (v) => <b style={NOWRAP}>{rupees(v)}</b> },
        { title: 'Remarks', dataIndex: 'remarks', width: 160, ellipsis: { showTitle: true } },
        ...(canEnter
          ? [
              {
                title: '',
                width: 70,
                align: 'center',
                render: (_, r) => (
                  <Popconfirm title="Delete this line?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(r)}>
                    <Button size="small" danger type="link">
                      Delete
                    </Button>
                  </Popconfirm>
                )
              }
            ]
          : [])
      ]}
    />
  );
}

export default function GcrsExpenses() {
  const { month: gcrsMonth } = useGcrs();
  const [month, setMonth] = useState(gcrsMonth);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [linesKey, setLinesKey] = useState(0); // remounts open line lists after a new entry

  const load = useCallback(async () => {
    if (!month) return;
    setLoading(true);
    try {
      setData(await getExpenses(month));
    } catch (err) {
      toastError(errorMessages(err)[0]);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (r) => {
    try {
      await deleteExpenses(month, r.emp_id);
      toastSuccess(`Deleted ${r.name || r.emp_id} for ${month}`);
      load();
    } catch (err) {
      toastError(errorMessages(err)[0]);
    }
  };

  const onSaved = (months) => {
    if (months.length && !months.includes(month)) setMonth(months[0]);
    else load();
  };

  const onAdded = (m) => {
    setLinesKey((k) => k + 1);
    if (m !== month) setMonth(m);
    else load();
  };

  const canEnter = Boolean(data?.can_enter);

  return (
    <div style={{ padding: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <GHead
        title="Field expenses"
        sub="Each field member's daily expense lines from their reimbursement claim, uploaded from Excel."
        stats={
          data
            ? [
                { label: 'Employees', value: data.rows.length },
                { label: `Total ${month}`, value: rupees(data.total) }
              ]
            : []
        }
        onRefresh={load}
        loading={loading}
      />
      {canEnter && <Upload onSaved={onSaved} />}
      <GSection
        title="Saved expenses"
        extra={
          <Space wrap>
            {canEnter && (
              <Button type="primary" onClick={() => setAdding(true)}>
                + Add entry
              </Button>
            )}
            <DatePicker
              picker="month"
              allowClear={false}
              value={month ? dayjs(`${month}-01`) : null}
              onChange={(d) => d && setMonth(d.format('YYYY-MM'))}
            />
          </Space>
        }
      >
        {!data && loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : !data?.rows.length ? (
          <Empty description={`Nothing uploaded for ${month}`} />
        ) : (
          <Table
            size="small"
            rowKey="emp_id"
            loading={loading}
            dataSource={data.rows}
            scroll={{ x: 1000 }}
            pagination={{ pageSize: 20, showSizeChanger: false }}
            expandable={{
              expandedRowRender: (r) => (
                <Lines key={`${r.emp_id}-${linesKey}`} month={month} empId={r.emp_id} canEnter={canEnter} onChanged={load} />
              )
            }}
            columns={[
              { title: 'Emp No', dataIndex: 'emp_id', width: 90 },
              { title: 'Name', dataIndex: 'name', render: (v) => <b>{v || '—'}</b> },
              { title: 'Entries', dataIndex: 'lines', width: 70, align: 'right' },
              { title: 'KM', dataIndex: 'km', width: 90, align: 'right', render: (v) => (Number(v) ? qty(v) : DASH) },
              { title: 'Local', dataIndex: 'local_conveyance', width: 110, align: 'right', render: amt },
              { title: 'Outstation', dataIndex: 'outstation', width: 120, align: 'right', render: amt },
              { title: 'Hotel / Meal / Other', width: 170, align: 'right', render: (_, r) => amt(r.hotel + r.meal + r.other) },
              { title: 'Total', dataIndex: 'total', width: 130, align: 'right', render: (v) => <b style={NOWRAP}>{rupees(v)}</b> },
              ...(canEnter
                ? [
                    {
                      title: '',
                      width: 90,
                      render: (_, r) => (
                        <Popconfirm
                          title={`Delete all ${r.lines} lines of ${r.name || r.emp_id} for ${month}?`}
                          okText="Delete"
                          okButtonProps={{ danger: true }}
                          onConfirm={() => remove(r)}
                        >
                          <Button size="small" danger type="link">
                            Delete
                          </Button>
                        </Popconfirm>
                      )
                    }
                  ]
                : [])
            ]}
          />
        )}
      </GSection>
      <AddEntry open={adding} month={month} onClose={() => setAdding(false)} onSaved={onAdded} />
    </div>
  );
}
