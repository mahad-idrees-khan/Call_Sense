import React, { useState, useEffect } from "react";
import Header from "../../components/Header";
import { FiPhoneCall } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import PhoneCallModal from "../../components/PhoneCallModal";
import "./Dashboard.css";

export default function Cus_Dashboard() {
  const loggedInName = localStorage.getItem("userName") || "Customer";
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const navigate = useNavigate();

  // Start Call Handler (with Guest check)
  const handleStartCall = () => {
    const userId = localStorage.getItem("userId");

    // 1. Intercept if user is a Guest
    if (!userId) {
      localStorage.setItem("pendingCallIntent", "true");
      navigate("/login");
      return;
    }

    // 2. Open the full in-call mobile phone interface
    setIsCallModalOpen(true);
  };

  // Auto-Dial Logic: Check if user logged in specifically to make a call
  useEffect(() => {
    const pendingCall = localStorage.getItem("pendingCallIntent");
    const userId = localStorage.getItem("userId");

    if (pendingCall === "true") {
      localStorage.removeItem("pendingCallIntent");
      if (userId) {
        setTimeout(() => {
          setIsCallModalOpen(true);
        }, 500);
      }
    }
  }, []);

  // Static summary data showing CallSense AI benefits
  const summaryStats = [
    {
      key: "ai",
      label: "24/7 AI Support",
      value: "Endless human-like Urdu voice dialogue",
      icon: "🤖",
    },
    {
      key: "quote",
      label: "Instant Quotes",
      value: "Get repair pricing immediately",
      icon: "⚡",
    },
    {
      key: "delivery",
      label: "Home Pickup",
      value: "We collect and deliver your phone",
      icon: "🛵",
    },
  ];

  return (
    <div className="dashboard-container">
      <Header userName={loggedInName} />

      <main className="dashboard-content">
        {/* Summary cards */}
        <section className="summary-row" aria-label="Account summary">
          {summaryStats.map((stat) => (
            <div className="summary-card" key={stat.key}>
              <div className={`summary-card__icon summary-card__icon--${stat.key}`}>
                {stat.icon}
              </div>
              <div className="summary-card__text">
                <span className="summary-card__label">{stat.label}</span>
                <span className="summary-card__value">{stat.value}</span>
              </div>
            </div>
          ))}
        </section>

        {/* Voice assistant call panel */}
        <section className="voice-panel-wrap">
          <div className="voice-assistant-card status-idle">
            <div className="voice-assistant-card__glow" aria-hidden="true" />

            <div className="card-badge">
              <span className="badge-pulse" />
              <span>AI Voice Call Ready</span>
            </div>

            <h2 className="voice-assistant-card__title">CallSense Voice Assistant</h2>
            <p className="status-label">
              Speak naturally in Urdu with our AI agent just like a real phone call.
            </p>

            <div className="call-feature-pills">
              <span className="feature-pill">📞 Real Phone Interface</span>
              <span className="feature-pill">⏸️ Call Hold</span>
              <span className="feature-pill">🔇 Mic Mute</span>
              <span className="feature-pill">🔊 Speaker Toggle</span>
              <span className="feature-pill">♾️ Endless Conversation</span>
            </div>

            <div className="controls" style={{ marginTop: "1.5rem" }}>
              <button
                className="call-main-button"
                onClick={handleStartCall}
                aria-label="Start Call"
              >
                <span className="call-button__ring" aria-hidden="true" />
                <span className="call-button__icon">
                  <FiPhoneCall />
                </span>
                <span className="call-button__text">Call AI Assistant</span>
              </button>

              <p className="mic-button__caption">
                Click to open mobile call interface & start speaking
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Realistic Mobile Phone Call Screen Modal */}
      <PhoneCallModal
        isOpen={isCallModalOpen}
        onClose={() => setIsCallModalOpen(false)}
        userName={loggedInName}
      />
    </div>
  );
}
