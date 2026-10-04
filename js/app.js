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
    fields: ["product", "provider", "scheme", "invested_value", "current_value", "status"],
    labels: ["Product", "Provider", "Scheme", "Invested value", "Current value", "Status"]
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

let active = "dashboard", q = "", user, profile;

const esc = s => String(s ?? "").replace(/[&<>'"]/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "'": "&#39;",
  '"': "&quot;"
}[c]));

function shell(body) {
  const navItems = ["dashboard", ...Object.keys(modules), "reports", "settings"];
  return `<div class="shell">
    <aside class="sidebar">
      <a class="brand" href="dashboard.html"><b>MM</b> Money Mentor</a>
      <nav class="nav-list">
        ${navItems.map(x => `<button class="nav-btn ${active === x ? "active" : ""}" data-nav="${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join("")}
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
          <a href="./import-data.html" class="button ghost topbar-btn">
            <span>📥</span>
            <span>Import Data</span>
          </a>
          <button class="action" id="logout">Sign out</button>
        </div>
      </header>
      <main class="content">${body}</main>
    </section>
  </div>`;
}

function toast(t) {
  document.body.insertAdjacentHTML("beforeend", `<div class="toast">${esc(t)}</div>`);
  setTimeout(() => document.querySelector(".toast")?.remove(), 3000);
}

async function dashboard() {
  const c = await db();
  const tables = ["clients", "leads", "investments", "tasks"];
  const rows = await Promise.all(tables.map(t => c.from(t).select("id", { count: "exact", head: true })));
  return shell(`
    <div class="page-head">
      <div>
        <h1>Good to see you</h1>
        <p>Your live business overview.</p>
      </div>
    </div>
    <div class="grid">
      ${tables.map((t, i) => `<div class="card"><div class="metric">${t[0].toUpperCase() + t.slice(1)}</div><div class="number">${rows[i].count ?? 0}</div></div>`).join("")}
    </div>
    <div class="grid two">
      <div class="card">
        <h3>Live CRM data</h3>
        <p class="metric">Metrics are queried from Supabase with your assigned-record access rules.</p>
      </div>
      <div class="card">
        <h3>Financial notice</h3>
        <p class="metric">Portfolio values are records, not financial advice.</p>
      </div>
    </div>
  `);
}

async function list(m) {
  const c = await db();
  let r = c.from(m.table).select("*").order("created_at", { ascending: false }).limit(100);
  if (q) r = r.or(m.fields.map(f => `${f}.ilike.%${q}%`).join(","));
  const { data, error } = await r;
  if (error) throw error;
  return shell(`
    <div class="page-head">
      <div>
        <h1>${m.title}</h1>
        <p>Manage live ${m.title.toLowerCase()} records.</p>
      </div>
      <button class="button" data-add="${m.table}">Add ${m.title.slice(0, -1)}</button>
    </div>
    <div class="card table-card">
      <div class="table-tools">
        <span class="metric">${data.length} records</span>
      </div>
      ${data.length ? `
        <table>
          <thead>
            <tr>${m.labels.map(x => `<th>${x}</th>`).join("")}<th>Actions</th></tr>
          </thead>
          <tbody>
            ${data.map(x => `
              <tr>
                ${m.fields.map(f => `<td>${f === "status" ? `<span class="badge ${esc(x[f])}">${esc(x[f])}</span>` : esc(x[f])}</td>`).join("")}
                <td>
                  <button class="action" data-edit="${x.id}" data-table="${m.table}">Edit</button>
                  <button class="action" data-delete="${x.id}" data-table="${m.table}">Delete</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      ` : `<div class="empty">No records yet. Add the first one.</div>`}
    </div>
  `);
}

function form(m, record = {}) {
  document.body.insertAdjacentHTML("beforeend", `
    <div class="modal">
      <div>
        <h2>${record.id ? "Edit" : "Add"} ${m.title.slice(0, -1)}</h2>
        <form id="record-form">
          <div class="form-grid">
            ${m.fields.map((f, i) => `<label>${m.labels[i]}<input name="${f}" required value="${esc(record[f])}" ${f.includes("date") ? "type=date" : ""}></label>`).join("")}
          </div>
          <div class="modal-foot">
            <button type="button" class="button ghost" data-close>Cancel</button>
            <button class="button">Save</button>
          </div>
        </form>
      </div>
    </div>
  `);

  document.querySelector("[data-close]").onclick = () => document.querySelector(".modal").remove();
  document.querySelector("#record-form").onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    for (const f of ["invested_value", "current_value"]) if (f in v) v[f] = Number(v[f]);
    if (!record.id && profile?.role !== "ADMIN") {
      if (["clients", "leads", "investments"].includes(m.table)) v.advisor_id = user.id;
      if (m.table === "tasks") v.assigned_user_id = user.id;
      if (m.table === "communications") v.user_id = user.id;
    }
    try {
      const c = await db();
      const r = record.id ? await c.from(m.table).update(v).eq("id", record.id) : await c.from(m.table).insert(v);
      if (r.error) throw r.error;
      document.querySelector(".modal").remove();
      toast("Record saved");
      render();
    } catch (x) {
      toast(x.message);
    }
  };
}

async function render() {
  try {
    let content = active === "dashboard" 
      ? await dashboard() 
      : modules[active] 
        ? await list(modules[active]) 
        : shell(`
          <div class="page-head">
            <div>
              <h1>${active}</h1>
              <p>This workspace is ready for the next module.</p>
            </div>
          </div>
          <div class="card">Reports and settings are secured by roles in Supabase.</div>
        `);
    document.querySelector("#app").innerHTML = content;
    wire();
  } catch (x) {
    document.querySelector("#app").innerHTML = shell(`<div class="notice">${esc(x.message)}</div>`);
    wire();
  }
}

function wire() {
  document.querySelectorAll("[data-nav]").forEach(b => b.onclick = () => {
    active = b.dataset.nav;
    q = "";
    render();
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
      await (await db()).auth.signOut();
      location.href = "login.html";
    };
  }

  document.querySelectorAll("[data-add]").forEach(b => {
    form(Object.values(modules).find(x => x.table === b.dataset.add));
  });

  document.querySelectorAll("[data-edit]").forEach(b => {
    b.onclick = async () => {
      const m = Object.values(modules).find(x => x.table === b.dataset.table);
      const r = await (await db()).from(m.table).select("*").eq("id", b.dataset.edit).single();
      if (r.error) toast(r.error.message);
      else form(m, r.data);
    };
  });

  document.querySelectorAll("[data-delete]").forEach(b => {
    b.onclick = async () => {
      if (!confirm("Delete this record?")) return;
      const r = await (await db()).from(b.dataset.table).delete().eq("id", b.dataset.delete);
      if (r.error) toast(r.error.message);
      else {
        toast("Record deleted");
        render();
      }
    };
  });
}

requireUser().then(async u => {
  user = u;
  const result = await (await db()).from("profiles").select("id, role").eq("id", u.id).single();
  if (result.error) throw new Error("Your account profile is missing. Ask an administrator to provision it.");
  profile = result.data;
  render();
}).catch(() => {});
