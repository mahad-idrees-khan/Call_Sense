import React from "react";
import Header from "../components/Header";
import { FiMic, FiZap, FiTruck } from "react-icons/fi";
import "./About.css";

const STEPS = [
  {
    key: "speak",
    number: "01",
    icon: <FiMic />,
    title: "Speak Your Issue",
    description:
      "Just tell our voice assistant what's wrong with your phone, in your own words. No forms, no menus, no jargon.",
  },
  {
    key: "quote",
    number: "02",
    icon: <FiZap />,
    title: "Get a Live Quote",
    description:
      "Our AI diagnoses the problem on the call and gives you a transparent price instantly, with no waiting for a callback.",
  },
  {
    key: "doorstep",
    number: "03",
    icon: <FiTruck />,
    title: "Doorstep Service",
    description:
      "We pick up your device, repair it with reliable hardware, and bring it back to your door.",
  },
];

// Add a `role` field to any member to show it under their name.
const TEAM = [
  { id: "ayna", name: "Ayna Naseer" },
  { id: "mahad", name: "Mahad Idrees" },
  { id: "minahil", name: "Minahil Zafar" },
];

const getInitials = (name) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

export default function About() {
  const loggedInName = localStorage.getItem("userName") || "Customer";

  return (
    <div className="cs-about-page">
      <Header userName={loggedInName} />

      <main className="cs-about-content">
        {/* Hero */}
        <section className="cs-hero">
          <div className="cs-hero__glow" aria-hidden="true" />
          <span className="cs-hero__eyebrow">About CallSense AI</span>
          <h1 className="cs-hero__title">
            Revolutionizing Mobile Repair with <span className="cs-hero__accent">AI</span>
          </h1>
          <p className="cs-hero__mission">
            Phone repairs shouldn't mean long queues, confusing quotes, and days without your
            device. CallSense AI takes the frustration out of the process by bridging
            cutting-edge voice AI with reliable hardware service, so fixing your phone is as
            simple as making a call.
          </p>
        </section>

        {/* How it works */}
        <section className="cs-section" aria-labelledby="cs-how-title">
          <div className="cs-section__heading">
            <h2 id="cs-how-title">How It Works</h2>
            <p>Three simple steps from broken to fixed.</p>
          </div>

          <div className="cs-steps-grid">
            {STEPS.map((step) => (
              <div className="cs-step-card" key={step.key}>
                <span className="cs-step-card__number">{step.number}</span>
                <div className="cs-step-card__icon">{step.icon}</div>
                <h3 className="cs-step-card__title">{step.title}</h3>
                <p className="cs-step-card__text">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Team */}
        <section className="cs-section" aria-labelledby="cs-team-title">
          <div className="cs-section__heading">
            <h2 id="cs-team-title">Meet the Team</h2>
            <p>The people behind CallSense AI.</p>
          </div>

          <div className="cs-team-grid">
            {TEAM.map((member) => (
              <div className="cs-team-card" key={member.id}>
                <div className="cs-team-card__avatar">{getInitials(member.name)}</div>
                <h3 className="cs-team-card__name">{member.name}</h3>
                {member.role && <p className="cs-team-card__role">{member.role}</p>}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
