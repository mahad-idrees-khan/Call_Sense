import React, { useState, useRef, useEffect } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  FiBell,
  FiUser,
  FiSettings,
  FiLogOut,
  FiPhoneCall,
  FiShield,
  FiMenu,
  FiX,
} from "react-icons/fi";
import "./Header.css";

const Header = ({ userName = "Guest", hasNotifications = true }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);
  const headerRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Check if the user is currently logged in
  const isLoggedIn = !!localStorage.getItem("userId");
  const isAdmin = localStorage.getItem("userRole") === "admin";
  const initial = userName?.trim()?.charAt(0)?.toUpperCase() || "?";

  const toggleDropdown = () => {
    setIsMobileMenuOpen(false);
    setIsDropdownOpen((prev) => !prev);
  };

  const toggleMobileMenu = () => {
    setIsDropdownOpen(false);
    setIsMobileMenuOpen((prev) => !prev);
  };

  // Logout Logic
  const handleLogout = () => {
    localStorage.removeItem("userId"); // Clear the user's session
    localStorage.removeItem("userName");
    localStorage.removeItem("userRole");
    setIsDropdownOpen(false);
    setIsMobileMenuOpen(false);
    navigate("/");
  };

  // Close menus on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsDropdownOpen(false);
  }, [location.pathname]);

  // Close dropdown & mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  const navLinks = (
    <>
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
        }
        onClick={() => setIsMobileMenuOpen(false)}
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
          onClick={() => setIsMobileMenuOpen(false)}
        >
          My Tickets
        </NavLink>
      )}

      <NavLink
        to="/services"
        className={({ isActive }) =>
          "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
        }
        onClick={() => setIsMobileMenuOpen(false)}
      >
        Services
      </NavLink>

      <NavLink
        to="/about"
        className={({ isActive }) =>
          "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
        }
        onClick={() => setIsMobileMenuOpen(false)}
      >
        About
      </NavLink>

      <NavLink
        to="/contact"
        className={({ isActive }) =>
          "cs-nav__link" + (isActive ? " cs-nav__link--active" : "")
        }
        onClick={() => setIsMobileMenuOpen(false)}
      >
        Contact
      </NavLink>
    </>
  );

  return (
    <header className="cs-header" ref={headerRef}>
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

        {/* Center: Primary Navigation (Desktop) */}
        <nav className="cs-nav" aria-label="Primary navigation">
          {navLinks}
        </nav>

        {/* Right: User Utilities / Login + Mobile Menu Toggle */}
        <div className="cs-utilities">
          {isLoggedIn ? (
            <>
              {/* Notifications Button */}
              <button
                type="button"
                className="cs-bell"
                aria-label="Notifications"
                onClick={() => navigate("/customer/notifications")}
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
                        onClick={() => navigate("/admin/ad_dashboard")}
                      >
                        <FiShield
                          className="cs-dropdown__icon"
                          style={{ color: "#00f5d4" }}
                        />
                        <span style={{ color: "#00f5d4", fontWeight: "700" }}>
                          Admin Portal
                        </span>
                      </button>

                      <div className="cs-dropdown__divider" />
                    </>
                  )}

                  {/* Profile Item */}
                  <button
                    type="button"
                    className="cs-dropdown__item"
                    onClick={() => navigate("/customer/profile")}
                  >
                    <FiUser className="cs-dropdown__icon" />
                    <span>My Profile</span>
                  </button>

                  {/* Settings Item */}
                  <button
                    type="button"
                    className="cs-dropdown__item"
                    onClick={() => navigate("/customer/setting")}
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
            <button
              type="button"
              className="cs-header__login-btn"
              onClick={() => navigate("/login")}
            >
              Login
            </button>
          )}

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            className="cs-mobile-toggle"
            onClick={toggleMobileMenu}
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <FiX /> : <FiMenu />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <nav
        className={
          "cs-mobile-drawer" +
          (isMobileMenuOpen ? " cs-mobile-drawer--open" : "")
        }
        aria-label="Mobile navigation"
      >
        <div className="cs-mobile-drawer__links">{navLinks}</div>
      </nav>
    </header>
  );
};

export default Header;
