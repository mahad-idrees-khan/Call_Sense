import { useState } from 'react';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import './Login.css';
import backgroundVideo from '../assets/vid.mp4';
import toast from 'react-hot-toast';
import { useNavigate, Link } from 'react-router-dom';
import { authenticateDemoUser } from '../utils/demoStore';

const Login = () => {
  const navigate = useNavigate();

  // State for inputs and errors
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const performLogin = (userInput, passInput) => {
    setError('');
    const result = authenticateDemoUser(userInput, passInput);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    if (result.user.role === 'admin') {
      toast.success('Welcome back, Admin!');
      navigate('/admin/ad_dashboard');
    } else {
      toast.success(`Welcome back, ${result.user.name}!`);
      navigate('/');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    performLogin(username, password);
  };

  const handleDemoQuickFill = (demoUser, demoPass) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="cs-login-page">
      <div className="cs-login-split">

        {/* LEFT SIDE: Ambient video panel */}
        <div className="cs-login-media">
          <video
            autoPlay
            loop
            muted
            playsInline
            className="cs-login-media__video"
          >
            <source src={backgroundVideo} type="video/mp4" />
          </video>
          <div className="cs-login-media__overlay" />
          <div className="cs-login-media__caption">
            <h3>CallSense AI</h3>
            <p>Voice-powered mobile repair, handled end to end.</p>
          </div>
        </div>

        {/* RIGHT SIDE: The Login Form */}
        <div className="cs-login-form-side">
          <div className="cs-login-card">
            <div className="cs-login-card__glow" aria-hidden="true" />

            <div className="cs-login-header">
              <h2>Welcome to CallSense AI</h2>
              <p>Sign in with demo credentials</p>
            </div>

            {/* Display Error Message */}
            {error && (
              <div className="cs-login-error">
                {error}
              </div>
            )}

            {/* Form */}
            <form className="cs-form-stack" onSubmit={handleSubmit}>
              <div className="cs-field">
                <label htmlFor="cs-username">Username</label>
                <input
                  id="cs-username"
                  type="text"
                  placeholder="customer or admin"
                  className="cs-input"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>

              <div className="cs-field">
                <label htmlFor="cs-password">Password</label>
                <div className="cs-password-wrapper">
                  <input
                    id="cs-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    className="cs-input"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="cs-eye-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <FiEyeOff size={19} /> : <FiEye size={19} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="cs-submit-btn">
                Sign In
              </button>
            </form>

            {/* Demo Quick-Fill Credentials */}
            <div className="cs-divider">
              <span>DEMO ACCOUNTS</span>
            </div>

            <div className="cs-demo-creds">
              <button
                type="button"
                className="cs-demo-pill"
                onClick={() => handleDemoQuickFill('customer', 'customer123')}
              >
                <span className="cs-demo-pill__role">Customer</span>
                <span className="cs-demo-pill__cred">customer / customer123</span>
              </button>
              <button
                type="button"
                className="cs-demo-pill"
                onClick={() => handleDemoQuickFill('admin', 'admin123')}
              >
                <span className="cs-demo-pill__role">Admin</span>
                <span className="cs-demo-pill__cred">admin / admin123</span>
              </button>
            </div>

            <p className="cs-auth-footer">
              Don't have an account?{' '}
              <Link to="/signup" className="cs-auth-link">Sign up</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
