import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import './Login.css';
import backgroundVideo from '../assets/vid.mp4';
import toast from 'react-hot-toast';
import { registerDemoUser } from '../utils/demoStore';

// Pakistani mobile number: exactly 11 digits, starting with "03"
const PK_PHONE_REGEX = /^03\d{9}$/;

const Signup = () => {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePhoneChange = (e) => {
    setPhone(e.target.value.replace(/\D/g, '').slice(0, 11));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!PK_PHONE_REGEX.test(phone)) {
      setError('Enter a valid Pakistani phone number (11 digits, starting with 03).');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    const res = registerDemoUser({
      fullName: fullName.trim(),
      phone,
      email,
      password,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    toast.success('Demo account created!');
    navigate('/');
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

        {/* RIGHT SIDE: The Signup Form */}
        <div className="cs-login-form-side">
          <div className="cs-login-card">
            <div className="cs-login-card__glow" aria-hidden="true" />

            <div className="cs-login-header">
              <h2>Create your account</h2>
              <p>Join CallSense AI (Demo Mode)</p>
            </div>

            {error && <div className="cs-login-error">{error}</div>}

            <form className="cs-form-stack" onSubmit={handleSubmit} noValidate={false}>
              <div className="cs-field">
                <label htmlFor="cs-fullname">Full Name</label>
                <input
                  id="cs-fullname"
                  type="text"
                  placeholder="Your full name"
                  className="cs-input"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="cs-field">
                <label htmlFor="cs-phone">Phone Number</label>
                <input
                  id="cs-phone"
                  type="tel"
                  inputMode="numeric"
                  placeholder="03XXXXXXXXX"
                  className="cs-input"
                  required
                  autoComplete="tel"
                  maxLength={11}
                  value={phone}
                  onChange={handlePhoneChange}
                />
              </div>

              <div className="cs-field">
                <label htmlFor="cs-email">Email Address</label>
                <input
                  id="cs-email"
                  type="email"
                  placeholder="you@example.com"
                  className="cs-input"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="cs-field">
                <label htmlFor="cs-password">Password</label>
                <div className="cs-password-wrapper">
                  <input
                    id="cs-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create a password"
                    className="cs-input"
                    required
                    autoComplete="new-password"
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

              <div className="cs-field">
                <label htmlFor="cs-confirm-password">Confirm Password</label>
                <div className="cs-password-wrapper">
                  <input
                    id="cs-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Re-enter your password"
                    className="cs-input"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="cs-eye-btn"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <FiEyeOff size={19} /> : <FiEye size={19} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="cs-submit-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Creating account…' : 'Sign Up'}
              </button>
            </form>

            <p className="cs-auth-footer">
              Already have an account?{' '}
              <Link to="/login" className="cs-auth-link">Log in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;
