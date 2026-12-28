import { requireUser } from "./supabase.js";

const MAX_FILES = 10, MAX_BYTES = 20 * 1024 * 1024;
const COMPANY_OPTIONS = ["NJ Trading", "Star Health Insurance", "Fund India"];
const fields = [
  ["client_name", "Client Name"], ["company", "Company"], ["client_ucc", "Client UCC"], ["folio_no", "Folio No"], ["folio_status", "Folio Status"], ["amc", "AMC"], ["scheme", "Scheme"], ["option", "Option"], ["balance_units", "Balance Units"], ["current_value", "Current Value"], ["equity", "Equity"], ["debt", "Debt"], ["hybrid", "Hybrid"], ["total", "Total"], ["joined_date", "Joined Date"], ["pan", "PAN"], ["dob", "DOB"], ["address", "Address"], ["city", "City"], ["pin_code", "Pin code"], ["mobile_no", "Mobile No"], ["email", "Email"], ["phone_res", "Phone_Res"], ["occupation", "Occupation"], ["mode_of_holding", "Mode of Holding"], ["guardian_dob", "Guardian DOB"], ["bank_acc_no", "Bank Acc No"], ["bank_name", "Bank Name"], ["bank_branch", "Bank Branch"], ["bank_address", "Bank Address"], ["account_type", "Account type"], ["ifsc_code", "IFSC Code"], ["first_nominee", "1st Nominee"], ["relation", "Relation with Investor"], ["nominee_percent", "1st Nominee %"], ["bo_id", "BO_ID"]
];

const state = { sources: [], active: null, mapping: {}, company: COMPANY_OPTIONS[0] };
const $ = value => document.querySelector(value);
const normal = value => String(value || "").toLowerCase().trim().replace(/[_.-]+/g, " ").replace(/\s+/g, " ");
const esc = value => String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
const ext = file => file.name.split(".").pop().toLowerCase();
const aliases = Object.fromEntries(fields.map(([key, label]) => [key, [label, label.replace("_", " ")].map(normal)]));

function step(number) {
  document.querySelectorAll("[data-step]").forEach(item => item.classList.toggle("active", +item.dataset.step <= number));
}

function value(row, key) {
  // Return the selected static company value instead of reading from a mapped column
  if (key === "company") return state.company;
  return state.mapping[key] ? String(row[state.mapping[key]] || "").trim() : "";
}

function mapHeaders(headers) {
  // Skip auto-mapping for "company" since it uses a fixed dropdown
  return Object.fromEntries(
    fields
      .filter(([key]) => key !== "company")
      .map(([key]) => [key, headers.find(header => aliases[key].includes(normal(header)))])
      .filter(([, header]) => header)
  );
}

function sheet(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error(`Could not read ${file.name}.`));
    reader.onload = () => {
      try {
        const book = XLSX.read(reader.result, { type: "array", cellDates: true });
        resolve(book.SheetNames.map(name => {
          const rows = XLSX.utils.sheet_to_json(book.Sheets[name], { defval: "", raw: false });
          return { id: crypto.randomUUID(), name: `${file.name} — ${name}`, rows, headers: rows[0] ? Object.keys(rows[0]) : [] };
        }));
      } catch {
        reject(Error(`${file.name} is not a readable spreadsheet.`));
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

async function files(input) {
  const selected = [...input], errors = [];
  if (selected.length + state.sources.length > MAX_FILES) errors.push(`Maximum ${MAX_FILES} files per batch.`);
  const allowed = selected.filter(file => {
    if (!["csv", "xls", "xlsx", "pdf"].includes(ext(file))) { errors.push(`${file.name}: unsupported file type.`); return false; }
    if (file.size > MAX_BYTES) { errors.push(`${file.name}: exceeds 20 MB.`); return false; }
    return ext(file) !== "pdf";
  });
  const pdfs = selected.filter(file => ext(file) === "pdf");
  if (pdfs.length) errors.push(`PDF extraction/OCR is pending secure server configuration; no PDF content was imported.`);
  try {
    state.sources.push(...(await Promise.all(allowed.map(sheet))).flat());
  } catch (error) {
    errors.push(error.message);
  }
  $("#upload-message").textContent = errors.join(" ") || `${state.sources.length} worksheet(s) extracted.`;
  $("#file-list").innerHTML = state.sources.map(source => `<div><b>${esc(source.name)}</b> · ${source.rows.length} rows</div>`).join("");
  if (state.sources.length && !state.active) select(state.sources[0].id);
}

function select(id) {
  state.active = state.sources.find(source => source.id === id);
  state.mapping = mapHeaders(state.active.headers);
  step(3);
  $("#mapping-panel").hidden = false;
  renderMap();
}

function renderMap() {
  $("#source-list").innerHTML = state.sources.map(source => `<button class="action" data-source="${source.id}">${esc(source.name)} (${source.rows.length})</button>`).join(" ");
  document.querySelectorAll("[data-source]").forEach(button => button.onclick = () => select(button.dataset.source));

  const mappableCount = fields.filter(([key]) => key !== "company").length;
  const mappedCount = Object.values(state.mapping).filter(Boolean).length;
  $("#mapping-summary").textContent = `${mappedCount} of ${mappableCount} financial fields recognized automatically.`;

  $("#mapping-grid").innerHTML = fields.map(([key, label]) => {
    if (key === "company") {
      return `<label>${label}<select data-company="true">${COMPANY_OPTIONS.map(opt => `<option value="${esc(opt)}" ${state.company === opt ? "selected" : ""}>${esc(opt)}</option>`).join("")}</select></label>`;
    }
    return `<label>${label}<select data-map="${key}"><option value="">Not mapped</option>${state.active.headers.map(header => `<option ${state.mapping[key] === header ? "selected" : ""}>${esc(header)}</option>`).join("")}</select></label>`;
  }).join("");

  const companySelect = document.querySelector("[data-company]");
  if (companySelect) {
    companySelect.onchange = () => {
      state.company = companySelect.value;
    };
  }

  document.querySelectorAll("[data-map]").forEach(selectEl => selectEl.onchange = () => {
    state.mapping[selectEl.dataset.map] = selectEl.value;
    renderMap();
  });
}

function validate(row) {
  const issues = [], pan = value(row, "pan"), email = value(row, "email"), mobile = value(row, "mobile_no").replace(/\D/g, ""), ifsc = value(row, "ifsc_code");
  if (!value(row, "client_name") && !value(row, "client_ucc") && !pan) issues.push("Missing client identifier");
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(pan)) issues.push("Invalid PAN");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) issues.push("Invalid email");
  if (mobile && !/^\d{10}$/.test(mobile)) issues.push("Invalid mobile");
  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(ifsc)) issues.push("Invalid IFSC");
  ["joined_date", "dob", "guardian_dob"].forEach(key => {
    const item = value(row, key);
    if (item && Number.isNaN(Date.parse(item))) issues.push(`Invalid ${key}`);
  });
  ["balance_units", "current_value", "equity", "debt", "hybrid", "total", "nominee_percent"].forEach(key => {
    const item = value(row, key);
    if (item && !Number.isFinite(Number(item.replace(/[,₹]/g, "")))) issues.push(`Invalid ${key}`);
  });
  return issues;
}

function review() {
  const records = state.active.rows.map((row, index) => ({ row, line: index + 2, issues: validate(row) }));
  const valid = records.filter(record => !record.issues.length).length;
  step(5);
  $("#review-panel").hidden = false;
  $("#review-summary").innerHTML = [["Extracted", records.length], ["Valid", valid], ["Invalid", records.length - valid], ["Manual review", records.length - valid]].map(([label, count]) => `<div class="stat-card"><strong>${count}</strong><span>${label}</span></div>`).join("");
  $("#validation-issues").innerHTML = records.filter(record => record.issues.length).slice(0, 20).map(record => `<p class="notice">Row ${record.line}: ${esc(record.issues.join(", "))}</p>`).join("") || "<p class=\"notice\">No field-level validation errors found. Secure duplicate matching occurs during the server-side import phase.</p>";
  const cols = ["client_name", "company", "client_ucc", "pan", "folio_no", "amc", "scheme", "current_value"];
  $("#preview-head").innerHTML = `<tr>${cols.map(key => `<th>${fields.find(field => field[0] === key)[1]}</th>`).join("")}<th>Result</th></tr>`;
  $("#preview-body").innerHTML = records.slice(0, 50).map(record => `<tr>${cols.map(key => `<td>${esc(value(record.row, key))}</td>`).join("")}<td>${record.issues.length ? "Needs review" : "Ready"}</td></tr>`).join("");
  $("#import-readiness").textContent = "Import is disabled until the reviewed schema migration and server-side transaction endpoint are deployed. No source data has been uploaded or written.";
}

$("#file-input").onchange = event => files(event.target.files);
$("#validate-button").onclick = review;
requireUser().then(() => step(1)).catch(() => {});