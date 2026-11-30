import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import DashboardLayout from 'layout/Dashboard';
import Loadable from 'components/Loadable';

// One "Sales Reward" module: a shared header (quarter, month, order of work) around these screens.
const GcrsLayout = Loadable(lazy(() => import('../views/gcrs/GcrsLayout')));
const GcrsHome = Loadable(lazy(() => import('../views/gcrs/GcrsHome')));
const GcrsQuarterSetup = Loadable(lazy(() => import('../views/gcrs/GcrsQuarterSetup')));
const GcrsInputs = Loadable(lazy(() => import('../views/gcrs/GcrsInputs')));
const GcrsKpis = Loadable(lazy(() => import('../views/gcrs/GcrsKpis')));
const GcrsMonthlyRun = Loadable(lazy(() => import('../views/gcrs/GcrsMonthlyRun')));
const GcrsScoreSheet = Loadable(lazy(() => import('../views/gcrs/GcrsScoreSheet')));
const GcrsHowItWorks = Loadable(lazy(() => import('../views/gcrs/GcrsHowItWorks')));
const GcrsSettings = Loadable(lazy(() => import('../views/gcrs/GcrsSettings')));
const GcrsExpenses = Loadable(lazy(() => import('../views/gcrs/GcrsExpenses')));

const B = '/sales-reward';
const kpi = (code) => <Navigate to={`${B}/kpis?kpi=${code}`} replace />;

const GcrsRoutes = {
  path: '/',
  children: [
    {
      path: '/',
      element: <DashboardLayout />,
      children: [
        {
          path: 'sales-reward',
          element: <GcrsLayout />,
          children: [
            { index: true, element: <GcrsHome /> },
            { path: 'people', element: <GcrsQuarterSetup /> },
            { path: 'data', element: <GcrsInputs /> },
            { path: 'expenses', element: <GcrsExpenses /> },
            { path: 'kpis', element: <GcrsKpis /> },
            { path: 'monthly-run', element: <GcrsMonthlyRun /> },
            { path: 'score-sheet', element: <GcrsScoreSheet /> },
            { path: 'settings', element: <GcrsSettings /> },
            { path: 'how-it-works', element: <GcrsHowItWorks /> },

            { path: 'quarter-setup', element: <Navigate to={`${B}/people`} replace /> },
            { path: 'inputs', element: <Navigate to={`${B}/data`} replace /> },
            { path: 'sales-target', element: kpi('sales_target') },
            { path: 'nbd', element: kpi('nbd_quality') },
            { path: 'product-focus', element: kpi('product_focus') },
            { path: 'overdue', element: kpi('overdue_support') },
            { path: 'input-kpis', element: kpi('expense_discipline') }
          ]
        }
      ]
    }
  ]
};

export default GcrsRoutes;
