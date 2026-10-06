import { db, requireUser } from "./supabase.js";

const modules = {
  clients: {
    title: "Clients",
    table: "clients",
    fields: ["full_name", "mobile", "email", "city", "risk_profile", "status"],
    labels: ["Name", "Mobile", "Email", "City", "Risk profile", "Status"]
  },

  leads: {
    title: "Leads",
    table: "leads",
    fields: ["full_name", "mobile", "email", "source", "product_interest", "status"],
    labels: ["Name", "Mobile", "Email", "Source", "Product interest", "Status"]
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
    fields: ["title", "description", "priority", "due_date", "status"],
    labels: ["Title", "Description", "Priority", "Due date", "Status"]
  },

  communications: {
    title: "Communications",
    table: "communications",
    fields: ["channel", "direction", "message", "status"],
    labels: ["Channel", "Direction", "Message", "Status"]
  }
};

let active = "dashboard";
let q = "";
let user;
let profile;

const esc = s =>
  String(s ?? "").replace(/[&<>'"]/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
  }[c]));

function shell(body) {
  const navItems = [
    "dashboard",
    ...Object.keys(modules),
    "reports",
    "settings"
  ];

  return `
    <div class="shell">

      <aside class="sidebar">

        <a class="brand" href="dashboard.html">
          <b>MM</b> Money Mentor
        </a>

        <nav class="nav-list">

          ${navItems
            .map(
              x => `
                <button
                  class="nav-btn ${active === x ? "active" : ""}"
                  data-nav="${x}"
                >
                  ${x[0].toUpperCase() + x.slice(1)}
                </button>
              `
            )
            .join("")}

          <a
            href="./import-data.html"
            class="nav-btn ${active === "import" ? "active" : ""}"
          >
            <span>📥</span>
            <span>Import Data</span>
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

            <a
              href="./import-data.html"
              class="button ghost topbar-btn"
            >
              <span>📥</span>
              <span>Import Data</span>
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

function toast(t) {
  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="toast">${esc(t)}</div>`
  );

  setTimeout(() => {
    document.querySelector(".toast")?.remove();
  }, 3000);
}

const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));

const dateKey = value =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
      })
    : "—";

const chartRows = (
  items,
  valueKey,
  labelKey,
  empty = "No data yet"
) => {
  if (!items.length) {
    return `
      <div class="empty chart-empty">
        ${empty}
      </div>
    `;
  }

  const max = Math.max(
    ...items.map(x => Number(x[valueKey] || 0)),
    1
  );

  return `
    <div class="bar-chart">

      ${items
        .map(
          x => `
            <div class="bar-row">

              <span>
                ${esc(x[labelKey])}
              </span>

              <div class="bar-track">
                <i
                  style="
                    width:${Math.max(
                      3,
                      Number(x[valueKey] || 0) /
                        max *
                        100
                    )}%
                  "
                ></i>
              </div>

              <b>
                ${Number(
                  x[valueKey] || 0
                ).toLocaleString("en-IN")}
              </b>

            </div>
          `
        )
        .join("")}

    </div>
  `;
};


/* =========================================================
   DASHBOARD
   ========================================================= */

async function dashboard() {
  const c = await db();

  const today = new Date()
    .toISOString()
    .slice(0, 10);

  const [
    clients,
    leads,
    investments,
    tasks,
    overdue,
    recentTransactions,
    leadRows
  ] = await Promise.all([
    c
      .from("clients")
      .select("id", {
        count: "exact",
        head: true
      }),

    c
      .from("leads")
      .select("id", {
        count: "exact",
        head: true
      }),

    c
      .from("investments")
      .select(
        "invested_value,current_value"
      ),

    c
      .from("tasks")
      .select("id", {
        count: "exact",
        head: true
      })
      .neq("status", "Completed"),

    c
      .from("tasks")
      .select("id", {
        count: "exact",
        head: true
      })
      .lt("due_date", today)
      .neq("status", "Completed"),

    c
      .from("transactions")
      .select(
        "transaction_date,amount,merchant_city"
      )
      .order("transaction_date", {
        ascending: false
      })
      .limit(6),

    c
      .from("leads")
      .select("status")
  ]);

  const failures = [
    clients,
    leads,
    investments,
    tasks,
    overdue,
    recentTransactions,
    leadRows
  ].find(x => x.error);

  if (failures) {
    throw failures.error;
  }

  const totals = (
    investments.data || []
  ).reduce(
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

  const byStatus = Object.values(
    (leadRows.data || []).reduce(
      (a, row) => {

        const key =
          row.status ||
          "Unspecified";

        a[key] = {
          status: key,
          count:
            (a[key]?.count || 0) + 1
        };

        return a;

      },
      {}
    )
  );

  return shell(`

    <div class="page-head">

      <div>

        <h1>
          Business overview
        </h1>

        <p>
          Live CRM data for
          ${esc(
            profile?.role || "your"
          )}
          workspace.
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

        <button
          class="button ghost"
          data-nav="reports"
        >
          View reports
        </button>

      </div>

    </div>


    <div class="grid">

      <div class="card">

        <div class="metric">
          Total clients
        </div>

        <div class="number">
          ${clients.count ?? 0}
        </div>

      </div>


      <div class="card">

        <div class="metric">
          Open leads
        </div>

        <div class="number">
          ${leads.count ?? 0}
        </div>

      </div>


      <div class="card">

        <div class="metric">
          Portfolio value
        </div>

        <div class="number money-number">
          ${money(totals.current)}
        </div>

        <small class="metric">
          Invested
          ${money(totals.invested)}
        </small>

      </div>


      <div class="card">

        <div class="metric">
          Open tasks
        </div>

        <div class="number">
          ${tasks.count ?? 0}
        </div>

        <small
          class="metric ${
            overdue.count
              ? "danger-text"
              : ""
          }"
        >
          ${overdue.count ?? 0}
          overdue
        </small>

      </div>

    </div>


    <div class="grid two">

      <div class="card">

        <div class="card-title">

          <div>

            <h3>
              Lead pipeline
            </h3>

            <p class="metric">
              Leads grouped by live status
            </p>

          </div>

          <button
            class="action"
            data-nav="leads"
          >
            Manage leads
          </button>

        </div>

        ${chartRows(
          byStatus,
          "count",
          "status",
          "No leads recorded yet."
        )}

      </div>


      <div class="card">

        <div class="card-title">

          <div>

            <h3>
              Recent transactions
            </h3>

            <p class="metric">
              Latest imported activity
            </p>

          </div>

          <button
            class="action"
            data-nav="reports"
          >
            Reports
          </button>

        </div>

        <div class="activity-list">

          ${
            (recentTransactions.data || [])
              .length

              ? recentTransactions.data
                  .map(
                    x => `
                      <div>

                        <span>

                          <b>
                            ${esc(
                              x.merchant_city ||
                              "Unknown merchant"
                            )}
                          </b>

                          <small>
                            ${dateKey(
                              x.transaction_date
                            )}
                          </small>

                        </span>

                        <strong>
                          ${money(x.amount)}
                        </strong>

                      </div>
                    `
                  )
                  .join("")

              : `
                  <div class="empty chart-empty">
                    No transactions imported yet.
                  </div>
                `
          }

        </div>

      </div>

    </div>

  `);
}


/* =========================================================
   LIST
   ========================================================= */

async function list(m) {
  const c = await db();

  let r = c
    .from(m.table)
    .select("*")
    .order("created_at", {
      ascending: false
    })
    .limit(100);

  if (q) {
    r = r.or(
      m.fields
        .map(
          f => `${f}.ilike.%${q}%`
        )
        .join(",")
    );
  }

  const {
    data,
    error
  } = await r;

  if (error) {
    throw error;
  }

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
        Add ${m.title.slice(0, -1)}
      </button>

    </div>


    <div class="card table-card">

      <div class="table-tools">

        <span class="metric">
          ${data.length} records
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

                      <tr>

                        ${m.fields
                          .map(
                            f => `
                              <td>

                                ${
                                  f === "status"

                                    ? `
                                      <span
                                        class="badge ${esc(
                                          x[f]
                                        )}"
                                      >
                                        ${esc(
                                          x[f]
                                        )}
                                      </span>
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
   REPORTS
   ========================================================= */

async function reports() {
  const c = await db();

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
  ] = await Promise.all([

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
      .order("transaction_date", {
        ascending: false
      })
      .limit(500),

    c
      .from("clients")
      .select("status")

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

  const investmentTotals = (
    investments || []
  ).reduce(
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

  const merchants = Object.values(
    (transactions || []).reduce(
      (map, x) => {

        const name =
          x.merchant_city ||
          "Unknown";

        map[name] = {
          name,
          total:
            (map[name]?.total || 0) +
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
        b.total - a.total
    )
    .slice(0, 6);

  const clientStatuses =
    Object.values(
      (clients || []).reduce(
        (map, x) => {

          const status =
            x.status ||
            "Unspecified";

          map[status] = {
            status,
            count:
              (map[status]?.count || 0) +
              1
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

        <div class="number money-number">
          ${money(
            investmentTotals.invested
          )}
        </div>

      </div>


      <div class="card">

        <div class="metric">
          Current value
        </div>

        <div class="number money-number">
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
          class="number ${
            gain < 0
              ? "danger-text"
              : "success-text"
          }"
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

function form(m, record = {}) {

  if (!m) {
    toast("Invalid module");
    return;
  }

  const table = m.table;

  const isInvestment =
    table === "investments";

  const isClient =
    table === "clients";

  const isLead =
    table === "leads";

  const isTask =
    table === "tasks";

  let fieldsHTML = "";


  /* =======================================================
     CLIENT
     ======================================================= */

  if (isClient) {

    fieldsHTML = `

      <label>

        Full Name

        <input
          name="full_name"
          type="text"
          required
          value="${esc(
            record.full_name ?? ""
          )}"
          placeholder="e.g. Rahul Sharma"
          autocomplete="name"
        >

      </label>


      <label>

        Mobile

        <input
          name="mobile"
          type="tel"
          required
          value="${esc(
            record.mobile ?? ""
          )}"
          placeholder="e.g. 9876543210"
          inputmode="numeric"
          autocomplete="tel"
        >

      </label>


      <label>

        Email

        <input
          name="email"
          type="email"
          required
          value="${esc(
            record.email ?? ""
          )}"
          placeholder="e.g. rahul@example.com"
          autocomplete="email"
        >

      </label>


      <label>

        City

        <input
          name="city"
          type="text"
          required
          value="${esc(
            record.city ?? ""
          )}"
          placeholder="e.g. Mumbai"
          autocomplete="address-level2"
        >

      </label>


      <label>

        Risk Profile

        <input
          name="risk_profile"
          type="text"
          required
          value="${esc(
            record.risk_profile ?? ""
          )}"
          placeholder="e.g. Low / Moderate / Medium / High"
          list="risk-profile-options"
        >

        <datalist
          id="risk-profile-options"
        >
          <option value="Low"></option>
          <option value="Moderate"></option>
          <option value="Medium"></option>
          <option value="High"></option>
        </datalist>

      </label>


      <label>

        Status

        <input
          name="status"
          type="text"
          required
          value="${esc(
            record.status ?? ""
          )}"
          placeholder="e.g. Active"
          list="client-status-options"
        >

        <datalist
          id="client-status-options"
        >
          <option value="Active"></option>
          <option value="Inactive"></option>
          <option value="Prospect"></option>
        </datalist>

      </label>

    `;


  /* =======================================================
     LEAD
     ======================================================= */

  } else if (isLead) {

    fieldsHTML = `

      <label>

        Full Name

        <input
          name="full_name"
          type="text"
          required
          value="${esc(
            record.full_name ?? ""
          )}"
          placeholder="e.g. Priya Patel"
          autocomplete="name"
        >

      </label>


      <label>

        Mobile

        <input
          name="mobile"
          type="tel"
          required
          value="${esc(
            record.mobile ?? ""
          )}"
          placeholder="e.g. 9876543210"
          inputmode="numeric"
          autocomplete="tel"
        >

      </label>


      <label>

        Email

        <input
          name="email"
          type="email"
          required
          value="${esc(
            record.email ?? ""
          )}"
          placeholder="e.g. priya@example.com"
          autocomplete="email"
        >

      </label>


      <label>

        Source

        <input
          name="source"
          type="text"
          required
          value="${esc(
            record.source ?? ""
          )}"
          placeholder="e.g. Instagram, Referral, Website"
          list="lead-source-options"
        >

        <datalist
          id="lead-source-options"
        >
          <option value="Website"></option>
          <option value="Instagram"></option>
          <option value="Facebook"></option>
          <option value="Referral"></option>
          <option value="WhatsApp"></option>
          <option value="Walk-in"></option>
        </datalist>

      </label>


      <label>

        Product Interest

        <input
          name="product_interest"
          type="text"
          required
          value="${esc(
            record.product_interest ?? ""
          )}"
          placeholder="e.g. Mutual Fund, SIP, Insurance"
        >

      </label>


      <label>

        Status

        <input
          name="status"
          type="text"
          required
          value="${esc(
            record.status ?? ""
          )}"
          placeholder="e.g. New"
          list="lead-status-options"
        >

        <datalist
          id="lead-status-options"
        >
          <option value="New"></option>
          <option value="Contacted"></option>
          <option value="Qualified"></option>
          <option value="Converted"></option>
          <option value="Lost"></option>
        </datalist>

      </label>

    `;


  /* =======================================================
     INVESTMENT
     ======================================================= */

  } else if (isInvestment) {

    fieldsHTML = `

      <label>

        Product

        <input
          name="product"
          type="text"
          required
          value="${esc(
            record.product ?? ""
          )}"
          placeholder="e.g. Mutual Fund"
        >

      </label>


      <label>

        Provider

        <input
          name="provider"
          type="text"
          required
          value="${esc(
            record.provider ?? ""
          )}"
          placeholder="e.g. SBI Mutual Fund"
        >

      </label>


      <label>

        Scheme

        <input
          name="scheme"
          type="text"
          required
          value="${esc(
            record.scheme ?? ""
          )}"
          placeholder="e.g. SBI Bluechip Fund"
        >

      </label>


      <label>

        Investment Type

        <input
          name="investment_type"
          type="text"
          required
          value="${esc(
            record.investment_type ?? ""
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
            record.invested_value ?? ""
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
            record.current_value ?? ""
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
              record.status === "Active"
                ? "selected"
                : ""
            }
          >
            Active
          </option>

          <option
            value="Matured"
            ${
              record.status === "Matured"
                ? "selected"
                : ""
            }
          >
            Matured
          </option>

          <option
            value="Closed"
            ${
              record.status === "Closed"
                ? "selected"
                : ""
            }
          >
            Closed
          </option>

        </select>

      </label>

    `;


  /* =======================================================
     TASK
     ======================================================= */

  } else if (isTask) {

    fieldsHTML = `

      <label>

        Title

        <input
          name="title"
          type="text"
          required
          value="${esc(
            record.title ?? ""
          )}"
          placeholder="e.g. Call client about SIP"
        >

      </label>


      <label>

        Description

        <textarea
          name="description"
          required
          rows="4"
          placeholder="Add task details"
        >${esc(
          record.description ?? ""
        )}</textarea>

      </label>


      <label>

        Priority

        <input
          name="priority"
          type="text"
          required
          value="${esc(
            record.priority ?? ""
          )}"
          placeholder="e.g. High"
          list="task-priority-options"
        >

        <datalist
          id="task-priority-options"
        >
          <option value="Low"></option>
          <option value="Medium"></option>
          <option value="High"></option>
        </datalist>

      </label>


      <label>

        Due Date

        <input
          name="due_date"
          type="date"
          required
          value="${esc(
            record.due_date ?? ""
          )}"
        >

      </label>


      <label>

        Status

        <input
          name="status"
          type="text"
          required
          value="${esc(
            record.status ?? ""
          )}"
          placeholder="e.g. Pending"
          list="task-status-options"
        >

        <datalist
          id="task-status-options"
        >
          <option value="Pending"></option>
          <option value="In Progress"></option>
          <option value="Completed"></option>
        </datalist>

      </label>

    `;


  /* =======================================================
     COMMUNICATIONS / OTHER MODULES
     ======================================================= */

  } else {

    fieldsHTML =
      m.fields
        .map(
          (f, i) => `

            <label>

              ${m.labels[i]}

              <input
                name="${f}"
                type="${
                  f.includes("date")
                    ? "date"
                    : "text"
                }"
                required
                value="${esc(
                  record[f] ?? ""
                )}"
              >

            </label>

          `
        )
        .join("");

  }


  /* =======================================================
     REMOVE ANY EXISTING MODAL
     ======================================================= */

  document
    .querySelectorAll(".modal")
    .forEach(
      existingModal =>
        existingModal.remove()
    );


  /* =======================================================
     FORM TITLE
     ======================================================= */

  const formTitle =
    isInvestment
      ? "Investment"
      : isClient
        ? "Client"
        : isLead
          ? "Lead"
          : isTask
            ? "Task"
            : m.title.slice(0, -1);


  /* =======================================================
     CREATE MODAL
     ======================================================= */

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

            ${formTitle}

          </h2>


          <form id="record-form">

            <div class="form-grid">

              ${fieldsHTML}

            </div>


            <div class="modal-foot">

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
                ${
                  record.id
                    ? "Update"
                    : "Save"
                }
              </button>

            </div>

          </form>

        </div>

      </div>

    `
  );


  /* =======================================================
     SAFELY GET CREATED MODAL
     ======================================================= */

  const modals =
    document.querySelectorAll(
      ".modal"
    );

  const modal =
    modals[modals.length - 1];


  if (!modal) {

    console.error(
      "Modal could not be created."
    );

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

    console.error(
      "Modal controls missing",
      {
        closeBtn,
        recordForm
      }
    );

    toast(
      "Unable to initialize form"
    );

    return;
  }


  /* =======================================================
     CLOSE
     ======================================================= */

  closeBtn.onclick = () => {
    modal.remove();
  };


  /* =======================================================
     SUBMIT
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


      /* =====================================================
         NUMERIC FIELDS
         ===================================================== */

      if (
        "invested_value" in v
      ) {

        v.invested_value =
          Number(
            v.invested_value
          );

      }


      if (
        "current_value" in v
      ) {

        v.current_value =
          Number(
            v.current_value
          );

      }


      /* =====================================================
         USER OWNERSHIP
         ===================================================== */

      if (
        !record.id &&
        profile?.role !== "ADMIN"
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
          m.table === "tasks"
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


      /* =====================================================
         SAVE
         ===================================================== */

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
              );

        } else {

          result =
            await c
              .from(
                m.table
              )
              .insert(v);

        }


        if (
          result.error
        ) {

          throw result.error;

        }


        /* ===================================================
           SUCCESS
           =================================================== */

        modal.remove();


        toast(
          record.id
            ? `${formTitle} updated successfully`
            : `${formTitle} added successfully`
        );


        await render();


      } catch (error) {

        console.error(
          `${formTitle} save error:`,
          error
        );


        toast(
          error.message ||
          `Unable to save ${formTitle.toLowerCase()}`
        );

      }

    };

}


/* =========================================================
   RENDER
   ========================================================= */

async function render() {

  try {

    let content =
      active === "dashboard"

        ? await dashboard()

        : modules[active]

          ? await list(
              modules[active]
            )

          : active === "reports"

            ? await reports()

            : shell(`

                <div class="page-head">

                  <div>

                    <h1>
                      ${active}
                    </h1>

                    <p>
                      This workspace is ready
                      for the next module.
                    </p>

                  </div>

                </div>

                <div class="card">

                  Reports and settings are
                  secured by roles in Supabase.

                </div>

              `);


    const app =
      document.querySelector(
        "#app"
      );


    if (!app) {

      console.error(
        "#app element not found"
      );

      return;
    }


    app.innerHTML =
      content;


    wire();


  } catch (x) {

    const app =
      document.querySelector(
        "#app"
      );


    if (app) {

      app.innerHTML =
        shell(`
          <div class="notice">
            ${esc(x.message)}
          </div>
        `);

    }


    wire();

  }

}


/* =========================================================
   EVENT WIRING
   ========================================================= */

function wire() {


  /* =======================================================
     NAVIGATION
     ======================================================= */

  document
    .querySelectorAll(
      "[data-nav]"
    )
    .forEach(button => {

      button.onclick =
        () => {

          active =
            button.dataset.nav;

          q = "";

          render();

        };

    });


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

          location.href =
            "login.html";

        } catch (error) {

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
    .forEach(button => {

      button.onclick =
        () => {

          const m =
            Object.values(
              modules
            ).find(
              item =>
                item.table ===
                button.dataset.add
            );


          if (!m) {

            toast(
              "Module not found"
            );

            return;
          }


          form(m);

        };

    });


  /* =======================================================
     EDIT
     ======================================================= */

  document
    .querySelectorAll(
      "[data-edit]"
    )
    .forEach(button => {

      button.onclick =
        async () => {

          try {

            const m =
              Object.values(
                modules
              ).find(
                item =>
                  item.table ===
                  button.dataset.table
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
                  button.dataset.edit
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


          } catch (error) {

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

    });


  /* =======================================================
     DELETE
     ======================================================= */

  document
    .querySelectorAll(
      "[data-delete]"
    )
    .forEach(button => {

      button.onclick =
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
                  button.dataset.table
                )
                .delete()
                .eq(
                  "id",
                  button.dataset.delete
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


          } catch (error) {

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

    });

}


/* =========================================================
   AUTHENTICATION / INITIAL LOAD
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
            "id, role"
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


      render();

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