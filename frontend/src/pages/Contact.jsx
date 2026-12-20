import React, { useState } from "react";
import Header from "../components/Header";
import toast from "react-hot-toast";
import con_img from "../assets/contact.jpeg"; // Ensure you have an image at this path or adjust accordingly
import {
  FiMail,
  FiMapPin,
  FiFacebook,
  FiInstagram,
  FiTwitter,
  FiHeadphones,
} from "react-icons/fi";
import "./Contact.css";
import { addDemoMessage } from "../utils/demoStore";

// Swap this for your own asset, e.g.:
//   import contactImage from "../assets/contact.jpg";
//   const CONTACT_IMAGE = contactImage;
// While it's null, a styled placeholder panel is shown instead.
const CONTACT_IMAGE = con_img;

export default function Contact() {
  const loggedInName = localStorage.getItem("userName") || "Customer";

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    detail: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Save contact message locally in demo store
  const handleSubmit = (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    addDemoMessage(formData);
    toast.success("Message sent successfully!");
    setFormData({
      name: "",
      email: "",
      subject: "",
      detail: "",
    });
    setIsSubmitting(false);
  };
  return (
    <div className="cs-contact-page">
      <Header userName={loggedInName} />

      <main className="cs-contact-content">
        <div className="cs-split-layout">
          {/* LEFT: featured image */}
          <div className="cs-contact-media">
            {CONTACT_IMAGE ? (
              <img
                src={CONTACT_IMAGE}
                alt="CallSense AI support team"
                className="cs-contact-media__img"
              />
            ) : (
              <div className="cs-contact-media__placeholder" aria-hidden="true">
                <FiHeadphones />
                <span>Featured image goes here</span>
              </div>
            )}
            <div className="cs-contact-media__overlay" />
          </div>

          {/* RIGHT: heading + form + details */}
          <div className="cs-contact-main">
            <h1 className="cs-contact-title">Contact Us</h1>

            <div className="cs-contact-panel">
              <div className="cs-contact-panel__glow" aria-hidden="true" />

              <form className="cs-contact-form" onSubmit={handleSubmit}>
                <div className="cs-field">
                  <label htmlFor="cs-contact-name">
                    Name <span className="cs-required">*</span>
                  </label>
                  <input
                    id="cs-contact-name"
                    name="name"
                    type="text"
                    className="cs-input"
                    placeholder="Your name"
                    required
                    autoComplete="name"
                    value={formData.name}
                    onChange={handleChange}
                  />
                </div>

                <div className="cs-field">
                  <label htmlFor="cs-contact-email">
                    Email <span className="cs-required">*</span>
                  </label>
                  <input
                    id="cs-contact-email"
                    name="email"
                    type="email"
                    className="cs-input"
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    value={formData.email}
                    onChange={handleChange}
                  />
                </div>

                <div className="cs-field">
                  <label htmlFor="cs-contact-subject">Title / Subject</label>
                  <input
                    id="cs-contact-subject"
                    name="subject"
                    type="text"
                    className="cs-input"
                    placeholder="What is this about?"
                    value={formData.subject}
                    onChange={handleChange}
                  />
                </div>

                <div className="cs-field">
                  <label htmlFor="cs-contact-detail">
                    Detail <span className="cs-required">*</span>
                  </label>
                  <textarea
                    id="cs-contact-detail"
                    name="detail"
                    className="cs-input cs-textarea"
                    placeholder="Tell us how we can help"
                    rows={5}
                    required
                    value={formData.detail}
                    onChange={handleChange}
                  />
                </div>

                <button type="submit" className="cs-submit-btn" disabled={isSubmitting}>
                  {isSubmitting ? "Sending..." : "Send Message"}
                </button>
              </form>

              {/* Contact details block */}
              <aside className="cs-contact-info">
                <div className="cs-contact-info__group">
                  <h2>Contact</h2>
                  <p className="cs-contact-info__row">
                    <FiMail />
                    <a href="mailto:callsensiai@gmail.com">
                      callsensiai@gmail.com
                    </a>
                  </p>
                </div>

                <div className="cs-contact-info__group">
                  <h2>Location</h2>
                  <p className="cs-contact-info__row">
                    <FiMapPin />
                    <span>CallSense AI Headquarters</span>
                  </p>
                </div>

                <div className="cs-contact-social">
                  <a href="#" aria-label="Facebook" className="cs-contact-social__link">
                    <FiFacebook />
                  </a>
                  <a href="#" aria-label="Instagram" className="cs-contact-social__link">
                    <FiInstagram />
                  </a>
                  <a href="#" aria-label="Twitter" className="cs-contact-social__link">
                    <FiTwitter />
                  </a>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
