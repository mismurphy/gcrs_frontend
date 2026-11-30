import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Checkbox, Empty, Input, InputNumber, Space, Spin, Table, Tabs, Tag, Typography } from 'antd';
import * as XLSX from 'xlsx';

import { GHead, GSection, InfoTip, Note } from './gcrsUi';
import { errorMessages, getInputs, getMonthOverview, saveInputs } from '../../service/gcrs/gcrsService';
import { toastError, toastSuccess } from '../../utils/alerts';
import { useGcrs } from './GcrsContext';

const { Text } = Typography;

const KINDS = [
  {
    key: 'market_execution_score',
    label: 'Ratings',
    unit: 'rating',
    help: "A field member's rating for the month, from 0 up to the scale in Settings."
  },
  { key: 'salary', label: 'Salaries', unit: '₹', help: "A field member's monthly cost (CTC / salary)." },
  {
    key: 'field_expense',
    label: 'Field expenses',
    unit: '₹',
    help: "A field member's field expenses for the month. When the member has lines on the Expenses screen, their total is used and the typed value is ignored; type a value only for someone with no lines."
  },
  {
    key: 'red_line_case',
    label: 'Red-line cases',
    unit: 'case',
    help: 'Tick a person who has a validated red-line case this month. They lose the Clean conduct marks.'
  }
];

const normName = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

// One kind of input for one month: a grid to type into, or an Excel / CSV file to read in the browser.
// The file is parsed here; only the resulting rows are sent to the server, and the file itself never leaves this page.
function InputGrid({ kind, month }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState({}); // user_id -> value (number | null) for what was edited or imported
  const [errors, setErrors] = useState([]);
  const [notes, setNotes] = useState([]); // import messages (not errors)
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getInputs(month, kind.key));
      setDraft({});
    } catch (err) {
      toastError(errorMessages(err)[0]);
    } finally {
      setLoading(false);
    }
  }, [month, kind.key]);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit = Boolean(data?.can_enter) && !data?.locked;
  const shown = (r) => (draft[r.user_id] !== undefined ? draft[r.user_id] : r.value);
  const changed = useMemo(
    () => (data ? data.rows.filter((r) => draft[r.user_id] !== undefined && draft[r.user_id] !== r.value) : []),
    [data, draft]
  );

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.rows.filter(
      (r) =>
        !q ||
        String(r.name || '')
          .toLowerCase()
          .includes(q)
    );
  }, [data, search]);

  const setValue = (r, v) => setDraft((d) => ({ ...d, [r.user_id]: v === undefined ? null : v }));

  const save = async () => {
    setSaving(true);
    setErrors([]);
    try {
      await saveInputs(
        data.month,
        kind.key,
        changed.map((r) => ({ user_id: r.user_id, value: draft[r.user_id] }))
      );
      toastSuccess('Saved');
      await load();
    } catch (err) {
      const msgs = errorMessages(err);
      setErrors(msgs);
      toastError(msgs[0]);
    } finally {
      setSaving(false);
    }
  };

  // Excel / CSV with a "Name" column and a "Value" column. Names must match a person in the list exactly
  // (ignoring case and extra spaces); anything that does not is reported, never guessed.
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNotes([]);
    setErrors([]);
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      const pick = (row, name) => row[Object.keys(row).find((k) => normName(k) === name)];
      if (!raw.length || pick(raw[0], 'name') === undefined || pick(raw[0], 'value') === undefined) {
        setErrors(['The file needs a header row with a "Name" column and a "Value" column.']);
        return;
      }
      const byName = new Map();
      data.rows.forEach((r) => byName.set(normName(r.name), [...(byName.get(normName(r.name)) || []), r]));
      const next = {};
      const msgs = [];
      raw.forEach((row, i) => {
        const nm = normName(pick(row, 'name'));
        if (!nm) return;
        const hits = byName.get(nm) || [];
        const line = `Row ${i + 2} (${pick(row, 'name')})`;
        if (hits.length !== 1) {
          msgs.push(`${line}: ${hits.length ? 'matches more than one person' : 'no such person in this list'}, skipped.`);
          return;
        }
        const val = pick(row, 'value');
        if (val === '' || val === null) {
          next[hits[0].user_id] = null; // an empty cell clears the entry
        } else if (Number.isFinite(Number(val))) {
          next[hits[0].user_id] = Number(val);
        } else {
          msgs.push(`${line}: "${val}" is not a number, skipped.`);
        }
      });
      setDraft((d) => ({ ...d, ...next }));
      setNotes([
        `${Object.keys(next).length} row(s) read from ${file.name}. Review them below, then press Save. Nothing is saved yet.`,
        ...msgs
      ]);
    } catch {
      setErrors(['This file could not be read. Use an .xlsx or .csv file.']);
    }
  };

  if (loading && !data)
    return (
      <div style={{ textAlign: 'center', padding: 40 }}>
        <Spin />
      </div>
    );
  if (!data) return <Empty description="No data" />;

  const isCase = kind.key === 'red_line_case';
  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
      render: (v) => <Text strong>{v}</Text>
    },
    { title: 'Position', dataIndex: 'position', width: 140 },
    {
      title: isCase ? 'Validated case' : `Value (${kind.unit})`,
      width: 180,
      render: (_, r) =>
        isCase ? (
          <Checkbox checked={shown(r) === 1} disabled={!canEdit} onChange={(e) => setValue(r, e.target.checked ? 1 : null)} />
        ) : (
          <InputNumber
            style={{ width: 150 }}
            min={0}
            max={kind.key === 'market_execution_score' ? data.scale : 10000000}
            precision={2}
            disabled={!canEdit}
            value={shown(r)}
            onChange={(v) => setValue(r, v)}
          />
        )
    },
    ...(kind.key === 'field_expense'
      ? [
          {
            title: 'From Expenses upload (used)',
            dataIndex: 'from_lines',
            align: 'right',
            width: 200,
            render: (v) =>
              v === null || v === undefined ? <Text type="secondary">-</Text> : <Tag color="blue">₹{Number(v).toLocaleString('en-IN')}</Tag>
          }
        ]
      : []),
    {
      title: '',
      width: 110,
      render: (_, r) =>
        draft[r.user_id] !== undefined && draft[r.user_id] !== r.value ? (
          <Tag color="blue">Unsaved</Tag>
        ) : shown(r) !== null ? (
          <Tag color="green">Entered</Tag>
        ) : (
          <Tag>Empty</Tag>
        )
    }
  ];

  return (
    <>
      <div className="d-flex align-items-center gap-1 mb-2" style={{ fontSize: 13, color: '#5b6b79' }}>
        {data.scale ? `Scale: 0 to ${data.scale}` : kind.label}
        <InfoTip text={kind.help} />
      </div>
      {errors.length > 0 && (
        <Note
          style={{ marginBottom: 12 }}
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
      {notes.length > 0 && (
        <Note
          style={{ marginBottom: 12 }}
          type="info"
          showIcon
          message={notes[0]}
          description={
            notes.length > 1 ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {notes.slice(1).map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            ) : undefined
          }
        />
      )}
      <Space wrap style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <Input.Search
          allowClear
          placeholder="Search name"
          style={{ width: 260 }}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        {canEdit ? (
          <Space wrap>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={onFile} />
            <Button onClick={() => fileRef.current?.click()} title="Reads the file in your browser. Columns: Name, Value.">
              Import Excel / CSV
            </Button>
            <Text type="secondary">
              {data.filled} entered{data.from_lines_count ? ` · ${data.from_lines_count} from Expenses upload` : ''}
              {changed.length ? ` · ${changed.length} unsaved` : ''}
            </Text>
            <Button type="primary" loading={saving} disabled={!changed.length} onClick={save}>
              Save
            </Button>
          </Space>
        ) : (
          <Text type="secondary">
            {data.locked
              ? data.month_status !== 'open'
                ? `${data.month_code} is ${data.month_status}: reopen it on the Close month screen to change inputs`
                : 'Quarter is frozen'
              : 'View only (entering needs the GCRS DATA ENTRY right)'}
          </Text>
        )}
      </Space>
      <Table
        size="small"
        rowKey="user_id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 640 }}
        pagination={{ current: page, pageSize: 20, onChange: setPage, showSizeChanger: false }}
      />
    </>
  );
}

// Which KPI each kind of input feeds, so it is clear why a number is being asked for.
const FEEDS = {
  market_execution_score: 'Market execution',
  salary: 'Expense discipline',
  field_expense: 'Expense discipline',
  red_line_case: 'Clean conduct'
};

export default function GcrsInputs() {
  const { month } = useGcrs();
  const [params, setParams] = useSearchParams();
  const [counts, setCounts] = useState({});

  // how many people already have a value, for the tab labels
  useEffect(() => {
    let cancelled = false;
    getMonthOverview(month)
      .then((d) => !cancelled && setCounts(Object.fromEntries(d.inputs.map((i) => [i.key, i]))))
      .catch(() => {
        /* the tabs work without the counts */
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const active = KINDS.some((k) => k.key === params.get('tab')) ? params.get('tab') : KINDS[0].key;

  return (
    <div style={{ padding: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <GHead
        title="Enter data"
        sub="Numbers that exist in no other system: type them here or import an Excel / CSV with the columns Name and Value (the file is read in your browser, never uploaded). Then open KPIs to see the marks."
      />
      <GSection>
        <Tabs
          activeKey={active}
          onChange={(k) => setParams({ tab: k }, { replace: true })}
          destroyInactiveTabPane
          items={KINDS.map((k) => {
            const c = counts[k.key];
            return {
              key: k.key,
              label: (
                <span>
                  {k.label}{' '}
                  {c && (
                    <Tag color={c.entered >= c.expected ? 'green' : 'orange'} style={{ marginInlineStart: 4 }}>
                      {c.entered}/{c.expected}
                    </Tag>
                  )}
                </span>
              ),
              children: (
                <>
                  <Text style={{ display: 'block', marginBottom: 8 }}>
                    Feeds the <b>{FEEDS[k.key]}</b> KPI.
                  </Text>
                  <InputGrid kind={k} month={month} />
                </>
              )
            };
          })}
        />
      </GSection>
    </div>
  );
}
