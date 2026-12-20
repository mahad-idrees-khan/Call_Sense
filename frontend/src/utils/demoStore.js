// Temporary client-side demo store (replaces DB calls for demo mode)

export const VOICE_API_BASE = (
  process.env.REACT_APP_VOICE_API_URL || "http://127.0.0.1:8000"
)
  .trim()
  .replace(/\/+$/, "");

const STORAGE_KEYS = {
  USERS: "cs_demo_users",
  SERVICES: "cs_demo_services",
  TICKETS: "cs_demo_tickets",
  MESSAGES: "cs_demo_messages",
  CALL_HISTORY: "cs_demo_call_history",
};

const BUILTIN_USERS = [
  {
    _id: "demo-customer",
    username: "customer",
    email: "customer@callsense.ai",
    password: "customer123",
    name: "Customer",
    fullName: "Demo Customer",
    phone: "03001234567",
    address: "Hall Road, Lahore, Punjab",
    role: "customer",
  },
  {
    _id: "demo-admin",
    username: "admin",
    email: "admin@callsense.ai",
    password: "admin123",
    name: "Admin",
    fullName: "CallSense Admin",
    phone: "03009876543",
    address: "CallSense AI HQ, Lahore",
    role: "admin",
  },
];

const DEFAULT_SERVICES = [
  {
    _id: "srv-1",
    name: "Screen Replacement",
    brand: "Samsung / Apple / Xiaomi",
    model: "All Major Models",
    price: "4500 - 18000",
    description: "1 to 2 hours",
    category: "screen display",
  },
  {
    _id: "srv-2",
    name: "Battery Replacement",
    brand: "Any",
    model: "All Major Models",
    price: "2500 - 6500",
    description: "45 to 60 minutes",
    category: "battery",
  },
  {
    _id: "srv-3",
    name: "Charging Port Repair",
    brand: "Any",
    model: "USB-C / Lightning",
    price: "1500 - 3500",
    description: "1 hour",
    category: "charging port",
  },
  {
    _id: "srv-4",
    name: "Speaker & Microphone Repair",
    brand: "Any",
    model: "All Major Models",
    price: "1800 - 4000",
    description: "1 to 2 hours",
    category: "speaker mic audio",
  },
  {
    _id: "srv-5",
    name: "Camera & Lens Replacement",
    brand: "Any",
    model: "Front / Rear",
    price: "3000 - 12000",
    description: "1 to 2 hours",
    category: "camera lens",
  },
  {
    _id: "srv-6",
    name: "Water Damage Diagnostics",
    brand: "Any",
    model: "All Models",
    price: "2000 - 8000",
    description: "2 to 4 hours",
    category: "water liquid motherboard",
  },
];

const DEFAULT_TICKETS = [
  {
    _id: "tkt-1",
    ticket_id: "4821",
    user_id: "demo-customer",
    customer_name: "Demo Customer",
    customer_phone: "03001234567",
    device_model: "Samsung Galaxy A54",
    problem_summary: "Cracked screen glass & touch unresponsive on lower half",
    expected_date: "Tomorrow, 5:00 PM",
    booking_source: "voice_assistant",
    status: "in_progress",
  },
  {
    _id: "tkt-2",
    ticket_id: "4795",
    user_id: "demo-customer",
    customer_name: "Demo Customer",
    customer_phone: "03001234567",
    device_model: "iPhone 13",
    problem_summary: "Battery draining fast below 75% health",
    expected_date: "Completed",
    booking_source: "voice_assistant",
    status: "completed",
  },
];

const DEFAULT_CALL_HISTORY = [
  {
    id: "CALL-9821",
    customer: "Demo Customer",
    device: "Samsung Galaxy A54",
    service: "screen_replacement",
    duration: "01:42",
    intent: "screen_replacement",
    status: "Completed",
    time: "10 mins ago",
  },
  {
    id: "CALL-9820",
    customer: "Usman Tariq",
    device: "iPhone 13 Pro",
    service: "battery_replacement",
    duration: "02:15",
    intent: "battery_replacement",
    status: "Completed",
    time: "24 mins ago",
  },
  {
    id: "CALL-9819",
    customer: "Zainab Bibi",
    device: "Redmi Note 11",
    service: "charging_issue",
    duration: "00:58",
    intent: "charging_issue",
    status: "Completed",
    time: "1 hour ago",
  },
];

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

function getAllDemoUsers() {
  const customUsers = readStore(STORAGE_KEYS.USERS, []);
  const byId = new Map();
  BUILTIN_USERS.forEach((u) => byId.set(u._id, u));
  customUsers.forEach((u) => byId.set(u._id, { ...(byId.get(u._id) || {}), ...u }));
  return Array.from(byId.values());
}

export function authenticateDemoUser(identifier, password) {
  const cleanedId = String(identifier || "").trim().toLowerCase();
  const cleanedPw = String(password || "");

  const users = getAllDemoUsers();
  const matched = users.find(
    (u) =>
      (u.username?.toLowerCase() === cleanedId ||
        u.email?.toLowerCase() === cleanedId) &&
      u.password === cleanedPw
  );

  if (!matched) {
    return {
      ok: false,
      message:
        "Invalid credentials. Use customer / customer123 or admin / admin123.",
    };
  }

  localStorage.setItem("userId", matched._id);
  localStorage.setItem("userName", matched.fullName || matched.name);
  localStorage.setItem("userRole", matched.role);

  return { ok: true, user: matched };
}

export function registerDemoUser({ fullName, phone, email, password }) {
  const users = getAllDemoUsers();
  const cleanedEmail = String(email || "").trim().toLowerCase();
  const exists = users.some(
    (u) =>
      u.email?.toLowerCase() === cleanedEmail ||
      u.username?.toLowerCase() === cleanedEmail
  );
  if (exists) {
    return { ok: false, message: "An account with this email already exists." };
  }

  const newUser = {
    _id: `demo-user-${Date.now()}`,
    username: cleanedEmail.split("@")[0],
    email: cleanedEmail,
    password,
    name: fullName.trim(),
    fullName: fullName.trim(),
    phone,
    address: "",
    role: "customer",
  };

  const customUsers = readStore(STORAGE_KEYS.USERS, []);
  writeStore(STORAGE_KEYS.USERS, [...customUsers, newUser]);

  localStorage.setItem("userId", newUser._id);
  localStorage.setItem("userName", newUser.fullName);
  localStorage.setItem("userRole", newUser.role);

  return { ok: true, user: newUser };
}

export function getDemoProfile(userId) {
  const users = getAllDemoUsers();
  const found = users.find((u) => u._id === userId);
  if (found) return found;
  return {
    _id: userId,
    fullName: localStorage.getItem("userName") || "Customer",
    email: "customer@callsense.ai",
    phone: "03001234567",
    address: "Lahore, Pakistan",
    role: localStorage.getItem("userRole") || "customer",
  };
}

export function saveDemoProfile(userId, updates) {
  const existing = getDemoProfile(userId);
  const updated = { ...existing, ...updates, name: updates.fullName || existing.name };
  const customUsers = readStore(STORAGE_KEYS.USERS, []);
  const idx = customUsers.findIndex((u) => u._id === userId);
  if (idx >= 0) {
    customUsers[idx] = updated;
  } else {
    customUsers.push(updated);
  }
  writeStore(STORAGE_KEYS.USERS, customUsers);
  if (updated.fullName) {
    localStorage.setItem("userName", updated.fullName);
  }
  return updated;
}

export function getDemoServices() {
  const saved = readStore(STORAGE_KEYS.SERVICES, null);
  if (!saved) {
    writeStore(STORAGE_KEYS.SERVICES, DEFAULT_SERVICES);
    return DEFAULT_SERVICES;
  }
  return saved;
}

export function addDemoService({ name, price, estimated_hours, brand }) {
  const current = getDemoServices();
  const nextItem = {
    _id: `srv-${Date.now()}`,
    name,
    price,
    brand: brand || "Any",
    model: "All Models",
    description: estimated_hours || "1 to 2 hours",
    category: name.toLowerCase(),
  };
  const updated = [nextItem, ...current];
  writeStore(STORAGE_KEYS.SERVICES, updated);
  return updated;
}

export function deleteDemoService(id) {
  const updated = getDemoServices().filter((s) => s._id !== id);
  writeStore(STORAGE_KEYS.SERVICES, updated);
  return updated;
}

export function getDemoTickets(userId = null) {
  const saved = readStore(STORAGE_KEYS.TICKETS, null);
  const list = saved || DEFAULT_TICKETS;
  if (!saved) writeStore(STORAGE_KEYS.TICKETS, DEFAULT_TICKETS);
  if (!userId) return list;
  return list.filter((t) => !t.user_id || t.user_id === userId);
}

export function updateDemoTicketStatus(ticketId, status) {
  const updated = getDemoTickets().map((t) =>
    t.ticket_id === ticketId ? { ...t, status } : t
  );
  writeStore(STORAGE_KEYS.TICKETS, updated);
  return updated;
}

export function getDemoMessages() {
  return readStore(STORAGE_KEYS.MESSAGES, []);
}

export function addDemoMessage({ name, email, subject, detail }) {
  const current = getDemoMessages();
  const msg = {
    _id: `msg-${Date.now()}`,
    name,
    email,
    subject: subject || "General Inquiry",
    detail,
    created_at: new Date().toISOString(),
  };
  const updated = [msg, ...current];
  writeStore(STORAGE_KEYS.MESSAGES, updated);
  return msg;
}

export function getDemoCallHistory() {
  const saved = readStore(STORAGE_KEYS.CALL_HISTORY, null);
  if (!saved) {
    writeStore(STORAGE_KEYS.CALL_HISTORY, DEFAULT_CALL_HISTORY);
    return DEFAULT_CALL_HISTORY;
  }
  return saved;
}

export function appendDemoCallLog(entry) {
  const current = getDemoCallHistory();
  const next = {
    id: `CALL-${String(Math.floor(1000 + Math.random() * 9000))}`,
    customer: entry.customer || "Customer",
    device: entry.device && entry.device !== "unknown" ? entry.device : "Mobile Device",
    service: entry.issue && entry.issue !== "unknown" ? entry.issue : "Voice Support",
    duration: entry.duration || "00:00",
    intent: entry.intent || "general_inquiry",
    status: entry.status || "Completed",
    time: "Just now",
  };
  const updated = [next, ...current].slice(0, 30);
  writeStore(STORAGE_KEYS.CALL_HISTORY, updated);
  return updated;
}
