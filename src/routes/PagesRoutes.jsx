import { lazy } from 'react';

import AuthLayout from 'layout/Auth';
import Loadable from 'components/Loadable';
import LoginPage from '../views/auth/login/Login';

// forgot password flow
const ForgotPasswordPage = Loadable(lazy(() => import('../views/auth/forgotPassword/ForgotPassword')));
const VerifyOtpPage = Loadable(lazy(() => import('../views/auth/verifyOtp/VerifyOtp')));
const ResetPasswordPage = Loadable(lazy(() => import('../views/auth/resetPassword/ResetPassword')));

// ==============================|| AUTH PAGES ROUTING ||============================== //

const PagesRoutes = {
  path: '/',
  children: [
    {
      path: '/',
      element: <AuthLayout />,
      children: [
        {
          path: '/', // This makes login the default page
          element: <LoginPage />
        },
        {
          path: 'login', // Also available at /login
          element: <LoginPage />
        },
        {
          path: 'forgot-password',
          element: <ForgotPasswordPage />
        },
        {
          path: 'verify-otp',
          element: <VerifyOtpPage />
        },
        {
          path: 'reset-password',
          element: <ResetPasswordPage />
        }
      ]
    }
  ]
};

export default PagesRoutes;