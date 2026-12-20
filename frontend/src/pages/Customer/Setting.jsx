import React from "react";
import Header from "../../components/Header";

export default function Setting() {
  const loggedInName = localStorage.getItem("userName") || "Customer";

  return (
    <div style={{ minHeight: "100vh", background: "#0a0611", color: "#f1ecf7" }}>
      <Header userName={loggedInName} />
      <main style={{ maxWidth: 720, margin: "0 auto", padding: "3rem 1.5rem" }}>
        <h1 style={{ marginBottom: "0.5rem" }}>Settings</h1>
        <p style={{ color: "#b6a9c9" }}>
          CallSense AI is currently running in Demo Mode (local browser session, no database required).
        </p>
      </main>
    </div>
  );
}
