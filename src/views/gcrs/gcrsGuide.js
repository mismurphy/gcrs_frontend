// Plain-language text the Sales Reward screens use to explain themselves: what each KPI measures,
// where its numbers come from, and what a person has to do about gaps. Kept in one place so the
// Overview, the KPI screens and the Score Sheet all say the same thing.

const BASE = '/sales-reward';

export const PATHS = {
  home: BASE,
  people: `${BASE}/people`,
  data: `${BASE}/data`,
  expenses: `${BASE}/expenses`,
  kpis: `${BASE}/kpis`,
  run: `${BASE}/monthly-run`,
  sheet: `${BASE}/score-sheet`,
  settings: `${BASE}/settings`
};

export const dataLink = (tab) => `${PATHS.data}?tab=${tab}`;
export const kpiLink = (kpi) => `${PATHS.kpis}?kpi=${kpi}`;
export const settingsLink = (tab) => `${PATHS.settings}?tab=${tab}`;

// key = the KPI code the server uses
export const KPI_GUIDE = {
  sales_target: {
    label: 'Sales target',
    tab: 'sales_target',
    measures: 'How much each person sold this month compared with their monthly target.',
    from: 'Your sales records, and the monthly targets already kept for each SE and TSM / ASM. A BM / State Head’s target is the sum of their team’s.',
    todo: 'Nothing to type in. Someone marked “No target” has no target row for this month; it has to be added to the targets table.',
    links: [{ text: 'Change the slab table', to: settingsLink('slabs') }]
  },
  nbd_quality: {
    label: 'NBD quality',
    tab: 'nbd_quality',
    measures:
      'New business: new dealers created, their first big invoice, and their repeat invoices, shared across the field members of the team.',
    from: 'The customer list and the invoices of those customers.',
    todo: 'Nothing to type in. A new dealer with no salesperson mapped earns points for nobody: map it to a salesperson in the sales team mapping.',
    links: [{ text: 'Change the NBD rules', to: settingsLink('nbd') }]
  },
  product_focus: {
    label: 'Product focus',
    tab: 'product_focus',
    measures: 'Whether the team sold the right mix: LED, Wire and MCB & others against their own targets.',
    from: 'Sales split by product category, and the LED / Wire / MCB targets.',
    todo: 'Nothing to type in. If a product category shows as “not mapped”, tell the system which bucket it belongs to.',
    links: [
      { text: 'Map product categories', to: settingsLink('categories') },
      { text: 'Change the slab table', to: settingsLink('slabs') }
    ]
  },
  expense_discipline: {
    label: 'Expense discipline',
    tab: 'expense_discipline',
    measures: 'What the team costs (salary + field expense) as a % of what it sold. Lower is better.',
    from: 'Salary that YOU enter for each field member, field expense from the expense lines uploaded on the Expenses screen (or typed in for someone with no lines), and the sales.',
    todo: 'Enter a salary for every field member for this month, and upload their expense lines.',
    links: [
      { text: 'Enter salaries', to: dataLink('salary') },
      { text: 'Upload expense lines', to: PATHS.expenses },
      { text: 'Enter field expenses', to: dataLink('field_expense') },
      { text: 'Change the bands', to: settingsLink('inputkpis') }
    ]
  },
  market_execution: {
    label: 'Market execution',
    tab: 'market_execution',
    measures:
      'How well the field members worked the market, as a rating given by Sales Ops. A team is scored on the average of its members.',
    from: 'The ratings that YOU enter for each field member.',
    todo: 'Enter a rating for every field member for this month.',
    links: [
      { text: 'Enter ratings', to: dataLink('market_execution_score') },
      { text: 'Change the rating scale', to: settingsLink('inputkpis') }
    ]
  },
  overdue_support: {
    label: 'Overdue support',
    tab: 'overdue_support',
    measures:
      'How much of the team’s dealers’ money is overdue, compared with sales. Plus marks for no validated dispute and no false commitment.',
    from: 'The overdue amounts already held for each customer. The dispute and false-commitment ticks are entered on this screen.',
    todo: 'Tick “Dispute” or “False commitment” for anyone it applies to. The overdue figures are today’s picture, so read this at month end.',
    links: [{ text: 'Change the overdue rules', to: settingsLink('overdue') }]
  },
  clean_conduct: {
    label: 'Clean conduct',
    tab: 'clean_conduct',
    measures: 'Full marks unless a validated red-line case is recorded against the person.',
    from: 'Cases that YOU record. Nobody loses marks without an entry.',
    todo: 'Tick a person only when a case has been validated.',
    links: [{ text: 'Record a case', to: dataLink('red_line_case') }]
  }
};

// the order the KPIs are shown everywhere
export const KPI_ORDER = [
  'sales_target',
  'nbd_quality',
  'product_focus',
  'expense_discipline',
  'market_execution',
  'overdue_support',
  'clean_conduct'
];

export const MONTH_STATUS = {
  open: { color: 'blue', text: 'Open' },
  closed: { color: 'orange', text: 'Closed' },
  approved: { color: 'green', text: 'Approved' }
};
