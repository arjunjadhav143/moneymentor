import { db, requireUser } from "./supabase.js";

const MAX_FILES = 10, MAX_BYTES = 20 * 1024 * 1024;
const COMPANY_OPTIONS = ["NJ Trading", "Star Health Insurance", "Fund India"];
const SENTINEL_NULLS = new Set(["", "-", "--", "---", "n/a", "na", "null", "none", "nil"]);
const COMMIT_ENDPOINT = "/.netlify/functions/financial-import-commit";

const fields = [
  ["client_name", "Client Name"], ["company", "Company"], ["client_ucc", "Client UCC"], ["folio_no", "Folio No"], ["folio_status", "Folio Status"], ["amc", "AMC"], ["scheme", "Scheme"], ["option", "Option"], ["balance_units", "Balance Units"], ["current_value", "Current Value"], ["equity", "Equity"], ["debt", "Debt"], ["hybrid", "Hybrid"], ["total", "Total"], ["joined_date", "Joined Date"], ["pan", "PAN"], ["dob", "DOB"], ["address", "Address"], ["city", "City"], ["pin_code", "Pin code"], ["mobile_no", "Mobile No"], ["email", "Email"], ["phone_res", "Phone_Res"], ["occupation", "Occupation"], ["mode_of_holding", "Mode of Holding"], ["guardian_dob", "Guardian DOB"], ["bank_acc_no", "Bank Acc No"], ["bank_name", "Bank Name"], ["bank_branch", "Bank Branch"], ["bank_address", "Bank Address"], ["account_type", "Account type"], ["ifsc_code", "IFSC Code"], ["first_nominee", "1st Nominee"], ["relation", "Relation with Investor"], ["nominee_percent", "1st Nominee %"], ["bo_id", "BO_ID"]
];

const EXTRA_ALIASES = {
  client_name: ["Investor Name", "Investor"],
  pan: ["First Holder PAN"],
  dob: ["First holder DOB"],
  bank_acc_no: ["Bank Ac No.", "Bank Ac No"],
  bank_address: ["Bank Adrress"], // handles literal typo in RTA/NJ export
  first_nominee: ["1st Nominee Name"]
};

const state = { sources: [], active: null, mapping: {}, company: COMPANY_OPTIONS[0], lastRecords: [], isImporting: false };
const $ = value => document.querySelector(value);
const normal = value => String(value || "").toLowerCase().trim().replace(/[_.-]+/g, " ").replace(/\s+/g, " ");
const esc = value => String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
const ext = file => file.name.split(".").pop().toLowerCase();
const aliases = Object.fromEntries(
  fields.map(([key, label]) => [
    key,
    [label, label.replace("_", " "), ...(EXTRA_ALIASES[key] || [])].map(normal)
  ])
);

function getImportButton() {
  return (
    $("#import-button") ||
    $("#commit-button") ||
    [...document.querySelectorAll("#review-panel button, button")].find(btn =>
      /import reviewed records/i.test(btn.textContent || "")
    ) ||
    null
  );
}

function setImportButtonState(enabled, label) {
  const btn = getImportButton();
  if (!btn) return;
  btn.disabled = !enabled;
  btn.removeAttribute("aria-disabled");
  if (!enabled) btn.setAttribute("aria-disabled", "true");
  if (label) btn.textContent = label;
}

async function getAccessToken() {
  const client = await db();
  const { data } = await client.auth.getSession();
  return data?.session?.access_token || null;
}

function cleanValue(raw) {
  if (raw === null || raw === undefined) return "";
  const s = String(raw).replace(/\s+/g, " ").trim();
  return SENTINEL_NULLS.has(s.toLowerCase()) ? "" : s;
}

function normalizeFolioBase(folioNo) {
  const s = cleanValue(folioNo);
  return s ? s.split("/")[0].trim().toUpperCase() : "";
}

function parseFlexibleDate(raw) {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return { value: raw.toISOString().slice(0, 10), valid: true };
  }
  const s = cleanValue(raw);
  if (!s) return { value: "", valid: true };

  // ISO YYYY-MM-DD (used by Guardian DOB in RTA export)
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    const dt = new Date(`${iso}T00:00:00Z`);
    const valid = dt.getUTCFullYear() === +m[1] && dt.getUTCMonth() + 1 === +m[2] && dt.getUTCDate() === +m[3];
    return { value: valid ? iso : "", valid };
  }

  // DD-MM-YYYY or DD/MM/YYYY (used by First holder DOB & NJ reports)
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    const dt = new Date(`${iso}T00:00:00Z`);
    const valid = dt.getUTCFullYear() === +m[3] && dt.getUTCMonth() + 1 === +m[2] && dt.getUTCDate() === +m[1];
    return { value: valid ? iso : "", valid };
  }

  const fallback = Date.parse(s);
  if (!Number.isNaN(fallback)) {
    return { value: new Date(fallback).toISOString().slice(0, 10), valid: true };
  }

  return { value: "", valid: false };
}

function parseIndianMobile(raw) {
  const s = cleanValue(raw);
  if (!s) return { value: "", valid: true };
  let digits = s.replace(/\.0+$/, "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  const valid = /^[6-9]\d{9}$/.test(digits);
  return { value: valid ? digits : s, valid };
}

function parseNumeric(raw, { isPercent = false } = {}) {
  const s = cleanValue(raw);
  if (!s) return { value: "", valid: true };
  const cleaned = s.replace(/[,₹%\s]/g, "");
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return { value: "", valid: false };
  if (isPercent) {
    if (n > 100) return { value: "", valid: false };
    return { value: n === 0 ? "" : String(Number(n.toFixed(2))), valid: true };
  }
  return { value: String(n), valid: true };
}

function step(number) {
  document.querySelectorAll("[data-step]").forEach(item => item.classList.toggle("active", +item.dataset.step <= number));
}

function value(row, key) {
  if (key === "company") return state.company;
  return state.mapping[key] ? cleanValue(row[state.mapping[key]]) : "";
}

function mapHeaders(headers) {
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
  const issues = [];
  const pan = value(row, "pan").toUpperCase();
  const email = value(row, "email");
  const mobileRes = parseIndianMobile(state.mapping.mobile_no ? row[state.mapping.mobile_no] : "");
  const ifsc = value(row, "ifsc_code").toUpperCase();

  if (!value(row, "client_name") && !value(row, "client_ucc") && !pan) issues.push("Missing client identifier");
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) issues.push("Invalid PAN");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) issues.push("Invalid email");
  if (!mobileRes.valid) issues.push("Invalid mobile");
  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) issues.push("Invalid IFSC");

  ["joined_date", "dob", "guardian_dob"].forEach(key => {
    const raw = state.mapping[key] ? row[state.mapping[key]] : "";
    if (!parseFlexibleDate(raw).valid) issues.push(`Invalid ${key}`);
  });

  ["balance_units", "current_value", "equity", "debt", "hybrid", "total"].forEach(key => {
    const raw = state.mapping[key] ? row[state.mapping[key]] : "";
    if (!parseNumeric(raw).valid) issues.push(`Invalid ${key}`);
  });

  const nomRaw = state.mapping.nominee_percent ? row[state.mapping.nominee_percent] : "";
  if (!parseNumeric(nomRaw, { isPercent: true }).valid) issues.push("Invalid nominee_percent");

  return issues;
}

function identifier(row, key) {
  const raw = value(row, key);
  if (!raw) return "";
  return key === "pan" ? raw.toUpperCase().replace(/\s/g, "") : raw.toUpperCase().replace(/\s+/g, "");
}

/**
 * Separates client identity from investment positions:
 *  - Same PAN/UCC across multiple AMCs, folios, or schemes is ALLOWED (grouped into 1 Client ID).
 *  - Blocks only REAL conflicts:
 *      1) Exact duplicate investment position in the same batch: (clientKey, AMC, folio_base, scheme, option)
 *      2) Conflicting UCC <-> PAN mapping inside the same batch
 *  - Same PAN with slightly different investor name spelling is surfaced as a non-blocking warning.
 */
function detectBatchMatches(records) {
  const uccToPans = new Map();
  const panToUccs = new Map();
  const panToNames = new Map();
  const positionCounts = new Map();

  records.forEach(record => {
    const pan = identifier(record.row, "pan");
    const ucc = identifier(record.row, "client_ucc");
    const nameNorm = value(record.row, "client_name").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
    const amc = value(record.row, "amc").toUpperCase().replace(/\s+/g, " ").trim();
    const folio = normalizeFolioBase(value(record.row, "folio_no"));
    const scheme = value(record.row, "scheme").toUpperCase().replace(/\s+/g, " ").trim();
    const option = value(record.row, "option").toUpperCase().trim();

    if (ucc && pan) {
      if (!uccToPans.has(ucc)) uccToPans.set(ucc, new Set());
      uccToPans.get(ucc).add(pan);
      if (!panToUccs.has(pan)) panToUccs.set(pan, new Set());
      panToUccs.get(pan).add(ucc);
    }
    if (pan && nameNorm) {
      if (!panToNames.has(pan)) panToNames.set(pan, new Set());
      panToNames.get(pan).add(nameNorm);
    }

    const clientKey = pan || ucc || nameNorm;
    if (clientKey && (folio || scheme)) {
      const posKey = `${clientKey}|${amc}|${folio}|${scheme}|${option}`;
      positionCounts.set(posKey, (positionCounts.get(posKey) || 0) + 1);
    }
  });

  records.forEach(record => {
    const issues = [];
    const warnings = [];
    const pan = identifier(record.row, "pan");
    const ucc = identifier(record.row, "client_ucc");
    const nameNorm = value(record.row, "client_name").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
    const amc = value(record.row, "amc").toUpperCase().replace(/\s+/g, " ").trim();
    const folio = normalizeFolioBase(value(record.row, "folio_no"));
    const scheme = value(record.row, "scheme").toUpperCase().replace(/\s+/g, " ").trim();
    const option = value(record.row, "option").toUpperCase().trim();

    // 1. Real UCC <-> PAN conflict
    if (ucc && (uccToPans.get(ucc)?.size || 0) > 1) {
      issues.push("UCC maps to multiple different PANs in this batch");
    }
    if (pan && (panToUccs.get(pan)?.size || 0) > 1) {
      issues.push("PAN maps to multiple different UCCs in this batch");
    }

    // 2. Real exact duplicate investment position
    const clientKey = pan || ucc || nameNorm;
    if (clientKey && (folio || scheme)) {
      const posKey = `${clientKey}|${amc}|${folio}|${scheme}|${option}`;
      if ((positionCounts.get(posKey) || 0) > 1) {
        issues.push("Exact duplicate investment position (same client, AMC, folio, scheme & option)");
      }
    }

    // 3. Non-blocking notice for same PAN with multiple name spellings
    if (pan && (panToNames.get(pan)?.size || 0) > 1) {
      warnings.push("Same PAN appears under multiple name spellings (will link to 1 canonical Client ID)");
    }

    record.matchIssues = issues;
    record.matchWarnings = warnings;
    record.matchStatus = issues.length ? "MANUAL_REVIEW" : "PENDING";
  });
}

function buildCommitPayload(records) {
  return {
    source_name: state.active?.name || "uploaded-sheet",
    company: state.company,
    mapping: { ...state.mapping },
    rows: records.map(record => {
      const normalized = {};
      for (const [key] of fields) {
        if (key === "company") {
          normalized.company = state.company;
        } else if (["joined_date", "dob", "guardian_dob"].includes(key)) {
          normalized[key] = parseFlexibleDate(state.mapping[key] ? record.row[state.mapping[key]] : "").value;
        } else if (key === "mobile_no") {
          normalized[key] = parseIndianMobile(state.mapping[key] ? record.row[state.mapping[key]] : "").value;
        } else if (key === "nominee_percent") {
          normalized[key] = parseNumeric(state.mapping[key] ? record.row[state.mapping[key]] : "", { isPercent: true }).value;
        } else if (["balance_units", "current_value", "equity", "debt", "hybrid", "total"].includes(key)) {
          normalized[key] = parseNumeric(state.mapping[key] ? record.row[state.mapping[key]] : "").value;
        } else {
          normalized[key] = value(record.row, key);
        }
      }
      return {
        source_row_number: record.line,
        raw_data: record.row,
        normalized_data: normalized,
        match_status: record.matchStatus,
        match_issues: record.matchIssues || []
      };
    })
  };
}

async function commitImport() {
  if (state.isImporting) return;
  const invalid = state.lastRecords.filter(r => r.issues.length).length;
  const manual = state.lastRecords.filter(r => r.matchStatus === "MANUAL_REVIEW").length;
  if (!state.lastRecords.length || invalid > 0 || manual > 0) {
    $("#import-readiness").textContent = manual > 0 ? "Resolve all duplicate or conflicting matches before importing." : "Resolve all validation issues before importing.";
    return;
  }

  state.isImporting = true;
  setImportButtonState(false, "Importing...");
  $("#import-readiness").textContent = `Submitting ${state.lastRecords.length} validated record(s) to the secure server transaction...`;

  try {
    const token = await getAccessToken();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(COMMIT_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(buildCommitPayload(state.lastRecords))
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || result.message || `Import failed (HTTP ${response.status}).`);
    }

    const count = result.processed_rows ?? result.imported_count ?? state.lastRecords.length;
    $("#import-readiness").textContent = `Import complete: ${count} record(s) committed atomically.`;
    setImportButtonState(false, "Import completed");
  } catch (error) {
    $("#import-readiness").textContent = `Import error: ${error.message}`;
    setImportButtonState(true, "Import reviewed records");
  } finally {
    state.isImporting = false;
  }
}

function wireImportButton() {
  const btn = getImportButton();
  if (btn) btn.onclick = commitImport;
}

function review() {
  const records = state.active.rows.map((row, index) => ({ row, line: index + 2, issues: validate(row) }));
  detectBatchMatches(records);
  state.lastRecords = records;
  const valid = records.filter(record => !record.issues.length).length;
  const invalid = records.length - valid;
  const manual = records.filter(record => record.matchStatus === "MANUAL_REVIEW").length;
  const uniquePans = new Set(records.map(r => identifier(r.row, "pan")).filter(Boolean)).size;

  step(5);
  $("#review-panel").hidden = false;
  $("#review-summary").innerHTML = [["Extracted", records.length], ["Valid", valid], ["Invalid", invalid], ["Manual review", manual]].map(([label, count]) => `<div class="stat-card"><strong>${count}</strong><span>${label}</span></div>`).join("");
  const notices = records.flatMap(record => [
    ...record.issues.map(issue => `<p class="notice">Row ${record.line}: ${esc(issue)}</p>`),
    ...(record.matchIssues || []).map(issue => `<p class="notice">Row ${record.line}: ${esc(issue)}</p>`),
    ...(record.matchWarnings || []).map(warn => `<p class="notice">Row ${record.line} (info): ${esc(warn)}</p>`)
  ]);
  $("#validation-issues").innerHTML = notices.slice(0, 50).join("") || `<p class="notice">No blocking validation or duplicate position errors found (${uniquePans} unique PAN(s) detected). Repeated PANs across different AMCs/folios are grouped under 1 permanent Client ID during import.</p>`;
  const cols = ["client_name", "company", "client_ucc", "pan", "folio_no", "amc", "scheme", "current_value"];
  $("#preview-head").innerHTML = `<tr>${cols.map(key => `<th>${fields.find(field => field[0] === key)[1]}</th>`).join("")}<th>Result</th></tr>`;
  $("#preview-body").innerHTML = records.slice(0, 50).map(record => `<tr>${cols.map(key => `<td>${esc(value(record.row, key))}</td>`).join("")}<td>${record.issues.length ? "Invalid" : record.matchStatus === "MANUAL_REVIEW" ? "Manual review" : "Ready"}</td></tr>`).join("");

  wireImportButton();
  if (records.length > 0 && invalid === 0 && manual === 0) {
    $("#import-readiness").textContent = `Ready to import ${valid} validated record(s) across ${uniquePans || "matched"} investor(s) via the secure server transaction.`;
    setImportButtonState(true, "Import reviewed records");
  } else {
    $("#import-readiness").textContent = `${invalid + manual} row(s) need attention before importing (${manual} duplicate/conflicting).`;
    setImportButtonState(false, "Import reviewed records");
  }
}

$("#file-input").onchange = event => files(event.target.files);
$("#validate-button").onclick = review;
requireUser().then(() => {
  step(1);
  wireImportButton();
}).catch(() => {});