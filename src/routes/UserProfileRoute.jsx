import { lazy } from 'react';

// project-imports
import Loadable from 'components/Loadable';
import DashboardLayout from 'layout/Dashboard';

const ChangePasswordPage = Loadable(lazy(() => import('../views/ChangePassword')));
const UserProfilePage = Loadable(lazy(() => import('../views/UserProfile')));

// ==============================|| ACCOUNT ROUTING ||============================== //

const UserProfileRoute = {
  path: '/',
  element: <DashboardLayout />,
  children: [
    {
      path: 'profile',
      element: <UserProfilePage />
    },
    {
      path: 'change-password',
      element: <ChangePasswordPage />
    }
  ]
};

export default UserProfileRoute;
