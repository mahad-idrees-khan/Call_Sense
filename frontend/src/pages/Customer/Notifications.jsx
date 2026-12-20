import React from "react";
import Header from "../../components/Header";

const Notifications = () => {
  const loggedInName = localStorage.getItem("userName") || "Customer";
  return (
    <div style={{ minHeight: "100dvh", background: "#0a0611", color: "#f1ecf7" }}>
      <Header userName={loggedInName} />
      <main style={{ maxWidth: 720, margin: "0 auto", padding: "2rem 1rem", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.6rem", marginBottom: "0.5rem" }}>Notifications</h1>
        <p style={{ color: "#b6a9c9", fontSize: "0.95rem" }}>
          You're all caught up. Repair status updates and call alerts will appear here.
        </p>
      </main>
    </div>
  );
};

export default Notifications;
