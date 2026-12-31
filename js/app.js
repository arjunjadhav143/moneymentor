import { db, requireUser, clearSessionPersistence } from "./supabase.js";


/* =========================================================
   MODULES
   ========================================================= */

const modules = {

  clients: {
    title: "Clients",
    table: "clients",
    fields: ["full_name", "mobile", "email", "city", "risk_profile", "status"],
    searchFields: ["full_name", "mobile", "email", "city", "client_ucc", "company", "status"],
    labels: ["Name", "Mobile", "Email", "City", "Risk profile", "Status"]
  },

  leads: {
    title: "Leads",
    table: "leads",
    fields: ["full_name", "mobile", "email", "source", "product_interest", "status"],
    searchFields: ["full_name", "mobile", "email", "source", "product_interest", "status"],
    labels: ["Name", "Mobile", "Email", "Source", "Product interest", "Status"]
  },

  investments: {
    title: "Investments",
    table: "client_investments",
    fields: ["amc", "folio_number", "scheme", "balance_units", "current_value", "folio_status"],
    searchFields: ["amc", "folio_number", "scheme", "client_ucc", "company", "folio_status"],
    labels: ["AMC", "Folio", "Scheme", "Units", "Current value", "Status"]
  },

  insurance: {
    title: "Insurance",
    table: "client_insurance",
    fields: ["insurance_company", "policy_number", "policy_type", "sum_assured", "premium_amount", "policy_status"],
    searchFields: ["insurance_company", "policy_number", "policy_type", "policy_status"],
    labels: ["Insurer", "Policy No.", "Type", "Sum Assured", "Premium", "Status"]
  },

  income_tax: {
    title: "Income Tax",
    table: "client_income_tax",
    fields: ["financial_year", "assessment_year", "itr_filing_status", "tax_regime", "tax_paid", "refund_status"],
    searchFields: ["financial_year", "assessment_year", "itr_filing_status", "tax_regime", "refund_status"],
    labels: ["FY", "AY", "Filing Status", "Regime", "Tax Paid", "Refund Status"]
  },

  tasks: {
    title: "Tasks",
    table: "tasks",
    fields: ["title", "description", "priority", "due_date", "status"],
    searchFields: ["title", "description", "priority", "status"],
    labels: ["Title", "Description", "Priority", "Due date", "Status"]
  },

  communications: {
    title: "Communications",
    table: "communications",
    fields: ["channel", "direction", "message", "status"],
    searchFields: ["channel", "direction", "message", "status"],
    labels: ["Channel", "Direction", "Message", "Status"]
  }

};

const CLIENT_SCOPED_TABLES = [
  "client_investments",
  "client_insurance",
  "client_income_tax",
  "tasks",
  "communications"
];

let active = "dashboard";
let selectedClientId = null;
let q = "";
let user;
let profile;
let notificationUnreadCount = 0;
let alertFilter = "all";

function isAdminRole() {
  return profile?.role === "ADMIN" || profile?.role === "SUPER_ADMIN";
}

function indiaDateParts(date = new Date()) {
  return Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", weekday: "long"
  }).formatToParts(date).filter(x => x.type !== "literal").map(x => [x.type, x.value]));
}

function todayIndia() {
  const parts = indiaDateParts();
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function daysFromToday(date) {
  if (!date) return null;
  return Math.round((Date.parse(`${String(date).slice(0, 10)}T00:00:00Z`) - Date.parse(`${todayIndia()}T00:00:00Z`)) / 86400000);
}

function alertPriority(priority) {
  return String(priority || "Medium").toLowerCase();
}

async function calendarRequest(endpoint, payload = {}) {
  const session = await (await db()).auth.getSession();
  const response = await fetch(`/.netlify/functions/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.data.session?.access_token || ""}` },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error || "Google Calendar request failed.");
  return data;
}

function clientRoute(clientId) {
  return `#clients/${encodeURIComponent(clientId)}`;
}

function syncClientRoute(clientId) {
  history.pushState({}, "", clientRoute(clientId));
}

function readClientRoute() {
  const match = location.hash.match(/^#clients\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function openClientPortfolio(clientId) {
  if (!clientId) return;
  selectedClientId = clientId;
  active = "client_portfolio";
  q = "";
  syncClientRoute(clientId);
  const gs = document.querySelector("#global-search");
  if (gs) gs.value = "";
  render();
}


/* =========================================================
   HELPERS
   ========================================================= */

const esc = s =>
  String(s ?? "").replace(
    /[&<>'"]/g,
    c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;"
    }[c])
  );

const money = value =>
  new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }
  ).format(
    Number(value || 0)
  );

const dateKey = value =>
  value
    ? new Date(value).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "short",
          year: "numeric"
        }
      )
    : "—";

const fmtUnits = value =>
  value === null || value === undefined || value === ""
    ? "—"
    : Number(value).toLocaleString("en-IN", { maximumFractionDigits: 4 });

function latestSnapshotsByClient(rows = []) {
  const map = new Map();
  for (const row of rows) {
    const prev = map.get(row.client_id);
    if (!prev || String(row.as_of_date || "") > String(prev.as_of_date || "")) {
      map.set(row.client_id, row);
    }
  }
  return Array.from(map.values());
}

function toast(t) {
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="toast">${esc(t)}</div>`
  );
  setTimeout(() => {
    document.querySelector(".toast")?.remove();
  }, 3000);
}

function chartRows(items, valueKey, labelKey, empty = "No data yet") {
  if (!items.length) {
    return `<div class="empty chart-empty">${empty}</div>`;
  }
  const max = Math.max(...items.map(x => Number(x[valueKey] || 0)), 1);
  return `
    <div class="bar-chart">
      ${items.map(x => `
        <div class="bar-row">
          <span>${esc(x[labelKey])}</span>
          <div class="bar-track">
            <i style="width:${Math.max(3, Number(x[valueKey] || 0) / max * 100)}%"></i>
          </div>
          <b>${Number(x[valueKey] || 0).toLocaleString("en-IN")}</b>
        </div>
      `).join("")}
    </div>
  `;
}

function safeFormatCell(field, value) {
  if (value === null || value === undefined || value === "") return "—";
  if (["current_value", "sum_assured", "premium_amount", "tax_paid", "refund_amount", "taxable_income"].includes(field)) {
    return money(value);
  }
  if (field === "balance_units") {
    return fmtUnits(value);
  }
  if (["due_date", "as_of_date", "filing_date", "renewal_date", "maturity_date", "start_date"].includes(field)) {
    return dateKey(value);
  }
  return esc(value);
}


/* =========================================================
   SHELL
   ========================================================= */

function shell(body) {
  const navItems = [
    ["dashboard", "Dashboard"],
    ["clients", "Clients"],
    ["investments", "Investment"],
    ["insurance", "Insurance"],
    ["income_tax", "Income Tax"],
    ["leads", "Leads"],
    ["tasks", "Tasks"],
    ["communications", "Communication"],
    ["reports", "Reports"],
    ["settings", "Settings"],
    ["about_me", "About Me"]
  ];

  const activeNav = active === "client_portfolio" ? "clients" : active;

  return `
    <div class="shell">
      <aside class="sidebar">
        <a class="brand" href="dashboard.html">
          <b>MM</b>
          Money Mentor
        </a>
        <nav class="nav-list">
          ${navItems.map(([key, label]) => `
            <button class="nav-btn ${activeNav === key ? "active" : ""}" data-nav="${key}">
              ${label}
            </button>
          `).join("")}
          <a href="./import-data.html" class="nav-btn ${active === "import" ? "active" : ""}">
            <span>📥</span>
            <span>Import Data</span>
          </a>
        </nav>
      </aside>

      <section class="workspace">
        <header class="topbar">
          <input id="global-search" placeholder="Search current records" value="${esc(q)}">
          <div class="topbar-actions">
            <button class="notification-bell" type="button" data-nav="communications" aria-label="Open notifications">
              <span aria-hidden="true">🔔</span>
              ${notificationUnreadCount ? `<b>${notificationUnreadCount > 99 ? "99+" : notificationUnreadCount}</b>` : ""}
            </button>
            <a href="./import-data.html" class="button ghost topbar-btn">
              <span>📥</span>
              <span>Import Data</span>
            </a>
            <button class="action" id="logout">Sign out</button>
          </div>
        </header>

        <main class="content">${body}</main>
      </section>
    </div>
  `;
}


/* =========================================================
   DASHBOARD
   ========================================================= */

async function dashboard() {
  const c = await db();
  const today = todayIndia();

  const [
    clientsCount,
    clientRows,
    leadsCount,
    leadRows,
    investmentRows,
    snapshotRows,
    openTasks,
    overdueTasks,
    taskRows
  ] = await Promise.all([
    c.from("clients").select("id", { count: "exact", head: true }),
    c.from("clients").select("id,risk_profile,status"),
    c.from("leads").select("id", { count: "exact", head: true }),
    c.from("leads").select("status,source"),
    c.from("client_investments").select("client_id,amc,scheme,folio_number,current_value,balance_units,folio_status,as_of_date").limit(2000),
    c.from("client_aum_snapshots").select("client_id,as_of_date,equity_value,debt_value,hybrid_value,total_value").order("as_of_date", { ascending: false }).limit(2000),
    c.from("tasks").select("id", { count: "exact", head: true }).neq("status", "Completed"),
    c.from("tasks").select("id", { count: "exact", head: true }).lt("due_date", today).neq("status", "Completed"),
    c.from("tasks").select("priority,status,due_date")
  ]);

  const failure = [
    clientsCount,
    clientRows,
    leadsCount,
    leadRows,
    investmentRows,
    snapshotRows,
    openTasks,
    overdueTasks,
    taskRows
  ].find(x => x.error);

  if (failure) throw failure.error;

  const clients = clientRows.data || [];
  const leads = leadRows.data || [];
  const investments = investmentRows.data || [];
  const latestSnapshots = latestSnapshotsByClient(snapshotRows.data || []);
  const tasks = taskRows.data || [];

  /* AUM totals from latest client_aum_snapshots (fallback to client_investments sum) */
  const aumTotals = latestSnapshots.reduce(
    (acc, row) => ({
      equity: acc.equity + Number(row.equity_value || 0),
      debt: acc.debt + Number(row.debt_value || 0),
      hybrid: acc.hybrid + Number(row.hybrid_value || 0),
      total: acc.total + Number(row.total_value || 0)
    }),
    { equity: 0, debt: 0, hybrid: 0, total: 0 }
  );

  const holdingsTotal = investments.reduce((sum, x) => sum + Number(x.current_value || 0), 0);
  const totalAum = aumTotals.total > 0 ? aumTotals.total : holdingsTotal;
  const activeSnapshotClients = latestSnapshots.filter(s => Number(s.total_value || 0) > 0).length;

  /* Client Risk */
  const clientRiskMap = clients.reduce((map, row) => {
    const key = row.risk_profile || "Unspecified";
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});

  /* Lead Status */
  const leadStatusMap = leads.reduce((map, row) => {
    const key = row.status || "Unspecified";
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});

  /* Task Priority */
  const taskPriorityMap = tasks.reduce((map, row) => {
    const key = row.priority || "Unspecified";
    map[key] = (map[key] || 0) + 1;
    return map;
  }, {});

  /* AUM by AMC */
  const byAmc = Object.values(
    investments.reduce((map, row) => {
      const key = row.amc || "Other";
      if (!map[key]) map[key] = { amc: key, current: 0, folios: 0 };
      map[key].current += Number(row.current_value || 0);
      map[key].folios += 1;
      return map;
    }, {})
  )
    .sort((a, b) => b.current - a.current)
    .slice(0, 8);

  /* Asset Mix */
  const assetMix = [
    { label: "Equity", value: aumTotals.equity },
    { label: "Hybrid", value: aumTotals.hybrid },
    { label: "Debt", value: aumTotals.debt }
  ].filter(x => x.value > 0);

  const topHoldings = [...investments]
    .sort((a, b) => Number(b.current_value || 0) - Number(a.current_value || 0))
    .slice(0, 8);

  window.__moneyMentorDashboardData = {
    clientRiskLabels: Object.keys(clientRiskMap),
    clientRiskValues: Object.values(clientRiskMap),
    leadStatusLabels: Object.keys(leadStatusMap),
    leadStatusValues: Object.values(leadStatusMap),
    taskPriorityLabels: Object.keys(taskPriorityMap),
    taskPriorityValues: Object.values(taskPriorityMap),
    amcLabels: byAmc.map(x => x.amc),
    amcValues: byAmc.map(x => x.current),
    assetMixLabels: assetMix.map(x => x.label),
    assetMixValues: assetMix.map(x => x.value),
    lastUpdated: new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    })
  };

  return shell(`
    <div class="mm-dashboard-head">
      <div>
        <div class="mm-live-row">
          <span class="mm-live-dot"></span>
          <span class="mm-live-text" id="realtime-status">LIVE REAL-TIME</span>
          <span class="mm-updated" id="dashboard-updated">
            Updated ${esc(window.__moneyMentorDashboardData.lastUpdated)}
          </span>
        </div>
        <h1>Money Mentor Dashboard</h1>
        <p>
          Real-time CRM, mutual fund AUM and activity overview for your ${esc(profile?.role || "workspace")}.
        </p>
      </div>
      <div class="quick-actions">
        <button class="button" data-add="clients">+ Client</button>
        <button class="button ghost" data-add="leads">+ Lead</button>
        <button class="button ghost" data-add="client_investments">+ Investment</button>
        <button class="button ghost" data-add="communications">+ Communication</button>
      </div>
    </div>

    <div class="mm-kpi-grid">
      <div class="mm-kpi mm-kpi-purple">
        <div class="mm-kpi-icon">👥</div>
        <div>
          <span>Total Clients</span>
          <strong>${clientsCount.count ?? 0}</strong>
          <small>${clients.filter(x => String(x.status || "").toLowerCase() === "active").length} active profiles</small>
        </div>
      </div>

      <div class="mm-kpi mm-kpi-blue">
        <div class="mm-kpi-icon">🎯</div>
        <div>
          <span>Leads</span>
          <strong>${leadsCount.count ?? 0}</strong>
          <small>${leads.filter(x => String(x.status || "").toLowerCase() !== "lost").length} open opportunities</small>
        </div>
      </div>

      <div class="mm-kpi mm-kpi-green">
        <div class="mm-kpi-icon">💰</div>
        <div>
          <span>Total AUM</span>
          <strong>${money(totalAum)}</strong>
          <small>${investments.length} folio/scheme positions</small>
        </div>
      </div>

      <div class="mm-kpi mm-kpi-teal">
        <div class="mm-kpi-icon">📈</div>
        <div>
          <span>Equity AUM</span>
          <strong>${money(aumTotals.equity)}</strong>
          <small>${totalAum ? ((aumTotals.equity / totalAum) * 100).toFixed(1) : "0.0"}% of total AUM</small>
        </div>
      </div>

      <div class="mm-kpi mm-kpi-pink">
        <div class="mm-kpi-icon">⚖️</div>
        <div>
          <span>Debt &amp; Hybrid</span>
          <strong>${money(aumTotals.debt + aumTotals.hybrid)}</strong>
          <small>${activeSnapshotClients} funded investor(s)</small>
        </div>
      </div>

      <div class="mm-kpi mm-kpi-orange">
        <div class="mm-kpi-icon">✅</div>
        <div>
          <span>Open Tasks</span>
          <strong>${openTasks.count ?? 0}</strong>
          <small>${overdueTasks.count ?? 0} overdue</small>
        </div>
      </div>
    </div>

    <div class="mm-chart-grid mm-chart-grid-main">
      <div class="card mm-chart-card mm-span-2">
        <div class="mm-chart-head">
          <div>
            <h3>AUM by AMC</h3>
            <p>Current market value across top asset management companies</p>
          </div>
          <span class="mm-chart-badge">₹ VALUE</span>
        </div>
        <div class="mm-chart-wrap mm-tall">
          <canvas id="portfolioChart"></canvas>
        </div>
      </div>

      <div class="card mm-chart-card">
        <div class="mm-chart-head">
          <div>
            <h3>Asset Allocation</h3>
            <p>Latest AUM snapshot mix</p>
          </div>
        </div>
        <div class="mm-chart-wrap">
          <canvas id="assetMixChart"></canvas>
        </div>
      </div>

      <div class="card mm-chart-card">
        <div class="mm-chart-head">
          <div>
            <h3>Client Risk Profile</h3>
            <p>Current client distribution</p>
          </div>
        </div>
        <div class="mm-chart-wrap">
          <canvas id="riskChart"></canvas>
        </div>
      </div>

      <div class="card mm-chart-card mm-span-2">
        <div class="mm-chart-head">
          <div>
            <h3>Top Scheme Holdings</h3>
            <p>Highest-value folio positions across all investors</p>
          </div>
          <button class="action" data-nav="investments">View all</button>
        </div>
        <div class="mm-activity-list">
          ${
            topHoldings.length
              ? topHoldings.map(x => `
                  <div class="mm-activity-item">
                    <div class="mm-activity-dot"></div>
                    <div class="mm-activity-main">
                      <strong>${esc(x.scheme || x.amc || "Unnamed scheme")}</strong>
                      <small>${esc(x.amc || "—")} · Folio ${esc(x.folio_number || "—")}</small>
                    </div>
                    <b>${money(x.current_value)}</b>
                  </div>
                `).join("")
              : `<div class="empty">No investment holdings recorded yet.</div>`
          }
        </div>
      </div>

      <div class="card mm-chart-card">
        <div class="mm-chart-head">
          <div>
            <h3>Lead Pipeline</h3>
            <p>Live lead status</p>
          </div>
        </div>
        <div class="mm-chart-wrap">
          <canvas id="leadChart"></canvas>
        </div>
      </div>

      <div class="card mm-chart-card">
        <div class="mm-chart-head">
          <div>
            <h3>Task Priority</h3>
            <p>Open workload by priority</p>
          </div>
        </div>
        <div class="mm-chart-wrap">
          <canvas id="taskChart"></canvas>
        </div>
      </div>
    </div>
  `);
}


/* =========================================================
   DASHBOARD STYLES
   ========================================================= */

function ensureDashboardStyles() {
  if (document.querySelector("#mm-dashboard-styles")) return;
  const style = document.createElement("style");
  style.id = "mm-dashboard-styles";
  style.textContent = `
    .mm-dashboard-head{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:24px;}
    .mm-live-row{display:flex;align-items:center;gap:8px;margin-bottom:7px;font-size:12px;font-weight:800;letter-spacing:.08em;}
    .mm-live-dot{width:9px;height:9px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 5px rgba(34,197,94,.14);animation:mmPulse 1.7s infinite;}
    .mm-live-text{color:#16a34a;}
    .mm-updated{color:#94a3b8;font-weight:600;letter-spacing:normal;}
    .mm-dashboard-head h1{margin:0;font-size:30px;line-height:1.15;}
    .mm-dashboard-head p{margin:7px 0 0;color:#64748b;}
    .mm-kpi-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:20px;}
    .mm-kpi{position:relative;overflow:hidden;border-radius:18px;padding:20px;color:#fff;display:flex;gap:14px;align-items:center;min-height:108px;min-width:0;box-shadow:0 14px 30px rgba(15,23,42,.08);}
    .mm-kpi>div:not(.mm-kpi-icon){min-width:0;flex:1;}
    .mm-kpi:after{content:"";position:absolute;width:90px;height:90px;border-radius:50%;right:-28px;top:-30px;background:rgba(255,255,255,.12);}
    .mm-kpi-purple{background:linear-gradient(135deg,#7c3aed,#a855f7);}
    .mm-kpi-blue{background:linear-gradient(135deg,#2563eb,#3b82f6);}
    .mm-kpi-green{background:linear-gradient(135deg,#059669,#10b981);}
    .mm-kpi-teal{background:linear-gradient(135deg,#0f766e,#14b8a6);}
    .mm-kpi-red{background:linear-gradient(135deg,#dc2626,#f97316);}
    .mm-kpi-orange{background:linear-gradient(135deg,#ea580c,#f59e0b);}
    .mm-kpi-pink{background:linear-gradient(135deg,#db2777,#ec4899);}
    .mm-kpi-icon{width:44px;height:44px;display:grid;place-items:center;border-radius:13px;background:rgba(255,255,255,.17);font-size:21px;flex:0 0 auto;}
    .mm-kpi span{display:block;font-size:12px;font-weight:700;opacity:.9;}
    .mm-kpi strong{display:block;font-size:clamp(19px,1.8vw,25px);line-height:1.2;margin:3px 0;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .money-number{font-variant-numeric:tabular-nums;font-size:clamp(18px,1.65vw,24px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .card{min-width:0;}
    .mm-kpi small{display:block;font-size:11px;opacity:.83;}
    .mm-chart-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;}
    .mm-span-2{grid-column:span 2;}
    .mm-chart-card{min-width:0;}
    .mm-chart-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:12px;}
    .mm-chart-head h3{margin:0;}
    .mm-chart-head p{margin:4px 0 0;color:#64748b;font-size:12px;}
    .mm-chart-badge{font-size:10px;font-weight:800;letter-spacing:.08em;padding:5px 8px;border-radius:999px;background:#eef2ff;color:#4f46e5;white-space:nowrap;}
    .mm-chart-wrap{position:relative;height:250px;}
    .mm-chart-wrap.mm-tall{height:310px;}
    .mm-activity-list{display:flex;flex-direction:column;gap:11px;}
    .mm-activity-item{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid #eef2f7;}
    .mm-activity-item:last-child{border-bottom:none;}
    .mm-activity-dot{width:9px;height:9px;border-radius:50%;background:#6366f1;box-shadow:0 0 0 5px #eef2ff;}
    .mm-activity-main{min-width:0;flex:1;}
    .mm-activity-main strong{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .mm-activity-main small{color:#94a3b8;}
    .mm-activity-item>b{font-size:13px;}
    @keyframes mmPulse{0%,100%{transform:scale(1);opacity:1;}50%{transform:scale(.78);opacity:.65;}}
    @media(max-width:1200px){.mm-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr));}.mm-chart-grid{grid-template-columns:repeat(2,minmax(0,1fr));}}
    @media(max-width:760px){.mm-dashboard-head{flex-direction:column;align-items:flex-start;}.mm-kpi-grid,.mm-chart-grid{grid-template-columns:1fr;}.mm-span-2{grid-column:span 1;}.mm-kpi-grid{gap:10px;}}
  `;
  document.head.appendChild(style);
}


/* =========================================================
   CHARTS
   ========================================================= */

let dashboardCharts = [];

function destroyDashboardCharts() {
  dashboardCharts.forEach(chart => {
    try { chart.destroy(); } catch (_) {}
  });
  dashboardCharts = [];
}

function chartColors(count) {
  const colors = ["#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#f43f5e", "#8b5cf6", "#3b82f6", "#14b8a6"];
  return Array.from({ length: count }, (_, i) => colors[i % colors.length]);
}

function baseChartOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 700 },
    plugins: {
      legend: { labels: { usePointStyle: true, boxWidth: 9, color: "#475569", font: { size: 11 } } },
      tooltip: { backgroundColor: "#0f172a", padding: 11, cornerRadius: 10, titleColor: "#fff", bodyColor: "#e2e8f0" }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8", font: { size: 10 } } },
      y: { beginAtZero: true, grid: { color: "rgba(148,163,184,.16)" }, ticks: { color: "#94a3b8", font: { size: 10 } } }
    }
  };
}

function formatAxisInr(value) {
  const n = Number(value || 0);
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  return `₹${Math.round(n / 1000)}K`;
}

function drawDashboardCharts() {
  if (active !== "dashboard") return;
  if (typeof Chart === "undefined") {
    console.warn("Chart.js is not loaded. Add Chart.js before app.js.");
    return;
  }
  const data = window.__moneyMentorDashboardData;
  if (!data) return;

  ensureDashboardStyles();
  destroyDashboardCharts();

  const portfolioCanvas = document.querySelector("#portfolioChart");
  const assetMixCanvas = document.querySelector("#assetMixChart");
  const riskCanvas = document.querySelector("#riskChart");
  const leadCanvas = document.querySelector("#leadChart");
  const taskCanvas = document.querySelector("#taskChart");

  if (portfolioCanvas) {
    const options = baseChartOptions();
    options.plugins.legend.display = false;
    options.scales.y.ticks.callback = formatAxisInr;
    dashboardCharts.push(new Chart(portfolioCanvas, {
      type: "bar",
      data: {
        labels: data.amcLabels,
        datasets: [{
          label: "Current AUM",
          data: data.amcValues,
          backgroundColor: chartColors(data.amcLabels.length),
          borderRadius: 8
        }]
      },
      options
    }));
  }

  if (assetMixCanvas) {
    const options = baseChartOptions();
    dashboardCharts.push(new Chart(assetMixCanvas, {
      type: "doughnut",
      data: {
        labels: data.assetMixLabels,
        datasets: [{
          data: data.assetMixValues,
          backgroundColor: ["#10b981", "#6366f1", "#06b6d4"],
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        ...options,
        cutout: "66%",
        plugins: {
          ...options.plugins,
          legend: { position: "bottom", labels: { usePointStyle: true, color: "#475569", font: { size: 11 } } }
        },
        scales: { x: { display: false }, y: { display: false } }
      }
    }));
  }

  if (riskCanvas) {
    const options = baseChartOptions();
    dashboardCharts.push(new Chart(riskCanvas, {
      type: "doughnut",
      data: {
        labels: data.clientRiskLabels,
        datasets: [{
          data: data.clientRiskValues,
          backgroundColor: chartColors(data.clientRiskLabels.length),
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        ...options,
        cutout: "66%",
        plugins: {
          ...options.plugins,
          legend: { position: "bottom", labels: { usePointStyle: true, color: "#475569", font: { size: 11 } } }
        },
        scales: { x: { display: false }, y: { display: false } }
      }
    }));
  }

  if (leadCanvas) {
    const options = baseChartOptions();
    options.indexAxis = "y";
    options.plugins.legend.display = false;
    dashboardCharts.push(new Chart(leadCanvas, {
      type: "bar",
      data: {
        labels: data.leadStatusLabels,
        datasets: [{
          label: "Leads",
          data: data.leadStatusValues,
          backgroundColor: chartColors(data.leadStatusLabels.length),
          borderRadius: 10,
          borderSkipped: false
        }]
      },
      options
    }));
  }

  if (taskCanvas) {
    const options = baseChartOptions();
    const colors = chartColors(data.taskPriorityLabels.length);
    dashboardCharts.push(new Chart(taskCanvas, {
      type: "polarArea",
      data: {
        labels: data.taskPriorityLabels,
        datasets: [{
          data: data.taskPriorityValues,
          backgroundColor: colors.map(x => `${x}B8`),
          borderColor: colors,
          borderWidth: 2
        }]
      },
      options: {
        ...options,
        scales: { r: { ticks: { display: false }, grid: { color: "rgba(148,163,184,.15)" } } },
        plugins: {
          ...options.plugins,
          legend: { position: "bottom", labels: { usePointStyle: true, color: "#475569", font: { size: 11 } } }
        }
      }
    }));
  }
}


/* =========================================================
   REALTIME
   ========================================================= */

let realtimeChannel = null;
let dashboardRefreshTimer = null;
let dashboardHeartbeatTimer = null;

function scheduleDashboardRefresh() {
  clearTimeout(dashboardRefreshTimer);
  dashboardRefreshTimer = setTimeout(() => {
    if (active === "dashboard") render();
  }, 350);
}

async function startRealtime() {
  if (realtimeChannel) return;
  try {
    const c = await db();
    realtimeChannel = c
      .channel("money-mentor-dashboard-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "clients" }, scheduleDashboardRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, scheduleDashboardRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "client_investments" }, scheduleDashboardRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "client_aum_snapshots" }, scheduleDashboardRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, scheduleDashboardRefresh)
      .subscribe(status => {
        const badge = document.querySelector("#realtime-status");
        const dot = document.querySelector(".mm-live-dot");
        if (status === "SUBSCRIBED") {
          if (badge) badge.textContent = "LIVE REAL-TIME";
          if (dot) dot.style.background = "#22c55e";
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          if (badge) badge.textContent = "LIVE CONNECTION RETRYING";
          if (dot) dot.style.background = "#f59e0b";
        }
      });
  } catch (error) {
    console.error("Realtime setup error:", error);
  }

  clearInterval(dashboardHeartbeatTimer);
  dashboardHeartbeatTimer = setInterval(() => {
    if (active === "dashboard") render();
  }, 30000);
}


/* =========================================================
   COMMUNICATIONS / ALERTS
   ========================================================= */

function alertCard(label, count, tone, icon) {
  return `<div class="alert-summary ${tone}"><span>${icon}</span><div><small>${esc(label)}</small><strong>${count}</strong></div></div>`;
}

function alertItem(alert) {
  const clientAction = alert.client_id ? `<button class="action" data-open-client="${esc(alert.client_id)}">View client</button>` : "";
  const taskAction = alert.task_id && alert.status !== "Completed" ? `<button class="action" data-complete-task="${esc(alert.task_id)}">Complete</button><button class="action" data-edit="${esc(alert.task_id)}" data-table="tasks">Edit</button>` : "";
  const notificationActions = alert.id ? `
    <button class="action" data-alert-read="${esc(alert.id)}" data-alert-read-value="${alert.read_at ? "false" : "true"}">${alert.read_at ? "Unread" : "Read"}</button>
    <button class="action" data-alert-snooze="${esc(alert.id)}">Snooze</button>
    <button class="action danger-action" data-alert-dismiss="${esc(alert.id)}">Dismiss</button>` : "";
  const greeting = alert.greeting ? `<button class="action" data-copy-alert="${esc(alert.greeting)}">Copy greeting</button>` : "";
  return `<article class="alert-item ${alertPriority(alert.priority)} ${alert.read_at ? "is-read" : ""}">
    <div class="alert-icon">${esc(alert.icon || "•")}</div><div class="alert-copy">
      <div class="alert-meta"><span class="alert-category">${esc(alert.category)}</span><span class="priority ${alertPriority(alert.priority)}">${esc(alert.priority || "Medium")}</span>${alert.read_at ? "" : '<span class="unread-dot" aria-label="Unread"></span>'}</div>
      <h3>${esc(alert.title)}</h3><p>${esc(alert.description || "")}</p>
      <small>${esc(alert.client_name || "")} ${alert.due_date ? `· ${esc(dateKey(alert.due_date))}` : ""}</small>
      <div class="alert-actions">${greeting}${taskAction}${clientAction}${notificationActions}</div>
    </div></article>`;
}

async function communicationsCenter() {
  const c = await db();
  const today = todayIndia();
  const end = new Date(`${today}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 30);
  const endDate = end.toISOString().slice(0, 10);
  const [tasksRes, clientsRes, investmentsRes, notificationsRes, holidaysRes] = await Promise.all([
    c.from("tasks").select("id,title,client_id,priority,due_date,status").neq("status", "Completed").order("due_date", { ascending: true }),
    c.from("clients").select("id,full_name,risk_profile,status"),
    c.from("client_investments").select("client_id,current_value,folio_status"),
    c.from("notifications").select("*").eq("is_dismissed", false).or(`snoozed_until.is.null,snoozed_until.lte.${new Date().toISOString()}`).order("scheduled_at", { ascending: true }).limit(100),
    c.from("holiday_events").select("*").eq("region", "IN-MH").gte("event_date", today).lte("event_date", endDate).order("event_date", { ascending: true })
  ]);
  const failure = [tasksRes, clientsRes, investmentsRes].find(x => x.error);
  if (failure) throw failure.error;
  const holidayEvents = holidaysRes.error ? [] : (holidaysRes.data || []);
  const clients = clientsRes.data || [];
  const clientById = new Map(clients.map(x => [x.id, x]));
  const alerts = [];
  const add = alert => alerts.push({ priority: "Medium", category: "General Reminders", icon: "•", ...alert });

  (notificationsRes.data || []).forEach(n => add({
    ...n,
    title: n.title || n.type || "Notification",
    description: n.description || n.message || "",
    client_name: clientById.get(n.client_id)?.full_name,
    category: n.category || "Important Notifications",
    icon: "🔔"
  }));

  (tasksRes.data || []).forEach(task => {
    const days = daysFromToday(task.due_date);
    if (days === null || days > 7) return;
    const client = clientById.get(task.client_id);
    add({
      task_id: task.id,
      client_id: task.client_id,
      client_name: client?.full_name,
      title: task.title,
      description: days < 0 ? `Overdue by ${Math.abs(days)} day(s).` : days === 0 ? "Due today." : days === 1 ? "Due tomorrow." : `Due in ${days} days.`,
      due_date: task.due_date,
      priority: days < 0 || task.priority === "Urgent" ? "Critical" : task.priority === "High" ? "High" : "Medium",
      category: "Tasks & Follow-ups",
      icon: "✓",
      status: task.status,
      derived: true
    });
  });

  holidayEvents.forEach(event => {
    const days = daysFromToday(event.event_date);
    add({
      title: event.name,
      description: days === 0 ? "Today — consider sending a client greeting." : `In ${days} day(s).`,
      due_date: event.event_date,
      priority: days <= 3 ? "High" : "Low",
      category: "Festivals & Holidays",
      icon: "✦",
      greeting: event.greeting || `Warm wishes for ${event.name}. Wishing you and your family prosperity and well-being.`
    });
  });

  const holdingsCountByClient = (investmentsRes.data || []).reduce((map, inv) => {
    map.set(inv.client_id, (map.get(inv.client_id) || 0) + 1);
    return map;
  }, new Map());

  clients.forEach(client => {
    if (!client.risk_profile) {
      add({ client_id: client.id, client_name: client.full_name, title: "Risk profile needs review", description: "No client risk profile is recorded.", priority: "Medium", category: "Client Risk Alerts", icon: "⚑", derived: true });
    }
    if (client.risk_profile === "Aggressive") {
      add({ client_id: client.id, client_name: client.full_name, title: "Aggressive risk profile", description: `Existing client risk profile (${holdingsCountByClient.get(client.id) || 0} holdings) — schedule a review when appropriate.`, priority: "Low", category: "Client Risk Alerts", icon: "⚑", derived: true });
    }
  });

  notificationUnreadCount = (notificationsRes.data || []).filter(n => !n.read_at).length;
  const visible = alerts.filter(a => {
    const days = daysFromToday(a.due_date || a.scheduled_at);
    if (alertFilter === "today") return days === 0;
    if (alertFilter === "upcoming") return days !== null && days > 0;
    if (alertFilter === "overdue") return days !== null && days < 0;
    if (alertFilter === "critical") return ["critical", "high"].includes(alertPriority(a.priority));
    if (alertFilter === "read") return !!a.read_at;
    if (alertFilter === "unread") return !a.read_at;
    return true;
  });
  const overdue = alerts.filter(a => daysFromToday(a.due_date) < 0).length;
  const todayTasks = alerts.filter(a => a.category === "Tasks & Follow-ups" && daysFromToday(a.due_date) === 0).length;
  const critical = alerts.filter(a => ["critical", "high"].includes(alertPriority(a.priority))).length;
  const upcoming = alerts.filter(a => { const days = daysFromToday(a.due_date); return days !== null && days > 0 && days <= 30; }).length;
  const formatted = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());

  return shell(`
    <div class="page-head alert-head"><div><span class="eyebrow">Daily briefing · Asia/Kolkata</span><h1>Communications &amp; alerts</h1><p>${esc(formatted)} · ${alerts.length} actionable alert(s)</p></div><div class="quick-actions"><button class="button ghost" data-refresh-alerts>↻ Refresh</button><button class="button" data-add="communications">+ Communication</button></div></div>
    <section class="alert-summary-grid">${alertCard("Critical Alerts", critical, "critical", "⚠")}${alertCard("Today's Reminders", todayTasks, "today", "✓")}${alertCard("Upcoming Events", upcoming, "upcoming", "✦")}${alertCard("Overdue Follow-ups", overdue, "overdue", "⌛")}</section>
    <section class="alert-toolbar"><div class="alert-filters">${["all","today","upcoming","overdue","critical","read","unread"].map(x => `<button class="${alertFilter === x ? "active" : ""}" data-alert-filter="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join("")}</div><span class="metric">${visible.length} shown</span></section>
    <section class="alert-layout"><div class="card alert-feed"><div class="card-title"><div><h3>Notification center</h3><p>Tasks, portfolio signals, holidays and saved notifications.</p></div></div>${visible.length ? visible.map(alertItem).join("") : '<div class="empty">No alerts match this filter.</div>'}</div><aside class="card alert-timeline"><div class="card-title"><div><h3>Upcoming events</h3><p>Next 30 days</p></div></div>${holidayEvents.length ? holidayEvents.slice(0, 8).map(x => `<div class="timeline-event"><b>${esc(dateKey(x.event_date))}</b><span>${esc(x.name)}<small>${daysFromToday(x.event_date) === 0 ? "Today" : `${daysFromToday(x.event_date)} days remaining`}</small></span></div>`).join("") : '<div class="empty chart-empty">No synced holiday events in the next 30 days.</div>'}</aside></section>
  `);
}


/* =========================================================
   INVESTMENTS / INVESTOR AUM SUMMARY TAB
   ========================================================= */

async function investmentsView() {
  const c = await db();
  const [clientsRes, snapsRes, invRes] = await Promise.all([
    c.from("clients").select("id,full_name,status,client_ucc,company").order("full_name", { ascending: true }),
    c.from("client_aum_snapshots").select("client_id,as_of_date,equity_value,debt_value,hybrid_value,total_value").order("as_of_date", { ascending: false }).limit(2000),
    c.from("client_investments").select("id,client_id,amc,folio_number,scheme,scheme_option,balance_units,current_value,as_of_date,folio_status").order("current_value", { ascending: false }).limit(5000)
  ]);

  const failure = [clientsRes, snapsRes, invRes].find(r => r.error);
  if (failure) throw failure.error;

  const latestByClient = new Map();
  for (const s of snapsRes.data || []) {
    const prev = latestByClient.get(s.client_id);
    if (!prev || String(s.as_of_date || "") > String(prev.as_of_date || "")) {
      latestByClient.set(s.client_id, s);
    }
  }

  const clientNameMap = new Map((clientsRes.data || []).map(cl => [cl.id, cl.full_name || "Unnamed Client"]));
  const holdingsSumByClient = new Map();
  const holdingsCountByClient = new Map();
  for (const inv of invRes.data || []) {
    holdingsSumByClient.set(inv.client_id, (holdingsSumByClient.get(inv.client_id) || 0) + Number(inv.current_value || 0));
    holdingsCountByClient.set(inv.client_id, (holdingsCountByClient.get(inv.client_id) || 0) + 1);
  }

  const term = q.trim().toLowerCase();
  const holdingsRows = (invRes.data || []).filter(inv => {
    if (!term) return true;
    const clientName = clientNameMap.get(inv.client_id) || "";
    return [clientName, inv.amc, inv.folio_number, inv.scheme, inv.scheme_option, inv.folio_status]
      .some(v => String(v || "").toLowerCase().includes(term));
  });
  const rows = (clientsRes.data || [])
    .map(client => {
      const snap = latestByClient.get(client.id);
      const equity = Number(snap?.equity_value || 0);
      const debt = Number(snap?.debt_value || 0);
      const hybrid = Number(snap?.hybrid_value || 0);
      const total = snap ? Number(snap.total_value || 0) : Number(holdingsSumByClient.get(client.id) || 0);
      return {
        id: client.id,
        full_name: client.full_name || "Unnamed Client",
        status: client.status || "Active",
        as_of_date: snap?.as_of_date || null,
        holdings_count: holdingsCountByClient.get(client.id) || 0,
        equity,
        debt,
        hybrid,
        total
      };
    })
    .filter(r => !term || r.full_name.toLowerCase().includes(term))
    .sort((a, b) => b.total - a.total || a.full_name.localeCompare(b.full_name));

  const totals = rows.reduce(
    (acc, r) => ({
      equity: acc.equity + r.equity,
      debt: acc.debt + r.debt,
      hybrid: acc.hybrid + r.hybrid,
      total: acc.total + r.total
    }),
    { equity: 0, debt: 0, hybrid: 0, total: 0 }
  );

  const latestDate = rows.map(r => r.as_of_date).filter(Boolean).sort().pop() || null;

  return shell(`
    <div class="page-head">
      <div>
        <h1>Investments</h1>
        <p>Investor-wise AUM breakdown across Equity, Debt, and Hybrid${latestDate ? ` · As on ${dateKey(latestDate)}` : ""}.</p>
      </div>
      <button class="button" data-add="client_investments">Add Investment</button>
    </div>

    <div class="grid" style="margin-bottom:18px;">
      <div class="card"><div class="metric">Equity</div><div class="number money-number">${money(totals.equity)}</div></div>
      <div class="card"><div class="metric">Debt</div><div class="number money-number">${money(totals.debt)}</div></div>
      <div class="card"><div class="metric">Hybrid</div><div class="number money-number">${money(totals.hybrid)}</div></div>
      <div class="card"><div class="metric">Total AUM</div><div class="number money-number">${money(totals.total)}</div></div>
    </div>

    <div class="card table-card">
      <div class="table-tools">
        <span class="metric">${rows.length} investor(s)</span>
      </div>

      ${
        rows.length
          ? `
            <table>
              <thead>
                <tr>
                  <th>Clients</th>
                  <th>Equity</th>
                  <th>Debt</th>
                  <th>Hybrid</th>
                  <th>Total</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(r => `
                  <tr data-open-client="${esc(r.id)}" class="client-row" tabindex="0" role="link" title="Open ${esc(r.full_name)} portfolio">
                    <td>
                      <button type="button" class="link-btn" style="padding:0;font-weight:600;text-align:left;" data-open-client="${esc(r.id)}">
                        ${esc(r.full_name)}
                      </button>
                    </td>
                    <td>${money(r.equity)}</td>
                    <td>${money(r.debt)}</td>
                    <td>${money(r.hybrid)}</td>
                    <td><strong>${money(r.total)}</strong></td>
                    <td>
                      <button class="action" data-open-client="${esc(r.id)}">Portfolio (${r.holdings_count})</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
              <tfoot>
                <tr>
                  <td><strong>Total</strong></td>
                  <td><strong>${money(totals.equity)}</strong></td>
                  <td><strong>${money(totals.debt)}</strong></td>
                  <td><strong>${money(totals.hybrid)}</strong></td>
                  <td><strong>${money(totals.total)}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          `
          : `<div class="empty">No investor records found.</div>`
      }
    </div>

    <div class="card table-card" style="margin-top:20px;">
      <div class="table-tools" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;font-size:16px;">Client Investments (Folio &amp; Scheme Holdings)</h3>
          <span class="metric">${holdingsRows.length} holding(s)</span>
        </div>
        <button class="button" data-add="client_investments">+ Add Holding</button>
      </div>

      ${
        holdingsRows.length
          ? `
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>AMC</th>
                  <th>Folio</th>
                  <th>Scheme</th>
                  <th>Units</th>
                  <th>Current Value</th>
                  <th>As Of</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${holdingsRows.map(inv => `
                  <tr>
                    <td>
                      <button type="button" class="link-btn" style="padding:0;font-weight:600;text-align:left;" data-open-client="${esc(inv.client_id)}">
                        ${esc(clientNameMap.get(inv.client_id) || "View Client")}
                      </button>
                    </td>
                    <td>${esc(inv.amc || "—")}</td>
                    <td>${esc(inv.folio_number || "—")}</td>
                    <td>${esc(inv.scheme || "—")}</td>
                    <td>${fmtUnits(inv.balance_units)}</td>
                    <td><strong>${money(inv.current_value)}</strong></td>
                    <td>${dateKey(inv.as_of_date)}</td>
                    <td><span class="badge ${esc(inv.folio_status || "Active")}">${esc(inv.folio_status || "Active")}</span></td>
                    <td>
                      <button class="action" data-edit="${esc(inv.id)}" data-table="client_investments">Edit</button>
                      <button class="action" data-delete="${esc(inv.id)}" data-table="client_investments">Delete</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          `
          : `<div class="empty">No client investment holdings found.</div>`
      }
    </div>
  `);
}


/* =========================================================
   LIST VIEW
   ========================================================= */

async function list(m) {
  const c = await db();
  const isClientsTable = m.table === "clients";
  const needsClientJoin = CLIENT_SCOPED_TABLES.includes(m.table);

  let r = c
    .from(m.table)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (q.trim()) {
    const term = q.trim();
    const cols = m.searchFields || m.fields;
    r = r.or(cols.map(f => `${f}.ilike.%${term}%`).join(","));
  }

  const [rowsRes, clientsLookup] = await Promise.all([
    r,
    needsClientJoin ? c.from("clients").select("id,full_name") : Promise.resolve({ data: [], error: null })
  ]);

  if (rowsRes.error) throw rowsRes.error;
  const data = rowsRes.data || [];
  const clientNameMap = new Map((clientsLookup.data || []).map(x => [x.id, x.full_name]));

  const singular = m.table === "client_investments" ? "Investment"
    : m.table === "client_insurance" ? "Policy"
    : m.table === "client_income_tax" ? "Tax Record"
    : m.title.endsWith("s") ? m.title.slice(0, -1) : m.title;

  return shell(`
    <div class="page-head">
      <div>
        <h1>${m.title}</h1>
        <p>Manage live ${m.title.toLowerCase()} records.</p>
      </div>
      <button class="button" data-add="${m.table}">Add ${singular}</button>
    </div>

    <div class="card table-card">
      <div class="table-tools">
        <span class="metric">${data.length} records</span>
      </div>

      ${
        data.length
          ? `
            <table>
              <thead>
                <tr>
                  ${needsClientJoin ? `<th>Client</th>` : ""}
                  ${m.labels.map(x => `<th>${x}</th>`).join("")}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${data.map(x => `
                  <tr ${isClientsTable ? `data-open-client="${esc(x.id)}" class="client-row" tabindex="0" role="link" title="Open ${esc(x.full_name || "client")} dashboard"` : ""}>
                    ${needsClientJoin ? `
                      <td>
                        ${x.client_id
                          ? `<button type="button" class="link-btn" style="padding:0;font-weight:600;text-align:left;" data-open-client="${esc(x.client_id)}">${esc(clientNameMap.get(x.client_id) || "View Client")}</button>`
                          : "—"}
                      </td>
                    ` : ""}
                    ${m.fields.map(f => `
                      <td>
                        ${
                          ["status", "folio_status", "policy_status", "itr_filing_status", "refund_status"].includes(f) && x[f]
                            ? `<span class="badge ${esc(x[f])}">${esc(x[f])}</span>`
                            : isClientsTable && f === "full_name"
                              ? `<button type="button" class="link-btn" style="padding:0;font-weight:600;text-align:left;" data-open-client="${esc(x.id)}">${esc(x[f])}</button>`
                              : safeFormatCell(f, x[f])
                        }
                      </td>
                    `).join("")}
                    <td>
                      ${isClientsTable ? `<button class="action" data-open-client="${esc(x.id)}">Portfolio</button>` : ""}
                      <button class="action" data-edit="${esc(x.id)}" data-table="${m.table}">Edit</button>
                      <button class="action" data-delete="${esc(x.id)}" data-table="${m.table}">Delete</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          `
          : `<div class="empty">No records yet. Add the first one.</div>`
      }
    </div>
  `);
}


/* =========================================================
   CLIENT PORTFOLIO DASHBOARD
   ========================================================= */

async function clientPortfolio(clientId) {
  const c = await db();

  const [
    clientRes,
    invRes,
    snapRes,
    addrRes,
    bankRes,
    nomineeRes,
    insRes,
    taxRes,
    taskRes,
    commRes
  ] = await Promise.all([
    c.from("clients").select("*").eq("id", clientId).single(),
    c.from("client_investments").select("*").eq("client_id", clientId).order("current_value", { ascending: false }),
    c.from("client_aum_snapshots").select("*").eq("client_id", clientId).order("as_of_date", { ascending: false }).limit(6),
    c.from("client_addresses").select("*").eq("client_id", clientId),
    c.from("client_bank_accounts").select("id,bank_name,branch_name,account_type,ifsc_code,account_number_last4,is_primary").eq("client_id", clientId),
    c.from("client_nominees").select("*").eq("client_id", clientId).order("nominee_order", { ascending: true }),
    c.from("client_insurance").select("*").eq("client_id", clientId).order("created_at", { ascending: false }),
    c.from("client_income_tax").select("*").eq("client_id", clientId).order("financial_year", { ascending: false }),
    c.from("tasks").select("*").eq("client_id", clientId).order("due_date", { ascending: true }),
    c.from("communications").select("*").eq("client_id", clientId).order("created_at", { ascending: false }).limit(20)
  ]);

  const failedRequest = [clientRes, invRes, snapRes, addrRes, bankRes, nomineeRes, insRes, taxRes, taskRes, commRes].find(r => r.error);
  if (failedRequest) {
    if (failedRequest === clientRes && clientRes.error.code === "PGRST116") {
      throw Error("Client not found or you do not have access to this record.");
    }
    throw failedRequest.error;
  }

  const client = clientRes.data;
  if (!client) throw Error("Client not found or you do not have access to this record.");

  const allInvestments = invRes.data || [];
  const snapshots = snapRes.data || [];
  const latestSnap = snapshots[0] || null;
  const addresses = addrRes.data || [];
  const bankAccounts = bankRes.data || [];
  const nominees = nomineeRes.data || [];
  const insurances = insRes.data || [];
  const taxes = taxRes.data || [];
  const allTasks = taskRes.data || [];
  const allComms = commRes.data || [];

  const term = q.trim().toLowerCase();
  const investments = term
    ? allInvestments.filter(x =>
        [x.amc, x.scheme, x.scheme_option, x.folio_number, x.folio_status]
          .some(v => String(v || "").toLowerCase().includes(term))
      )
    : allInvestments;

  const holdingsSum = allInvestments.reduce((sum, x) => sum + Number(x.current_value || 0), 0);
  const totalAum = latestSnap ? Number(latestSnap.total_value || 0) : holdingsSum;
  const equityVal = Number(latestSnap?.equity_value || 0);
  const debtVal = Number(latestSnap?.debt_value || 0);
  const hybridVal = Number(latestSnap?.hybrid_value || 0);

  const byAmc = Object.values(
    allInvestments.reduce((map, x) => {
      const key = x.amc || "Other";
      map[key] = { amc: key, value: (map[key]?.value || 0) + Number(x.current_value || 0) };
      return map;
    }, {})
  ).sort((a, b) => b.value - a.value);

  const maskedPan = client.pan ? `${client.pan.slice(0, 2)}*****${client.pan.slice(-3)}` : "Not provided";

  return shell(`
    <div class="page-head">
      <div>
        <nav class="breadcrumbs" aria-label="Breadcrumb">
          <button type="button" class="link-btn" data-nav="dashboard">Dashboard</button>
          <span>/</span>
          <button type="button" class="link-btn" data-nav="clients">Clients</button>
          <span>/</span>
          <strong>${esc(client.full_name || "Client")}</strong>
        </nav>
        <div style="margin-bottom:8px;">
          <button type="button" class="link-btn" data-nav="clients" style="padding:0;font-size:13px;">← Back to Clients</button>
        </div>
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <h1>${esc(client.full_name || "Client Portfolio")}</h1>
          ${client.status ? `<span class="badge ${esc(client.status)}">${esc(client.status)}</span>` : ""}
          ${client.risk_profile ? `<span class="mm-chart-badge">${esc(client.risk_profile)} RISK</span>` : ""}
        </div>
        <p>
          ${esc(client.email || "No email")} · ${esc(client.mobile || "No mobile")}
          ${client.city ? `· ${esc(client.city)}` : ""}
        </p>
      </div>
      <div class="quick-actions">
        <button class="button" data-add="client_investments" data-client-id="${esc(client.id)}">+ Add Investment</button>
        <button class="button ghost" data-add="client_insurance" data-client-id="${esc(client.id)}">+ Insurance</button>
        <button class="button ghost" data-add="client_income_tax" data-client-id="${esc(client.id)}">+ Tax</button>
        <button class="button ghost" data-add="tasks" data-client-id="${esc(client.id)}">+ Task</button>
        <button class="button ghost" data-edit="${esc(client.id)}" data-table="clients">Edit Profile</button>
      </div>
    </div>

    <section class="client-profile-card" aria-label="Client profile">
      <div class="client-avatar" aria-hidden="true">
        ${esc((client.full_name || "C").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase())}
      </div>
      <div class="client-profile-main">
        <span class="metric">Client personal dashboard</span>
        <h2>${esc(client.full_name || "Unnamed client")}</h2>
        <div class="client-profile-details">
          <span><b>Permanent ID</b>${esc(client.external_client_id || client.id)}</span>
          <span><b>Company / Platform</b>${esc(client.company || "Not provided")}</span>
          <span><b>Client UCC</b>${esc(client.client_ucc || "Not provided")}</span>
          <span><b>Email</b>${esc(client.email || "Not provided")}</span>
          <span><b>Phone</b>${esc(client.mobile || "Not provided")}</span>
          <span><b>City</b>${esc(client.city || "Not provided")}</span>
          <span><b>Joined</b>${dateKey(client.joined_date || client.created_at)}</span>
          <span><b>Status</b>${esc(client.status || "Not set")}</span>
        </div>
      </div>
    </section>

    <div class="grid">
      <div class="card">
        <div class="metric">Total AUM</div>
        <div class="number money-number">${money(totalAum)}</div>
      </div>
      <div class="card">
        <div class="metric">Equity</div>
        <div class="number money-number">${money(equityVal)}</div>
      </div>
      <div class="card">
        <div class="metric">Hybrid</div>
        <div class="number money-number">${money(hybridVal)}</div>
      </div>
      <div class="card">
        <div class="metric">Debt</div>
        <div class="number money-number">${money(debtVal)}</div>
      </div>
      <div class="card">
        <div class="metric">Folio / Scheme Positions</div>
        <div class="number">${allInvestments.length}</div>
      </div>
    </div>

    <div class="card table-card" style="margin-top:20px;">
      <div class="table-tools" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;font-size:16px;">Portfolio Holdings</h3>
          <span class="metric">${investments.length} holding(s)${latestSnap?.as_of_date ? ` · As on ${dateKey(latestSnap.as_of_date)}` : ""}</span>
        </div>
        <button class="button" data-add="client_investments" data-client-id="${esc(client.id)}">+ Add Holding</button>
      </div>

      ${
        investments.length
          ? `
            <table>
              <thead>
                <tr>
                  <th>AMC</th>
                  <th>Folio</th>
                  <th>Scheme</th>
                  <th>Option</th>
                  <th>Units</th>
                  <th>Current Value</th>
                  <th>As Of</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${investments.map(inv => `
                  <tr>
                    <td>${esc(inv.amc || "—")}</td>
                    <td>${esc(inv.folio_number || "—")}</td>
                    <td>${esc(inv.scheme || "—")}</td>
                    <td>${esc(inv.scheme_option || "—")}</td>
                    <td>${fmtUnits(inv.balance_units)}</td>
                    <td><strong>${money(inv.current_value)}</strong></td>
                    <td>${dateKey(inv.as_of_date)}</td>
                    <td><span class="badge ${esc(inv.folio_status || "Active")}">${esc(inv.folio_status || "Active")}</span></td>
                    <td>
                      <button class="action" data-edit="${esc(inv.id)}" data-table="client_investments">Edit</button>
                      <button class="action" data-delete="${esc(inv.id)}" data-table="client_investments">Delete</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          `
          : `<div class="empty">No portfolio holdings recorded for ${esc(client.full_name || "this client")} yet.</div>`
      }
    </div>

    <div class="grid two" style="margin-top:20px;">
      <div class="card">
        <div class="card-title"><div><h3>Personal Information</h3><p>Identity and contact details linked to this Client ID.</p></div></div>
        <div class="client-profile-details">
          <span><b>PAN (masked)</b>${esc(maskedPan)}</span>
          <span><b>Date of birth</b>${client.dob ? dateKey(client.dob) : "Not provided"}</span>
          <span><b>Occupation</b>${esc(client.occupation || "Not provided")}</span>
          <span><b>Holding mode</b>${esc(client.mode_of_holding || "Not provided")}</span>
          <span><b>Residence phone</b>${esc(client.phone_res || "Not provided")}</span>
          <span><b>Office phone</b>${esc(client.phone_off || "Not provided")}</span>
          <span><b>Guardian DOB</b>${client.guardian_dob ? dateKey(client.guardian_dob) : "Not provided"}</span>
          <span><b>Partner</b>${esc(client.partner_name || "Not provided")}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title"><div><h3>Bank, Nominee &amp; Address</h3><p>Sensitive account numbers stay masked in list views.</p></div></div>
        <div class="client-profile-details">
          <span><b>Bank Accounts</b>${bankAccounts.length ? bankAccounts.map(b => `${esc(b.bank_name || "Bank")} (••••${esc(b.account_number_last4 || "----")})`).join(", ") : "Not provided"}</span>
          <span><b>Nominees</b>${nominees.length ? nominees.map(n => `${esc(n.full_name)}${n.allocation_percent ? ` (${n.allocation_percent}%)` : ""}`).join(", ") : "Not provided"}</span>
          <span><b>Addresses</b>${addresses.length ? addresses.map(a => esc([a.city, a.state].filter(Boolean).join(", ") || a.address_line)).join(" · ") : "Not provided"}</span>
          <span><b>Insurance Policies</b>${insurances.length} record(s)</span>
          <span><b>Income Tax Records</b>${taxes.length} FY record(s)</span>
        </div>
      </div>
    </div>

    <div class="grid two">
      <div class="card">
        <div class="card-title"><div><h3>AMC Allocation</h3><p>Current value by asset management company</p></div></div>
        ${chartRows(byAmc, "value", "amc", "Add investments to view AMC allocation.")}
      </div>

      <div class="card">
        <div class="card-title">
          <div><h3>Client Tasks &amp; Follow-ups</h3><p>${allTasks.length} task(s) linked to this client</p></div>
          <button class="action" data-add="tasks" data-client-id="${esc(client.id)}">+ Add</button>
        </div>
        ${
          allTasks.length
            ? `<div class="activity-list">${allTasks.map(t => `
                <div>
                  <span><strong>${esc(t.title)}</strong><small>${esc(t.priority || "Normal")} · Due ${dateKey(t.due_date)}</small></span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="badge ${esc(t.status)}">${esc(t.status)}</span>
                    <button class="action" data-edit="${esc(t.id)}" data-table="tasks">Edit</button>
                  </div>
                </div>
              `).join("")}</div>`
            : `<div class="empty" style="padding:24px 0;">No tasks for this client yet.</div>`
        }
      </div>
    </div>

    <div class="card" style="margin-top:18px;">
      <div class="card-title">
        <div><h3>Advisor Notes &amp; Communications</h3><p>Recent client interactions</p></div>
        <button class="action" data-add="communications" data-client-id="${esc(client.id)}">+ Log Communication</button>
      </div>
      ${
        allComms.length
          ? `<div class="activity-list">${allComms.map(cm => `
              <div>
                <span><strong>${esc(cm.channel || "Note")} (${esc(cm.direction || "Outbound")})</strong><small>${esc(cm.message)}</small></span>
                <span class="badge ${esc(cm.status)}">${esc(cm.status || "Logged")}</span>
              </div>
            `).join("")}</div>`
          : `<div class="empty" style="padding:24px 0;">No communications logged for this client yet.</div>`
      }
    </div>
  `);
}


/* =========================================================
   STATIC PAGES
   ========================================================= */

function aboutMe() {
  const created = profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "—";
  return shell(`
    <div class="page-head"><div><h1>About Me</h1><p>Your authenticated Money Mentor account.</p></div></div>
    <div class="card"><dl class="profile-details"><div><dt>Name</dt><dd>${esc(profile?.full_name || "—")}</dd></div><div><dt>Email</dt><dd>${esc(user?.email || "—")}</dd></div><div><dt>Role</dt><dd>${esc(profile?.role || "—")}</dd></div><div><dt>Account created</dt><dd>${esc(created)}</dd></div></dl></div>
  `);
}

function settings() {
  const status = location.hash === "#calendar=connected"
    ? '<div class="notice">Google Calendar connected. You can now import events or sync tasks.</div>'
    : location.hash.startsWith("#calendar-error=")
      ? `<div class="notice">${esc(decodeURIComponent(location.hash.slice("#calendar-error=".length)))}</div>`
      : "";
  return shell(`
    <div class="page-head"><div><h1>Settings</h1><p>Configure secure workspace integrations.</p></div></div>
    ${status}
    <div class="card integration-card">
      <div><h2>Google Calendar</h2><p>Import upcoming Calendar events into your alerts and sync your assigned CRM tasks as Calendar events.</p><small>Google authorization stays server-side. No messages are sent automatically.</small></div>
      <div class="quick-actions"><button class="button" data-google-connect>Connect Google Calendar</button><button class="button ghost" data-google-import>Import upcoming events</button></div>
    </div>
  `);
}


/* =========================================================
   REPORTS
   ========================================================= */

async function reports() {
  const c = await db();
  const [invRes, snapRes, clientsRes] = await Promise.all([
    c.from("client_investments").select("amc,current_value,folio_status"),
    c.from("client_aum_snapshots").select("client_id,as_of_date,equity_value,debt_value,hybrid_value,total_value").order("as_of_date", { ascending: false }),
    c.from("clients").select("status")
  ]);

  if (invRes.error || snapRes.error || clientsRes.error) {
    throw invRes.error || snapRes.error || clientsRes.error;
  }

  const investments = invRes.data || [];
  const latestSnaps = latestSnapshotsByClient(snapRes.data || []);
  const clients = clientsRes.data || [];

  const totals = latestSnaps.reduce(
    (sum, x) => ({
      equity: sum.equity + Number(x.equity_value || 0),
      debt: sum.debt + Number(x.debt_value || 0),
      hybrid: sum.hybrid + Number(x.hybrid_value || 0),
      total: sum.total + Number(x.total_value || 0)
    }),
    { equity: 0, debt: 0, hybrid: 0, total: 0 }
  );

  const topAmcs = Object.values(
    investments.reduce((map, x) => {
      const name = x.amc || "Other";
      map[name] = { name, total: (map[name]?.total || 0) + Number(x.current_value || 0) };
      return map;
    }, {})
  )
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const clientStatuses = Object.values(
    clients.reduce((map, x) => {
      const status = x.status || "Unspecified";
      map[status] = { status, count: (map[status]?.count || 0) + 1 };
      return map;
    }, {})
  );

  return shell(`
    <div class="page-head">
      <div>
        <h1>Reports &amp; insights</h1>
        <p>Live calculations from normalized mutual fund AUM snapshots and holdings.</p>
      </div>
      <button class="button ghost" data-nav="dashboard">Back to dashboard</button>
    </div>

    <div class="grid">
      <div class="card"><div class="metric">Total AUM</div><div class="number money-number">${money(totals.total)}</div></div>
      <div class="card"><div class="metric">Equity AUM</div><div class="number money-number">${money(totals.equity)}</div></div>
      <div class="card"><div class="metric">Hybrid AUM</div><div class="number money-number">${money(totals.hybrid)}</div></div>
      <div class="card"><div class="metric">Debt AUM</div><div class="number money-number">${money(totals.debt)}</div></div>
    </div>

    <div class="grid two">
      <div class="card">
        <div class="card-title"><div><h3>Top AMCs by AUM</h3><p class="metric">Current market value across holdings</p></div></div>
        ${chartRows(topAmcs, "total", "name", "No investment data yet.")}
      </div>
      <div class="card">
        <div class="card-title"><div><h3>Client distribution</h3><p class="metric">By CRM status</p></div></div>
        ${chartRows(clientStatuses, "count", "status", "No clients recorded yet.")}
      </div>
    </div>
  `);
}


/* =========================================================
   FORM
   ========================================================= */

async function form(m, record = {}) {
  if (!m) return toast("Invalid module");

  const needsClientPicker = CLIENT_SCOPED_TABLES.includes(m.table) && !record.client_id;
  let clientOptionsHtml = "";
  if (needsClientPicker) {
    const { data: clientRows } = await (await db()).from("clients").select("id,full_name").order("full_name", { ascending: true });
    clientOptionsHtml = `
      <label>
        Client
        <select name="client_id" ${["client_investments", "client_insurance", "client_income_tax"].includes(m.table) ? "required" : ""}>
          <option value="">Select client</option>
          ${(clientRows || []).map(c => `<option value="${esc(c.id)}">${esc(c.full_name)}</option>`).join("")}
        </select>
      </label>
    `;
  }

  let fieldsHTML = clientOptionsHtml;

  if (m.table === "client_investments") {
    fieldsHTML += `
      <label>AMC<input name="amc" required value="${esc(record.amc || "")}" placeholder="e.g. HDFC Mutual Fund"></label>
      <label>Scheme<input name="scheme" required value="${esc(record.scheme || "")}" placeholder="e.g. HDFC Mid Cap Fund"></label>
      <label>Scheme Option<input name="scheme_option" value="${esc(record.scheme_option || "")}" placeholder="e.g. Regular Growth"></label>
      <label>Folio Number<input name="folio_number" value="${esc(record.folio_number || "")}" placeholder="e.g. 10359472/93"></label>
      <label>Balance Units<input name="balance_units" type="number" min="0" step="0.0001" value="${record.balance_units ?? ""}" placeholder="0"></label>
      <label>Current Value<input name="current_value" type="number" min="0" step="0.01" required value="${record.current_value ?? ""}" placeholder="0"></label>
      <label>As Of Date<input name="as_of_date" type="date" value="${esc(record.as_of_date || todayIndia())}"></label>
      <label>Folio Status
        <select name="folio_status">
          ${["Active", "Zero Balance", "Closed"].map(s => `<option value="${s}" ${(record.folio_status || "Active") === s ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </label>
    `;
  } else if (m.table === "client_insurance") {
    fieldsHTML += `
      <label>Insurance Company<input name="insurance_company" required value="${esc(record.insurance_company || "")}" placeholder="e.g. LIC / HDFC Life"></label>
      <label>Policy Number<input name="policy_number" required value="${esc(record.policy_number || "")}"></label>
      <label>Policy Type<input name="policy_type" value="${esc(record.policy_type || "")}" placeholder="Term / Health / ULIP"></label>
      <label>Sum Assured<input name="sum_assured" type="number" min="0" step="0.01" value="${record.sum_assured ?? ""}"></label>
      <label>Premium Amount<input name="premium_amount" type="number" min="0" step="0.01" value="${record.premium_amount ?? ""}"></label>
      <label>Frequency<input name="premium_frequency" value="${esc(record.premium_frequency || "")}" placeholder="Annual / Monthly"></label>
      <label>Start Date<input name="start_date" type="date" value="${esc(record.start_date || "")}"></label>
      <label>Renewal Date<input name="renewal_date" type="date" value="${esc(record.renewal_date || "")}"></label>
      <label>Status
        <select name="policy_status">
          ${["ACTIVE", "LAPSED", "MATURED", "SURRENDERED"].map(s => `<option value="${s}" ${(record.policy_status || "ACTIVE") === s ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </label>
    `;
  } else if (m.table === "client_income_tax") {
    fieldsHTML += `
      <label>Financial Year (YYYY-YY)<input name="financial_year" required pattern="^[0-9]{4}-[0-9]{2}$" value="${esc(record.financial_year || "")}" placeholder="2025-26"></label>
      <label>Assessment Year<input name="assessment_year" value="${esc(record.assessment_year || "")}" placeholder="2026-27"></label>
      <label>Filing Status<input name="itr_filing_status" value="${esc(record.itr_filing_status || "")}" placeholder="Filed / Pending"></label>
      <label>Filing Date<input name="filing_date" type="date" value="${esc(record.filing_date || "")}"></label>
      <label>Tax Regime
        <select name="tax_regime">
          <option value="">Select regime</option>
          ${["New", "Old"].map(s => `<option value="${s}" ${record.tax_regime === s ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </label>
      <label>Taxable Income<input name="taxable_income" type="number" step="0.01" value="${record.taxable_income ?? ""}"></label>
      <label>Tax Paid<input name="tax_paid" type="number" min="0" step="0.01" value="${record.tax_paid ?? ""}"></label>
      <label>Refund Status<input name="refund_status" value="${esc(record.refund_status || "")}" placeholder="Issued / Pending / NA"></label>
      <label>Refund Amount<input name="refund_amount" type="number" min="0" step="0.01" value="${record.refund_amount ?? ""}"></label>
    `;
  } else {
    fieldsHTML += m.fields.map((f, i) => `
      <label>
        ${m.labels[i]}
        <input name="${f}" ${["full_name", "title", "channel", "direction", "message"].includes(f) ? "required" : ""} value="${esc(record[f] ?? "")}" ${f.includes("date") ? 'type="date"' : ""}>
      </label>
    `).join("");
  }

  document.querySelectorAll(".modal").forEach(modal => modal.remove());

  const singular = m.table === "client_investments" ? "Investment"
    : m.table === "client_insurance" ? "Policy"
    : m.table === "client_income_tax" ? "Tax Record"
    : m.title.endsWith("s") ? m.title.slice(0, -1) : m.title;

  document.body.insertAdjacentHTML("beforeend", `
    <div class="modal">
      <div>
        <h2>${record.id ? "Edit" : "Add"} ${singular}</h2>
        <form id="record-form">
          <div class="form-grid">${fieldsHTML}</div>
          <div class="modal-foot">
            <button type="button" class="button ghost" data-close>Cancel</button>
            <button type="submit" class="button">Save</button>
          </div>
        </form>
      </div>
    </div>
  `);

  const modals = document.querySelectorAll(".modal");
  const modal = modals[modals.length - 1];
  if (!modal) return toast("Unable to open form");

  const closeBtn = modal.querySelector("[data-close]");
  const recordForm = modal.querySelector("#record-form");
  if (!closeBtn || !recordForm) return toast("Unable to initialize form");

  closeBtn.onclick = () => modal.remove();

  recordForm.onsubmit = async e => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(recordForm));
    const v = {};
    for (const [key, val] of Object.entries(raw)) {
      v[key] = val === "" ? null : val;
    }

    const numericFields = [
      "balance_units", "current_value",
      "sum_assured", "premium_amount",
      "taxable_income", "tax_paid", "refund_amount"
    ];
    for (const f of numericFields) {
      if (f in v && v[f] !== null) v[f] = Number(v[f]);
    }

    if (record.client_id && CLIENT_SCOPED_TABLES.includes(m.table)) {
      v.client_id = record.client_id;
    }

    if (!record.id && !isAdminRole()) {
      if (["clients", "leads"].includes(m.table)) v.advisor_id = user.id;
      if (m.table === "tasks") v.assigned_user_id = user.id;
      if (m.table === "communications") v.user_id = user.id;
    }

    try {
      const c = await db();
      const result = record.id
        ? await c.from(m.table).update(v).eq("id", record.id).select("id").single()
        : await c.from(m.table).insert(v).select("id").single();

      if (result.error) throw result.error;

      modal.remove();
      toast(record.id ? `${singular} updated` : `${singular} added`);

      if (m.table === "tasks" && result.data?.id) {
        calendarRequest("google-calendar-sync-task", { taskId: result.data.id }).catch(error => {
          if (!String(error.message).includes("Connect Google Calendar")) {
            toast("Task saved; Google Calendar sync needs attention.");
          }
        });
      }

      await render();
    } catch (error) {
      console.error("Save error:", error);
      toast(error.message || "Unable to save record");
    }
  };
}


/* =========================================================
   RENDER
   ========================================================= */

async function render() {
  const app = document.querySelector("#app");
  if (app) {
    app.innerHTML = shell(`<div class="empty" role="status">Loading client data…</div>`);
  }

  try {
    const content =
      active === "dashboard" ? await dashboard()
      : active === "client_portfolio" && selectedClientId ? await clientPortfolio(selectedClientId)
      : active === "investments" ? await investmentsView()
      : active === "communications" ? await communicationsCenter()
      : modules[active] ? await list(modules[active])
      : active === "settings" ? settings()
      : active === "about_me" ? aboutMe()
      : active === "reports" ? await reports()
      : shell(`
          <div class="page-head"><div><h1>${esc(active)}</h1><p>This workspace is ready for the next module.</p></div></div>
          <div class="card">Reports and settings are secured by roles in Supabase.</div>
        `);

    if (!app) return;
    app.innerHTML = content;
    wire();

    if (active === "dashboard") {
      ensureDashboardStyles();
      requestAnimationFrame(drawDashboardCharts);
    } else {
      destroyDashboardCharts();
    }

    const updated = document.querySelector("#dashboard-updated");
    if (updated && window.__moneyMentorDashboardData) {
      updated.textContent = `Updated ${window.__moneyMentorDashboardData.lastUpdated}`;
    }
  } catch (x) {
    if (app) {
      app.innerHTML = shell(`<div class="notice">${esc(x.message)}</div>`);
    }
    wire();
    destroyDashboardCharts();
  }
}


/* =========================================================
   WIRE EVENTS
   ========================================================= */

function wire() {
  document.querySelectorAll("[data-nav]").forEach(b => {
    b.onclick = () => {
      active = b.dataset.nav;
      q = "";
      selectedClientId = null;
      if (location.hash) history.pushState({}, "", location.pathname + location.search);
      render();
    };
  });

  const gs = document.querySelector("#global-search");
  if (gs) {
    gs.oninput = e => {
      q = e.target.value;
      clearTimeout(window.st);
      window.st = setTimeout(render, 280);
    };
  }

  const logoutBtn = document.querySelector("#logout");
  if (logoutBtn) {
    logoutBtn.onclick = async () => {
      try {
        await (await db()).auth.signOut();
        clearSessionPersistence();
        location.href = "login.html";
      } catch (error) {
        console.error("Logout error:", error);
        toast(error.message || "Unable to sign out");
      }
    };
  }

  document.querySelectorAll("[data-add]").forEach(b => {
    b.onclick = () => {
      const m = Object.values(modules).find(x => x.table === b.dataset.add);
      if (!m) return toast("Module not found");
      const preset = b.dataset.clientId ? { client_id: b.dataset.clientId } : {};
      form(m, preset);
    };
  });

  document.querySelectorAll("[data-open-client]").forEach(el => {
    el.onclick = e => {
      if (e.target.closest("[data-edit], [data-delete]")) return;
      e.stopPropagation();
      openClientPortfolio(el.dataset.openClient);
    };
  });

  document.querySelectorAll("tr[data-open-client]").forEach(row => {
    row.onkeydown = e => {
      if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button, a, input, select, textarea")) {
        e.preventDefault();
        openClientPortfolio(row.dataset.openClient);
      }
    };
  });

  document.querySelectorAll("[data-alert-filter]").forEach(button => {
    button.onclick = () => { alertFilter = button.dataset.alertFilter; render(); };
  });

  const refreshAlerts = document.querySelector("[data-refresh-alerts]");
  if (refreshAlerts) refreshAlerts.onclick = () => render();

  const googleConnect = document.querySelector("[data-google-connect]");
  if (googleConnect) googleConnect.onclick = async () => {
    try { const { authorizationUrl } = await calendarRequest("google-calendar-connect"); location.assign(authorizationUrl); }
    catch (error) { toast(error.message || "Unable to start Google Calendar connection."); }
  };

  const googleImport = document.querySelector("[data-google-import]");
  if (googleImport) googleImport.onclick = async () => {
    try { const result = await calendarRequest("google-calendar-sync-events"); toast(`${result.imported || 0} Google Calendar event(s) imported`); }
    catch (error) { toast(error.message || "Unable to import calendar events."); }
  };

  document.querySelectorAll("[data-alert-read]").forEach(button => {
    button.onclick = async () => {
      const value = button.dataset.alertReadValue === "true" ? new Date().toISOString() : null;
      const result = await (await db()).from("notifications").update({ read_at: value }).eq("id", button.dataset.alertRead);
      if (result.error) return toast(result.error.message);
      render();
    };
  });

  document.querySelectorAll("[data-alert-dismiss]").forEach(button => {
    button.onclick = async () => {
      const result = await (await db()).from("notifications").update({ is_dismissed: true }).eq("id", button.dataset.alertDismiss);
      if (result.error) return toast(result.error.message);
      render();
    };
  });

  document.querySelectorAll("[data-alert-snooze]").forEach(button => {
    button.onclick = async () => {
      const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const result = await (await db()).from("notifications").update({ snoozed_until: until }).eq("id", button.dataset.alertSnooze);
      if (result.error) return toast(result.error.message);
      toast("Alert snoozed for 24 hours");
      render();
    };
  });

  document.querySelectorAll("[data-complete-task]").forEach(button => {
    button.onclick = async () => {
      const result = await (await db()).from("tasks").update({ status: "Completed" }).eq("id", button.dataset.completeTask);
      if (result.error) return toast(result.error.message);
      toast("Task marked complete");
      render();
    };
  });

  document.querySelectorAll("[data-copy-alert]").forEach(button => {
    button.onclick = async () => {
      try { await navigator.clipboard.writeText(button.dataset.copyAlert); toast("Greeting copied"); }
      catch { toast("Unable to copy the greeting"); }
    };
  });

  document.querySelectorAll("[data-edit]").forEach(b => {
    b.onclick = async () => {
      try {
        const m = Object.values(modules).find(x => x.table === b.dataset.table);
        if (!m) return toast("Module not found");
        const result = await (await db()).from(m.table).select("*").eq("id", b.dataset.edit).single();
        if (result.error) return toast(result.error.message);
        form(m, result.data);
      } catch (error) {
        console.error("Edit error:", error);
        toast(error.message || "Unable to edit record");
      }
    };
  });

  document.querySelectorAll("[data-delete]").forEach(b => {
    b.onclick = async () => {
      if (!confirm("Delete this record?")) return;
      try {
        const result = await (await db()).from(b.dataset.table).delete().eq("id", b.dataset.delete);
        if (result.error) return toast(result.error.message);
        toast("Record deleted");
        await render();
      } catch (error) {
        console.error("Delete error:", error);
        toast(error.message || "Unable to delete record");
      }
    };
  });
}


/* =========================================================
   INITIALIZE
   ========================================================= */

requireUser()
  .then(async u => {
    user = u;
    const result = await (await db())
      .from("profiles")
      .select("id, full_name, role, created_at")
      .eq("id", u.id)
      .single();

    if (result.error) {
      throw new Error("Your account profile is missing. Ask an administrator to provision it.");
    }

    profile = result.data;

    (await db()).auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") {
        clearSessionPersistence();
        location.replace("login.html?reason=session-expired");
      }
    });

    const routedClientId = readClientRoute();
    if (routedClientId) {
      selectedClientId = routedClientId;
      active = "client_portfolio";
    }

    window.onpopstate = () => {
      const clientId = readClientRoute();
      selectedClientId = clientId;
      active = clientId ? "client_portfolio" : "clients";
      q = "";
      render();
    };

    ensureDashboardStyles();
    await startRealtime();
    await render();
  })
  .catch(error => {
    console.error("Initialization error:", error);
    const app = document.querySelector("#app");
    if (app) {
      app.innerHTML = `<div class="notice" style="margin:24px;">${esc(error.message || "Unable to initialize Money Mentor CRM.")}</div>`;
    }
  });