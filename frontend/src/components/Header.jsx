import React, { useState, useRef, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  FiBell,
  FiUser,
  FiSettings,
  FiLogOut,
  FiPhoneCall,
  FiShield,
} from "react-icons/fi";
import "./Header.css";

const Header = ({ userName = "Guest", hasNotifications = true }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Check if the user is currently logged in
  const isLoggedIn = !!localStorage.getItem("userId");
  const isAdmin = localStorage.getItem("userRole") === "admin";
  const initial = userName?.trim()?.charAt(0)?.toUpperCase() || "?";

  const toggleDropdown = () => setIsDropdownOpen((prev) => !prev);

  // Logout Logic
  const handleLogout = () => {
    localStorage.removeItem("userId"); // Clear the user's session
    localStorage.removeItem("userName");
    localStorage.removeItem("userRole");
    setIsDropdownOpen(false);
    navigate("/");
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="cs-header">
      <div className="cs-header__inner">
        
        {/* Left: Brand */}
        <Link to="/" className="cs-brand">
          <span className="cs-brand__icon">
            <FiPhoneCall />
          </span>
          <span className="cs-brand__text">
            CallSense <span className="cs-brand__accent">AI</span>
          </span>
        </Link>

        {/* Center: Primary Navigation */}
        <nav className="cs-nav">
          <NavLink
            to="/"
            className={({ isActive }) =>
              "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
            }
          >
              Home
          </NavLink>
          
          {/* Only show "My Tickets" if logged in */}
          {isLoggedIn && (
            <NavLink
              to="/customer/tickets"
              className={({ isActive }) =>
                "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
              }
            >
              My Tickets
            </NavLink>
          )}

          <NavLink
            to="/services"
            className={({ isActive }) =>
              "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
            }
          >
            Services
          </NavLink>

          <NavLink
            to="/about"
            className={({ isActive }) =>
              "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
            }
          >
            About
          </NavLink>

            <NavLink
              to="/contact"
              className={({ isActive }) =>
                "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
              }
            >
              Contact
            </NavLink>

        </nav>
        {/* Right: User Utilities / Login */}
        <div className="cs-utilities">
          {isLoggedIn ? (
            // LOGGED IN VIEW: Notifications and Profile Dropdown
            <>
              {/* Notifications Button */}
              <button
                type="button"
                className="cs-bell"
                aria-label="Notifications"
                onClick={() => navigate('/customer/notifications')}
              >
                <FiBell />
                {hasNotifications && <span className="cs-bell__badge" />}
              </button>

              <div className="cs-profile" ref={dropdownRef}>
                <button
                  type="button"
                  className="cs-avatar"
                  onClick={toggleDropdown}
                  aria-haspopup="true"
                  aria-expanded={isDropdownOpen}
                  aria-label="Open profile menu"
                >
                  {initial}
                </button>

                <div
                  className={
                    "cs-dropdown" + (isDropdownOpen ? " cs-dropdown--open" : "")
                  }
                >
                  {/* Admin Portal Item (visible for admin demo account) */}
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        className="cs-dropdown__item"
                        onClick={() => navigate('/admin/ad_dashboard')}
                      >
                        <FiShield className="cs-dropdown__icon" style={{ color: "#00f5d4" }} />
                        <span style={{ color: "#00f5d4", fontWeight: "700" }}>Admin Portal</span>
                      </button>

                      <div className="cs-dropdown__divider" />
                    </>
                  )}

                  {/* Profile Item */}
                  <button
                    type="button"
                    className="cs-dropdown__item"
                    onClick={() => navigate('/customer/profile')}
                  >
                    <FiUser className="cs-dropdown__icon" />
                    <span>My Profile</span>
                  </button>

                  {/* Settings Item */}
                  <button
                    type="button"
                    className="cs-dropdown__item"
                    onClick={() => navigate('/customer/setting')}
                  >
                    <FiSettings className="cs-dropdown__icon" />
                    <span>Settings</span>
                  </button>

                  <div className="cs-dropdown__divider" />

                  {/* Logout Item */}
                  <button 
                    type="button" 
                    className="cs-dropdown__item cs-dropdown__item--danger"
                    onClick={handleLogout}
                  >
                    <FiLogOut className="cs-dropdown__icon" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            // GUEST VIEW: Login Button
            <button 
              className="cs-header__login-btn"
              onClick={() => navigate('/login')}
              style={{
                backgroundColor: 'var(--cs-accent-primary, #b5179e)',
                color: '#fff',
                padding: '8px 20px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'background-color 0.2s ease'
              }}
            >
              Login
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
