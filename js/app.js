import { db, requireUser, clearSessionPersistence } from "./supabase.js";


/* =========================================================
   MODULES
   ========================================================= */

const modules = {

  clients: {
    title: "Clients",
    table: "clients",

    fields: [
      "full_name",
      "mobile",
      "email",
      "city",
      "risk_profile",
      "status"
    ],

    labels: [
      "Name",
      "Mobile",
      "Email",
      "City",
      "Risk profile",
      "Status"
    ]
  },


  leads: {
    title: "Leads",
    table: "leads",

    fields: [
      "full_name",
      "mobile",
      "email",
      "source",
      "product_interest",
      "status"
    ],

    labels: [
      "Name",
      "Mobile",
      "Email",
      "Source",
      "Product interest",
      "Status"
    ]
  },


  investments: {
    title: "Investments",
    table: "investments",

    fields: [
      "product",
      "provider",
      "scheme",
      "invested_value",
      "current_value",
      "status"
    ],

    labels: [
      "Product",
      "Provider",
      "Scheme",
      "Invested value",
      "Current value",
      "Status"
    ]
  },


  tasks: {
    title: "Tasks",
    table: "tasks",

    fields: [
      "title",
      "description",
      "priority",
      "due_date",
      "status"
    ],

    labels: [
      "Title",
      "Description",
      "Priority",
      "Due date",
      "Status"
    ]
  },


  communications: {
    title: "Communications",
    table: "communications",

    fields: [
      "channel",
      "direction",
      "message",
      "status"
    ],

    labels: [
      "Channel",
      "Direction",
      "Message",
      "Status"
    ]
  }

};


let active = "dashboard";
let selectedClientId = null;
let q = "";
let user;
let profile;
let notificationUnreadCount = 0;
let alertFilter = "all";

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
          month: "short"
        }
      )
    : "—";


function toast(t) {

  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="toast">${esc(t)}</div>`
  );

  setTimeout(() => {

    document
      .querySelector(".toast")
      ?.remove();

  }, 3000);

}


function chartRows(
  items,
  valueKey,
  labelKey,
  empty = "No data yet"
) {

  if (!items.length) {

    return `
      <div class="empty chart-empty">
        ${empty}
      </div>
    `;

  }


  const max =
    Math.max(
      ...items.map(
        x =>
          Number(
            x[valueKey] || 0
          )
      ),
      1
    );


  return `
    <div class="bar-chart">

      ${items
        .map(
          x => `

            <div class="bar-row">

              <span>
                ${esc(
                  x[labelKey]
                )}
              </span>

              <div class="bar-track">

                <i
                  style="
                    width:${
                      Math.max(
                        3,
                        Number(
                          x[valueKey] || 0
                        ) /
                          max *
                          100
                      )
                    }%
                  "
                ></i>

              </div>

              <b>
                ${
                  Number(
                    x[valueKey] || 0
                  ).toLocaleString(
                    "en-IN"
                  )
                }
              </b>

            </div>

          `
        )
        .join("")}

    </div>
  `;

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
    ["settings", "Settings"],
    ["about_me", "About Me"]
  ];

  const activeNav = (
    active === "client_portfolio"
      ? "clients"
      : active
  );


  return `

    <div class="shell">

      <aside class="sidebar">

        <a
          class="brand"
          href="dashboard.html"
        >
          <b>MM</b>
          Money Mentor
        </a>


        <nav class="nav-list">

          ${navItems
            .map(
              ([key, label]) => `

                <button
                  class="
                    nav-btn
                    ${
                      activeNav === key
                        ? "active"
                        : ""
                    }
                  "
                  data-nav="${key}"
                >
                  ${
                    label
                  }
                </button>

              `
            )
            .join("")}


          <a
            href="./import-data.html"
            class="
              nav-btn
              ${
                active === "import"
                  ? "active"
                  : ""
              }
            "
          >

            <span>📥</span>

            <span>
              Import Data
            </span>

          </a>

        </nav>

      </aside>


      <section class="workspace">

        <header class="topbar">

          <input
            id="global-search"
            placeholder="Search current records"
            value="${esc(q)}"
          >


          <div class="topbar-actions">

            <button class="notification-bell" type="button" data-nav="communications" aria-label="Open notifications">
              <span aria-hidden="true">🔔</span>
              ${notificationUnreadCount ? `<b>${notificationUnreadCount > 99 ? "99+" : notificationUnreadCount}</b>` : ""}
            </button>

            <a
              href="./import-data.html"
              class="button ghost topbar-btn"
            >

              <span>📥</span>

              <span>
                Import Data
              </span>

            </a>


            <button
              class="action"
              id="logout"
            >
              Sign out
            </button>

          </div>

        </header>


        <main class="content">

          ${body}

        </main>

      </section>

    </div>

  `;

}


/* =========================================================
   DASHBOARD
   ========================================================= */

async function dashboard() {

  const c =
    await db();


  const today =
    new Date()
      .toISOString()
      .slice(0, 10);


  const [

    clientsCount,

    clientRows,

    leadsCount,

    leadRows,

    investmentRows,

    openTasks,

    overdueTasks,

    taskRows,

    transactionRows

  ] = await Promise.all([


    c
      .from("clients")
      .select(
        "id",
        {
          count: "exact",
          head: true
        }
      ),


    c
      .from("clients")
      .select(
        "risk_profile,status"
      ),


    c
      .from("leads")
      .select(
        "id",
        {
          count: "exact",
          head: true
        }
      ),


    c
      .from("leads")
      .select(
        "status,source"
      ),


    c
      .from("investments")
      .select(
        "product,invested_value,current_value,status"
      ),


    c
      .from("tasks")
      .select(
        "id",
        {
          count: "exact",
          head: true
        }
      )
      .neq(
        "status",
        "Completed"
      ),


    c
      .from("tasks")
      .select(
        "id",
        {
          count: "exact",
          head: true
        }
      )
      .lt(
        "due_date",
        today
      )
      .neq(
        "status",
        "Completed"
      ),


    c
      .from("tasks")
      .select(
        "priority,status,due_date"
      ),


    c
      .from("transactions")
      .select(
        "transaction_date,amount,merchant_city"
      )
      .order(
        "transaction_date",
        {
          ascending: false
        }
      )
      .limit(1000)

  ]);


  const failures = [

    clientsCount,
    clientRows,
    leadsCount,
    leadRows,
    investmentRows,
    openTasks,
    overdueTasks,
    taskRows,
    transactionRows

  ].find(
    x => x.error
  );


  if (failures) {
    throw failures.error;
  }


  const clients =
    clientRows.data || [];


  const leads =
    leadRows.data || [];


  const investments =
    investmentRows.data || [];


  const tasks =
    taskRows.data || [];


  const transactions =
    transactionRows.data || [];


  /* =======================================================
     PORTFOLIO TOTALS
     ======================================================= */

  const totals =
    investments.reduce(
      (a, x) => ({

        invested:
          a.invested +
          Number(
            x.invested_value || 0
          ),

        current:
          a.current +
          Number(
            x.current_value || 0
          )

      }),

      {
        invested: 0,
        current: 0
      }
    );


  const gain =
    totals.current -
    totals.invested;


  /* =======================================================
     CLIENT RISK
     ======================================================= */

  const clientRiskMap =
    clients.reduce(
      (map, row) => {

        const key =
          row.risk_profile ||
          "Unspecified";

        map[key] =
          (map[key] || 0) +
          1;

        return map;

      },
      {}
    );


  const clientRiskLabels =
    Object.keys(
      clientRiskMap
    );


  const clientRiskValues =
    Object.values(
      clientRiskMap
    );


  /* =======================================================
     LEAD STATUS
     ======================================================= */

  const leadStatusMap =
    leads.reduce(
      (map, row) => {

        const key =
          row.status ||
          "Unspecified";

        map[key] =
          (map[key] || 0) +
          1;

        return map;

      },
      {}
    );


  const leadStatusLabels =
    Object.keys(
      leadStatusMap
    );


  const leadStatusValues =
    Object.values(
      leadStatusMap
    );


  /* =======================================================
     TASK PRIORITY
     ======================================================= */

  const taskPriorityMap =
    tasks.reduce(
      (map, row) => {

        const key =
          row.priority ||
          "Unspecified";

        map[key] =
          (map[key] || 0) +
          1;

        return map;

      },
      {}
    );


  /* =======================================================
     INVESTMENT BY PRODUCT
     ======================================================= */

  const investmentByProduct =
    Object.values(

      investments.reduce(
        (map, row) => {

          const key =
            row.product ||
            "Other";


          if (!map[key]) {

            map[key] = {

              product: key,

              invested: 0,

              current: 0

            };

          }


          map[key].invested +=
            Number(
              row.invested_value || 0
            );


          map[key].current +=
            Number(
              row.current_value || 0
            );


          return map;

        },
        {}
      )

    )
      .sort(
        (a, b) =>
          b.current -
          a.current
      )
      .slice(
        0,
        8
      );


  /* =======================================================
     TRANSACTION BY DAY
     ======================================================= */

  const transactionByDayMap =
    {};


  transactions.forEach(
    row => {

      if (
        !row.transaction_date
      ) {
        return;
      }


      const day =
        String(
          row.transaction_date
        ).slice(
          0,
          10
        );


      transactionByDayMap[day] =
        (
          transactionByDayMap[day] ||
          0
        ) +
        Math.abs(
          Number(
            row.amount || 0
          )
        );

    }
  );


  const transactionDays =
    Object.keys(
      transactionByDayMap
    )
      .sort()
      .slice(
        -30
      );


  const recentTransactions =
    transactions.slice(
      0,
      8
    );


  /* =======================================================
     CHART DATA
     ======================================================= */

  window.__moneyMentorDashboardData = {

    clientRiskLabels,

    clientRiskValues,


    leadStatusLabels,

    leadStatusValues,


    taskPriorityLabels:
      Object.keys(
        taskPriorityMap
      ),

    taskPriorityValues:
      Object.values(
        taskPriorityMap
      ),


    investmentLabels:
      investmentByProduct.map(
        x => x.product
      ),


    investmentInvested:
      investmentByProduct.map(
        x => x.invested
      ),


    investmentCurrent:
      investmentByProduct.map(
        x => x.current
      ),


    transactionLabels:
      transactionDays.map(
        day =>
          new Date(
            `${day}T00:00:00`
          ).toLocaleDateString(
            "en-IN",
            {
              day: "numeric",
              month: "short"
            }
          )
      ),


    transactionValues:
      transactionDays.map(
        day =>
          transactionByDayMap[
            day
          ]
      ),


    transactionCount:
      transactions.length,


    recentTransactions,


    lastUpdated:
      new Date().toLocaleTimeString(
        "en-IN",
        {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit"
        }
      )

  };


  /* =======================================================
     DASHBOARD HTML
     ======================================================= */

  return shell(`

    <div class="mm-dashboard-head">


      <div>

        <div class="mm-live-row">

          <span
            class="mm-live-dot"
          ></span>


          <span
            class="mm-live-text"
            id="realtime-status"
          >
            LIVE REAL-TIME
          </span>


          <span
            class="mm-updated"
            id="dashboard-updated"
          >
            Updated
            ${esc(
              window
                .__moneyMentorDashboardData
                .lastUpdated
            )}
          </span>

        </div>


        <h1>
          Money Mentor Dashboard
        </h1>


        <p>
          Real-time CRM, portfolio
          and activity overview for
          your
          ${esc(
            profile?.role ||
            "workspace"
          )}.
        </p>

      </div>


      <div class="quick-actions">

        <button
          class="button"
          data-add="clients"
        >
          + Client
        </button>


        <button
          class="button ghost"
          data-add="leads"
        >
          + Lead
        </button>


        <button
          class="button ghost"
          data-add="investments"
        >
          + Investment
        </button>


        <button
          class="button ghost"
          data-add="communications"
        >
          + Communication
        </button>

      </div>

    </div>


    <!-- ===================================================
         KPI CARDS
         =================================================== -->

    <div class="mm-kpi-grid">


      <div class="mm-kpi mm-kpi-purple">

        <div class="mm-kpi-icon">
          👥
        </div>


        <div>

          <span>
            Total Clients
          </span>


          <strong>
            ${clientsCount.count ?? 0}
          </strong>


          <small>
            ${
              clients.filter(
                x =>
                  String(
                    x.status || ""
                  ).toLowerCase() ===
                  "active"
              ).length
            }
            active profiles
          </small>

        </div>

      </div>


      <div class="mm-kpi mm-kpi-blue">

        <div class="mm-kpi-icon">
          🎯
        </div>


        <div>

          <span>
            Leads
          </span>


          <strong>
            ${leadsCount.count ?? 0}
          </strong>


          <small>
            ${
              leads.filter(
                x =>
                  String(
                    x.status || ""
                  ).toLowerCase() !==
                  "lost"
              ).length
            }
            open opportunities
          </small>

        </div>

      </div>


      <div class="mm-kpi mm-kpi-green">

        <div class="mm-kpi-icon">
          💰
        </div>


        <div>

          <span>
            Portfolio Value
          </span>


          <strong>
            ${money(
              totals.current
            )}
          </strong>


          <small>
            Invested
            ${money(
              totals.invested
            )}
          </small>

        </div>

      </div>


      <div
        class="
          mm-kpi
          ${
            gain >= 0
              ? "mm-kpi-teal"
              : "mm-kpi-red"
          }
        "
      >

        <div class="mm-kpi-icon">
          ${
            gain >= 0
              ? "📈"
              : "📉"
          }
        </div>


        <div>

          <span>
            Gain / Loss
          </span>


          <strong>
            ${money(gain)}
          </strong>


          <small>
            ${
              totals.invested
                ? (
                    (
                      gain /
                      totals.invested
                    ) *
                    100
                  ).toFixed(2)
                : "0.00"
            }%
            return
          </small>

        </div>

      </div>


      <div class="mm-kpi mm-kpi-orange">

        <div class="mm-kpi-icon">
          ✅
        </div>


        <div>

          <span>
            Open Tasks
          </span>


          <strong>
            ${openTasks.count ?? 0}
          </strong>


          <small>
            ${overdueTasks.count ?? 0}
            overdue
          </small>

        </div>

      </div>


      <div class="mm-kpi mm-kpi-pink">

        <div class="mm-kpi-icon">
          💳
        </div>


        <div>

          <span>
            Transactions
          </span>


          <strong>
            ${transactions.length.toLocaleString("en-IN")}
          </strong>


          <small>
            Last 1,000 imported
          </small>

        </div>

      </div>

    </div>


    <!-- ===================================================
         CHARTS
         =================================================== -->

    <div
      class="
        mm-chart-grid
        mm-chart-grid-main
      "
    >


      <!-- Portfolio -->

      <div
        class="
          card
          mm-chart-card
          mm-span-2
        "
      >

        <div class="mm-chart-head">

          <div>

            <h3>
              Portfolio Performance
            </h3>

            <p>
              Invested vs current value
              by product
            </p>

          </div>


          <span
            class="mm-chart-badge"
          >
            ₹ VALUE
          </span>

        </div>


        <div
          class="
            mm-chart-wrap
            mm-tall
          "
        >

          <canvas
            id="portfolioChart"
          ></canvas>

        </div>

      </div>


      <!-- Risk -->

      <div
        class="
          card
          mm-chart-card
        "
      >

        <div class="mm-chart-head">

          <div>

            <h3>
              Client Risk Profile
            </h3>

            <p>
              Current client distribution
            </p>

          </div>

        </div>


        <div class="mm-chart-wrap">

          <canvas
            id="riskChart"
          ></canvas>

        </div>

      </div>


      <!-- Leads -->

      <div
        class="
          card
          mm-chart-card
        "
      >

        <div class="mm-chart-head">

          <div>

            <h3>
              Lead Pipeline
            </h3>

            <p>
              Live lead status
            </p>

          </div>

        </div>


        <div class="mm-chart-wrap">

          <canvas
            id="leadChart"
          ></canvas>

        </div>

      </div>


      <!-- Transactions -->

      <div
        class="
          card
          mm-chart-card
          mm-span-2
        "
      >

        <div class="mm-chart-head">

          <div>

            <h3>
              Transaction Activity
            </h3>

            <p>
              Daily transaction value ·
              last 30 days
            </p>

          </div>


          <span
            class="mm-chart-badge"
          >
            LIVE DATA
          </span>

        </div>


        <div
          class="
            mm-chart-wrap
            mm-tall
          "
        >

          <canvas
            id="transactionChart"
          ></canvas>

        </div>

      </div>


      <!-- Tasks -->

      <div
        class="
          card
          mm-chart-card
        "
      >

        <div class="mm-chart-head">

          <div>

            <h3>
              Task Priority
            </h3>

            <p>
              Open workload by priority
            </p>

          </div>

        </div>


        <div class="mm-chart-wrap">

          <canvas
            id="taskChart"
          ></canvas>

        </div>

      </div>


      <!-- Recent Activity -->

      <div
        class="
          card
          mm-chart-card
        "
      >

        <div class="mm-chart-head">

          <div>

            <h3>
              Recent Activity
            </h3>

            <p>
              Latest imported transactions
            </p>

          </div>


          <button
            class="action"
            data-nav="reports"
          >
            Reports
          </button>

        </div>


        <div class="mm-activity-list">

          ${
            recentTransactions.length

              ? recentTransactions
                  .map(
                    x => `

                      <div
                        class="mm-activity-item"
                      >

                        <div
                          class="mm-activity-dot"
                        ></div>


                        <div
                          class="mm-activity-main"
                        >

                          <strong>
                            ${esc(
                              x.merchant_city ||
                              "Unknown merchant"
                            )}
                          </strong>


                          <small>
                            ${dateKey(
                              x.transaction_date
                            )}
                          </small>

                        </div>


                        <b>
                          ${money(
                            x.amount
                          )}
                        </b>

                      </div>

                    `
                  )
                  .join("")

              : `
                  <div class="empty">
                    No recent transactions.
                  </div>
                `
          }

        </div>

      </div>

    </div>

  `);

}


/* =========================================================
   DASHBOARD STYLES
   ========================================================= */

function ensureDashboardStyles() {

  if (
    document.querySelector(
      "#mm-dashboard-styles"
    )
  ) {
    return;
  }


  const style =
    document.createElement(
      "style"
    );


  style.id =
    "mm-dashboard-styles";


  style.textContent = `

    .mm-dashboard-head{
      display:flex;
      justify-content:space-between;
      align-items:flex-end;
      gap:24px;
      margin-bottom:24px;
    }


    .mm-live-row{
      display:flex;
      align-items:center;
      gap:8px;
      margin-bottom:7px;
      font-size:12px;
      font-weight:800;
      letter-spacing:.08em;
    }


    .mm-live-dot{
      width:9px;
      height:9px;
      border-radius:50%;
      background:#22c55e;
      box-shadow:
        0 0 0 5px
        rgba(34,197,94,.14);
      animation:
        mmPulse 1.7s infinite;
    }


    .mm-live-text{
      color:#16a34a;
    }


    .mm-updated{
      color:#94a3b8;
      font-weight:600;
      letter-spacing:normal;
    }


    .mm-dashboard-head h1{
      margin:0;
      font-size:30px;
      line-height:1.15;
    }


    .mm-dashboard-head p{
      margin:7px 0 0;
      color:#64748b;
    }


    .mm-kpi-grid{
      display:grid;
      grid-template-columns:
        repeat(
          6,
          minmax(0,1fr)
        );
      gap:14px;
      margin-bottom:18px;
    }


    .mm-kpi{
      position:relative;
      overflow:hidden;
      border-radius:18px;
      padding:18px;
      color:#fff;
      display:flex;
      gap:13px;
      align-items:center;
      min-height:108px;
      box-shadow:
        0 14px 30px
        rgba(15,23,42,.08);
    }


    .mm-kpi:after{
      content:"";
      position:absolute;
      width:90px;
      height:90px;
      border-radius:50%;
      right:-28px;
      top:-30px;
      background:
        rgba(255,255,255,.12);
    }


    .mm-kpi-purple{
      background:
        linear-gradient(
          135deg,
          #7c3aed,
          #a855f7
        );
    }


    .mm-kpi-blue{
      background:
        linear-gradient(
          135deg,
          #2563eb,
          #3b82f6
        );
    }


    .mm-kpi-green{
      background:
        linear-gradient(
          135deg,
          #059669,
          #10b981
        );
    }


    .mm-kpi-teal{
      background:
        linear-gradient(
          135deg,
          #0f766e,
          #14b8a6
        );
    }


    .mm-kpi-red{
      background:
        linear-gradient(
          135deg,
          #dc2626,
          #f97316
        );
    }


    .mm-kpi-orange{
      background:
        linear-gradient(
          135deg,
          #ea580c,
          #f59e0b
        );
    }


    .mm-kpi-pink{
      background:
        linear-gradient(
          135deg,
          #db2777,
          #ec4899
        );
    }


    .mm-kpi-icon{
      width:44px;
      height:44px;
      display:grid;
      place-items:center;
      border-radius:13px;
      background:
        rgba(255,255,255,.17);
      font-size:21px;
      flex:0 0 auto;
    }


    .mm-kpi span{
      display:block;
      font-size:12px;
      font-weight:700;
      opacity:.9;
    }


    .mm-kpi strong{
      display:block;
      font-size:22px;
      line-height:1.15;
      margin:3px 0;
    }


    .mm-kpi small{
      display:block;
      font-size:11px;
      opacity:.83;
    }


    .mm-chart-grid{
      display:grid;
      grid-template-columns:
        repeat(
          4,
          minmax(0,1fr)
        );
      gap:18px;
    }


    .mm-span-2{
      grid-column:span 2;
    }


    .mm-chart-card{
      min-width:0;
    }


    .mm-chart-head{
      display:flex;
      justify-content:space-between;
      align-items:flex-start;
      gap:14px;
      margin-bottom:12px;
    }


    .mm-chart-head h3{
      margin:0;
    }


    .mm-chart-head p{
      margin:4px 0 0;
      color:#64748b;
      font-size:12px;
    }


    .mm-chart-badge{
      font-size:10px;
      font-weight:800;
      letter-spacing:.08em;
      padding:5px 8px;
      border-radius:999px;
      background:#eef2ff;
      color:#4f46e5;
      white-space:nowrap;
    }


    .mm-chart-wrap{
      position:relative;
      height:250px;
    }


    .mm-chart-wrap.mm-tall{
      height:310px;
    }


    .mm-activity-list{
      display:flex;
      flex-direction:column;
      gap:11px;
    }


    .mm-activity-item{
      display:flex;
      align-items:center;
      gap:10px;
      padding:8px 4px;
      border-bottom:
        1px solid #eef2f7;
    }


    .mm-activity-item:last-child{
      border-bottom:none;
    }


    .mm-activity-dot{
      width:9px;
      height:9px;
      border-radius:50%;
      background:#6366f1;
      box-shadow:
        0 0 0 5px #eef2ff;
    }


    .mm-activity-main{
      min-width:0;
      flex:1;
    }


    .mm-activity-main strong{
      display:block;
      font-size:13px;
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
    }


    .mm-activity-main small{
      color:#94a3b8;
    }


    .mm-activity-item>b{
      font-size:13px;
    }


    @keyframes mmPulse{

      0%,
      100%{
        transform:scale(1);
        opacity:1;
      }

      50%{
        transform:scale(.78);
        opacity:.65;
      }

    }


    @media(max-width:1200px){

      .mm-kpi-grid{
        grid-template-columns:
          repeat(
            3,
            minmax(0,1fr)
          );
      }


      .mm-chart-grid{
        grid-template-columns:
          repeat(
            2,
            minmax(0,1fr)
          );
      }

    }


    @media(max-width:760px){

      .mm-dashboard-head{
        flex-direction:column;
        align-items:flex-start;
      }


      .mm-kpi-grid,
      .mm-chart-grid{
        grid-template-columns:1fr;
      }


      .mm-span-2{
        grid-column:span 1;
      }


      .mm-kpi-grid{
        gap:10px;
      }

    }

  `;


  document.head.appendChild(
    style
  );

}


/* =========================================================
   CHARTS
   ========================================================= */

let dashboardCharts = [];


function destroyDashboardCharts() {

  dashboardCharts.forEach(
    chart => {

      try {
        chart.destroy();
      } catch (_) {}

    }
  );


  dashboardCharts = [];

}


function chartColors(count) {

  const colors = [

    "#6366f1",
    "#06b6d4",
    "#10b981",
    "#f59e0b",
    "#f43f5e",
    "#8b5cf6",
    "#3b82f6",
    "#14b8a6"

  ];


  return Array.from(
    {
      length: count
    },
    (_, i) =>
      colors[
        i % colors.length
      ]
  );

}


function baseChartOptions() {

  return {

    responsive: true,

    maintainAspectRatio: false,

    animation: {
      duration: 700
    },


    plugins: {

      legend: {

        labels: {

          usePointStyle: true,

          boxWidth: 9,

          color: "#475569",

          font: {
            size: 11
          }

        }

      },


      tooltip: {

        backgroundColor:
          "#0f172a",

        padding: 11,

        cornerRadius: 10,

        titleColor: "#fff",

        bodyColor: "#e2e8f0"

      }

    },


    scales: {

      x: {

        grid: {
          display: false
        },

        ticks: {

          color: "#94a3b8",

          font: {
            size: 10
          }

        }

      },


      y: {

        beginAtZero: true,

        grid: {

          color:
            "rgba(148,163,184,.16)"

        },

        ticks: {

          color: "#94a3b8",

          font: {
            size: 10
          }

        }

      }

    }

  };

}


/* =========================================================
   DRAW CHARTS
   ========================================================= */

function drawDashboardCharts() {

  if (
    active !==
    "dashboard"
  ) {
    return;
  }


  if (
    typeof Chart ===
    "undefined"
  ) {

    console.warn(
      "Chart.js is not loaded. Add Chart.js before app.js."
    );

    return;
  }


  const data =
    window
      .__moneyMentorDashboardData;


  if (!data) {
    return;
  }


  ensureDashboardStyles();

  destroyDashboardCharts();


  const riskCanvas =
    document.querySelector(
      "#riskChart"
    );


  const leadCanvas =
    document.querySelector(
      "#leadChart"
    );


  const portfolioCanvas =
    document.querySelector(
      "#portfolioChart"
    );


  const transactionCanvas =
    document.querySelector(
      "#transactionChart"
    );


  const taskCanvas =
    document.querySelector(
      "#taskChart"
    );


  /* =======================================================
     RISK CHART
     ======================================================= */

  if (riskCanvas) {

    const options =
      baseChartOptions();


    dashboardCharts.push(

      new Chart(
        riskCanvas,
        {

          type:
            "doughnut",

          data: {

            labels:
              data.clientRiskLabels,

            datasets: [

              {

                data:
                  data.clientRiskValues,

                backgroundColor:
                  chartColors(
                    data.clientRiskLabels.length
                  ),

                borderWidth: 0,

                hoverOffset: 8

              }

            ]

          },

          options: {

            ...options,

            cutout:
              "66%",

            plugins: {

              ...options.plugins,

              legend: {

                position:
                  "bottom",

                labels: {

                  usePointStyle:
                    true,

                  color:
                    "#475569",

                  font: {
                    size: 11
                  }

                }

              }

            },

            scales: {

              x: {
                display:
                  false
              },

              y: {
                display:
                  false
              }

            }

          }

        }

      )

    );

  }


  /* =======================================================
     LEAD CHART
     ======================================================= */

  if (leadCanvas) {

    const options =
      baseChartOptions();


    options.indexAxis =
      "y";


    options.plugins.legend.display =
      false;


    dashboardCharts.push(

      new Chart(
        leadCanvas,
        {

          type:
            "bar",

          data: {

            labels:
              data.leadStatusLabels,

            datasets: [

              {

                label:
                  "Leads",

                data:
                  data.leadStatusValues,

                backgroundColor:
                  chartColors(
                    data.leadStatusLabels.length
                  ),

                borderRadius:
                  10,

                borderSkipped:
                  false

              }

            ]

          },

          options

        }

      )

    );

  }


  /* =======================================================
     PORTFOLIO CHART
     ======================================================= */

  if (portfolioCanvas) {

    const options =
      baseChartOptions();


    options.plugins.legend.position =
      "bottom";


    options.scales.y.ticks.callback =
      value => {

        const n =
          Number(
            value || 0
          );


        return n >= 100000

          ? `₹${(
              n / 100000
            ).toFixed(1)}L`

          : `₹${Math.round(
              n / 1000
            )}K`;

      };


    dashboardCharts.push(

      new Chart(
        portfolioCanvas,
        {

          type:
            "bar",

          data: {

            labels:
              data.investmentLabels,

            datasets: [

              {

                label:
                  "Invested",

                data:
                  data.investmentInvested,

                backgroundColor:
                  "rgba(99,102,241,.72)",

                borderRadius:
                  8

              },


              {

                label:
                  "Current",

                data:
                  data.investmentCurrent,

                backgroundColor:
                  "rgba(16,185,129,.78)",

                borderRadius:
                  8

              }

            ]

          },

          options

        }

      )

    );

  }


  /* =======================================================
     TRANSACTION CHART
     ======================================================= */

  if (transactionCanvas) {

    const options =
      baseChartOptions();


    options.plugins.legend.display =
      false;


    options.scales.y.ticks.callback =
      value => {

        const n =
          Number(
            value || 0
          );


        return n >= 100000

          ? `₹${(
              n / 100000
            ).toFixed(1)}L`

          : `₹${Math.round(
              n / 1000
            )}K`;

      };


    dashboardCharts.push(

      new Chart(
        transactionCanvas,
        {

          type:
            "line",

          data: {

            labels:
              data.transactionLabels,

            datasets: [

              {

                label:
                  "Transaction value",

                data:
                  data.transactionValues,

                borderColor:
                  "#06b6d4",

                backgroundColor:
                  "rgba(6,182,212,.15)",

                fill:
                  true,

                tension:
                  0.36,

                pointRadius:
                  3,

                pointHoverRadius:
                  6,

                pointBackgroundColor:
                  "#06b6d4"

              }

            ]

          },

          options

        }

      )

    );

  }


  /* =======================================================
     TASK CHART
     ======================================================= */

  if (taskCanvas) {

    const options =
      baseChartOptions();


    const colors =
      chartColors(
        data.taskPriorityLabels.length
      );


    dashboardCharts.push(

      new Chart(
        taskCanvas,
        {

          type:
            "polarArea",

          data: {

            labels:
              data.taskPriorityLabels,

            datasets: [

              {

                data:
                  data.taskPriorityValues,

                backgroundColor:
                  colors.map(
                    x =>
                      `${x}B8`
                  ),

                borderColor:
                  colors,

                borderWidth:
                  2

              }

            ]

          },

          options: {

            ...options,

            scales: {

              r: {

                ticks: {

                  display:
                    false

                },

                grid: {

                  color:
                    "rgba(148,163,184,.15)"

                }

              }

            },

            plugins: {

              ...options.plugins,

              legend: {

                position:
                  "bottom",

                labels: {

                  usePointStyle:
                    true,

                  color:
                    "#475569",

                  font: {
                    size: 11
                  }

                }

              }

            }

          }

        }

      )

    );

  }

}


/* =========================================================
   REALTIME
   ========================================================= */

let realtimeChannel =
  null;


let dashboardRefreshTimer =
  null;


let dashboardHeartbeatTimer =
  null;


function scheduleDashboardRefresh() {

  clearTimeout(
    dashboardRefreshTimer
  );


  dashboardRefreshTimer =
    setTimeout(
      () => {

        if (
          active ===
          "dashboard"
        ) {

          render();

        }

      },
      350
    );

}


async function startRealtime() {

  if (
    realtimeChannel
  ) {
    return;
  }


  try {

    const c =
      await db();


    realtimeChannel =
      c
        .channel(
          "money-mentor-dashboard-live"
        )


        .on(
          "postgres_changes",

          {
            event: "*",
            schema: "public",
            table: "clients"
          },

          scheduleDashboardRefresh
        )


        .on(
          "postgres_changes",

          {
            event: "*",
            schema: "public",
            table: "leads"
          },

          scheduleDashboardRefresh
        )


        .on(
          "postgres_changes",

          {
            event: "*",
            schema: "public",
            table: "investments"
          },

          scheduleDashboardRefresh
        )


        .on(
          "postgres_changes",

          {
            event: "*",
            schema: "public",
            table: "tasks"
          },

          scheduleDashboardRefresh
        )


        .on(
          "postgres_changes",

          {
            event: "*",
            schema: "public",
            table: "transactions"
          },

          scheduleDashboardRefresh
        )


        .subscribe(
          status => {

            const badge =
              document.querySelector(
                "#realtime-status"
              );


            const dot =
              document.querySelector(
                ".mm-live-dot"
              );


            if (
              status ===
              "SUBSCRIBED"
            ) {

              if (badge) {

                badge.textContent =
                  "LIVE REAL-TIME";

              }


              if (dot) {

                dot.style.background =
                  "#22c55e";

              }

            }


            else if (
              status ===
                "CHANNEL_ERROR" ||
              status ===
                "TIMED_OUT"
            ) {

              if (badge) {

                badge.textContent =
                  "LIVE CONNECTION RETRYING";

              }


              if (dot) {

                dot.style.background =
                  "#f59e0b";

              }

            }

          }
        );

  } catch (error) {

    console.error(
      "Realtime setup error:",
      error
    );

  }


  clearInterval(
    dashboardHeartbeatTimer
  );


  dashboardHeartbeatTimer =
    setInterval(
      () => {

        if (
          active ===
          "dashboard"
        ) {

          render();

        }

      },
      30000
    );

}


/* =========================================================
   LIST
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
    c.from("investments").select("client_id,invested_value,current_value,status").eq("status", "Active"),
    c.from("notifications").select("*").eq("is_dismissed", false).or(`snoozed_until.is.null,snoozed_until.lte.${new Date().toISOString()}`).order("scheduled_at", { ascending: true }).limit(100),
    c.from("holiday_events").select("*").eq("region", "IN-MH").gte("event_date", today).lte("event_date", endDate).order("event_date", { ascending: true })
  ]);
  const required = [tasksRes, clientsRes, investmentsRes];
  const failure = required.find(x => x.error);
  if (failure) throw failure.error;
  // A pre-migration database keeps communications usable and displays the migration requirement.
  const holidayEvents = holidaysRes.error ? [] : (holidaysRes.data || []);
  const clients = clientsRes.data || [];
  const clientById = new Map(clients.map(x => [x.id, x]));
  const alerts = [];
  const add = alert => alerts.push({ priority: "Medium", category: "General Reminders", icon: "•", ...alert });
  (notificationsRes.data || []).forEach(n => add({ ...n, title: n.title || n.type || "Notification", description: n.description || n.message || "", client_name: clientById.get(n.client_id)?.full_name, category: n.category || "Important Notifications", icon: "🔔" }));
  (tasksRes.data || []).forEach(task => {
    const days = daysFromToday(task.due_date);
    if (days === null || days > 7) return;
    const client = clientById.get(task.client_id);
    add({ task_id: task.id, client_id: task.client_id, client_name: client?.full_name, title: task.title, description: days < 0 ? `Overdue by ${Math.abs(days)} day(s).` : days === 0 ? "Due today." : days === 1 ? "Due tomorrow." : `Due in ${days} days.`, due_date: task.due_date, priority: days < 0 || task.priority === "Urgent" ? "Critical" : task.priority === "High" ? "High" : "Medium", category: "Tasks & Follow-ups", icon: "✓", status: task.status, derived: true });
  });
  holidayEvents.forEach(event => {
    const days = daysFromToday(event.event_date);
    add({ title: event.name, description: days === 0 ? "Today — consider sending a client greeting." : `In ${days} day(s).`, due_date: event.event_date, priority: days <= 3 ? "High" : "Low", category: "Festivals & Holidays", icon: "✦", greeting: event.greeting || `Warm wishes for ${event.name}. Wishing you and your family prosperity and well-being.` });
  });
  const investmentByClient = (investmentsRes.data || []).reduce((map, inv) => { const item = map.get(inv.client_id) || { invested: 0, current: 0 }; item.invested += Number(inv.invested_value || 0); item.current += Number(inv.current_value || 0); map.set(inv.client_id, item); return map; }, new Map());
  clients.forEach(client => {
    if (!client.risk_profile) add({ client_id: client.id, client_name: client.full_name, title: "Risk profile needs review", description: "No client risk profile is recorded.", priority: "Medium", category: "Client Risk Alerts", icon: "⚑", derived: true });
    const portfolio = investmentByClient.get(client.id);
    if (portfolio && portfolio.current < portfolio.invested) add({ client_id: client.id, client_name: client.full_name, title: "Portfolio value below invested value", description: `${money(portfolio.invested - portfolio.current)} below the recorded invested value. Review based on actual holdings.`, priority: "High", category: "Client Risk Alerts", icon: "⚠", derived: true });
    if (client.risk_profile === "Aggressive") add({ client_id: client.id, client_name: client.full_name, title: "Aggressive risk profile", description: "Existing client risk profile — schedule a review when appropriate.", priority: "Low", category: "Client Risk Alerts", icon: "⚑", derived: true });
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
    <div class="page-head alert-head"><div><span class="eyebrow">Daily briefing · Asia/Kolkata</span><h1>Communications & alerts</h1><p>${esc(formatted)} · ${alerts.length} actionable alert(s)</p></div><div class="quick-actions"><button class="button ghost" data-refresh-alerts>↻ Refresh</button><button class="button" data-add="communications">+ Communication</button></div></div>
    <section class="alert-summary-grid">${alertCard("Critical Alerts", critical, "critical", "⚠")}${alertCard("Today's Reminders", todayTasks, "today", "✓")}${alertCard("Upcoming Events", upcoming, "upcoming", "✦")}${alertCard("Overdue Follow-ups", overdue, "overdue", "⌛")}</section>
    ${notificationsRes.error || holidaysRes.error ? '<div class="notice">Apply the Smart Alerts migration to enable persisted notifications and the holiday calendar. Live task and portfolio alerts remain available.</div>' : ""}
    <section class="alert-toolbar"><div class="alert-filters">${["all","today","upcoming","overdue","critical","read","unread"].map(x => `<button class="${alertFilter === x ? "active" : ""}" data-alert-filter="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join("")}</div><span class="metric">${visible.length} shown</span></section>
    <section class="alert-layout"><div class="card alert-feed"><div class="card-title"><div><h3>Notification center</h3><p>Tasks, portfolio signals, holidays and saved notifications.</p></div></div>${visible.length ? visible.map(alertItem).join("") : '<div class="empty">No alerts match this filter.</div>'}</div><aside class="card alert-timeline"><div class="card-title"><div><h3>Upcoming events</h3><p>Next 30 days</p></div></div>${holidayEvents.length ? holidayEvents.slice(0, 8).map(x => `<div class="timeline-event"><b>${esc(dateKey(x.event_date))}</b><span>${esc(x.name)}<small>${daysFromToday(x.event_date) === 0 ? "Today" : `${daysFromToday(x.event_date)} days remaining`}</small></span></div>`).join("") : '<div class="empty chart-empty">No synced holiday events in the next 30 days.</div>'}</aside></section>
  `);
}

async function list(m) {

  const c =
    await db();


  let r =
    c
      .from(
        m.table
      )
      .select("*")
      .order(
        "created_at",
        {
          ascending: false
        }
      )
      .limit(100);


  if (q) {

    r =
      r.or(
        m.fields
          .map(
            f =>
              `${f}.ilike.%${q}%`
          )
          .join(",")
      );

  }


  const {
    data,
    error
  } =
    await r;


  if (error) {
    throw error;
  }

  const isClientsTable = m.table === "clients";


  return shell(`

    <div class="page-head">

      <div>

        <h1>
          ${m.title}
        </h1>


        <p>
          Manage live
          ${m.title.toLowerCase()}
          records.
        </p>

      </div>


      <button
        class="button"
        data-add="${m.table}"
      >
        Add
        ${m.title.slice(0, -1)}
      </button>

    </div>


    <div class="card table-card">

      <div class="table-tools">

        <span class="metric">

          ${data.length}
          records

        </span>

      </div>


      ${
        data.length

          ? `

            <table>

              <thead>

                <tr>

                  ${m.labels
                    .map(
                      x => `
                        <th>
                          ${x}
                        </th>
                      `
                    )
                    .join("")}


                  <th>
                    Actions
                  </th>

                </tr>

              </thead>


              <tbody>

                ${data
                  .map(
                    x => `

                      <tr
                        ${
                          isClientsTable
                            ? `data-open-client="${esc(x.id)}" class="client-row" tabindex="0" role="link" title="Open ${esc(x.full_name || "client")} dashboard"`
                            : ""
                        }
                      >

                        ${m.fields
                          .map(
                            f => `

                              <td>

                                ${
                                  f ===
                                  "status"

                                    ? `
                                      <span
                                        class="
                                          badge
                                          ${esc(
                                            x[f]
                                          )}
                                        "
                                      >

                                        ${esc(
                                          x[f]
                                        )}

                                      </span>
                                    `

                                    : isClientsTable && f === "full_name"
                                      ? `
                                        <button
                                          type="button"
                                          class="link-btn"
                                          style="padding:0;font-weight:600;text-align:left;"
                                          data-open-client="${esc(x.id)}"
                                        >
                                          ${esc(x[f])}
                                        </button>
                                      `

                                    : esc(
                                        x[f]
                                      )
                                }

                              </td>

                            `
                          )
                          .join("")}


                        <td>

                          ${
                            isClientsTable
                              ? `
                                <button
                                  class="action"
                                  data-open-client="${esc(x.id)}"
                                >
                                  Portfolio
                                </button>
                              `
                              : ""
                          }

                          <button
                            class="action"
                            data-edit="${x.id}"
                            data-table="${m.table}"
                          >
                            Edit
                          </button>


                          <button
                            class="action"
                            data-delete="${x.id}"
                            data-table="${m.table}"
                          >
                            Delete
                          </button>

                        </td>

                      </tr>

                    `
                  )
                  .join("")}

              </tbody>

            </table>

          `

          : `

            <div class="empty">

              No records yet.
              Add the first one.

            </div>

          `
      }

    </div>

  `);

}


/* =========================================================
   CLIENT PORTFOLIO DASHBOARD
   ========================================================= */

async function clientPortfolio(clientId) {

  const c =
    await db();

  const [
    clientRes,
    invRes,
    taskRes,
    commRes
  ] = await Promise.all([
    c
      .from("clients")
      .select("*")
      .eq("id", clientId)
      .single(),

    c
      .from("investments")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false }),

    c
      .from("tasks")
      .select("*")
      .eq("client_id", clientId)
      .order("due_date", { ascending: true }),

    c
      .from("communications")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(20)
  ]);

  const failedRequest = [clientRes, invRes, taskRes, commRes].find(result => result.error);

  if (failedRequest) {
    // RLS is the authorization boundary: an inaccessible or invalid ID must
    // never be rendered as another client's dashboard.
    if (failedRequest === clientRes && clientRes.error.code === "PGRST116") {
      throw Error("Client not found or you do not have access to this record.");
    }
    throw failedRequest.error;
  }

  if (!clientRes.data) {
    throw Error("Client not found or you do not have access to this record.");
  }

  if (clientRes.error) {
    throw clientRes.error;
  }

  const client = clientRes.data;
  const allInvestments = invRes.data || [];
  const allTasks = taskRes.data || [];
  const allComms = commRes.data || [];

  // Optional search filter within the client's portfolio
  const term = q.trim().toLowerCase();
  const investments = term
    ? allInvestments.filter(x =>
        [x.product, x.provider, x.scheme, x.investment_type, x.status]
          .some(v => String(v || "").toLowerCase().includes(term))
      )
    : allInvestments;

  // Portfolio totals across all client holdings
  const totals = allInvestments.reduce(
    (acc, x) => ({
      invested: acc.invested + Number(x.invested_value || 0),
      current: acc.current + Number(x.current_value || 0)
    }),
    { invested: 0, current: 0 }
  );

  const gain = totals.current - totals.invested;
  const returnPct = totals.invested
    ? ((gain / totals.invested) * 100).toFixed(2)
    : "0.00";

  // Asset allocation breakdown by product
  const byProduct = Object.values(
    allInvestments.reduce((map, x) => {
      const key = x.product || "Other";
      map[key] = {
        product: key,
        value: (map[key]?.value || 0) + Number(x.current_value || 0)
      };
      return map;
    }, {})
  ).sort((a, b) => b.value - a.value);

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
          <button
            type="button"
            class="link-btn"
            data-nav="clients"
            style="padding:0;font-size:13px;"
          >
            ← Back to Clients
          </button>
        </div>

        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <h1>${esc(client.full_name || "Client Portfolio")}</h1>
          ${
            client.status
              ? `<span class="badge ${esc(client.status)}">${esc(client.status)}</span>`
              : ""
          }
          ${
            client.risk_profile
              ? `<span class="mm-chart-badge">${esc(client.risk_profile)} RISK</span>`
              : ""
          }
        </div>

        <p>
          ${esc(client.email || "No email")}
          · ${esc(client.mobile || "No mobile")}
          ${client.city ? `· ${esc(client.city)}` : ""}
        </p>

      </div>


      <div class="quick-actions">

        <button
          class="button"
          data-add="investments"
          data-client-id="${esc(client.id)}"
        >
          + Add Investment
        </button>

        <button
          class="button ghost"
          data-add="tasks"
          data-client-id="${esc(client.id)}"
        >
          + Task
        </button>

        <button
          class="button ghost"
          data-add="communications"
          data-client-id="${esc(client.id)}"
        >
          + Log Note
        </button>

        <button
          class="button ghost"
          data-edit="${esc(client.id)}"
          data-table="clients"
        >
          Edit Profile
        </button>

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
          <span><b>Client ID</b>${esc(client.id)}</span>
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


    <!-- KPI SUMMARY -->
    <div class="grid">

      <div class="card">
        <div class="metric">Total Invested</div>
        <div class="number money-number">${money(totals.invested)}</div>
      </div>

      <div class="card">
        <div class="metric">Current Portfolio Value</div>
        <div class="number money-number">${money(totals.current)}</div>
      </div>

      <div class="card">
        <div class="metric">Net Gain / Loss</div>
        <div class="number money-number ${gain < 0 ? "danger-text" : "success-text"}">
          ${gain >= 0 ? "+" : ""}${money(gain)}
        </div>
      </div>

      <div class="card">
        <div class="metric">Overall Return</div>
        <div class="number ${gain < 0 ? "danger-text" : "success-text"}">
          ${gain >= 0 ? "+" : ""}${returnPct}%
        </div>
      </div>

      <div class="card">
        <div class="metric">Active Investments</div>
        <div class="number">${allInvestments.filter(x => String(x.status || "").toLowerCase() === "active").length}</div>
      </div>

    </div>


    <!-- HOLDINGS TABLE -->
    <div class="card table-card" style="margin-top:20px;">

      <div class="table-tools" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;font-size:16px;">Portfolio Holdings</h3>
          <span class="metric">${investments.length} holding(s)</span>
        </div>

        <button
          class="button"
          data-add="investments"
          data-client-id="${esc(client.id)}"
        >
          + Add Holding
        </button>
      </div>

      ${
        investments.length
          ? `
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Provider</th>
                  <th>Scheme</th>
                  <th>Invested</th>
                  <th>Current Value</th>
                  <th>Gain / Loss</th>
                  <th>Investment Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${investments
                  .map(inv => {
                    const invGain =
                      Number(inv.current_value || 0) -
                      Number(inv.invested_value || 0);
                    return `
                      <tr>
                        <td>${esc(inv.product)}</td>
                        <td>${esc(inv.provider)}</td>
                        <td>${esc(inv.scheme)}</td>
                        <td>${money(inv.invested_value)}</td>
                        <td><strong>${money(inv.current_value)}</strong></td>
                        <td class="${invGain < 0 ? "danger-text" : "success-text"}">
                          ${invGain >= 0 ? "+" : ""}${money(invGain)}
                        </td>
                        <td>${dateKey(inv.created_at)}</td>
                        <td>
                          <span class="badge ${esc(inv.status)}">
                            ${esc(inv.status)}
                          </span>
                        </td>
                        <td>
                          <button
                            class="action"
                            data-edit="${esc(inv.id)}"
                            data-table="investments"
                          >
                            Edit
                          </button>
                          <button
                            class="action"
                            data-delete="${esc(inv.id)}"
                            data-table="investments"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          `
          : `
            <div class="empty">
              No portfolio holdings recorded for ${esc(client.full_name || "this client")} yet.
            </div>
          `
      }

    </div>


    <div class="grid two" style="margin-top:20px;">
      <div class="card">
        <div class="card-title"><div><h3>Personal Information</h3><p>Identity and contact information linked to this Client ID.</p></div></div>
        <div class="client-profile-details">
          <span><b>PAN</b>${client.pan ? "Stored securely" : "Not provided"}</span>
          <span><b>Date of birth</b>${client.dob ? dateKey(client.dob) : "Not provided"}</span>
          <span><b>Occupation</b>${esc(client.occupation || "Not provided")}</span>
          <span><b>Holding mode</b>${esc(client.mode_of_holding || "Not provided")}</span>
          <span><b>Residence phone</b>${esc(client.phone_res || "Not provided")}</span>
          <span><b>Guardian DOB</b>${client.guardian_dob ? dateKey(client.guardian_dob) : "Not provided"}</span>
        </div>
      </div>
      <div class="card">
        <div class="card-title"><div><h3>Protected financial records</h3><p>Bank accounts, nominees, documents, insurance, and tax records are client-scoped.</p></div></div>
        <div class="empty chart-empty">These sections will appear here after the reviewed financial schema and RLS migration is applied. Sensitive values will be masked in list views.</div>
      </div>
    </div>


    <!-- ALLOCATION, TASKS & NOTES -->
    <div class="grid two">

      <div class="card">
        <div class="card-title">
          <div>
            <h3>Asset Allocation</h3>
            <p>Current value by product category</p>
          </div>
        </div>

        ${chartRows(
          byProduct,
          "value",
          "product",
          "Add investments to view asset allocation."
        )}
      </div>


      <div class="card">
        <div class="card-title">
          <div>
            <h3>Client Tasks & Follow-ups</h3>
            <p>${allTasks.length} task(s) linked to this client</p>
          </div>
          <button
            class="action"
            data-add="tasks"
            data-client-id="${esc(client.id)}"
          >
            + Add
          </button>
        </div>

        ${
          allTasks.length
            ? `
              <div class="activity-list">
                ${allTasks
                  .map(
                    t => `
                      <div>
                        <span>
                          <strong>${esc(t.title)}</strong>
                          <small>${esc(t.priority || "Normal")} · Due ${dateKey(t.due_date)}</small>
                        </span>
                        <div style="display:flex;align-items:center;gap:6px;">
                          <span class="badge ${esc(t.status)}">${esc(t.status)}</span>
                          <button
                            class="action"
                            data-edit="${esc(t.id)}"
                            data-table="tasks"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    `
                  )
                  .join("")}
              </div>
            `
            : `<div class="empty" style="padding:24px 0;">No tasks for this client yet.</div>`
        }
      </div>

      <div class="card">
        <div class="card-title">
          <div>
            <h3>Portfolio Performance</h3>
            <p>Historical values are not stored in the current database.</p>
          </div>
        </div>
        <div class="empty chart-empty">Performance history will appear when portfolio valuation snapshots are available.</div>
      </div>

    </div>


    <div class="card" style="margin-top:18px;">
      <div class="card-title">
        <div>
          <h3>Advisor Notes & Communications</h3>
          <p>Recent client interactions</p>
        </div>
        <button
          class="action"
          data-add="communications"
          data-client-id="${esc(client.id)}"
        >
          + Log Communication
        </button>
      </div>

      ${
        allComms.length
          ? `
            <div class="activity-list">
              ${allComms
                .map(
                  cm => `
                    <div>
                      <span>
                        <strong>${esc(cm.channel || "Note")} (${esc(cm.direction || "Outbound")})</strong>
                        <small>${esc(cm.message)}</small>
                      </span>
                      <span class="badge ${esc(cm.status)}">${esc(cm.status || "Logged")}</span>
                    </div>
                  `
                )
                .join("")}
            </div>
          `
          : `<div class="empty" style="padding:24px 0;">No communications logged for this client yet.</div>`
      }
    </div>

  `);

}


/* =========================================================
   REPORTS
   ========================================================= */

function unavailableFinancialModule(title, description) {
  return shell(`
    <div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(description)}</p></div></div>
    <div class="notice">This module is reserved for authenticated financial records. Apply the reviewed Financial CRM schema migration and security policies before enabling it.</div>
  `);
}

function aboutMe() {
  const created = profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "—";
  return shell(`
    <div class="page-head"><div><h1>About Me</h1><p>Your authenticated Money Mentor account.</p></div></div>
    <div class="card"><dl class="profile-details"><div><dt>Name</dt><dd>${esc(profile?.full_name || "—")}</dd></div><div><dt>Email</dt><dd>${esc(user?.email || "—")}</dd></div><div><dt>Role</dt><dd>${esc(profile?.role || "—")}</dd></div><div><dt>Account created</dt><dd>${esc(created)}</dd></div></dl>
    <p class="metric">Profile editing and administrator management will be available after the approved role/security migration.</p></div>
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

async function reports() {

  const c =
    await db();


  const [

    {
      data: investments,
      error: investmentError
    },

    {
      data: transactions,
      error: transactionError
    },

    {
      data: clients,
      error: clientError
    }

  ] =
    await Promise.all([


      c
        .from("investments")
        .select(
          "invested_value,current_value,status"
        ),


      c
        .from("transactions")
        .select(
          "amount,merchant_city,merchant_state,transaction_date"
        )
        .order(
          "transaction_date",
          {
            ascending: false
          }
        )
        .limit(500),


      c
        .from("clients")
        .select(
          "status"
        )

    ]);


  if (
    investmentError ||
    transactionError ||
    clientError
  ) {

    throw (
      investmentError ||
      transactionError ||
      clientError
    );

  }


  const investmentTotals =
    (investments || [])
      .reduce(

        (sum, x) => ({

          invested:
            sum.invested +
            Number(
              x.invested_value || 0
            ),

          current:
            sum.current +
            Number(
              x.current_value || 0
            )

        }),

        {
          invested: 0,
          current: 0
        }

      );


  const merchants =
    Object.values(

      (transactions || [])
        .reduce(

          (map, x) => {

            const name =
              x.merchant_city ||
              "Unknown";


            map[name] = {

              name,

              total:
                (
                  map[name]?.total ||
                  0
                ) +
                Math.abs(
                  Number(
                    x.amount || 0
                  )
                )

            };


            return map;

          },

          {}

        )

    )
      .sort(
        (a, b) =>
          b.total -
          a.total
      )
      .slice(
        0,
        6
      );


  const clientStatuses =
    Object.values(

      (clients || [])
        .reduce(

          (map, x) => {

            const status =
              x.status ||
              "Unspecified";


            map[status] = {

              status,

              count:
                (
                  map[status]?.count ||
                  0
                ) + 1

            };


            return map;

          },

          {}

        )

    );


  const gain =
    investmentTotals.current -
    investmentTotals.invested;


  return shell(`

    <div class="page-head">

      <div>

        <h1>
          Reports & insights
        </h1>

        <p>
          Live calculations from
          records you are allowed to view.
        </p>

      </div>


      <button
        class="button ghost"
        data-nav="dashboard"
      >
        Back to dashboard
      </button>

    </div>


    <div class="grid">


      <div class="card">

        <div class="metric">
          Total invested
        </div>

        <div
          class="number money-number"
        >
          ${money(
            investmentTotals.invested
          )}
        </div>

      </div>


      <div class="card">

        <div class="metric">
          Current value
        </div>

        <div
          class="number money-number"
        >
          ${money(
            investmentTotals.current
          )}
        </div>

      </div>


      <div class="card">

        <div class="metric">
          Gain / loss
        </div>

        <div
          class="
            number
            ${
              gain < 0
                ? "danger-text"
                : "success-text"
            }
          "
        >
          ${money(gain)}
        </div>

      </div>


      <div class="card">

        <div class="metric">
          Transactions analysed
        </div>

        <div class="number">
          ${(transactions || []).length}
        </div>

      </div>

    </div>


    <div class="grid two">


      <div class="card">

        <div class="card-title">

          <div>

            <h3>
              Top transaction cities
            </h3>

            <p class="metric">
              By absolute transaction value
            </p>

          </div>

        </div>


        ${chartRows(
          merchants,
          "total",
          "name",
          "No transaction data yet."
        )}

      </div>


      <div class="card">

        <div class="card-title">

          <div>

            <h3>
              Client distribution
            </h3>

            <p class="metric">
              By CRM status
            </p>

          </div>

        </div>


        ${chartRows(
          clientStatuses,
          "count",
          "status",
          "No clients recorded yet."
        )}

      </div>

    </div>

  `);

}


/* =========================================================
   FORM
   ========================================================= */

function form(
  m,
  record = {}
) {

  if (!m) {

    toast(
      "Invalid module"
    );

    return;
  }


  const isInvestment =
    m.table ===
    "investments";


  let fieldsHTML =
    "";


  /* =======================================================
     INVESTMENT
     ======================================================= */

  if (
    isInvestment
  ) {

    fieldsHTML = `

      <label>

        Product

        <input
          name="product"
          required
          value="${esc(
            record.product || ""
          )}"
          placeholder="e.g. Mutual Fund"
        >

      </label>


      <label>

        Provider

        <input
          name="provider"
          required
          value="${esc(
            record.provider || ""
          )}"
          placeholder="e.g. SBI Mutual Fund"
        >

      </label>


      <label>

        Scheme

        <input
          name="scheme"
          required
          value="${esc(
            record.scheme || ""
          )}"
          placeholder="e.g. SBI Bluechip Fund"
        >

      </label>


      <label>

        Investment Type

        <input
          name="investment_type"
          required
          value="${esc(
            record.investment_type || ""
          )}"
          placeholder="e.g. Mutual Fund"
        >

      </label>


      <label>

        Invested Value

        <input
          name="invested_value"
          type="number"
          min="0"
          step="0.01"
          required
          value="${
            record.invested_value ??
            ""
          }"
          placeholder="0"
        >

      </label>


      <label>

        Current Value

        <input
          name="current_value"
          type="number"
          min="0"
          step="0.01"
          required
          value="${
            record.current_value ??
            ""
          }"
          placeholder="0"
        >

      </label>


      <label>

        Status

        <select
          name="status"
          required
        >

          <option value="">
            Select status
          </option>


          <option
            value="Active"
            ${
              record.status ===
              "Active"
                ? "selected"
                : ""
            }
          >
            Active
          </option>


          <option
            value="Matured"
            ${
              record.status ===
              "Matured"
                ? "selected"
                : ""
            }
          >
            Matured
          </option>


          <option
            value="Closed"
            ${
              record.status ===
              "Closed"
                ? "selected"
                : ""
            }
          >
            Closed
          </option>

        </select>

      </label>

    `;


  }


  /* =======================================================
     OTHER MODULES
     ======================================================= */

  else {

    fieldsHTML =
      m.fields
        .map(
          (
            f,
            i
          ) => `

            <label>

              ${m.labels[i]}

              <input
                name="${f}"
                required
                value="${esc(
                  record[f] ??
                  ""
                )}"
                ${
                  f.includes(
                    "date"
                  )
                    ? 'type="date"'
                    : ""
                }
              >

            </label>

          `
        )
        .join("");

  }


  /* =======================================================
     CREATE MODAL
     ======================================================= */

  document
    .querySelectorAll(
      ".modal"
    )
    .forEach(
      modal =>
        modal.remove()
    );


  document.body.insertAdjacentHTML(
    "beforeend",
    `

      <div class="modal">

        <div>

          <h2>

            ${
              record.id
                ? "Edit"
                : "Add"
            }

            ${
              isInvestment
                ? "Investment"
                : m.title.slice(
                    0,
                    -1
                  )
            }

          </h2>


          <form
            id="record-form"
          >

            <div
              class="form-grid"
            >
              ${fieldsHTML}
            </div>


            <div
              class="modal-foot"
            >

              <button
                type="button"
                class="button ghost"
                data-close
              >
                Cancel
              </button>


              <button
                type="submit"
                class="button"
              >
                Save
              </button>

            </div>

          </form>

        </div>

      </div>

    `
  );


  /* =======================================================
     SAFELY GET MODAL
     ======================================================= */

  const modals =
    document.querySelectorAll(
      ".modal"
    );


  const modal =
    modals[
      modals.length - 1
    ];


  if (!modal) {

    toast(
      "Unable to open form"
    );

    return;
  }


  const closeBtn =
    modal.querySelector(
      "[data-close]"
    );


  const recordForm =
    modal.querySelector(
      "#record-form"
    );


  if (
    !closeBtn ||
    !recordForm
  ) {

    toast(
      "Unable to initialize form"
    );

    return;
  }


  closeBtn.onclick =
    () => {

      modal.remove();

    };


  /* =======================================================
     FORM SUBMIT
     ======================================================= */

  recordForm.onsubmit =
    async e => {

      e.preventDefault();


      const v =
        Object.fromEntries(
          new FormData(
            recordForm
          )
        );


      /* ===================================================
         NUMBERS
         =================================================== */

      if (
        "invested_value"
        in v
      ) {

        v.invested_value =
          Number(
            v.invested_value
          );

      }


      if (
        "current_value"
        in v
      ) {

        v.current_value =
          Number(
            v.current_value
          );

      }


      /* ===================================================
         CLIENT LINK & OWNERSHIP
         =================================================== */

      if (
        record.client_id &&
        [
          "investments",
          "tasks",
          "communications"
        ].includes(
          m.table
        )
      ) {

        v.client_id =
          record.client_id;

      }


      if (
        !record.id &&
        profile?.role !==
          "ADMIN"
      ) {

        if (
          [
            "clients",
            "leads",
            "investments"
          ].includes(
            m.table
          )
        ) {

          v.advisor_id =
            user.id;

        }


        if (
          m.table ===
          "tasks"
        ) {

          v.assigned_user_id =
            user.id;

        }


        if (
          m.table ===
          "communications"
        ) {

          v.user_id =
            user.id;

        }

      }


      /* ===================================================
         SAVE
         =================================================== */

      try {

        const c =
          await db();


        let result;


        if (
          record.id
        ) {

          result =
            await c
              .from(
                m.table
              )
              .update(v)
              .eq(
                "id",
                record.id
              )
              .select("id")
              .single();

        }

        else {

          result =
            await c
              .from(
                m.table
              )
              .insert(v)
              .select("id")
              .single();

        }


        if (
          result.error
        ) {

          throw result.error;

        }


        modal.remove();


        toast(
          record.id
            ? `${m.title.slice(0, -1)} updated`
            : `${m.title.slice(0, -1)} added`
        );

        if (m.table === "tasks" && result.data?.id) {
          calendarRequest("google-calendar-sync-task", { taskId: result.data.id })
            .catch(error => {
              // Saving the CRM task must not depend on an optional calendar connection.
              if (!String(error.message).includes("Connect Google Calendar")) toast("Task saved; Google Calendar sync needs attention.");
            });
        }


        await render();


      }

      catch (
        error
      ) {

        console.error(
          "Save error:",
          error
        );


        toast(
          error.message ||
          "Unable to save record"
        );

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

    let content =

      active ===
      "dashboard"

        ? await dashboard()


        : active === "client_portfolio" && selectedClientId

          ? await clientPortfolio(selectedClientId)


        : active === "communications"

          ? await communicationsCenter()

        : active === "insurance"

          ? unavailableFinancialModule("Insurance", "Manage verified insurance policies, renewals, premiums, and nominees.")

        : active === "income_tax"

          ? unavailableFinancialModule("Income Tax", "Manage verified ITR filings, tax documents, payments, and refunds.")


        : modules[active]

          ? await list(
              modules[active]
            )


          : active === "settings"

            ? settings()

          : active === "about_me"

            ? aboutMe()


          : active ===
            "reports"

            ? await reports()


            : shell(`

                <div
                  class="page-head"
                >

                  <div>

                    <h1>
                      ${active}
                    </h1>

                    <p>
                      This workspace
                      is ready for
                      the next module.
                    </p>

                  </div>

                </div>


                <div
                  class="card"
                >

                  Reports and
                  settings are
                  secured by roles
                  in Supabase.

                </div>

              `);


    if (!app) {
      return;
    }


    app.innerHTML =
      content;


    wire();


    if (
      active ===
      "dashboard"
    ) {

      ensureDashboardStyles();


      requestAnimationFrame(
        drawDashboardCharts
      );

    }

    else {

      destroyDashboardCharts();

    }


    const updated =
      document.querySelector(
        "#dashboard-updated"
      );


    if (
      updated &&
      window.__moneyMentorDashboardData
    ) {

      updated.textContent =
        `Updated ${
          window
            .__moneyMentorDashboardData
            .lastUpdated
        }`;

    }

  }


  catch (
    x
  ) {

    const app =
      document.querySelector(
        "#app"
      );


    if (app) {

      app.innerHTML =
        shell(`

          <div
            class="notice"
          >
            ${esc(
              x.message
            )}
          </div>

        `);

    }


    wire();


    destroyDashboardCharts();

  }

}


/* =========================================================
   WIRE EVENTS
   ========================================================= */

function wire() {


  /* =======================================================
     NAVIGATION
     ======================================================= */

  document
    .querySelectorAll(
      "[data-nav]"
    )
    .forEach(
      b => {

        b.onclick =
          () => {

            active =
              b.dataset.nav;


            q =
              "";

            selectedClientId = null;
            if (location.hash) history.pushState({}, "", location.pathname + location.search);


            render();

          };

      }
    );


  /* =======================================================
     SEARCH
     ======================================================= */

  const gs =
    document.querySelector(
      "#global-search"
    );


  if (gs) {

    gs.oninput =
      e => {

        q =
          e.target.value;


        clearTimeout(
          window.st
        );


        window.st =
          setTimeout(
            render,
            280
          );

      };

  }


  /* =======================================================
     LOGOUT
     ======================================================= */

  const logoutBtn =
    document.querySelector(
      "#logout"
    );


  if (logoutBtn) {

    logoutBtn.onclick =
      async () => {

        try {

          await (
            await db()
          )
            .auth
            .signOut();

          clearSessionPersistence();


          location.href =
            "login.html";

        }

        catch (
          error
        ) {

          console.error(
            "Logout error:",
            error
          );


          toast(
            error.message ||
            "Unable to sign out"
          );

        }

      };

  }


  /* =======================================================
     ADD
     ======================================================= */

  document
    .querySelectorAll(
      "[data-add]"
    )
    .forEach(
      b => {

        b.onclick =
          () => {

            const m =
              Object.values(
                modules
              )
                .find(
                  x =>
                    x.table ===
                    b.dataset.add
                );


            if (!m) {

              toast(
                "Module not found"
              );

              return;
            }


            const preset =
              b.dataset.clientId
                ? { client_id: b.dataset.clientId }
                : {};


            form(m, preset);

          };

      }
    );


  /* =======================================================
     OPEN CLIENT PORTFOLIO (ROW OR NAME CLICK)
     ======================================================= */

  document
    .querySelectorAll(
      "[data-open-client]"
    )
    .forEach(
      el => {

        el.onclick =
          e => {

            // Ignore clicks on Edit / Delete action buttons inside the row
            if (
              e.target.closest("[data-edit], [data-delete]")
            ) {
              return;
            }

            e.stopPropagation();
            openClientPortfolio(el.dataset.openClient);

          };

      }
    );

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
      toast("Alert snoozed for 24 hours"); render();
    };
  });

  document.querySelectorAll("[data-complete-task]").forEach(button => {
    button.onclick = async () => {
      const result = await (await db()).from("tasks").update({ status: "Completed" }).eq("id", button.dataset.completeTask);
      if (result.error) return toast(result.error.message);
      toast("Task marked complete"); render();
    };
  });

  document.querySelectorAll("[data-copy-alert]").forEach(button => {
    button.onclick = async () => {
      try { await navigator.clipboard.writeText(button.dataset.copyAlert); toast("Greeting copied"); }
      catch { toast("Unable to copy the greeting"); }
    };
  });


  /* =======================================================
     EDIT
     ======================================================= */

  document
    .querySelectorAll(
      "[data-edit]"
    )
    .forEach(
      b => {

        b.onclick =
          async () => {

            try {

              const m =
                Object.values(
                  modules
                )
                  .find(
                    x =>
                      x.table ===
                      b.dataset.table
                  );


              if (!m) {

                toast(
                  "Module not found"
                );

                return;
              }


              const result =
                await (
                  await db()
                )
                  .from(
                    m.table
                  )
                  .select("*")
                  .eq(
                    "id",
                    b.dataset.edit
                  )
                  .single();


              if (
                result.error
              ) {

                toast(
                  result.error.message
                );

                return;
              }


              form(
                m,
                result.data
              );

            }

            catch (
              error
            ) {

              console.error(
                "Edit error:",
                error
              );


              toast(
                error.message ||
                "Unable to edit record"
              );

            }

          };

      }
    );


  /* =======================================================
     DELETE
     ======================================================= */

  document
    .querySelectorAll(
      "[data-delete]"
    )
    .forEach(
      b => {

        b.onclick =
          async () => {

            if (
              !confirm(
                "Delete this record?"
              )
            ) {

              return;

            }


            try {

              const result =
                await (
                  await db()
                )
                  .from(
                    b.dataset.table
                  )
                  .delete()
                  .eq(
                    "id",
                    b.dataset.delete
                  );


              if (
                result.error
              ) {

                toast(
                  result.error.message
                );

                return;

              }


              toast(
                "Record deleted"
              );


              await render();

            }

            catch (
              error
            ) {

              console.error(
                "Delete error:",
                error
              );


              toast(
                error.message ||
                "Unable to delete record"
              );

            }

          };

      }
    );

}


/* =========================================================
   INITIALIZE
   ========================================================= */

requireUser()

  .then(
    async u => {

      user =
        u;


      const result =
        await (
          await db()
        )
          .from(
            "profiles"
          )
          .select(
            "id, full_name, role, created_at"
          )
          .eq(
            "id",
            u.id
          )
          .single();


      if (
        result.error
      ) {

        throw new Error(
          "Your account profile is missing. Ask an administrator to provision it."
        );

      }


      profile =
        result.data;

      (await db()).auth.onAuthStateChange((event) => {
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

    }
  )


  .catch(
    error => {

      console.error(
        "Initialization error:",
        error
      );

    }
  );
