import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import Swal from 'sweetalert2';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';

// react-bootstrap
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Image from 'react-bootstrap/Image';
import InputGroup from 'react-bootstrap/InputGroup';
import Spinner from 'react-bootstrap/Spinner';
import Stack from 'react-bootstrap/Stack';

// project-imports
import MainCard from 'components/MainCard';
import { passwordSchema } from 'utils/validationSchema';

// assets
import DarkLogo from 'assets/images/Logo_New.png';

// ==============================|| RESET PASSWORD FORM ||============================== //

export default function AuthResetPasswordForm({ className, link }) {
  const navigate = useNavigate();
  const location = useLocation();
  const baseURL = import.meta.env.VITE_API_URL;

  // get email + otp from VerifyOtpForm
  const { email, otp } = location.state || {};

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors }
  } = useForm();

  // ✅ Without a verified email + otp there is nothing to reset - send back
  useEffect(() => {
    if (!email || !otp) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, otp, navigate]);

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const response = await fetch(`${baseURL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, password: data.password })
      });

      const result = await response.json();

      if (!response.ok) {
        Swal.fire({
          icon: 'error',
          title: 'Failed!',
          text: result.message || 'Could not reset password.'
        });
      } else {
        Swal.fire({
          icon: 'success',
          title: 'Password Reset!',
          text: '🎉 You can now login with your new password.'
        }).then(() => {
          navigate(link || '/login', { replace: true });
        });
      }
    } catch (err) {
      console.error('Error resetting password:', err);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Something went wrong. Please try again later.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainCard className="mb-0">
      <div className="text-center">
        <Image src={DarkLogo} alt="Logo" />
      </div>
      <Form onSubmit={handleSubmit(onSubmit)}>
        <h4 className={`text-center f-w-500 mt-4 mb-2 ${className}`}>Reset Password</h4>
        <p className={`text-center text-muted mb-4 ${className}`}>
          Set a new password for <strong>{email}</strong>.
        </p>

        {/* New Password */}
        <Form.Group className="mb-3">
          <InputGroup hasValidation>
            <Form.Control
              type={showPassword ? 'text' : 'password'}
              placeholder="New Password"
              autoFocus
              {...register('password', passwordSchema)}
              isInvalid={!!errors.password}
            />
            <Button type="button" onClick={() => setShowPassword((prev) => !prev)}>
              {showPassword ? <i className="ti ti-eye" /> : <i className="ti ti-eye-off" />}
            </Button>
            <Form.Control.Feedback type="invalid">{errors.password?.message}</Form.Control.Feedback>
          </InputGroup>
        </Form.Group>

        {/* Confirm Password */}
        <Form.Group className="mb-3">
          <InputGroup hasValidation>
            <Form.Control
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="Confirm Password"
              {...register('confirmPassword', {
                required: 'Please confirm your password',
                validate: (value) => value === getValues('password') || 'Both Passwords must match!'
              })}
              isInvalid={!!errors.confirmPassword}
            />
            <Button type="button" onClick={() => setShowConfirmPassword((prev) => !prev)}>
              {showConfirmPassword ? <i className="ti ti-eye" /> : <i className="ti ti-eye-off" />}
            </Button>
            <Form.Control.Feedback type="invalid">{errors.confirmPassword?.message}</Form.Control.Feedback>
          </InputGroup>
        </Form.Group>

        <div className="text-center mt-4">
          <Button type="submit" className="shadow px-sm-4" disabled={loading}>
            {loading ? (
              <>
                <Spinner as="span" animation="border" size="sm" className="me-2" />
                Resetting...
              </>
            ) : (
              'Reset Password'
            )}
          </Button>
        </div>

        {/* Back to login */}
        <Stack direction="horizontal" className="justify-content-between align-items-end mt-4">
          <h6 className={`f-w-500 mb-0 ${className}`}>Changed your mind?</h6>
          <a href={link || '/login'} className="link-primary">
            Back to Login
          </a>
        </Stack>
      </Form>
    </MainCard>
  );
}

AuthResetPasswordForm.propTypes = { className: PropTypes.string, link: PropTypes.string };
