/* ==========================================================
   ICONS — minimal inline SVG set
   ========================================================== */
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"></rect><rect x="14" y="3" width="7" height="5" rx="1"></rect><rect x="14" y="12" width="7" height="9" rx="1"></rect><rect x="3" y="16" width="7" height="5" rx="1"></rect>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
  trending: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline>',
  refresh: '<polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>',
  calendarClock: '<path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"></path><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line><circle cx="17" cy="17" r="4"></circle><path d="M17 15.5V17l1 1"></path>',
  fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="8" y1="13" x2="16" y2="13"></line><line x1="8" y1="17" x2="16" y2="17"></line>',
  barChart: '<line x1="12" y1="20" x2="12" y2="10"></line><line x1="18" y1="20" x2="18" y2="4"></line><line x1="6" y1="20" x2="6" y2="16"></line>',
  settings: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>',
  search: '<circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>',
  chevronDown: '<polyline points="6 9 12 15 18 9"></polyline>',
  chevronUp: '<polyline points="18 15 12 9 6 15"></polyline>',
  chevronLeft: '<polyline points="15 18 9 12 15 6"></polyline>',
  chevronRight: '<polyline points="9 18 15 12 9 6"></polyline>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>',
  more: '<circle cx="12" cy="12" r="1.5"></circle><circle cx="19" cy="12" r="1.5"></circle><circle cx="5" cy="12" r="1.5"></circle>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line>',
  x: '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>',
  arrowUpRight: '<line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline>',
  arrowDownRight: '<line x1="7" y1="7" x2="17" y2="17"></line><polyline points="17 7 17 17 7 17"></polyline>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path>',
  mail: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"></path><polyline points="22 6 12 13 2 6"></polyline>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>',
  clock: '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>',
  folderOpen: '<path d="M6 14l1.5-4.5A2 2 0 0 1 9.4 8H21l-2 8a2 2 0 0 1-2 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4l2 3h7a2 2 0 0 1 2 2v1"></path>',
  building: '<rect x="4" y="2" width="16" height="20" rx="1"></rect><line x1="9" y1="6" x2="9" y2="6.01"></line><line x1="15" y1="6" x2="15" y2="6.01"></line><line x1="9" y1="10" x2="9" y2="10.01"></line><line x1="15" y1="10" x2="15" y2="10.01"></line><line x1="9" y1="14" x2="9" y2="14.01"></line><line x1="15" y1="14" x2="15" y2="14.01"></line><line x1="10" y1="22" x2="10" y2="18"></line><line x1="14" y1="22" x2="14" y2="18"></line>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>',
  palette: '<circle cx="13.5" cy="6.5" r="1.5"></circle><circle cx="17.5" cy="10.5" r="1.5"></circle><circle cx="8.5" cy="7.5" r="1.5"></circle><circle cx="6.5" cy="12.5" r="1.5"></circle><path d="M12 2a10 10 0 1 0 0 20 2.5 2.5 0 0 0 2.5-2.5c0-.65-.25-1.24-.66-1.68A2.5 2.5 0 0 1 16 15h1.5a4.5 4.5 0 0 0 4.5-4.5C22 5.5 17.5 2 12 2z"></path>',
  userCog: '<circle cx="8" cy="7" r="4"></circle><path d="M2 21v-2a4 4 0 0 1 4-4h4"></path><circle cx="18" cy="17" r="3"></circle><path d="M18 14v.5M18 19.5v.5M15.5 17H15M21 17h-.5M16.3 15.3l.35.35M19.35 18.35l.35.35M16.3 18.7l.35-.35M19.35 15.65l.35-.35"></path>',
  bellRing: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"></path>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4z"></path>',
  pieChart: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"></path><path d="M22 12A10 10 0 0 0 12 2v10z"></path>',
  alertCircle: '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>',
};
function icon(name, size = 16, extraAttrs = "") {
  const inner = ICON_PATHS[name] || "";
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extraAttrs}>${inner}</svg>`;
}

/* ==========================================================
   MOCK DATA
   ========================================================== */
const CLIENTS = [
  { id: "c1", name: "Rahul Sharma", phone: "+91 98200 11234", email: "rahul.sharma@gmail.com", dob: "14 Mar 1985", address: "Baner, Pune, Maharashtra", totalInvestment: 500000, aum: 642000, sip: 10000, sipStatus: "Active", lastContact: "2 days ago", status: "Active" },
  { id: "c2", name: "Priya Patil", phone: "+91 98230 45678", email: "priya.patil@yahoo.com", dob: "22 Jul 1990", address: "Kothrud, Pune, Maharashtra", totalInvestment: 250000, aum: 310000, sip: 5000, sipStatus: "Active", lastContact: "5 days ago", status: "Active" },
  { id: "c3", name: "Amit Kulkarni", phone: "+91 99870 22341", email: "amit.kulkarni@outlook.com", dob: "03 Nov 1978", address: "Viman Nagar, Pune, Maharashtra", totalInvestment: 100000, aum: 125000, sip: 3000, sipStatus: "Pending", lastContact: "2 weeks ago", status: "Pending" },
  { id: "c4", name: "Sneha Jadhav", phone: "+91 97650 88213", email: "sneha.jadhav@gmail.com", dob: "18 Jan 1992", address: "Wakad, Pune, Maharashtra", totalInvestment: 800000, aum: 964000, sip: 15000, sipStatus: "Active", lastContact: "1 day ago", status: "Active" },
  { id: "c5", name: "Rohan Deshmukh", phone: "+91 96040 33456", email: "rohan.deshmukh@gmail.com", dob: "27 Sep 1983", address: "Hinjewadi, Pune, Maharashtra", totalInvestment: 1500000, aum: 1830000, sip: 25000, sipStatus: "Active", lastContact: "Today", status: "Active" },
  { id: "c6", name: "Neha Kale", phone: "+91 90210 77654", email: "neha.kale@gmail.com", dob: "09 May 1995", address: "Aundh, Pune, Maharashtra", totalInvestment: 150000, aum: 141000, sip: 4000, sipStatus: "Paused", lastContact: "1 month ago", status: "Inactive" },
  { id: "c7", name: "Vikram Joshi", phone: "+91 98450 12987", email: "vikram.joshi@gmail.com", dob: "12 Dec 1975", address: "Shivaji Nagar, Pune, Maharashtra", totalInvestment: 2200000, aum: 2540000, sip: 30000, sipStatus: "Active", lastContact: "3 days ago", status: "Active" },
  { id: "c8", name: "Ananya Bhosale", phone: "+91 91580 66120", email: "ananya.bhosale@gmail.com", dob: "30 Aug 1988", address: "Karve Nagar, Pune, Maharashtra", totalInvestment: 350000, aum: 402000, sip: 8000, sipStatus: "Active", lastContact: "6 days ago", status: "Active" },
  { id: "c9", name: "Karan Mehta", phone: "+91 93720 45001", email: "karan.mehta@gmail.com", dob: "05 Feb 1980", address: "Andheri, Mumbai, Maharashtra", totalInvestment: 900000, aum: 875000, sip: 12000, sipStatus: "Active", lastContact: "4 days ago", status: "Active" },
  { id: "c10", name: "Divya Nair", phone: "+91 87960 33290", email: "divya.nair@gmail.com", dob: "16 Jun 1993", address: "Bandra, Mumbai, Maharashtra", totalInvestment: 60000, aum: 58000, sip: 2000, sipStatus: "Pending", lastContact: "3 weeks ago", status: "Pending" },
];

const FUNDS = ["HDFC Flexi Cap Fund", "SBI Bluechip Fund", "Axis Small Cap Fund", "ICICI Pru Technology Fund", "Mirae Asset Large Cap Fund", "Parag Parikh Flexi Cap Fund", "Kotak Emerging Equity Fund", "Nippon India Growth Fund", "UTI Nifty Index Fund", "Quant Active Fund"];

const INVESTMENTS = CLIENTS.flatMap((c, i) => ([
  { id: `inv-${i}-1`, clientId: c.id, client: c.name, fund: FUNDS[i % FUNDS.length], folio: `FO${1200 + i * 7}${i}`, amount: Math.round(c.totalInvestment * 0.6), currentValue: Math.round(c.aum * 0.6), date: "12 Jan 2023", status: "Active" },
  { id: `inv-${i}-2`, clientId: c.id, client: c.name, fund: FUNDS[(i + 3) % FUNDS.length], folio: `FO${1500 + i * 5}${i}`, amount: Math.round(c.totalInvestment * 0.4), currentValue: Math.round(c.aum * 0.4), date: "04 Jun 2023", status: c.status === "Inactive" ? "Redeemed" : "Active" },
]));

const SIPS = CLIENTS.filter(c => c.sip > 0).map((c, i) => ({
  id: `sip-${i}`, clientId: c.id, client: c.name, fund: FUNDS[(i + 2) % FUNDS.length],
  amount: c.sip, sipDate: `${(i % 27) + 1}th of month`, frequency: "Monthly",
  nextDate: ["12 Sep 2026", "15 Sep 2026", "18 Sep 2026", "22 Sep 2026", "28 Sep 2026"][i % 5],
  status: c.sipStatus,
}));

const FOLLOWUPS = [
  { id: "f1", client: "Rahul Sharma", reason: "Portfolio Review", when: "Today, 4:00 PM", bucket: "today", priority: "High" },
  { id: "f2", client: "Sneha Jadhav", reason: "SIP Renewal Discussion", when: "Today, 6:30 PM", bucket: "today", priority: "Medium" },
  { id: "f3", client: "Rohan Deshmukh", reason: "New Fund Recommendation", when: "Tomorrow, 11:00 AM", bucket: "upcoming", priority: "Medium" },
  { id: "f4", client: "Ananya Bhosale", reason: "KYC Document Pending", when: "12 Sep, 2:00 PM", bucket: "upcoming", priority: "Low" },
  { id: "f5", client: "Amit Kulkarni", reason: "SIP Activation Follow-up", when: "3 Sep, 10:00 AM", bucket: "overdue", priority: "High" },
  { id: "f6", client: "Divya Nair", reason: "Initial Consultation", when: "1 Sep, 3:00 PM", bucket: "overdue", priority: "High" },
  { id: "f7", client: "Priya Patil", reason: "Annual Portfolio Rebalancing", when: "28 Aug 2026", bucket: "completed", priority: "Medium" },
  { id: "f8", client: "Vikram Joshi", reason: "Tax Saving Fund Discussion", when: "20 Aug 2026", bucket: "completed", priority: "Low" },
];

const DOCUMENTS = {
  "KYC Documents": [
    { name: "Rahul_Sharma_PAN_Aadhaar.pdf", client: "Rahul Sharma", date: "10 Jan 2023", type: "PDF" },
    { name: "Sneha_Jadhav_KYC_Form.pdf", client: "Sneha Jadhav", date: "22 Feb 2023", type: "PDF" },
  ],
  "PAN Documents": [
    { name: "Amit_Kulkarni_PAN.jpg", client: "Amit Kulkarni", date: "05 Mar 2023", type: "JPG" },
    { name: "Rohan_Deshmukh_PAN.jpg", client: "Rohan Deshmukh", date: "14 Apr 2023", type: "JPG" },
  ],
  "Bank Documents": [
    { name: "Priya_Patil_Cancelled_Cheque.pdf", client: "Priya Patil", date: "18 May 2023", type: "PDF" },
    { name: "Vikram_Joshi_Bank_Statement.pdf", client: "Vikram Joshi", date: "02 Jun 2023", type: "PDF" },
  ],
  "Investment Statements": [
    { name: "Ananya_Bhosale_Q2_Statement.pdf", client: "Ananya Bhosale", date: "01 Jul 2023", type: "PDF" },
    { name: "Karan_Mehta_Annual_Statement.pdf", client: "Karan Mehta", date: "15 Aug 2023", type: "PDF" },
  ],
};

const REPORTS = [
  { title: "Client Growth Report", desc: "Track new client acquisition and retention trends over time.", range: "Last 12 months" },
  { title: "AUM Report", desc: "Detailed breakdown of assets under management across all clients.", range: "Last quarter" },
  { title: "SIP Summary", desc: "Overview of active, paused and upcoming SIP contributions.", range: "This month" },
  { title: "Investment Summary", desc: "Fund-wise investment distribution and performance summary.", range: "Year to date" },
  { title: "Monthly Performance", desc: "Business performance snapshot including revenue and growth.", range: "August 2026" },
];

const AUM_GROWTH = [["Mar", 3.1], ["Apr", 3.35], ["May", 3.52], ["Jun", 3.74], ["Jul", 3.95], ["Aug", 4.1], ["Sep", 4.28]];
const CLIENT_GROWTH = [["Mar", 198], ["Apr", 208], ["May", 215], ["Jun", 226], ["Jul", 234], ["Aug", 241], ["Sep", 248]];

const TEAM = [
  { name: "Arjun Verma", role: "Owner", email: "arjun@niramalwealth.com" },
  { name: "Meera Iyer", role: "Advisor", email: "meera@niramalwealth.com" },
  { name: "Suresh Rao", role: "Analyst", email: "suresh@niramalwealth.com" },
];

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: "dashboard" },
  { key: "clients", label: "Clients", icon: "users" },
  { key: "investments", label: "Investments", icon: "trending" },
  { key: "sips", label: "SIP Management", icon: "refresh" },
  { key: "followups", label: "Follow-ups", icon: "calendarClock" },
  { key: "documents", label: "Documents", icon: "fileText" },
  { key: "reports", label: "Reports", icon: "barChart" },
  { key: "settings", label: "Settings", icon: "settings" },
];

const PAGE_TITLES = {
  dashboard: "Dashboard", clients: "Clients", clientProfile: "Client Profile",
  investments: "Investments", sips: "SIP Management", followups: "Follow-ups",
  documents: "Documents", reports: "Reports", settings: "Settings",
};

/* ==========================================================
   HELPERS
   ========================================================== */
const formatINR = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const initials = (name) => name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

function avatarHTML(name, sizeClass = "avatar-table") {
  return `<div class="avatar ${sizeClass}">${initials(name)}</div>`;
}
function badgeHTML(status) {
  return `<span class="badge badge-${status}">${status}</span>`;
}
function refocusInput(id) {
  const el = document.getElementById(id);
  if (el) {
    el.focus();
    const v = el.value;
    el.setSelectionRange(v.length, v.length);
  }
}
function priorityHTML(p) {
  return `<span class="priority-dot"><span class="dot dot-${p}"></span>${p}</span>`;
}

/* ==========================================================
   STATE
   ========================================================== */
const state = {
  page: "dashboard",
  selectedClientId: null,
  sidebarCollapsed: false,
  mobileOpen: false,
  clientProfileTab: "Overview",
  settingsTab: "Organization",
  documentsFolder: "KYC Documents",
  clients: {
    query: "", statusFilter: "All", sortKey: null, sortDir: "asc", page: 1, pageSize: 6,
  },
  investments: { query: "", statusFilter: "All" },
  sips: { filter: "All" },
  followups: { bucket: "today", items: JSON.parse(JSON.stringify(FOLLOWUPS)) },
  documents: { query: "" },
};

let chartInstances = [];

/* ==========================================================
   TOAST + MODAL
   ========================================================== */
function showToast(message) {
  const root = document.getElementById("toast-root");
  root.innerHTML = "";
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `${icon("checkCircle", 15)}<span>${escapeHtml(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2600);
}

function openModal({ title, bodyHtml, footerHtml, onMount }) {
  const root = document.getElementById("modal-root");
  root.innerHTML = `
    <div class="modal-overlay" id="modal-overlay">
      <div class="modal-box">
        <div class="modal-head">
          <h3>${escapeHtml(title)}</h3>
          <button class="modal-close" id="modal-close-btn">${icon("x", 16)}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ""}
      </div>
    </div>`;
  document.getElementById("modal-overlay").addEventListener("click", (e) => {
    if (e.target.id === "modal-overlay") closeModal();
  });
  document.getElementById("modal-close-btn").addEventListener("click", closeModal);
  if (onMount) onMount(root);
}
function closeModal() {
  document.getElementById("modal-root").innerHTML = "";
}

/* ==========================================================
   SHARED TEMPLATE HELPERS
   ========================================================== */
function pageHeader(title, subtitle, actionsHtml = "") {
  return `
    <div class="page-header">
      <div>
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ""}
      </div>
      ${actionsHtml ? `<div class="page-header-actions">${actionsHtml}</div>` : ""}
    </div>`;
}

function kpiCard(iconName, label, value, delta, positive = true) {
  return `
    <div class="kpi-card">
      <div class="kpi-top">
        <div class="kpi-icon">${icon(iconName, 16)}</div>
        ${delta ? `<span class="kpi-delta" style="${positive ? "" : "color:var(--rose-text)"}">${icon(positive ? "arrowUpRight" : "arrowDownRight", 13)}${escapeHtml(delta)}</span>` : ""}
      </div>
      <div>
        <div class="kpi-value">${value}</div>
        <div class="kpi-label">${escapeHtml(label)}</div>
      </div>
    </div>`;
}

function card(innerHtml, { title = null, headMeta = "", className = "" } = {}) {
  return `
    <div class="card ${className}">
      ${title ? `<div class="card-head"><h3>${escapeHtml(title)}</h3>${headMeta ? `<span class="card-head-meta">${headMeta}</span>` : ""}</div>` : ""}
      ${innerHtml}
    </div>`;
}

function emptyState(iconName, title, subtitle = "", actionHtml = "") {
  return `
    <div class="empty-state">
      <div class="empty-icon">${icon(iconName, 20)}</div>
      <p class="empty-title">${escapeHtml(title)}</p>
      ${subtitle ? `<p class="empty-sub">${escapeHtml(subtitle)}</p>` : ""}
      ${actionHtml}
    </div>`;
}

/* ==========================================================
   SIDEBAR + HEADER RENDER
   ========================================================== */
function renderSidebarNav() {
  const nav = document.getElementById("sidebar-nav");
  nav.innerHTML = NAV_ITEMS.map((item) => {
    const isActive = state.page === item.key || (state.page === "clientProfile" && item.key === "clients");
    return `
      <button class="nav-item ${isActive ? "active" : ""}" data-nav="${item.key}" title="${escapeHtml(item.label)}">
        ${icon(item.icon, 17)}
        <span class="nav-label">${escapeHtml(item.label)}</span>
      </button>`;
  }).join("");

  nav.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigate(btn.getAttribute("data-nav"));
      state.mobileOpen = false;
      syncSidebarMobile();
    });
  });
}

function syncSidebarMobile() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("mobile-overlay");
  sidebar.classList.toggle("mobile-open", state.mobileOpen);
  overlay.classList.toggle("hidden", !state.mobileOpen);
}

function initChrome() {
  renderSidebarNav();

  document.getElementById("collapse-btn").addEventListener("click", () => {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    document.getElementById("sidebar").classList.toggle("collapsed", state.sidebarCollapsed);
    const collapseIcon = document.querySelector("#collapse-btn svg polyline");
    collapseIcon.setAttribute("points", state.sidebarCollapsed ? "9 18 15 12 9 6" : "15 18 9 12 15 6");
  });

  document.getElementById("menu-btn").addEventListener("click", () => {
    state.mobileOpen = true;
    syncSidebarMobile();
  });
  document.getElementById("mobile-overlay").addEventListener("click", () => {
    state.mobileOpen = false;
    syncSidebarMobile();
  });

  document.getElementById("notif-btn").addEventListener("click", () => showToast("You're all caught up"));

  document.getElementById("profile-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("profile-dropdown").classList.toggle("hidden");
  });
  document.addEventListener("click", () => document.getElementById("profile-dropdown").classList.add("hidden"));
}

function navigate(page, params = {}) {
  state.page = page;
  if (params.clientId) state.selectedClientId = params.clientId;
  document.getElementById("page-title").textContent = PAGE_TITLES[page];
  renderSidebarNav();
  renderPage();
}

/* ==========================================================
   DASHBOARD PAGE
   ========================================================== */
function renderDashboard() {
  const recent = CLIENTS.slice(0, 5);
  const upcoming = FOLLOWUPS.filter(f => f.bucket === "today" || f.bucket === "upcoming").slice(0, 4);

  return `
    <div class="mb-5">
      <h1 style="font-size:20px;font-weight:600;margin:0;letter-spacing:-0.01em;">Good morning, Arjun</h1>
      <p style="font-size:13.5px;color:var(--text-500);margin:4px 0 0;">Here's an overview of your business.</p>
    </div>

    <div class="grid grid-4 mb-4">
      ${kpiCard("users", "Total Clients", "248", "4.2%")}
      ${kpiCard("wallet", "Total AUM", "₹4.28 Cr", "6.8%")}
      ${kpiCard("refresh", "Active SIPs", "184", "2.1%")}
      ${kpiCard("trending", "Monthly SIP", "₹12.85 L", "1.4%")}
    </div>

    <div class="grid grid-2 mb-4">
      ${card(`<div class="chart-box"><canvas id="aum-chart"></canvas></div>`, { title: "AUM Growth", headMeta: "Last 7 months" })}
      ${card(`<div class="chart-box"><canvas id="client-chart"></canvas></div>`, { title: "Client Growth", headMeta: "Last 7 months" })}
    </div>

    <div class="grid" style="grid-template-columns: 2fr 1fr;">
      ${card(`
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Client</th><th>Investment</th><th>AUM</th><th>SIP</th><th>Status</th><th></th></tr></thead>
            <tbody>
              ${recent.map(c => `
                <tr class="row-hover" data-goto-client="${c.id}">
                  <td><div class="cell-name">${avatarHTML(c.name)}<span>${escapeHtml(c.name)}</span></div></td>
                  <td class="cell-muted">${formatINR(c.totalInvestment)}</td>
                  <td class="cell-muted">${formatINR(c.aum)}</td>
                  <td class="cell-muted">${formatINR(c.sip)}</td>
                  <td>${badgeHTML(c.status)}</td>
                  <td style="text-align:right;"><button class="cell-link" data-goto-client="${c.id}">View</button></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>`, { title: "Recent Clients", headMeta: `<button class="cell-link" data-nav="clients">View all</button>` })}

      ${card(`
        <div>
          ${upcoming.map(f => `
            <div style="padding:12px 20px;border-bottom:1px solid var(--border-light);display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
              <div>
                <p style="font-size:13.5px;font-weight:500;color:var(--text-700);margin:0;">${escapeHtml(f.client)}</p>
                <p style="font-size:12.5px;color:var(--text-400);margin:2px 0 0;">${escapeHtml(f.reason)}</p>
                <p style="font-size:12.5px;color:var(--text-400);margin:6px 0 0;display:flex;align-items:center;gap:5px;">${icon("clock", 11)}${escapeHtml(f.when)}</p>
              </div>
              ${priorityHTML(f.priority)}
            </div>`).join("")}
        </div>`, { title: "Upcoming Follow-ups", headMeta: `${FOLLOWUPS.filter(f => f.bucket === "today").length} today` })}
    </div>
  `;
}

function mountDashboardCharts() {
  const navy = "#0B2545";
  destroyCharts();

  const aumCtx = document.getElementById("aum-chart");
  if (aumCtx) {
    chartInstances.push(new Chart(aumCtx, {
      type: "line",
      data: {
        labels: AUM_GROWTH.map(d => d[0]),
        datasets: [{
          data: AUM_GROWTH.map(d => d[1]),
          borderColor: navy, borderWidth: 2, tension: 0.35,
          pointRadius: 0, pointHoverRadius: 4,
          fill: true, backgroundColor: (ctx) => {
            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 220);
            g.addColorStop(0, "rgba(11,37,69,0.14)"); g.addColorStop(1, "rgba(11,37,69,0)");
            return g;
          },
        }],
      },
      options: chartOptions((v) => `₹${v} Cr`),
    }));
  }

  const clientCtx = document.getElementById("client-chart");
  if (clientCtx) {
    chartInstances.push(new Chart(clientCtx, {
      type: "line",
      data: {
        labels: CLIENT_GROWTH.map(d => d[0]),
        datasets: [{
          data: CLIENT_GROWTH.map(d => d[1]),
          borderColor: navy, borderWidth: 2, tension: 0.35,
          pointRadius: 3, pointBackgroundColor: navy, pointHoverRadius: 5,
          fill: false,
        }],
      },
      options: chartOptions((v) => v),
    }));
  }
}
function chartOptions(yFormat) {
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => yFormat(c.raw) } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94A3B8", font: { size: 11.5 } } },
      y: { grid: { color: "#EEF1F5" }, ticks: { color: "#94A3B8", font: { size: 11.5 }, callback: (v) => yFormat(v) } },
    },
  };
}
function destroyCharts() {
  chartInstances.forEach((c) => c.destroy());
  chartInstances = [];
}

/* ==========================================================
   CLIENTS PAGE
   ========================================================== */
function getFilteredClients() {
  const s = state.clients;
  let rows = CLIENTS.filter((c) =>
    (s.statusFilter === "All" || c.status === s.statusFilter) &&
    (c.name.toLowerCase().includes(s.query.toLowerCase()) || c.email.toLowerCase().includes(s.query.toLowerCase()))
  );
  if (s.sortKey) {
    rows = [...rows].sort((a, b) => {
      const va = a[s.sortKey], vb = b[s.sortKey];
      if (typeof va === "number") return s.sortDir === "asc" ? va - vb : vb - va;
      return s.sortDir === "asc" ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }
  return rows;
}

function renderClients() {
  const s = state.clients;
  const filtered = getFilteredClients();
  const totalPages = Math.max(1, Math.ceil(filtered.length / s.pageSize));
  if (s.page > totalPages) s.page = totalPages;
  const paged = filtered.slice((s.page - 1) * s.pageSize, s.page * s.pageSize);

  const sortArrow = (key) => s.sortKey === key ? icon(s.sortDir === "asc" ? "chevronUp" : "chevronDown", 12) : "";

  return `
    ${pageHeader("Clients", "Manage and organize your client information.", `<button class="btn btn-primary" id="add-client-btn">${icon("plus", 15)} Add Client</button>`)}

    <div class="flex flex-wrap gap-2 mb-4" style="align-items:center;">
      <div class="search-box" style="width:280px;">
        ${icon("search", 15, 'class="search-icon"')}
        <input type="text" id="client-search" placeholder="Search clients..." value="${escapeHtml(s.query)}" />
      </div>
      <div class="flex gap-2 flex-wrap">
        ${["All", "Active", "Pending", "Inactive"].map(f => `<button class="btn-chip ${s.statusFilter === f ? "active" : ""}" data-client-filter="${f}">${f}</button>`).join("")}
        <button class="btn btn-secondary btn-sm">${icon("filter", 13)} Filter</button>
      </div>
    </div>

    ${card(filtered.length === 0 ? emptyState("users", "No clients found", "Try adjusting your search or filters.") : `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><button class="th-sort" data-sort="name">Client Name ${sortArrow("name")}</button></th>
              <th>Phone</th>
              <th>Email</th>
              <th><button class="th-sort" data-sort="totalInvestment">Total Investment ${sortArrow("totalInvestment")}</button></th>
              <th><button class="th-sort" data-sort="aum">Current AUM ${sortArrow("aum")}</button></th>
              <th>SIP Status</th>
              <th>Last Contact</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${paged.map(c => `
              <tr class="row-hover" data-goto-client="${c.id}">
                <td><div class="cell-name">${avatarHTML(c.name)}<span>${escapeHtml(c.name)}</span></div></td>
                <td class="cell-muted">${c.phone}</td>
                <td class="cell-muted">${c.email}</td>
                <td class="cell-muted">${formatINR(c.totalInvestment)}</td>
                <td class="cell-muted">${formatINR(c.aum)}</td>
                <td>${badgeHTML(c.sipStatus)}</td>
                <td class="cell-muted">${c.lastContact}</td>
                <td>${badgeHTML(c.status)}</td>
                <td style="text-align:right;"><button class="btn-ghost" style="padding:4px;border-radius:6px;" onclick="event.stopPropagation()">${icon("more", 16)}</button></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <div class="table-footer">
        <span>Showing ${(s.page - 1) * s.pageSize + 1}–${Math.min(s.page * s.pageSize, filtered.length)} of ${filtered.length}</span>
        <div class="pager">
          <button id="page-prev" ${s.page === 1 ? "disabled" : ""}>${icon("chevronLeft", 13)}</button>
          <span style="padding:0 8px;">${s.page} / ${totalPages}</span>
          <button id="page-next" ${s.page === totalPages ? "disabled" : ""}>${icon("chevronRight", 13)}</button>
        </div>
      </div>
    `)}
  `;
}

function wireClientsPage() {
  document.querySelectorAll("[data-goto-client]").forEach((el) => {
    el.addEventListener("click", () => navigate("clientProfile", { clientId: el.getAttribute("data-goto-client") }));
  });
  const searchEl = document.getElementById("client-search");
  if (searchEl) {
    searchEl.addEventListener("input", (e) => {
      state.clients.query = e.target.value;
      state.clients.page = 1;
      renderPage();
      refocusInput("client-search");
    });
  }
  document.querySelectorAll("[data-client-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.clients.statusFilter = btn.getAttribute("data-client-filter");
      state.clients.page = 1;
      renderPage();
    });
  });
  document.querySelectorAll("[data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-sort");
      if (state.clients.sortKey === key) state.clients.sortDir = state.clients.sortDir === "asc" ? "desc" : "asc";
      else { state.clients.sortKey = key; state.clients.sortDir = "asc"; }
      renderPage();
    });
  });
  const prevBtn = document.getElementById("page-prev");
  const nextBtn = document.getElementById("page-next");
  if (prevBtn) prevBtn.addEventListener("click", () => { state.clients.page--; renderPage(); });
  if (nextBtn) nextBtn.addEventListener("click", () => { state.clients.page++; renderPage(); });

  const addBtn = document.getElementById("add-client-btn");
  if (addBtn) addBtn.addEventListener("click", () => {
    openModal({
      title: "Add Client",
      bodyHtml: `
        <label class="field"><span class="field-label">Full Name</span><input type="text" placeholder="e.g. Kavita Rane" /></label>
        <label class="field"><span class="field-label">Phone</span><input type="text" placeholder="+91 90000 00000" /></label>
        <label class="field"><span class="field-label">Email</span><input type="text" placeholder="name@email.com" /></label>
      `,
      footerHtml: `<button class="btn btn-secondary" id="modal-cancel">Cancel</button><button class="btn btn-primary" id="modal-save">Save Client</button>`,
      onMount: () => {
        document.getElementById("modal-cancel").addEventListener("click", closeModal);
        document.getElementById("modal-save").addEventListener("click", () => { closeModal(); showToast("Client added (demo only)"); });
      },
    });
  });
}

/* ==========================================================
   CLIENT PROFILE PAGE
   ========================================================== */
function renderClientProfile() {
  const client = CLIENTS.find(c => c.id === state.selectedClientId) || CLIENTS[0];
  const tab = state.clientProfileTab;
  const clientInvestments = INVESTMENTS.filter(i => i.clientId === client.id);
  const clientSips = SIPS.filter(s => s.clientId === client.id);
  const totalReturns = client.aum - client.totalInvestment;
  const tabs = ["Overview", "Investments", "SIPs", "Documents", "Notes", "Activity"];

  let tabContent = "";
  if (tab === "Overview") {
    tabContent = `
      <div class="grid grid-2">
        ${card(`
          <dl class="dl">
            ${[["Full Name", client.name], ["Date of Birth", client.dob], ["Phone", client.phone], ["Email", client.email], ["Address", client.address]]
              .map(([k, v]) => `<div class="dl-row"><dt class="dl-key">${k}</dt><dd class="dl-val">${escapeHtml(v)}</dd></div>`).join("")}
          </dl>`, { title: "Personal Information" })}
        ${card(`
          <dl class="dl">
            <div class="dl-row"><dt class="dl-key">Total Investment</dt><dd class="dl-val">${formatINR(client.totalInvestment)}</dd></div>
            <div class="dl-row"><dt class="dl-key">Current AUM</dt><dd class="dl-val">${formatINR(client.aum)}</dd></div>
            <div class="dl-row"><dt class="dl-key">Total Returns</dt><dd class="dl-val ${totalReturns >= 0 ? "text-green" : "text-rose"}">${icon(totalReturns >= 0 ? "arrowUpRight" : "arrowDownRight", 12)} ${formatINR(Math.abs(totalReturns))}</dd></div>
            <div class="dl-row"><dt class="dl-key">Active SIPs</dt><dd class="dl-val">${clientSips.filter(s => s.status === "Active").length}</dd></div>
          </dl>`, { title: "Financial Summary" })}
      </div>`;
  } else if (tab === "Investments") {
    tabContent = card(`
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Fund</th><th>Folio</th><th>Invested</th><th>Current Value</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>${clientInvestments.map(inv => `
          <tr><td class="cell-name" style="font-weight:500;">${escapeHtml(inv.fund)}</td><td class="cell-muted">${inv.folio}</td><td class="cell-muted">${formatINR(inv.amount)}</td><td class="cell-muted">${formatINR(inv.currentValue)}</td><td class="cell-muted">${inv.date}</td><td>${badgeHTML(inv.status)}</td></tr>`).join("")}
        </tbody></table></div>`);
  } else if (tab === "SIPs") {
    tabContent = card(clientSips.length === 0 ? emptyState("refresh", "No SIPs found for this client") : `
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Fund</th><th>Amount</th><th>Frequency</th><th>Next SIP</th><th>Status</th></tr></thead>
        <tbody>${clientSips.map(s => `
          <tr><td class="cell-name" style="font-weight:500;">${escapeHtml(s.fund)}</td><td class="cell-muted">${formatINR(s.amount)}</td><td class="cell-muted">${s.frequency}</td><td class="cell-muted">${s.nextDate}</td><td>${badgeHTML(s.status)}</td></tr>`).join("")}
        </tbody></table></div>`);
  } else if (tab === "Documents") {
    tabContent = card(emptyState("folder", "No documents linked yet", "Documents uploaded for this client will appear here.", `<button class="btn btn-secondary btn-sm mt-3" id="doc-upload-btn">${icon("upload", 13)} Upload Document</button>`));
  } else if (tab === "Notes") {
    tabContent = card(`
      <div class="card-body-pad">
        <textarea rows="5" placeholder="Add a note about this client..." style="width:100%;font-size:13.5px;border:1px solid var(--border);border-radius:8px;padding:10px 12px;outline:none;font-family:inherit;"></textarea>
        <div style="display:flex;justify-content:flex-end;margin-top:10px;"><button class="btn btn-primary btn-sm" id="save-note-btn">Save Note</button></div>
      </div>`);
  } else if (tab === "Activity") {
    const activity = [
      { text: "SIP payment received", date: "2 days ago" },
      { text: "Portfolio statement downloaded", date: "1 week ago" },
      { text: "Client profile updated", date: "2 weeks ago" },
      { text: "New investment added", date: "1 month ago" },
    ];
    tabContent = card(`<dl class="dl">${activity.map(a => `<div class="dl-row"><dt class="dl-key" style="color:var(--text-700)">${a.text}</dt><dd class="dl-val" style="font-weight:400;color:var(--text-400);font-size:12.5px;">${a.date}</dd></div>`).join("")}</dl>`);
  }

  return `
    <button class="btn-ghost" id="back-to-clients" style="display:inline-flex;align-items:center;gap:6px;padding:0;margin-bottom:16px;color:var(--text-500);">${icon("arrowLeft", 15)} Back to Clients</button>

    ${card(`
      <div class="card-body-pad flex flex-wrap gap-3" style="justify-content:space-between;align-items:center;">
        <div class="flex gap-3" style="align-items:center;">
          ${avatarHTML(client.name, "avatar-lg")}
          <div>
            <div class="flex gap-2" style="align-items:center;flex-wrap:wrap;">
              <h2 style="font-size:17px;font-weight:600;margin:0;">${escapeHtml(client.name)}</h2>
              ${badgeHTML(client.status)}
            </div>
            <div class="flex flex-wrap gap-3" style="margin-top:4px;font-size:13px;color:var(--text-500);">
              <span style="display:flex;align-items:center;gap:5px;">${icon("phone", 13)}${client.phone}</span>
              <span style="display:flex;align-items:center;gap:5px;">${icon("mail", 13)}${client.email}</span>
            </div>
          </div>
        </div>
        <button class="btn btn-secondary" id="edit-client-btn">${icon("edit", 14)} Edit Client</button>
      </div>
      <div style="padding:0 20px;">
        <div class="tabs">
          ${tabs.map(t => `<button class="tab-btn ${tab === t ? "active" : ""}" data-profile-tab="${t}">${t}</button>`).join("")}
        </div>
      </div>
    `)}

    <div class="mt-4">${tabContent}</div>
  `;
}

function wireClientProfilePage() {
  document.getElementById("back-to-clients").addEventListener("click", () => navigate("clients"));
  document.querySelectorAll("[data-profile-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.clientProfileTab = btn.getAttribute("data-profile-tab");
      renderPage();
    });
  });
  const editBtn = document.getElementById("edit-client-btn");
  if (editBtn) editBtn.addEventListener("click", () => showToast("Edit client (demo only)"));
  const uploadBtn = document.getElementById("doc-upload-btn");
  if (uploadBtn) uploadBtn.addEventListener("click", () => showToast("Upload (demo only)"));
  const saveNoteBtn = document.getElementById("save-note-btn");
  if (saveNoteBtn) saveNoteBtn.addEventListener("click", () => showToast("Note saved (demo only)"));
}

/* ==========================================================
   INVESTMENTS PAGE
   ========================================================== */
function renderInvestments() {
  const s = state.investments;
  const filtered = INVESTMENTS.filter(i =>
    (s.statusFilter === "All" || i.status === s.statusFilter) &&
    (i.client.toLowerCase().includes(s.query.toLowerCase()) || i.fund.toLowerCase().includes(s.query.toLowerCase()))
  );

  return `
    ${pageHeader("Investments", "Track fund-wise investments across all your clients.", `<button class="btn btn-primary">${icon("plus", 15)} Add Investment</button>`)}

    <div class="flex flex-wrap gap-2 mb-4">
      <div class="search-box" style="width:280px;">${icon("search", 15, 'class="search-icon"')}<input type="text" id="inv-search" placeholder="Search by client or fund..." value="${escapeHtml(s.query)}" /></div>
      <div class="flex gap-2">${["All", "Active", "Redeemed"].map(f => `<button class="btn-chip ${s.statusFilter === f ? "active" : ""}" data-inv-filter="${f}">${f}</button>`).join("")}</div>
    </div>

    ${card(`
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Client</th><th>Mutual Fund</th><th>Folio No.</th><th>Investment</th><th>Current Value</th><th>Returns</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>${filtered.map(inv => {
          const ret = inv.currentValue - inv.amount;
          const retPct = ((ret / inv.amount) * 100).toFixed(1);
          return `<tr>
            <td class="cell-name" style="font-weight:500;">${escapeHtml(inv.client)}</td>
            <td class="cell-muted">${escapeHtml(inv.fund)}</td>
            <td class="cell-muted">${inv.folio}</td>
            <td class="cell-muted">${formatINR(inv.amount)}</td>
            <td class="cell-muted">${formatINR(inv.currentValue)}</td>
            <td class="${ret >= 0 ? "text-green" : "text-rose"}" style="font-weight:500;display:flex;align-items:center;gap:4px;">${icon(ret >= 0 ? "arrowUpRight" : "arrowDownRight", 12)}${retPct}%</td>
            <td class="cell-muted">${inv.date}</td>
            <td>${badgeHTML(inv.status)}</td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>`)}
  `;
}

function wireInvestmentsPage() {
  const searchEl = document.getElementById("inv-search");
  if (searchEl) searchEl.addEventListener("input", (e) => { state.investments.query = e.target.value; renderPage(); refocusInput("inv-search"); });
  document.querySelectorAll("[data-inv-filter]").forEach((btn) => {
    btn.addEventListener("click", () => { state.investments.statusFilter = btn.getAttribute("data-inv-filter"); renderPage(); });
  });
}

/* ==========================================================
   SIP MANAGEMENT PAGE
   ========================================================== */
function renderSips() {
  const active = SIPS.filter(s => s.status === "Active").length;
  const monthlyAmt = SIPS.filter(s => s.status === "Active").reduce((a, s) => a + s.amount, 0);
  const paused = SIPS.filter(s => s.status === "Paused").length;
  const pending = SIPS.filter(s => s.status === "Pending").length;
  const filter = state.sips.filter;
  const filtered = filter === "All" ? SIPS : SIPS.filter(s => s.status === filter);

  return `
    ${pageHeader("SIP Management", "Monitor and manage systematic investment plans.")}
    <div class="grid grid-4 mb-4">
      ${kpiCard("refresh", "Active SIPs", active)}
      ${kpiCard("wallet", "Monthly SIP Amount", formatINR(monthlyAmt))}
      ${kpiCard("calendarClock", "Upcoming SIPs", pending)}
      ${kpiCard("alertCircle", "Paused SIPs", paused)}
    </div>
    <div class="flex gap-2 mb-4">
      ${["All", "Active", "Paused", "Pending"].map(f => `<button class="btn-chip ${filter === f ? "active" : ""}" data-sip-filter="${f}">${f}</button>`).join("")}
    </div>
    ${card(`
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Client</th><th>Fund Name</th><th>SIP Amount</th><th>SIP Date</th><th>Frequency</th><th>Next SIP</th><th>Status</th></tr></thead>
        <tbody>${filtered.map(s => `
          <tr><td class="cell-name" style="font-weight:500;">${escapeHtml(s.client)}</td><td class="cell-muted">${escapeHtml(s.fund)}</td><td class="cell-muted">${formatINR(s.amount)}</td><td class="cell-muted">${s.sipDate}</td><td class="cell-muted">${s.frequency}</td><td class="cell-muted">${s.nextDate}</td><td>${badgeHTML(s.status)}</td></tr>`).join("")}
        </tbody></table></div>`)}
  `;
}

function wireSipsPage() {
  document.querySelectorAll("[data-sip-filter]").forEach((btn) => {
    btn.addEventListener("click", () => { state.sips.filter = btn.getAttribute("data-sip-filter"); renderPage(); });
  });
}

/* ==========================================================
   FOLLOW-UPS PAGE
   ========================================================== */
function renderFollowups() {
  const items = state.followups.items;
  const bucket = state.followups.bucket;
  const buckets = [["today", "Today"], ["upcoming", "Upcoming"], ["overdue", "Overdue"], ["completed", "Completed"]];
  const shown = items.filter(f => f.bucket === bucket);

  return `
    ${pageHeader("Follow-ups", "Stay on top of client conversations and tasks.")}
    <div class="flex gap-2 mb-4" style="overflow-x:auto;">
      ${buckets.map(([key, label]) => `<button class="btn-chip ${bucket === key ? "active" : ""}" data-bucket="${key}">${label} <span style="opacity:.7">(${items.filter(f => f.bucket === key).length})</span></button>`).join("")}
    </div>
    ${shown.length === 0 ? card(emptyState("calendarClock", `No ${bucket} follow-ups`, "You're all caught up in this category.")) : `
      <div class="grid grid-3">
        ${shown.map(f => `
          <div class="followup-card">
            <div class="followup-top">
              <div class="followup-who">
                ${avatarHTML(f.client, "avatar-md")}
                <div><p class="followup-name">${escapeHtml(f.client)}</p><p class="followup-reason">${escapeHtml(f.reason)}</p></div>
              </div>
              ${priorityHTML(f.priority)}
            </div>
            <p class="followup-when">${icon("calendar", 12)}${escapeHtml(f.when)}</p>
            ${bucket !== "completed"
              ? `<button class="btn btn-secondary btn-sm" style="align-self:flex-start;" data-complete="${f.id}">${icon("checkCircle", 13)} Mark Complete</button>`
              : `<span style="display:inline-flex;align-items:center;gap:5px;font-size:12.5px;color:var(--green-text);font-weight:500;">${icon("checkCircle", 13)}Completed</span>`}
          </div>`).join("")}
      </div>`}
  `;
}

function wireFollowupsPage() {
  document.querySelectorAll("[data-bucket]").forEach((btn) => {
    btn.addEventListener("click", () => { state.followups.bucket = btn.getAttribute("data-bucket"); renderPage(); });
  });
  document.querySelectorAll("[data-complete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-complete");
      const item = state.followups.items.find(f => f.id === id);
      if (item) item.bucket = "completed";
      renderPage();
      showToast("Follow-up marked complete");
    });
  });
}

/* ==========================================================
   DOCUMENTS PAGE
   ========================================================== */
function renderDocuments() {
  const activeFolder = state.documentsFolder;
  const query = state.documents.query;
  const files = DOCUMENTS[activeFolder].filter(d => d.name.toLowerCase().includes(query.toLowerCase()) || d.client.toLowerCase().includes(query.toLowerCase()));

  return `
    ${pageHeader("Documents", "Securely store and manage client documents.", `<button class="btn btn-primary" id="doc-upload-header-btn">${icon("upload", 15)} Upload</button>`)}

    <div class="grid grid-4 mb-4">
      ${Object.keys(DOCUMENTS).map(folder => `
        <button class="folder-card ${activeFolder === folder ? "active" : ""}" data-folder="${escapeHtml(folder)}">
          ${icon(activeFolder === folder ? "folderOpen" : "folder", 18, `style="color:${activeFolder === folder ? "var(--navy)" : "var(--text-400)"}"`)}
          <div><p class="folder-title">${folder}</p><p class="folder-count">${DOCUMENTS[folder].length} files</p></div>
        </button>`).join("")}
    </div>

    <div class="search-box mb-4" style="max-width:320px;">${icon("search", 15, 'class="search-icon"')}<input type="text" id="doc-search" placeholder="Search documents..." value="${escapeHtml(query)}" /></div>

    ${card(files.length === 0 ? emptyState("fileText", "No documents in this folder") : `
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>File Name</th><th>Client</th><th>Upload Date</th><th>Type</th><th style="text-align:right;">Actions</th></tr></thead>
        <tbody>${files.map(f => `
          <tr>
            <td><div class="cell-name">${icon("fileText", 15, 'style="color:var(--text-400)"')}<span>${escapeHtml(f.name)}</span></div></td>
            <td class="cell-muted">${escapeHtml(f.client)}</td>
            <td class="cell-muted">${f.date}</td>
            <td class="cell-muted">${f.type}</td>
            <td style="text-align:right;">
              <div class="flex gap-3" style="justify-content:flex-end;color:var(--text-400);">
                <button class="btn-ghost" style="padding:2px;" data-view-doc>${icon("eye", 15)}</button>
                <button class="btn-ghost" style="padding:2px;" data-download-doc>${icon("download", 15)}</button>
              </div>
            </td>
          </tr>`).join("")}
        </tbody></table></div>`)}
  `;
}

function wireDocumentsPage() {
  document.querySelectorAll("[data-folder]").forEach((btn) => {
    btn.addEventListener("click", () => { state.documentsFolder = btn.getAttribute("data-folder"); state.documents.query = ""; renderPage(); });
  });
  const searchEl = document.getElementById("doc-search");
  if (searchEl) searchEl.addEventListener("input", (e) => { state.documents.query = e.target.value; renderPage(); refocusInput("doc-search"); });
  const uploadBtn = document.getElementById("doc-upload-header-btn");
  if (uploadBtn) uploadBtn.addEventListener("click", () => showToast("Upload (demo only)"));
  document.querySelectorAll("[data-view-doc]").forEach(btn => btn.addEventListener("click", () => showToast("Viewing (demo only)")));
  document.querySelectorAll("[data-download-doc]").forEach(btn => btn.addEventListener("click", () => showToast("Download started (demo only)")));
}

/* ==========================================================
   REPORTS PAGE
   ========================================================== */
function renderReports() {
  return `
    ${pageHeader("Reports", "Generate and review business performance reports.")}
    <div class="grid grid-4 mb-4">
      ${kpiCard("users", "Clients Onboarded", "+18", "This month")}
      ${kpiCard("wallet", "Net Inflows", "₹32.4 L", "This month")}
      ${kpiCard("pieChart", "Avg. Portfolio Return", "12.6%", "This year")}
      ${kpiCard("refresh", "SIP Retention", "94.2%", "Last quarter")}
    </div>
    <div class="grid grid-2">
      ${REPORTS.map(r => card(`
        <div class="report-card">
          <div class="report-top"><div class="report-icon">${icon("barChart", 16)}</div><span style="font-size:12px;color:var(--text-400);">${r.range}</span></div>
          <p class="report-title">${r.title}</p>
          <p class="report-desc">${r.desc}</p>
          <button class="btn btn-secondary btn-sm mt-4" style="align-self:flex-start;" data-generate="${escapeHtml(r.title)}">Generate Report</button>
        </div>`)).join("")}
    </div>
  `;
}

function wireReportsPage() {
  document.querySelectorAll("[data-generate]").forEach((btn) => {
    btn.addEventListener("click", () => showToast(`Generating "${btn.getAttribute("data-generate")}" (demo only)`));
  });
}

/* ==========================================================
   SETTINGS PAGE
   ========================================================== */
function renderSettings() {
  const tabs = [
    ["Organization", "building"], ["Team Members", "userCog"], ["Roles & Permissions", "shield"],
    ["Notifications", "bellRing"], ["Appearance", "palette"], ["Security", "shield"],
  ];
  const tab = state.settingsTab;

  let panel = "";
  if (tab === "Organization") {
    panel = `
      <div class="card-body-pad" style="max-width:420px;">
        <label class="field"><span class="field-label">Organization Name</span><input type="text" value="Money Mentor Advisors" /></label>
        <label class="field"><span class="field-label">AMFI Registration No.</span><input type="text" value="ARN-118432" /></label>
        <label class="field"><span class="field-label">Contact Email</span><input type="text" value="contact@niramalwealth.com" /></label>
        <button class="btn btn-primary" id="save-org-btn">Save Changes</button>
      </div>`;
  } else if (tab === "Team Members") {
    panel = `
      <div style="display:flex;justify-content:flex-end;padding:16px 20px 0;"><button class="btn btn-primary btn-sm" id="invite-btn">${icon("plus", 13)} Invite Member</button></div>
      <div class="dl mt-2">
        ${TEAM.map(m => `
          <div class="dl-row" style="align-items:center;">
            <div class="flex gap-3" style="align-items:center;">${avatarHTML(m.name, "avatar-md")}<div><p style="font-size:13.5px;font-weight:500;color:var(--text-700);margin:0;">${m.name}</p><p style="font-size:12px;color:var(--text-400);margin:1px 0 0;">${m.email}</p></div></div>
            ${badgeHTML("Active")}
            <span style="font-size:13.5px;color:var(--text-500);width:90px;text-align:right;">${m.role}</span>
          </div>`).join("")}
      </div>`;
  } else if (tab === "Roles & Permissions") {
    panel = `<div class="card-body-pad" style="display:flex;flex-direction:column;gap:10px;">
      ${["Owner — full access", "Advisor — manage clients & investments", "Analyst — view-only reports"].map(r => `<div style="border:1px solid var(--border-light);border-radius:8px;padding:12px 14px;font-size:13.5px;color:var(--text-600, #475569);">${r}</div>`).join("")}
    </div>`;
  } else if (tab === "Notifications") {
    panel = `<div class="card-body-pad" style="max-width:420px;display:flex;flex-direction:column;gap:16px;">
      ${["Email notifications", "SIP reminders", "Follow-up alerts", "Weekly performance summary"].map((n, i) => `
        <div class="flex justify-between" style="align-items:center;font-size:13.5px;color:var(--text-600, #475569);">
          <span>${n}</span><div class="toggle ${i === 3 ? "off" : ""}" data-toggle><div class="knob"></div></div>
        </div>`).join("")}
    </div>`;
  } else if (tab === "Appearance") {
    panel = `<div class="card-body-pad">
      <p style="font-size:13.5px;color:var(--text-500);margin:0 0 12px;">Choose how Folium looks on your devices.</p>
      <div class="flex gap-3">
        ${["Light", "Dark", "System"].map((m, i) => `<button class="btn-chip ${i === 0 ? "active" : ""}" style="${i === 0 ? "background:var(--slate-bg);color:var(--navy);border-color:var(--navy);" : ""}">${m}</button>`).join("")}
      </div>
    </div>`;
  } else if (tab === "Security") {
    panel = `<div class="card-body-pad" style="max-width:420px;">
      <label class="field"><span class="field-label">Current Password</span><input type="password" placeholder="••••••••" /></label>
      <label class="field"><span class="field-label">New Password</span><input type="password" placeholder="••••••••" /></label>
      <button class="btn btn-primary mb-3" id="update-pw-btn">Update Password</button>
      <div class="flex justify-between" style="border-top:1px solid var(--border-light);padding-top:14px;font-size:13.5px;color:var(--text-600,#475569);align-items:center;">
        <span>Two-factor authentication</span>${badgeHTML("Inactive")}
      </div>
    </div>`;
  }

  return `
    ${pageHeader("Settings", "Manage your organization and account preferences.")}
    <div class="settings-layout">
      <div class="settings-side">
        ${tabs.map(([label, iconName]) => `<button class="settings-tab ${tab === label ? "active" : ""}" data-settings-tab="${label}">${icon(iconName, 15)} ${label}</button>`).join("")}
      </div>
      <div class="settings-panel">${card(panel)}</div>
    </div>
  `;
}

function wireSettingsPage() {
  document.querySelectorAll("[data-settings-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { state.settingsTab = btn.getAttribute("data-settings-tab"); renderPage(); });
  });
  document.querySelectorAll("[data-toggle]").forEach((t) => {
    t.addEventListener("click", () => t.classList.toggle("off"));
  });
  ["save-org-btn", "invite-btn", "update-pw-btn"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("click", () => showToast("Saved (demo only)"));
  });
}

/* ==========================================================
   MAIN RENDER DISPATCH
   ========================================================== */
function renderPage(preserveFocus = false) {
  const main = document.getElementById("main-content");
  destroyCharts();

  switch (state.page) {
    case "dashboard":
      main.innerHTML = renderDashboard();
      document.querySelectorAll("[data-goto-client]").forEach(el => el.addEventListener("click", () => navigate("clientProfile", { clientId: el.getAttribute("data-goto-client") })));
      document.querySelectorAll("[data-nav]").forEach(el => {
        if (!el.closest("#sidebar-nav")) el.addEventListener("click", () => navigate(el.getAttribute("data-nav")));
      });
      mountDashboardCharts();
      break;
    case "clients":
      main.innerHTML = renderClients();
      wireClientsPage();
      break;
    case "clientProfile":
      main.innerHTML = renderClientProfile();
      wireClientProfilePage();
      break;
    case "investments":
      main.innerHTML = renderInvestments();
      wireInvestmentsPage();
      break;
    case "sips":
      main.innerHTML = renderSips();
      wireSipsPage();
      break;
    case "followups":
      main.innerHTML = renderFollowups();
      wireFollowupsPage();
      break;
    case "documents":
      main.innerHTML = renderDocuments();
      wireDocumentsPage();
      break;
    case "reports":
      main.innerHTML = renderReports();
      wireReportsPage();
      break;
    case "settings":
      main.innerHTML = renderSettings();
      wireSettingsPage();
      break;
  }

  if (preserveFocus) {
    const active = document.activeElement;
  }
}

/* ==========================================================
   INIT
   ========================================================== */
document.addEventListener("DOMContentLoaded", () => {
  initChrome();
  renderPage();
});
