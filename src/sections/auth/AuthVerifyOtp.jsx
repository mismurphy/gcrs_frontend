import { useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import Swal from 'sweetalert2';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';

// react-bootstrap
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Image from 'react-bootstrap/Image';
import Spinner from 'react-bootstrap/Spinner';
import Stack from 'react-bootstrap/Stack';

// project-imports
import MainCard from 'components/MainCard';
import { emailSchema } from 'utils/validationSchema';

// assets
import DarkLogo from 'assets/images/Logo_New.png';

const RESEND_WAIT_SECONDS = 60;

// ==============================|| VERIFY OTP FORM ||============================== //

export default function AuthVerifyOtpForm({ className, link }) {
  const navigate = useNavigate();
  const location = useLocation();
  const baseURL = import.meta.env.VITE_API_URL;

  // email passed from ForgotPassword
  const email = location.state?.email || '';

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_WAIT_SECONDS);

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm({ defaultValues: { email } });

  // ✅ Reaching this page directly (no email in state) makes no sense - send back
  useEffect(() => {
    if (!email) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, navigate]);

  // ✅ Resend cooldown ticker
  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const response = await fetch(`${baseURL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email, otp: data.otp })
      });

      const result = await response.json();

      if (!response.ok) {
        Swal.fire({
          icon: 'error',
          title: 'Failed!',
          text: result.message || 'Invalid OTP.'
        });
      } else {
        Swal.fire({
          icon: 'success',
          title: 'OTP Verified!',
          text: '✅ You can now reset your password.'
        }).then(() => {
          // Navigate to reset password page, carry email + otp
          navigate('/reset-password', { state: { email: data.email, otp: data.otp } });
        });
      }
    } catch (err) {
      console.error('Error verifying OTP:', err);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Something went wrong. Try again later.'
      });
    } finally {
      setLoading(false);
    }
  };

  // ✅ Resend OTP to the same email
  const handleResend = async () => {
    setResending(true);
    try {
      const response = await fetch(`${baseURL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const result = await response.json();

      if (!response.ok) {
        Swal.fire({
          icon: 'error',
          title: 'Failed!',
          text: result.message || 'Could not resend OTP.'
        });
      } else {
        setSecondsLeft(RESEND_WAIT_SECONDS);
        Swal.fire({
          icon: 'success',
          title: 'OTP Resent!',
          text: '📩 A new OTP has been sent to your email.',
          timer: 1500
        });
      }
    } catch (err) {
      console.error('Error resending OTP:', err);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Something went wrong. Try again later.'
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <MainCard className="mb-0">
      <div className="text-center">
        <Image src={DarkLogo} alt="Logo" />
      </div>
      <Form onSubmit={handleSubmit(onSubmit)}>
        <h4 className={`text-center f-w-500 mt-4 mb-2 ${className}`}>Verify OTP</h4>
        <p className={`text-center text-muted mb-4 ${className}`}>
          We sent a one time password to <strong>{email}</strong>.
        </p>

        {/* Email */}
        <Form.Group className="mb-3">
          <Form.Control
            type="email"
            placeholder="Email Address"
            {...register('email', emailSchema)}
            isInvalid={!!errors.email}
            readOnly
          />
          <Form.Control.Feedback type="invalid">{errors.email?.message}</Form.Control.Feedback>
        </Form.Group>

        {/* OTP */}
        <Form.Group className="mb-3">
          <Form.Control
            type="text"
            inputMode="numeric"
            maxLength={6}
            autoFocus
            placeholder="Enter OTP"
            {...register('otp', {
              required: 'OTP is required',
              pattern: { value: /^\d{4,6}$/, message: 'OTP must be 4 to 6 digits' }
            })}
            isInvalid={!!errors.otp}
          />
          <Form.Control.Feedback type="invalid">{errors.otp?.message}</Form.Control.Feedback>
        </Form.Group>

        <div className="text-center mt-4">
          <Button type="submit" className="shadow px-sm-4" disabled={loading}>
            {loading ? (
              <>
                <Spinner as="span" animation="border" size="sm" className="me-2" />
                Verifying...
              </>
            ) : (
              'Verify OTP'
            )}
          </Button>
        </div>

        {/* Resend */}
        <div className="text-center mt-3">
          {secondsLeft > 0 ? (
            <h6 className={`f-w-400 mb-0 text-muted ${className}`}>Resend OTP in {secondsLeft}s</h6>
          ) : (
            <Button variant="link" className="link-primary p-0" onClick={handleResend} disabled={resending}>
              {resending ? 'Resending...' : 'Resend OTP'}
            </Button>
          )}
        </div>

        {/* Back to login */}
        <Stack direction="horizontal" className="justify-content-between align-items-end mt-4">
          <h6 className={`f-w-500 mb-0 ${className}`}>Entered a wrong email?</h6>
          <a href={link || '/forgot-password'} className="link-primary">
            Start Over
          </a>
        </Stack>
      </Form>
    </MainCard>
  );
}

AuthVerifyOtpForm.propTypes = { className: PropTypes.string, link: PropTypes.string };
