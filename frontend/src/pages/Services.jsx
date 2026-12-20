import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import {
  FiSmartphone,
  FiBatteryCharging,
  FiDroplet,
  FiCpu,
  FiWifi,
  FiCamera,
  FiSpeaker,
  FiHardDrive,
  FiShield,
  FiZap,
  FiTool,
  FiAlertCircle,
  FiMic,
} from "react-icons/fi";
import "./Services.css";
import { getDemoServices } from "../utils/demoStore";

// Keyword -> icon mapping. Checked in order against the service's
// name + category (lowercased), first match wins.
const ICON_RULES = [
  { keywords: ["screen", "display", "glass"], icon: FiSmartphone },
  { keywords: ["battery", "charging port", "charge"], icon: FiBatteryCharging },
  { keywords: ["water", "liquid", "moisture"], icon: FiDroplet },
  { keywords: ["motherboard", "chip", "board", "processor"], icon: FiCpu },
  { keywords: ["wifi", "network", "signal", "antenna"], icon: FiWifi },
  { keywords: ["camera", "lens"], icon: FiCamera },
  { keywords: ["speaker", "mic", "audio", "sound"], icon: FiSpeaker },
  { keywords: ["storage", "memory", "data"], icon: FiHardDrive },
  { keywords: ["warranty", "protection", "insurance"], icon: FiShield },
  { keywords: ["power", "port", "cable"], icon: FiZap },
];

const getServiceIcon = (service) => {
  const haystack = `${service?.name || ""} ${service?.category || ""}`.toLowerCase();
  const match = ICON_RULES.find((rule) =>
    rule.keywords.some((word) => haystack.includes(word))
  );
  const IconComponent = match ? match.icon : FiTool;
  return <IconComponent />;
};

const formatPrice = (price) => {
  if (price === null || price === undefined || price === "") return "Contact us";
  const numeric = typeof price === "number" ? price : Number(price);
  if (!Number.isNaN(numeric)) return `Rs ${numeric.toLocaleString("en-PK")}`;
  return (
    <>
      Rs: <bdi dir="auto">{price}</bdi>
    </>
  );
};

export default function Services() {
  const loggedInName = localStorage.getItem("userName") || "Customer";

  const [services, setServices] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setServices(getDemoServices());
    setIsLoading(false);
    setErrorMessage("");
  }, []);

  return (
    <div className="services-page">
      <Header userName={loggedInName} />

      <main className="services-content">
        <div className="services-heading">
          <h1>Our Repair Services</h1>
          <p>Fast, reliable device repairs — browse what we cover below.</p>
        </div>

        {isLoading && (
          <div className="services-state services-state--loading">
            <span className="services-spinner" aria-hidden="true" />
            <p>Loading services…</p>
          </div>
        )}

        {!isLoading && errorMessage && (
          <div className="services-state services-state--error">
            <FiAlertCircle className="services-state__icon" />
            <p>{errorMessage}</p>
          </div>
        )}

        {!isLoading && !errorMessage && services.length === 0 && (
          <div className="services-state services-state--empty">
            <FiTool className="services-state__icon" />
            <p>No services are available right now. Please check back soon.</p>
          </div>
        )}

        {!isLoading && !errorMessage && services.length > 0 && (
          <div className="services-grid">
            {services.map((service, index) => (
              <div
                className="service-card"
                key={service.id ?? service._id ?? service.name ?? index}
              >
                <div className="service-card__icon">{getServiceIcon(service)}</div>
                <h3 className="service-card__name">{service.name}</h3>
                <p className="service-card__description">
                  Time: <bdi dir="auto">{service.description}</bdi>
                </p>
                <div className="service-card__footer">
                  <span className="service-card__price">{formatPrice(service.price)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Voice assistant CTA banner */}
        <Link to="/customer/dashboard" className="voice-cta-banner">
          <div className="voice-cta-banner__icon">
            <FiMic />
          </div>
          <div className="voice-cta-banner__text">
            <h4>Not sure what's wrong with your device?</h4>
            <p>Use the CallSense Voice Assistant on your dashboard to describe the issue and get booked in seconds.</p>
          </div>
          <span className="voice-cta-banner__arrow" aria-hidden="true">→</span>
        </Link>
      </main>
    </div>
  );
}
