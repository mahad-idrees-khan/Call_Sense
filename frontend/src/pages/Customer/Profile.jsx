import React, { useState, useEffect } from "react";
import Header from "../../components/Header";
import { FiUser, FiMail, FiPhone, FiMapPin, FiSave } from "react-icons/fi";
import "./Profile.css";
import { getDemoProfile, saveDemoProfile } from "../../utils/demoStore";

export default function Profile() {
  const loggedInName = localStorage.getItem("userName") || "Customer";
  const userId = localStorage.getItem("userId"); // Grab the user's ID

  // Start with empty strings instead of hardcoded data
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    address: "",
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  // 1. Load demo user data from local demo store
  useEffect(() => {
    if (!userId) {
      setIsLoading(false);
      return;
    }
    const data = getDemoProfile(userId);
    setFormData({
      fullName: data.fullName || data.name || "",
      email: data.email || "",
      phone: data.phone || "",
      address: data.address || "",
    });
    setIsLoading(false);
  }, [userId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // 2. Save changes locally in demo store
  const handleSubmit = (e) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveMessage("");

    const cleanPhone = formData.phone.replace(/\s+/g, "");
    const phoneRegex = /^03\d{9}$/;
    if (!phoneRegex.test(cleanPhone)) {
      setSaveMessage("Invalid phone number! Must be 11 digits and start with 03 (e.g., 03021245685).");
      setIsSaving(false);
      return;
    }

    saveDemoProfile(userId, { ...formData, phone: cleanPhone });
    setSaveMessage("Profile updated successfully.");
    setIsSaving(false);
  };

  return (
    <div className="profile-page">
      <Header userName={loggedInName} />

      <main className="profile-content">
        <div className="profile-card">
          <div className="profile-card__glow" aria-hidden="true" />

          <div className="profile-card__header">
            <div className="profile-avatar">
              {formData.fullName?.trim()?.charAt(0)?.toUpperCase() || "?"}
            </div>
            <div>
              <h1 className="profile-card__title">My Profile</h1>
              <p className="profile-card__subtitle">Manage your personal details</p>
            </div>
          </div>

          {isLoading ? (
             <p style={{textAlign: "center", color: "#a99cc0"}}>Loading profile...</p>
          ) : (
            <form className="profile-form" onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="fullName">
                  <FiUser className="form-field__icon" />
                  Full Name
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="email">
                  <FiMail className="form-field__icon" />
                  Email Address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  disabled
                  readOnly
                  className="form-field__disabled"
                />
                <span className="form-field__hint">Your login email can't be changed here.</span>
              </div>

              <div className="form-field">
                <label htmlFor="phone">
                  <FiPhone className="form-field__icon" />
                  Phone Number
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="text"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="e.g. 03021234567"
                  autoComplete="tel"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="address">
                  <FiMapPin className="form-field__icon" />
                  Complete Address
                </label>
                <textarea
                  id="address"
                  name="address"
                  rows={4}
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="House, street, city, province"
                  autoComplete="street-address"
                  required
                />
              </div>

              {saveMessage && (
                <p
                  className={
                    "form-message" +
                    (saveMessage.startsWith("Profile updated") ? " form-message--success" : " form-message--error")
                  }
                >
                  {saveMessage}
                </p>
              )}

              <button type="submit" className="save-button" disabled={isSaving}>
                <FiSave className="save-button__icon" />
                {isSaving ? "Saving…" : "Save Changes"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}