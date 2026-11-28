import PropTypes from 'prop-types';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

// react-bootstrap
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Image from 'react-bootstrap/Image';
import InputGroup from 'react-bootstrap/InputGroup';
import Stack from 'react-bootstrap/Stack';

// third-party
import { useForm } from 'react-hook-form';
import Swal from 'sweetalert2';

// project-imports
import MainCard from 'components/MainCard';
import { emailSchema, passwordSchema } from 'utils/validationSchema';
import { useAuthContext } from '../../context/AuthContext';

// assets
import DarkLogo from 'assets/images/Logo_New.png';
// delay work popup
import DelayWork from 'sections/delay_work/delayWork';
import BrandOverlay, { OVERLAY_MIN_MS } from 'components/common/BrandOverlay';

import api from '../../api/index';
// ==============================|| AUTH LOGIN FORM ||============================== //

export default function AuthLoginForm({ className, link, forgotPasswordLink }) {
  const [showPassword, setShowPassword] = useState(false);
  const [showDelayWork, setShowDelayWork] = useState(false); // Add this state
  const [loggedInUser, setLoggedInUser] = useState(null); // Add this state
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [welcoming, setWelcoming] = useState(false);
  const [welcomeName, setWelcomeName] = useState('');
  const navigate = useNavigate();
  const { setUserRights } = useAuthContext();
  const baseURL = import.meta.env.VITE_API_URL;

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm();

  const togglePasswordVisibility = () => {
    setShowPassword((prevState) => !prevState);
  };


  // ✅ Handle login with backend
  const onSubmit = async (data) => {
    const startedAt = Date.now();
    setIsLoggingIn(true);
    try {
      const response = await fetch(`${baseURL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      const result = await response.json();


      if (!response.ok) {
        Swal.fire({
          icon: 'error',
          title: 'Login Failed',
          text: result.message || 'Invalid email or password'
        });
      } else {

        localStorage.setItem("authToken", result.token);
        localStorage.setItem("userid", result.user.id);
        localStorage.setItem("emp_id", result.user.emp_id);

        localStorage.setItem("username", result.user.name);
        setUserRights(result?.user?.rights)
        //find length of workflow if > 0 then show delay work
        const userId = result.user.id;
        // Switch the branded screen to the welcome message while the pending
        // workflow check runs.
        setWelcomeName((result.user.name || '').split(' ')[0]);
        setWelcoming(true);
        const workflowresponse = await api.get(`/api/order-master/order-pending-workflow/${userId}`);
        // Keep the branded screen up until the mark has finished drawing.
        // Measuring from the start of the submit means a fast login and a slow
        // one both take the same time on screen instead of the animation being
        // cut short.
        const remaining = Math.max(0, OVERLAY_MIN_MS - (Date.now() - startedAt));
        setTimeout(() => {
          if (workflowresponse.data.data.length > 0) {
            setWelcoming(false); // the delay work popup has to be visible
            setShowDelayWork(true); // Show the delay work popup
          } else {
            navigate('/sales-reward');
          }
        }, remaining);

      }
    } catch (err) {
      console.error('Error during login:', err);
      setWelcoming(false);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Something went wrong. Please try again.'
      });
    } finally {
      setIsLoggingIn(false);
    }
  };
  const handleDelayWorkClose = () => {
    setShowDelayWork(false);
    // Navigate to dashboard after closing delay work popup
    navigate('/sales-reward');
  };
  return (
    <MainCard className="mb-0">
      <BrandOverlay
        open={isLoggingIn || welcoming}
        title={welcoming ? `Welcome back${welcomeName ? `, ${welcomeName}` : ''}` : 'Signing you in'}
        subtitle={welcoming ? 'Opening your dashboard.' : 'Checking your credentials.'}
      />
      <div className="text-center">
        <a>
          <Image src={DarkLogo} alt="img" />
        </a>
      </div>
      <Form onSubmit={handleSubmit(onSubmit)}>
        <h4 className={`text-center f-w-500 mt-4 mb-3 ${className}`}>Login</h4>
        <Form.Group className="mb-3" controlId="formEmail">
          <Form.Control
            type="email"
            placeholder="Email Address"
            {...register('email', emailSchema)}
            isInvalid={!!errors.email}
            className={className && 'bg-transparent border-white text-white border-opacity-25 '}
          />
          <Form.Control.Feedback type="invalid">{errors.email?.message}</Form.Control.Feedback>
        </Form.Group>
        <Form.Group className="mb-3" controlId="formPassword">
          <InputGroup>
            <Form.Control
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              {...register('password', passwordSchema)}
              isInvalid={!!errors.password}
              className={className && 'bg-transparent border-white text-white border-opacity-25 '}
            />
            <Button onClick={togglePasswordVisibility} type="button">
              {showPassword ? <i className="ti ti-eye" /> : <i className="ti ti-eye-off" />}
            </Button>
          </InputGroup>
          <Form.Control.Feedback type="invalid">{errors.password?.message}</Form.Control.Feedback>
        </Form.Group>

        <Stack direction="horizontal" className="mt-1 justify-content-between align-items-center">
          <Form.Group controlId="customCheckc1">
            <Form.Check
              type="checkbox"
              label="Remember me?"
              defaultChecked
              className={`input-primary ${className ? className : 'text-muted'} `}
            />
          </Form.Group>
          <a href={forgotPasswordLink} className={`text-secondary f-w-400 mb-0 ${className}`}>
            Forgot Password?
          </a>
        </Stack>
        <div className="text-center mt-4">
          <Button type="submit" className="shadow px-sm-4">
            Login
          </Button>
        </div>
      </Form>
      {/* Delay Work Popup */}
      <DelayWork
        show={showDelayWork}
        onClose={handleDelayWorkClose}
        userId={loggedInUser?.id}
        empId={loggedInUser?.emp_id}
      />
    </MainCard>
  );
}

AuthLoginForm.propTypes = {
  className: PropTypes.string,
  link: PropTypes.string,
  forgotPasswordLink: PropTypes.string
};
