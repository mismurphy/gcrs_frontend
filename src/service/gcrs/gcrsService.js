import api from '../../api/gcrsApi';

const BASE = '/api/gcrs';

/** Where the quarter stands: months with their status, and how many rule sets are confirmed. */
export const getOverview = async () => (await api.get(`${BASE}/overview`)).data.data;

/** Where one month stands: people, KPI coverage, inputs entered, sheets, payout. */
export const getMonthOverview = async (month) => (await api.get(`${BASE}/overview/month`, { params: { month } })).data.data;

/** Participants, eligibility and data issues for the quarter. Returns: { cutoff, quarter, summary, participants[] } */
export const getQuarterSetup = async (params = {}) => {
  const res = await api.get(`${BASE}/quarter-setup`, { params });
  return res.data.data;
};

/** KPI 1 (sales target) for one month, month = 'YYYY-MM' (omit for the quarter's first month). */
export const getSalesTargetKpi = async (month, params = {}) => {
  const res = await api.get(`${BASE}/kpi/sales-target`, { params: { ...params, month } });
  return res.data.data;
};

/** KPI 3 (product focus) for one month. */
export const getProductFocusKpi = async (month, params = {}) => {
  const res = await api.get(`${BASE}/kpi/product-focus`, { params: { ...params, month } });
  return res.data.data;
};

/** KPI 2 (NBD quality) for one month. */
export const getNbdKpi = async (month, params = {}) => {
  const res = await api.get(`${BASE}/kpi/nbd`, { params: { ...params, month } });
  return res.data.data;
};

/** One person's new dealers and the invoices behind their NBD points. */
export const getNbdDealers = async (month, userId) => {
  const res = await api.get(`${BASE}/kpi/nbd/dealers`, { params: { month, user_id: userId } });
  return res.data.data;
};

/** KPI 6 (overdue support) for one month. */
export const getOverdueKpi = async (month, params = {}) => {
  const res = await api.get(`${BASE}/kpi/overdue`, { params: { ...params, month } });
  return res.data.data;
};

/** Hand-entered flags for a month: [{ user_id, has_dispute, has_false_commitment }]. */
export const saveOverdueFlags = (month, flags) => api.put(`${BASE}/kpi/overdue/flags`, { month, flags });

/** The Score Sheet for one month: every KPI, the total and the payout (just your own row without the all-sheets right). */
export const getScoreSheet = async (month, live = false) =>
  (await api.get(`${BASE}/score-sheet`, { params: { month, live: live ? 1 : undefined } })).data.data;

/** Monthly Run: each month's state, what is blocking it, and the action log. */
export const getMonthlyRun = async () => (await api.get(`${BASE}/monthly-run`)).data.data;
export const closeMonth = (month, confirmWarnings) => api.post(`${BASE}/monthly-run/close`, { month, confirm_warnings: confirmWarnings });
export const reopenMonth = (month, reason) => api.post(`${BASE}/monthly-run/reopen`, { month, reason });
export const approveMonth = (month) => api.post(`${BASE}/monthly-run/approve`, { month });

/** KPI 4 / 5 / 7, one month each (they run on the Monthly Inputs). */
export const getMarketExecutionKpi = async (month) => (await api.get(`${BASE}/kpi/market-execution`, { params: { month } })).data.data;
export const getExpenseKpi = async (month) => (await api.get(`${BASE}/kpi/expense`, { params: { month } })).data.data;
export const getConductKpi = async (month) => (await api.get(`${BASE}/kpi/conduct`, { params: { month } })).data.data;

/** Monthly inputs: key = market_execution_score | salary | field_expense | red_line_case. */
export const getInputs = async (month, key) => (await api.get(`${BASE}/inputs`, { params: { month, key } })).data.data;
/** rows: [{ user_id, value }]; a null value clears that person's entry. */
export const saveInputs = (month, key, rows) => api.put(`${BASE}/inputs`, { month, key, rows });

/** Field expense lines. getExpenses: one row per employee for the month; dryRun = check only, save nothing. */
export const getExpenses = async (month) => (await api.get(`${BASE}/expenses`, { params: { month } })).data.data;
export const getExpenseLines = async (month, empId) =>
  (await api.get(`${BASE}/expenses/lines`, { params: { month, emp_id: empId } })).data.data;
export const importExpenses = async (rows, dryRun) => (await api.post(`${BASE}/expenses/import`, { rows, dry_run: dryRun })).data.data;
export const deleteExpenses = (month, empId) => api.delete(`${BASE}/expenses`, { params: { month, emp_id: empId } });
/** The single-entry form: add one line; the employee picker; the From / To place suggestions. */
export const addExpenseLine = async (line) => (await api.post(`${BASE}/expenses/line`, line)).data.data;
export const searchExpenseEmployees = async (q) => (await api.get(`${BASE}/expenses/employees`, { params: { q } })).data.data || [];
export const getExpensePlaces = async () => (await api.get(`${BASE}/expenses/places`)).data.data || [];
export const deleteExpenseLine = (id) => api.delete(`${BASE}/expenses/line/${id}`);

/** BM / State Heads for the Scope picker. Returns: [{ user_id, name, designation }] */
export const getHeads = async (params = {}) => {
  const res = await api.get(`${BASE}/heads`, { params });
  return res.data.data || [];
};

/** One BM / State Head and everyone below them. Returns: { person, scope, tree[] } */
export const getScope = async (userId, params = {}) => {
  const res = await api.get(`${BASE}/scope`, { params: { ...params, user_id: userId } });
  return res.data.data;
};

// ---- settings ----
// The Settings screen can work on a quarter being prepared (a draft) instead of the running one.
// It sets that quarter here; every settings call below then sends ?quarter_id=. null = the active quarter.
let settingsQuarterId = null;
export const setSettingsQuarter = (id) => {
  settingsQuarterId = id || null;
};
const sq = () => (settingsQuarterId ? { params: { quarter_id: settingsQuarterId } } : undefined);

export const getConfig = async () => {
  const res = await api.get(`${BASE}/config`, sq());
  return res.data.data;
};

export const saveQuarter = (quarter) => api.put(`${BASE}/config/quarter`, quarter, sq());
export const saveKpis = (kpis) => api.put(`${BASE}/config/kpis`, { kpis }, sq());
export const saveSlabs = (kpiCode, slabs) => api.put(`${BASE}/config/slabs/${kpiCode}`, { slabs }, sq());
export const confirmSlabs = (kpiCode) => api.post(`${BASE}/config/slabs/${kpiCode}/confirm`, null, sq());
export const savePayoutRules = (rules) => api.put(`${BASE}/config/payout-rules`, rules, sq());
export const confirmPayoutRules = () => api.post(`${BASE}/config/payout-rules/confirm`, null, sq());
export const saveInputKpiRules = (rules) => api.put(`${BASE}/config/input-kpi-rules`, rules, sq());
export const confirmInputKpiRules = () => api.post(`${BASE}/config/input-kpi-rules/confirm`, null, sq());
export const saveOverdueRules = (rules) => api.put(`${BASE}/config/overdue-rules`, rules, sq());
export const confirmOverdueRules = () => api.post(`${BASE}/config/overdue-rules/confirm`, null, sq());
export const saveNbdRules = (rules) => api.put(`${BASE}/config/nbd-rules`, rules, sq());
export const confirmNbdRules = () => api.post(`${BASE}/config/nbd-rules/confirm`, null, sq());
export const saveSchemeRules = (rules) => api.put(`${BASE}/config/scheme-rules`, rules, sq());
export const confirmSchemeRules = () => api.post(`${BASE}/config/scheme-rules/confirm`, null, sq());
export const freezeScope = () => api.post(`${BASE}/config/scope/freeze`, null, sq());
export const unfreezeScope = () => api.delete(`${BASE}/config/scope/freeze`, sq());
// designation / category maps are shared by every quarter: always the running quarter's lock
export const saveDesignations = (mappings) => api.put(`${BASE}/config/designations`, { mappings });
export const saveCategories = (mappings) => api.put(`${BASE}/config/categories`, { mappings });

// ---- quarters: draft (being prepared) -> active (running) -> completed ----
export const listQuarters = async () => (await api.get(`${BASE}/quarters`)).data.data || [];
/** input: { name?, start_month?, eligibility_cutoff?, min_score? }; anything left out gets the server's default. */
export const createQuarter = async (input = {}) => (await api.post(`${BASE}/quarters`, input)).data.data;
export const deleteQuarter = (id) => api.delete(`${BASE}/quarters/${id}`);
export const startQuarter = async (id) => (await api.post(`${BASE}/quarters/${id}/start`)).data.data;

/** The server sends every validation message in `errors`; fall back to its single message. */
export const errorMessages = (err) => {
  const body = err?.response?.data;
  if (body?.errors?.length) return body.errors;
  return [body?.message || err?.message || 'Something went wrong'];
};

/** One person across the whole quarter (defaults to you): { person, view_all, quarter, months[{ month, label, source, status, row }] }. */
export const getPersonStatement = async (userId) =>
  (await api.get(`${BASE}/score-sheet/person`, { params: { user_id: userId || undefined } })).data.data;
