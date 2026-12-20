import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiHome,
  FiCpu,
  FiTool,
  FiClock,
  FiTag,
  FiBell,
  FiUser,
  FiLogOut,
  FiSearch,
  FiCheckCircle,
  FiPlus,
  FiTrash2,
  FiTrendingUp,
  FiPhoneCall,
  FiActivity,
  FiRefreshCw,
  FiArrowUpRight,
  FiServer,
  FiSliders,
} from "react-icons/fi";
import { FaRobot } from "react-icons/fa";
import toast from "react-hot-toast";
import "./Ad_dashboard.css";
import {
  VOICE_API_BASE,
  getDemoServices,
  addDemoService,
  deleteDemoService,
  getDemoTickets,
  updateDemoTicketStatus,
  getDemoMessages,
  getDemoCallHistory,
} from "../../utils/demoStore";

export default function Admin_Dashboard() {
  const [activeTab, setActiveTab] = useState("home"); // 'home' | 'bot' | 'services' | 'history' | 'tickets' | 'alerts'
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Data states (demo local store, no DB)
  const [services, setServices] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [messages, setMessages] = useState([]);
  const [callHistory, setCallHistory] = useState([]);

  // Live Kaggle / Voice backend status
  const [voiceHealth, setVoiceHealth] = useState({
    backendOnline: false,
    kaggleOnline: false,
    kaggleUrl: "",
  });
  const [kaggleUrlInput, setKaggleUrlInput] = useState("");
  const [isSavingKaggleUrl, setIsSavingKaggleUrl] = useState(false);

  // Form states for adding new service
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [newServiceName, setNewServiceName] = useState("");
  const [newServicePrice, setNewServicePrice] = useState("");
  const [newServiceHours, setNewServiceHours] = useState("1 to 2 hours");
  const [newServiceBrand, setNewServiceBrand] = useState("Any");

  const navigate = useNavigate();
  const adminName = localStorage.getItem("userName") || "Super Admin";

  const loadLocalDemoData = () => {
    setServices(getDemoServices());
    setTickets(getDemoTickets());
    setMessages(getDemoMessages());
    setCallHistory(getDemoCallHistory());
  };

  const fetchVoiceHealth = async () => {
    try {
      const res = await fetch(`${VOICE_API_BASE}/api/voice/health`);
      if (!res.ok) throw new Error("Health check failed");
      const data = await res.json();
      setVoiceHealth({
        backendOnline: true,
        kaggleOnline: Boolean(data.kaggle_online),
        kaggleUrl: data.kaggle_url || "",
      });
      if (data.kaggle_url) {
        setKaggleUrlInput((prev) => prev || data.kaggle_url);
      }
    } catch {
      setVoiceHealth((prev) => ({
        ...prev,
        backendOnline: false,
        kaggleOnline: false,
      }));
    }
  };

  useEffect(() => {
    loadLocalDemoData();
    fetchVoiceHealth();
  }, []);

  const handleRefresh = async () => {
    setIsLoading(true);
    loadLocalDemoData();
    await fetchVoiceHealth();
    setIsLoading(false);
    toast.success("Dashboard data refreshed!");
  };

  const handleUpdateKaggleUrl = async (e) => {
    e.preventDefault();
    if (!kaggleUrlInput.trim()) {
      toast.error("Please enter a valid Kaggle ngrok URL");
      return;
    }
    setIsSavingKaggleUrl(true);
    try {
      const res = await fetch(`${VOICE_API_BASE}/api/voice/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kaggle_url: kaggleUrlInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to update URL");
      setVoiceHealth({
        backendOnline: true,
        kaggleOnline: Boolean(data.kaggle_online),
        kaggleUrl: data.kaggle_url || kaggleUrlInput.trim(),
      });
      if (data.kaggle_online) {
        toast.success("Kaggle URL updated & connected!");
      } else {
        toast.error("Kaggle URL saved, but server is currently unreachable.");
      }
    } catch (err) {
      toast.error(err.message || "Could not reach local voice backend");
    } finally {
      setIsSavingKaggleUrl(false);
    }
  };

  // Add Service Handler (Demo Store)
  const handleAddService = (e) => {
    e.preventDefault();
    if (!newServiceName || !newServicePrice) {
      toast.error("Please fill in service name and price");
      return;
    }
    const updated = addDemoService({
      name: newServiceName,
      price: newServicePrice,
      estimated_hours: newServiceHours,
      brand: newServiceBrand,
    });
    setServices(updated);
    toast.success("New repair service added!");
    setNewServiceName("");
    setNewServicePrice("");
    setIsAddServiceOpen(false);
  };

  // Delete Service Handler (Demo Store)
  const handleDeleteService = (id) => {
    if (!window.confirm("Are you sure you want to delete this repair service?")) return;
    setServices(deleteDemoService(id));
    toast.success("Service removed");
  };

  // Update Ticket Status (Demo Store)
  const handleUpdateTicketStatus = (ticketId, newStatus) => {
    setTickets(updateDemoTicketStatus(ticketId, newStatus));
    toast.success(`Ticket status updated to ${newStatus}`);
  };

  // Navigation Items matching the wireframe exactly
  const navItems = [
    { id: "home", label: "Home", icon: <FiHome /> },
    { id: "bot", label: "Bot", icon: <FiCpu />, badge: "Live" },
    { id: "services", label: "Services", icon: <FiTool />, count: services.length },
    { id: "history", label: "History", icon: <FiClock />, count: callHistory.length },
    { id: "tickets", label: "Tickets", icon: <FiTag />, count: tickets.length },
    { id: "alerts", label: "Alerts", icon: <FiBell />, count: messages.length || 1 },
  ];

  return (
    <div className="admin-wireframe-layout">
      {/* ============================================================
          TOP BAR (Wireframe: LOGO | Admin Dashboard Header)
          ============================================================ */}
      <header className="admin-header-bar">
        <div className="admin-logo-section">
          <Link to="/" className="admin-brand">
            <span className="brand-logo-oval">LOGO</span>
            <span className="brand-title">
              CallSense <span className="brand-accent">AI</span>
            </span>
          </Link>
          <span className="admin-portal-tag">Enterprise Admin</span>
        </div>

        <div className="admin-header-center">
          <h1 className="admin-page-title">Admin Dashboard</h1>
          <div className="live-status-chip">
            <span className="pulse-dot" />
            <span>
              {voiceHealth.kaggleOnline
                ? "Kaggle Whisper & Gemma 4 Online"
                : voiceHealth.backendOnline
                ? "Backend Online • Kaggle Offline"
                : "Demo Mode • Start Voice Backend"}
            </span>
          </div>
        </div>

        <div className="admin-header-right">
          <div className="header-search-wrap">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search tickets, customers, devices..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="header-search-input"
            />
          </div>

          <button
            className={`refresh-btn ${isLoading ? "spinning" : ""}`}
            onClick={handleRefresh}
            title="Refresh All Data"
          >
            <FiRefreshCw />
          </button>

          <Link to="/customer/dashboard" className="exit-admin-btn" title="Go to Customer View">
            Customer View <FiArrowUpRight />
          </Link>
        </div>
      </header>

      {/* ============================================================
          MAIN BODY (Wireframe: Sidebar Left | Content Center)
          ============================================================ */}
      <div className="admin-main-body">
        {/* ============================================================
            LEFT SIDEBAR (Wireframe: Home | Bot | Services | History | Tickets | Alerts | User)
            ============================================================ */}
        <aside className="admin-sidebar">
          <div className="sidebar-nav-list">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`sidebar-nav-btn ${activeTab === item.id ? "active" : ""}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span className="nav-btn-icon">{item.icon}</span>
                <span className="nav-btn-label">{item.label}</span>
                {item.badge && <span className="nav-badge-pill">{item.badge}</span>}
                {item.count !== undefined && item.count > 0 && (
                  <span className="nav-counter">{item.count}</span>
                )}
                {activeTab === item.id && <span className="nav-active-glow" />}
              </button>
            ))}
          </div>

          {/* Admin User Profile Section at bottom of Sidebar */}
          <div className="sidebar-user-footer">
            <div className="user-avatar-circle">
              <FiUser />
            </div>
            <div className="user-info-text">
              <span className="user-name">{adminName}</span>
              <span className="user-role">System Admin</span>
            </div>
            <button
              className="logout-mini-btn"
              onClick={() => {
                localStorage.removeItem("userId");
                localStorage.removeItem("userName");
                localStorage.removeItem("userRole");
                navigate("/login");
              }}
              title="Logout"
            >
              <FiLogOut />
            </button>
          </div>
        </aside>

        {/* ============================================================
            CONTENT AREA (Wireframe: "Content Here")
            ============================================================ */}
        <main className="admin-content-viewport">
          {/* TAB 1: HOME (Analytics & KPIs) */}
          {activeTab === "home" && (
            <div className="tab-pane-fade">
              <div className="content-pane-header">
                <div>
                  <h2 className="pane-title">Overview & Performance Metrics</h2>
                  <p className="pane-subtitle">
                    Live operational metrics for CallSense AI voice assistant & mobile repairs.
                  </p>
                </div>
                <div className="pane-actions">
                  <button className="primary-glow-btn" onClick={() => setIsAddServiceOpen(true)}>
                    <FiPlus /> New Repair Service
                  </button>
                </div>
              </div>

              {/* KPI Cards Row */}
              <div className="kpi-cards-grid">
                <div className="kpi-card kpi-purple">
                  <div className="kpi-header">
                    <span className="kpi-title">Total AI Voice Calls</span>
                    <span className="kpi-icon-wrap">
                      <FiPhoneCall />
                    </span>
                  </div>
                  <div className="kpi-value">1,482</div>
                  <div className="kpi-footer text-success">
                    <FiTrendingUp /> +14.6% this week
                  </div>
                </div>

                <div className="kpi-card kpi-cyan">
                  <div className="kpi-header">
                    <span className="kpi-title">Active Repair Tickets</span>
                    <span className="kpi-icon-wrap">
                      <FiTag />
                    </span>
                  </div>
                  <div className="kpi-value">{tickets.length || 18}</div>
                  <div className="kpi-footer text-cyan">
                    <FiActivity /> 6 completed today
                  </div>
                </div>

                <div className="kpi-card kpi-emerald">
                  <div className="kpi-header">
                    <span className="kpi-title">Revenue Generated</span>
                    <span className="kpi-icon-wrap">
                      <FiTrendingUp />
                    </span>
                  </div>
                  <div className="kpi-value">Rs. 184,500</div>
                  <div className="kpi-footer text-success">+8.2% from voice bookings</div>
                </div>

                <div className="kpi-card kpi-pink">
                  <div className="kpi-header">
                    <span className="kpi-title">AI Resolution Rate</span>
                    <span className="kpi-icon-wrap">
                      <FaRobot />
                    </span>
                  </div>
                  <div className="kpi-value">94.8%</div>
                  <div className="kpi-footer text-dim">Avg turn time: 2.1s</div>
                </div>
              </div>

              {/* Recent Voice Calls & Quick Status */}
              <div className="dashboard-double-grid">
                <div className="glass-panel">
                  <div className="panel-header-row">
                    <h3 className="panel-title">Recent AI Voice Interactions</h3>
                    <button className="panel-link-btn" onClick={() => setActiveTab("history")}>
                      View All
                    </button>
                  </div>
                  <div className="compact-table-wrap">
                    <table className="modern-table">
                      <thead>
                        <tr>
                          <th>Call ID</th>
                          <th>Customer</th>
                          <th>Device Model</th>
                          <th>Duration</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {callHistory.map((call) => (
                          <tr key={call.id}>
                            <td className="font-mono text-cyan">{call.id}</td>
                            <td>{call.customer}</td>
                            <td>{call.device}</td>
                            <td>{call.duration}</td>
                            <td>
                              <span className="status-badge badge--success">{call.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* System Diagnostics & Pipeline Health */}
                <div className="glass-panel">
                  <h3 className="panel-title">AI Pipeline Health</h3>
                  <div className="diagnostic-items-list">
                    <div className="diag-item">
                      <div className="diag-info">
                        <span className="diag-name">Whisper Large-v3 + LoRA (cuda:0)</span>
                        <span className="diag-desc">Urdu speech-to-text transcription</span>
                      </div>
                      <span className="diag-status status-online">
                        {voiceHealth.kaggleOnline ? "Online (Kaggle)" : "Standby"}
                      </span>
                    </div>

                    <div className="diag-item">
                      <div className="diag-info">
                        <span className="diag-name">Gemma 4 E4B IT GGUF (cuda:1)</span>
                        <span className="diag-desc">Multi-intent Urdu NLU & triage</span>
                      </div>
                      <span className="diag-status status-online">
                        {voiceHealth.kaggleOnline ? "Operational" : "Standby"}
                      </span>
                    </div>

                    <div className="diag-item">
                      <div className="diag-info">
                        <span className="diag-name">Edge-TTS (ur-PK-UzmaNeural)</span>
                        <span className="diag-desc">Urdu neural voice synthesis</span>
                      </div>
                      <span className="diag-status status-online">
                        {voiceHealth.backendOnline ? "Ready" : "Backend Stopped"}
                      </span>
                    </div>

                    <div className="diag-item">
                      <div className="diag-info">
                        <span className="diag-name">Storage Mode</span>
                        <span className="diag-desc">Temporary local demo store (DB disabled)</span>
                      </div>
                      <span className="diag-status status-online">Demo Active</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BOT (AI Agent & Latency Inspector) */}
          {activeTab === "bot" && (
            <div className="tab-pane-fade">
              <div className="content-pane-header">
                <div>
                  <h2 className="pane-title">CallSense AI Engine Monitor</h2>
                  <p className="pane-subtitle">
                    Live parameters, ngrok tunnel status, and voice synthesis settings.
                  </p>
                </div>
                <div className="pane-actions">
                  <span className="live-status-chip">
                    <span className="pulse-dot" /> ngrok Connected
                  </span>
                </div>
              </div>

              <div className="glass-panel bot-config-grid">
                <div className="bot-card">
                  <div className="bot-card-icon">
                    <FiServer />
                  </div>
                  <h4 className="bot-card-title">Kaggle ngrok Server</h4>
                  <p className="bot-card-value font-mono">
                    {voiceHealth.kaggleUrl || "Not connected"}
                  </p>
                  <form
                    onSubmit={handleUpdateKaggleUrl}
                    style={{ display: "flex", gap: "0.5rem", marginTop: "0.65rem" }}
                  >
                    <input
                      type="url"
                      placeholder="https://xxxx.ngrok-free.dev"
                      value={kaggleUrlInput}
                      onChange={(e) => setKaggleUrlInput(e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: "0.45rem 0.6rem",
                        borderRadius: "8px",
                        border: "1px solid rgba(255,255,255,0.16)",
                        background: "rgba(0,0,0,0.35)",
                        color: "#fff",
                        fontSize: "0.8rem",
                      }}
                    />
                    <button
                      type="submit"
                      className="primary-glow-btn"
                      disabled={isSavingKaggleUrl}
                      style={{ padding: "0.45rem 0.8rem", fontSize: "0.78rem" }}
                    >
                      {isSavingKaggleUrl ? "Saving..." : "Update"}
                    </button>
                  </form>
                  <p className="bot-card-hint">
                    Endpoint hosts Whisper Large-v3 + LoRA & Gemma 4 E4B (`/voice-query`).
                  </p>
                </div>

                <div className="bot-card">
                  <div className="bot-card-icon">
                    <FaRobot />
                  </div>
                  <h4 className="bot-card-title">Active Model & Voice</h4>
                  <p className="bot-card-value">Gemma 4 E4B GGUF • ur-PK-UzmaNeural</p>
                  <p className="bot-card-hint">
                    Whisper Large-v3 Urdu LoRA + Gemma 4 multi-intent NLU + Edge-TTS.
                  </p>
                </div>

                <div className="bot-card">
                  <div className="bot-card-icon">
                    <FiSliders />
                  </div>
                  <h4 className="bot-card-title">Continuous Telephonic VAD</h4>
                  <p className="bot-card-value">1000 ms Auto-Send + Barge-In</p>
                  <p className="bot-card-hint">
                    Hands-free speech detection automatically sends each turn after you stop speaking.
                  </p>
                </div>
              </div>

              {/* Bot Prompt Rules Preview */}
              <div className="glass-panel" style={{ marginTop: "1.5rem" }}>
                <h3 className="panel-title">Active Conversational Voice Instructions</h3>
                <div className="prompt-preview-box">
                  <code>
                    {`1. Speak in simple, everyday conversational Pakistani Urdu (no deep/heavy poetic Urdu).
2. Phonetic loanwords in Urdu script: موڈل (Model), اسکرین (Screen), بیٹری (Battery), چارجنگ پورٹ (Charging Port).
3. 100% mutual exclusion: AI never speaks over user; user mic locked during AI speech.
4. Short spoken replies: 1 to 2 lines max to keep phone dialogue smooth.`}
                  </code>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SERVICES (Repair Pricing Management) */}
          {activeTab === "services" && (
            <div className="tab-pane-fade">
              <div className="content-pane-header">
                <div>
                  <h2 className="pane-title">Repair Services & Pricing Database</h2>
                  <p className="pane-subtitle">
                    Configure service pricing used by the AI voice agent for instant customer quotes.
                  </p>
                </div>
                <button className="primary-glow-btn" onClick={() => setIsAddServiceOpen(true)}>
                  <FiPlus /> Add New Service
                </button>
              </div>

              <div className="glass-panel">
                <div className="compact-table-wrap">
                  <table className="modern-table">
                    <thead>
                      <tr>
                        <th>Service Name</th>
                        <th>Device Brand</th>
                        <th>Model</th>
                        <th>Price (PKR)</th>
                        <th>Estimated Time</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {services.map((s) => (
                        <tr key={s._id}>
                          <td className="font-semibold text-white">{s.name}</td>
                          <td>
                            <span className="category-pill">{s.brand || "Any"}</span>
                          </td>
                          <td>{s.model || "Any"}</td>
                          <td className="font-mono text-cyan">Rs. {s.price}</td>
                          <td>{s.description || "1 to 2 hours"}</td>
                          <td>
                            <button
                              className="delete-icon-btn"
                              onClick={() => handleDeleteService(s._id)}
                              title="Delete service"
                            >
                              <FiTrash2 />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: HISTORY (Call Logs & Transcripts) */}
          {activeTab === "history" && (
            <div className="tab-pane-fade">
              <div className="content-pane-header">
                <div>
                  <h2 className="pane-title">Voice Call History & Transcripts</h2>
                  <p className="pane-subtitle">
                    Review completed AI customer phone calls and detected customer intents.
                  </p>
                </div>
              </div>

              <div className="glass-panel">
                <div className="compact-table-wrap">
                  <table className="modern-table">
                    <thead>
                      <tr>
                        <th>Call ID</th>
                        <th>Customer</th>
                        <th>Device</th>
                        <th>Detected Service</th>
                        <th>Duration</th>
                        <th>Intent</th>
                        <th>Outcome</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {callHistory.map((call) => (
                        <tr key={call.id}>
                          <td className="font-mono text-cyan">{call.id}</td>
                          <td className="font-semibold">{call.customer}</td>
                          <td>{call.device}</td>
                          <td>{call.service}</td>
                          <td className="font-mono">{call.duration}</td>
                          <td>
                            <span className="intent-pill">{call.intent}</span>
                          </td>
                          <td>
                            <span className="status-badge badge--success">{call.status}</span>
                          </td>
                          <td className="text-dim">{call.time}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: TICKETS (Repair Tickets Management) */}
          {activeTab === "tickets" && (
            <div className="tab-pane-fade">
              <div className="content-pane-header">
                <div>
                  <h2 className="pane-title">Repair Tickets Management</h2>
                  <p className="pane-subtitle">
                    Track repair lifecycle, diagnostic status, and delivery schedules.
                  </p>
                </div>
                <button className="refresh-btn" onClick={handleRefresh}>
                  <FiRefreshCw />
                </button>
              </div>

              <div className="glass-panel">
                <div className="compact-table-wrap">
                  <table className="modern-table">
                    <thead>
                      <tr>
                        <th>Ticket ID</th>
                        <th>Customer</th>
                        <th>Phone</th>
                        <th>Device Model</th>
                        <th>Problem Summary</th>
                        <th>Expected Delivery</th>
                        <th>Status</th>
                        <th>Change Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tickets.length > 0 ? (
                        tickets.map((t) => (
                          <tr key={t._id}>
                            <td className="font-mono text-cyan">{t.ticket_id}</td>
                            <td className="font-semibold">{t.customer_name}</td>
                            <td className="font-mono text-dim">{t.customer_phone}</td>
                            <td>{t.device_model}</td>
                            <td>{t.problem_summary}</td>
                            <td>{t.expected_date}</td>
                            <td>
                              <span
                                className={`status-badge ${
                                  t.status === "completed"
                                    ? "badge--success"
                                    : t.status === "in_progress"
                                    ? "badge--warning"
                                    : "badge--pending"
                                }`}
                              >
                                {t.status}
                              </span>
                            </td>
                            <td>
                              <select
                                className="status-select"
                                value={t.status}
                                onChange={(e) =>
                                  handleUpdateTicketStatus(t.ticket_id, e.target.value)
                                }
                              >
                                <option value="pending">Pending</option>
                                <option value="in_progress">In Progress</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="8" style={{ textAlign: "center", padding: "2rem" }}>
                            No tickets booked yet. Tickets created through voice calls will appear here.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ALERTS (System Alerts & Customer Messages) */}
          {activeTab === "alerts" && (
            <div className="tab-pane-fade">
              <div className="content-pane-header">
                <div>
                  <h2 className="pane-title">Alerts & Customer Inquiries</h2>
                  <p className="pane-subtitle">
                    Review messages submitted via the website contact form and system diagnostics.
                  </p>
                </div>
              </div>

              <div className="alerts-stack">
                <div className="alert-card alert-card--info">
                  <div className="alert-card-header">
                    <span className="alert-badge info">System Notice</span>
                    <span className="alert-date">Just Now</span>
                  </div>
                  <h4 className="alert-subject">High Voice Model Uptime</h4>
                  <p className="alert-body">
                    AI inference stack (Whisper Large-v3 + LoRA, Gemma 4 E4B IT GGUF, and Edge-TTS) is running in Demo Mode without database dependencies.
                  </p>
                </div>

                {messages.length > 0 ? (
                  messages.map((m) => (
                    <div className="alert-card" key={m._id}>
                      <div className="alert-card-header">
                        <span className="alert-sender">
                          {m.name} ({m.email})
                        </span>
                        <span className="alert-date">{m.created_at?.slice(0, 10) || "Recent"}</span>
                      </div>
                      <h4 className="alert-subject">{m.subject}</h4>
                      <p className="alert-body">{m.detail}</p>
                    </div>
                  ))
                ) : (
                  <div className="glass-panel" style={{ textAlign: "center", padding: "2rem" }}>
                    No pending customer alert messages.
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ============================================================
          FOOTER (Wireframe: Footer Bar at bottom)
          ============================================================ */}
      <footer className="admin-footer-bar">
        <div className="footer-left">
          <span>© 2026 CallSense AI • Enterprise Admin Portal v2.4</span>
        </div>
        <div className="footer-center">
          <span className="footer-metric">Storage: Demo Mode (No DB)</span>
          <span className="footer-metric">Voice Model: Gemma 4 E4B GGUF</span>
          <span className="footer-metric">ASR: Whisper Large-v3 LoRA</span>
        </div>
        <div className="footer-right">
          <span className="live-secure-badge">
            <FiCheckCircle /> Secure SSL Session
          </span>
        </div>
      </footer>

      {/* ============================================================
          MODAL: ADD NEW REPAIR SERVICE
          ============================================================ */}
      {isAddServiceOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-backdrop" onClick={() => setIsAddServiceOpen(false)} />
          <div className="admin-modal-card">
            <h3 className="modal-title">Add New Repair Service</h3>
            <p className="modal-subtitle">
              Enter service details and pricing to be recognized by the AI Voice Assistant.
            </p>

            <form onSubmit={handleAddService} className="modal-form">
              <div className="form-group">
                <label>Service Name</label>
                <input
                  type="text"
                  placeholder="e.g. Back Glass Replacement"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Price Range / Amount (PKR)</label>
                <input
                  type="text"
                  placeholder="e.g. 2500 سے 4000"
                  value={newServicePrice}
                  onChange={(e) => setNewServicePrice(e.target.value)}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Brand</label>
                  <input
                    type="text"
                    placeholder="e.g. Samsung / Apple / Any"
                    value={newServiceBrand}
                    onChange={(e) => setNewServiceBrand(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Estimated Hours</label>
                  <input
                    type="text"
                    placeholder="e.g. 1 to 2 hours"
                    value={newServiceHours}
                    onChange={(e) => setNewServiceHours(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-btn-row">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setIsAddServiceOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-glow-btn">
                  Save to Database
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
