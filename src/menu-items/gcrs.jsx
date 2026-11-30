// Sales Reward is the whole app, so its screens live in the sidebar, grouped by how often they are used:
// the month's work first, then the once-a-quarter setup, then help. Every screen needs the same right;
// each action inside is still gated by its own right on gcrs_backend.
// breadcrumbs: false -> the Sales Reward header (GcrsLayout) shows the page title and month instead.

const RIGHTS = ['GCRS SCORE SHEET'];
const item = (id, title, url, icon) => ({
  id,
  title,
  type: 'item',
  url,
  icon: <i className={`ph ${icon}`} />,
  rights: RIGHTS,
  breadcrumbs: false
});

const B = '/sales-reward';

const overview = {
  id: 'gcrs-overview',
  title: 'Sales Reward',
  type: 'group',
  children: [item('gcrs-home', 'Overview', B, 'ph-squares-four')]
};

const monthly = {
  id: 'gcrs-monthly',
  title: 'Monthly work',
  type: 'group',
  children: [
    item('gcrs-data', 'Data', `${B}/data`, 'ph-database'),
    item('gcrs-expenses', 'Expenses', `${B}/expenses`, 'ph-receipt'),
    item('gcrs-score-sheet', 'Score sheet', `${B}/score-sheet`, 'ph-table'),
    item('gcrs-month-run', 'Month run', `${B}/monthly-run`, 'ph-calendar-check')
  ]
};

const setup = {
  id: 'gcrs-setup',
  title: 'Setup',
  type: 'group',
  children: [
    item('gcrs-people', 'People', `${B}/people`, 'ph-users-three'),
    item('gcrs-kpis', 'KPIs', `${B}/kpis`, 'ph-target'),
    item('gcrs-settings', 'Settings', `${B}/settings`, 'ph-sliders-horizontal')
  ]
};

const help = {
  id: 'gcrs-help',
  title: 'Help',
  type: 'group',
  children: [item('gcrs-how-it-works', 'How it works', `${B}/how-it-works`, 'ph-question')]
};

export const GCRS_MENU = [overview, monthly, setup, help];
