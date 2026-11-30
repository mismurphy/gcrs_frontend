import { createBrowserRouter } from 'react-router-dom';

import PagesRoutes from './PagesRoutes';
import ProtectedRoute from '../components/ProtectedRoute';
import GcrsRoutes from './GcrsRoutes';
import UserProfileRoute from './UserProfileRoute';

// ==============================|| ROUTING RENDER ||============================== //

const protectedRoutes = [GcrsRoutes, UserProfileRoute];

const router = createBrowserRouter(
  [
    PagesRoutes, // Login page - accessible without authentication (at / and /login)
    {
      element: <ProtectedRoute />,
      children: protectedRoutes
    }
  ],
  {
    basename: import.meta.env.VITE_APP_BASE_NAME
  }
);

export default router;
