// project-imoports
import AuthForgotPasswordForm from '../../../sections/auth/AuthForgotPassword';

// ===========================|| AUTH - FORGOT PASSWORD V1 ||=========================== //

export default function ForgotPasswordPage() {
  return (
    <div className="auth-main">
      <div className="auth-wrapper v1">
        <div className="auth-form">
          <div className="position-relative">
            <div className="auth-bg">
              <span className="r"></span>
              <span className="r s"></span>
              <span className="r s"></span>
              <span className="r"></span>
            </div>
            <AuthForgotPasswordForm link="/login" />
          </div>
        </div>
      </div>
    </div>
  );
}
