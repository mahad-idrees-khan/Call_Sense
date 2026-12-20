import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header";
import {
  FiArrowLeft,
  FiAlertCircle,
  FiCalendar,
  FiSmartphone,
  FiMic,
  FiEdit3,
  FiInbox,
  FiLock,
} from "react-icons/fi";
import "./My_Tickets.css";
import { getDemoTickets } from "../../utils/demoStore";

const STATUS_MAP = {
  pending: { label: "Pending", className: "cs-status--pending" },
  in_progress: { label: "In Progress", className: "cs-status--in-progress" },
  completed: { label: "Completed", className: "cs-status--completed" },
};

const getStatus = (status) => {
  const key = String(status || "").toLowerCase();
  if (STATUS_MAP[key]) return STATUS_MAP[key];
  // Unknown status: prettify it and use a neutral badge
  const label = key
    ? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "Unknown";
  return { label, className: "cs-status--unknown" };
};

const formatBookingSource = (source) => {
  const key = String(source || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (["voice", "voice_assistant", "ai", "ai_assistant"].includes(key)) {
    return { label: "Voice Assistant", icon: <FiMic /> };
  }
  if (["manual", "web", "form"].includes(key)) {
    return { label: "Manual", icon: <FiEdit3 /> };
  }
  if (!key) return { label: "Not specified", icon: <FiEdit3 /> };
  const label = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return { label, icon: <FiEdit3 /> };
};

const formatDate = (value) => {
  if (!value) return "To be confirmed";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function MyTickets() {
  const userId = localStorage.getItem("userId");
  const loggedInName = localStorage.getItem("userName") || "Customer";

  const [tickets, setTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!userId) {
      setTickets([]);
      setIsLoading(false);
      return;
    }
    setTickets(getDemoTickets(userId));
    setErrorMessage("");
    setIsLoading(false);
  }, [userId]);

  const renderBody = () => {
    // Guest: not logged in
    if (!userId) {
      return (
        <div className="cs-tickets-state">
          <div className="cs-tickets-state__icon">
            <FiLock />
          </div>
          <h2>Log in to see your tickets</h2>
          <p>Your repair tickets are tied to your account.</p>
          <Link to="/login" className="cs-tickets-btn">
            Log In
          </Link>
        </div>
      );
    }

    // Loading: skeleton cards
    if (isLoading) {
      return (
        <div className="cs-tickets-grid" aria-busy="true" aria-label="Loading tickets">
          {[1, 2, 3].map((n) => (
            <div className="cs-ticket-card cs-ticket-card--skeleton" key={n}>
              <div className="cs-skeleton cs-skeleton--line cs-skeleton--short" />
              <div className="cs-skeleton cs-skeleton--line cs-skeleton--title" />
              <div className="cs-skeleton cs-skeleton--line" />
              <div className="cs-skeleton cs-skeleton--line" />
              <div className="cs-skeleton cs-skeleton--line cs-skeleton--short" />
            </div>
          ))}
        </div>
      );
    }

    // Error
    if (errorMessage) {
      return (
        <div className="cs-tickets-state cs-tickets-state--error">
          <div className="cs-tickets-state__icon">
            <FiAlertCircle />
          </div>
          <h2>Something went wrong</h2>
          <p>{errorMessage}</p>
        </div>
      );
    }

    // Empty
    if (tickets.length === 0) {
      return (
        <div className="cs-tickets-state">
          <div className="cs-tickets-state__icon">
            <FiInbox />
          </div>
          <h2>You don't have any repair tickets yet</h2>
          <p>Talk to our voice assistant and we'll get your device booked in.</p>
          <Link to="/" className="cs-tickets-btn">
            Go to Dashboard
          </Link>
        </div>
      );
    }

    // Ticket grid
    return (
      <div className="cs-tickets-grid">
        {tickets.map((ticket, index) => {
          const status = getStatus(ticket.status);
          const source = formatBookingSource(ticket.booking_source);

          return (
            <article
              className="cs-ticket-card"
              key={ticket.ticket_id ?? ticket._id ?? index}
            >
              <div className="cs-ticket-card__top">
                <span className="cs-ticket-card__id">#{ticket.ticket_id}</span>
                <span className={`cs-status ${status.className}`}>{status.label}</span>
              </div>

              <h3 className="cs-ticket-card__device">
                <FiSmartphone className="cs-ticket-card__device-icon" />
                {ticket.device_model || "Unknown device"}
              </h3>

              <p
                className="cs-ticket-card__summary"
                title={ticket.problem_summary}
              >
                {ticket.problem_summary || "No problem summary provided."}
              </p>

              <div className="cs-ticket-card__meta">
                <span className="cs-ticket-card__meta-item">
                  <FiCalendar />
                  <span>
                    <small>Expected</small>
                    {formatDate(ticket.expected_date)}
                  </span>
                </span>
                <span className="cs-ticket-card__meta-item">
                  {source.icon}
                  <span>
                    <small>Booked via</small>
                    {source.label}
                  </span>
                </span>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="cs-tickets-page">
      <Header userName={loggedInName} />

      <main className="cs-tickets-content">
        <div className="cs-tickets-heading">
          <h1>My Tickets</h1>
          <p>Track the status of your repair requests.</p>
        </div>

        {renderBody()}
      </main>
    </div>
  );
}
