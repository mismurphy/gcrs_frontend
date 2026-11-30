import { Link, Outlet, useLocation } from 'react-router-dom';
import { ConfigProvider, Empty, Spin } from 'antd';

import { GcrsProvider, useGcrs } from './GcrsContext';
import { PATHS } from './gcrsGuide';
import { FS, G, MonthSwitch, Note, page } from './gcrsUi';

// The screens are picked from the sidebar (menu-items/gcrs.jsx). This header only says which screen
// you are on, which month you are looking at, and whether setup still needs attention.
const TITLES = {
  [PATHS.home]: 'Overview',
  [PATHS.data]: 'Data',
  [PATHS.expenses]: 'Expenses',
  [PATHS.kpis]: 'KPIs',
  [PATHS.sheet]: 'Score sheet',
  [PATHS.run]: 'Month run',
  [PATHS.people]: 'People',
  [PATHS.settings]: 'Settings',
  [`${PATHS.home}/how-it-works`]: 'How it works'
};

// screens that look at ONE month show the month switch; the others are about the whole quarter
const MONTH_SCREENS = [PATHS.home, PATHS.data, PATHS.kpis, PATHS.sheet];

function Shell() {
  const { overview, error, month, months, setMonth } = useGcrs();
  const { pathname } = useLocation();

  if (error && !overview) {
    return (
      <div style={{ padding: 16 }}>
        <Note
          type="error"
          showIcon
          title="Sales Reward could not be loaded"
          description={`${error}. If this is a new database, run sql/gcrs_settings.sql first.`}
        />
      </div>
    );
  }
  if (!overview)
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Spin size="large" />
      </div>
    );
  if (!months.length) return <Empty description="This quarter has no months" />;

  const path = pathname.replace(/\/$/, '');
  const showMonth = MONTH_SCREENS.includes(path);
  const title = TITLES[path] || 'Sales Reward';
  const unconfirmed = overview.rules.unconfirmed.length;
  // Settings is where they are confirmed and the Overview explains it in its own notice
  const showRulesChip = unconfirmed > 0 && path !== PATHS.settings && path !== PATHS.home;

  return (
    <div className="gcrs-root" style={page}>
      {/* the app's page header: title + breadcrumb, same as the main frontend */}
      <div className="page-header mb-3">
        <div className="page-block d-flex flex-wrap align-items-center" style={{ gap: '8px 16px' }}>
          <div className="page-header-title" style={{ flex: '1 1 auto', minWidth: 0 }}>
            <h5 className="mb-1">{title}</h5>
            <ul className="breadcrumb mb-0">
              <li className="breadcrumb-item">
                <Link to={PATHS.home}>Sales Reward</Link>
              </li>
              {path !== PATHS.home && <li className="breadcrumb-item active">{title}</li>}
            </ul>
          </div>
          {showRulesChip && (
            <Link
              to={PATHS.settings}
              title="Rule sets that have not been confirmed yet"
              className="gcrs-pill gcrs-pill--todo"
              style={{ fontSize: FS.sm, padding: '6px 12px' }}
            >
              <i className="ph ph-warning-circle" aria-hidden="true" />
              {unconfirmed} {unconfirmed === 1 ? 'rule set' : 'rule sets'} to confirm
            </Link>
          )}
          {showMonth && <MonthSwitch months={months} value={month} onChange={setMonth} />}
        </div>
      </div>
      {overview.quarter.status === 'frozen' && (
        <Note
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          title={
            overview.next_quarter
              ? `${overview.quarter.name} is completed. “${overview.next_quarter.name}” is being prepared: start it in Settings.`
              : `${overview.quarter.name} is completed. Create the next quarter in Settings.`
          }
        />
      )}
      <Outlet />
    </div>
  );
}

// antd buttons on these screens (and in their dialogs, which render outside the page) use the sidebar colour
const BUTTON_THEME = {
  components: {
    Button: { colorPrimary: G.nav, colorPrimaryHover: '#4e5f80', colorPrimaryActive: '#323e54', primaryShadow: 'none' }
  }
};

export default function GcrsLayout() {
  return (
    <ConfigProvider theme={BUTTON_THEME}>
      <GcrsProvider>
        <Shell />
      </GcrsProvider>
    </ConfigProvider>
  );
}
