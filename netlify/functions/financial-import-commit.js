/**
 * Money Mentor CRM — Serverless Atomic Financial Import Endpoint
 * Drop-in path: netlify/functions/financial-import-commit.js
 *
 * Zero external npm dependencies (uses Node 18+ built-in fetch).
 *
 * Required Netlify Environment Variables:
 *   - SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY   (server-only; NEVER expose in browser code)
 * Optional:
 *   - FINANCIAL_IMPORT_ALLOWED_ROLES (comma-separated, default: SUPER_ADMIN,ADMIN,ADVISOR)
 */

const SENTINEL_NULLS = new Set(["", "-", "--", "---", "n/a", "na", "null", "none", "nil"]);

const MODE_OF_HOLDING_MAP = {
  SI: "SINGLE",
  SINGLY: "SINGLE",
  SINGLE: "SINGLE",
  JO: "JOINT",
  JOINT: "JOINT",
  AS: "ANYONE_OR_SURVIVOR",
  "ANYONE OR SURVIVOR": "ANYONE_OR_SURVIVOR",
  ES: "EITHER_OR_SURVIVOR",
  "EITHER OR SURVIVOR": "EITHER_OR_SURVIVOR",
};

const ACCOUNT_TYPE_MAP = {
  SB: "SAVINGS",
  SAV: "SAVINGS",
  SAVINGS: "SAVINGS",
  CA: "CURRENT",
  CURRENT: "CURRENT",
  NRE: "NRE",
  NRO: "NRO",
};

const STATE_MAP = {
  MA: "Maharashtra",
  MH: "Maharashtra",
  MAHARASHTRA: "Maharashtra",
};

function json(statusCode, payload) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
}

function cleanText(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).replace(/\s+/g, " ").trim();
  return SENTINEL_NULLS.has(s.toLowerCase()) ? null : s;
}

function normalizeFolioBase(folioNo) {
  const s = cleanText(folioNo);
  if (!s) return null;
  return s.split("/")[0].trim().toUpperCase() || null;
}

function normalizeEnum(val, map) {
  const s = cleanText(val);
  if (!s) return null;
  return map[s.toUpperCase()] || s.toUpperCase();
}

function normalizeNumber(val) {
  const s = cleanText(val);
  if (!s) return null;
  const n = Number(s.replace(/[,₹%\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

/**
 * Converts flat row payload from js/financial-import.js into the nested
 * normalized_data structure expected by public.commit_financial_import_job().
 */
function buildRpcNormalizedData(item, company) {
  const n = item.normalized_data || {};
  const raw = item.raw_data || {};

  const pan = cleanText(n.pan)?.toUpperCase() || null;
  const hasAum = Boolean(cleanText(n.equity) || cleanText(n.debt) || cleanText(n.hybrid) || cleanText(n.total));
  const hasScheme = Boolean(cleanText(n.scheme) || cleanText(n.balance_units) || cleanText(n.current_value));

  if (pan || cleanText(n.bank_acc_no) || cleanText(n.address)) {
    const folioNumber = cleanText(n.folio_no);
    return {
      format: "RTA_CLIENT_DETAILS",
      source_row_number: item.source_row_number,
      client: {
        full_name: cleanText(n.client_name),
        partner_name: cleanText(raw["Partner/ Employee"] || raw["Partner/Employee"] || n.company || company),
        pan,
        dob: cleanText(n.dob),
        mobile: cleanText(n.mobile_no),
        email: cleanText(n.email)?.toLowerCase() || null,
        phone_off: cleanText(raw["Phone_Off"]),
        phone_res: cleanText(n.phone_res),
        city: cleanText(n.city),
        occupation: cleanText(n.occupation),
        mode_of_holding: normalizeEnum(n.mode_of_holding, MODE_OF_HOLDING_MAP),
        guardian_dob: cleanText(n.guardian_dob),
      },
      address: cleanText(n.address)
        ? {
            address_line: cleanText(n.address),
            city: cleanText(n.city),
            pin_code: cleanText(n.pin_code)?.replace(/\.0+$/, "") || null,
            state: normalizeEnum(raw["State"], STATE_MAP),
            country: cleanText(raw["Country"]),
            address_type: "RESIDENTIAL",
          }
        : null,
      bank: cleanText(n.bank_acc_no)
        ? {
            account_number: cleanText(n.bank_acc_no).replace(/\.0+$/, ""),
            bank_name: cleanText(n.bank_name),
            branch_name: cleanText(n.bank_branch),
            bank_address: cleanText(n.bank_address || raw["Bank Adrress"] || raw["Bank Address"]),
            account_type: normalizeEnum(n.account_type, ACCOUNT_TYPE_MAP),
            ifsc_code: cleanText(n.ifsc_code)?.toUpperCase() || null,
          }
        : null,
      nominee: cleanText(n.first_nominee)
        ? {
            full_name: cleanText(n.first_nominee),
            relationship_to_investor: cleanText(n.relation),
            allocation_percent: normalizeNumber(n.nominee_percent),
            nominee_order: 1,
          }
        : null,
      folio: folioNumber
        ? {
            amc: cleanText(n.amc),
            folio_number: folioNumber,
            folio_base: normalizeFolioBase(folioNumber),
            bo_id: cleanText(n.bo_id),
          }
        : null,
    };
  }

  if (hasScheme) {
    const folioNumber = cleanText(n.folio_no);
    return {
      format: "NJ_LIVE_FOLIO_PDF",
      source_row_number: item.source_row_number,
      as_of_date: cleanText(n.as_of_date) || null,
      client_hint_name: cleanText(n.client_name),
      client_ucc: cleanText(n.client_ucc)?.toUpperCase() || null,
      partner_name: cleanText(raw["Group"] || company),
      folio_number: folioNumber,
      folio_base: normalizeFolioBase(folioNumber),
      folio_status: cleanText(n.folio_status),
      amc: cleanText(n.amc),
      scheme: cleanText(n.scheme),
      scheme_option: cleanText(n.option)?.toUpperCase() || null,
      balance_units: normalizeNumber(n.balance_units),
      current_value: normalizeNumber(n.current_value),
    };
  }

  if (hasAum) {
    return {
      format: "NJ_AUM_SUMMARY",
      source_row_number: item.source_row_number,
      as_of_date: cleanText(n.as_of_date) || new Date().toISOString().slice(0, 10),
      partner_name: cleanText(raw["Partner/Employee"] || raw["Partner/ Employee"] || company),
      client_hint_name: cleanText(n.client_name),
      equity_value: normalizeNumber(n.equity) ?? 0,
      debt_value: normalizeNumber(n.debt) ?? 0,
      hybrid_value: normalizeNumber(n.hybrid) ?? 0,
      total_value: normalizeNumber(n.total) ?? 0,
    };
  }

  return { format: "UNKNOWN", source_row_number: item.source_row_number };
}

async function supabaseFetch(supabaseUrl, serviceKey, path, options = {}) {
  const res = await fetch(`${supabaseUrl}${path}`, {
    ...options,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  return { ok: res.ok, status: res.status, data };
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed. Use POST." });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!supabaseUrl || !serviceKey) {
    return json(500, { error: "Server configuration missing (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)." });
  }

  // 1. Verify caller's Supabase Auth JWT
  const authHeader = event.headers.authorization || event.headers.Authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return json(401, { error: "Missing Authorization bearer token." });
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) {
    return json(401, { error: "Invalid or expired session token." });
  }
  const user = await userRes.json();
  const userId = user?.id;
  if (!userId) {
    return json(401, { error: "Authenticated user ID not found." });
  }

  // 2. Verify live profile role
  const allowedRoles = (process.env.FINANCIAL_IMPORT_ALLOWED_ROLES || "SUPER_ADMIN,ADMIN,ADVISOR")
    .split(",")
    .map(r => r.trim().toUpperCase())
    .filter(Boolean);

  const profileRes = await supabaseFetch(
    supabaseUrl,
    serviceKey,
    `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,role`
  );
  const role = String(profileRes.data?.[0]?.role || "").toUpperCase();
  if (!profileRes.ok || !role || !allowedRoles.includes(role)) {
    return json(403, { error: "Your account role is not authorized to commit financial imports." });
  }

  // 3. Parse & validate request body
  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Invalid JSON body." });
  }

  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (!rows.length) {
    return json(400, { error: "No rows provided for import." });
  }

  const sourceName = cleanText(body.source_name) || "financial-import.xlsx";
  const company = cleanText(body.company) || "NJ Trading";
  const mapping = body.mapping && typeof body.mapping === "object" ? body.mapping : {};

  // 4. Create import_jobs record (Running)
  const jobRes = await supabaseFetch(supabaseUrl, serviceKey, `/rest/v1/import_jobs`, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      filename: sourceName,
      original_filename: sourceName,
      source_type: company,
      status: "Running",
      total_rows: rows.length,
      successful_rows: 0,
      failed_rows: 0,
      created_by: userId,
      mapping,
    }),
  });

  if (!jobRes.ok || !jobRes.data?.[0]?.id) {
    return json(500, { error: jobRes.data?.message || "Could not create import job record." });
  }
  const importJobId = jobRes.data[0].id;

  // 5. Stage rows into import_records
  const stagingRows = rows.map((item, idx) => {
    const rowNumber = Number(item.source_row_number) || idx + 2;
    const normalizedData = buildRpcNormalizedData(
      { ...item, source_row_number: rowNumber },
      company
    );
    const isUnknown = normalizedData.format === "UNKNOWN";
    const rawMatchedId = cleanText(item.matched_client_id);
    const uuidOk = rawMatchedId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawMatchedId);
    const matchedClientId = uuidOk ? rawMatchedId : null;
    const requestedMethod = cleanText(item.match_method);
    const isExplicitNewClient = !matchedClientId && requestedMethod === "NEW_CLIENT";
    const matchMethod = matchedClientId
      ? (["UUID", "UCC", "PAN", "FOLIO", "MANUAL", "NEW_CLIENT"].includes(requestedMethod)
          ? requestedMethod
          : "MANUAL")
      : isExplicitNewClient
        ? "NEW_CLIENT"
        : null;
    return {
      import_job_id: importJobId,
      source_row_number: rowNumber,
      raw_data: item.raw_data || {},
      normalized_data: normalizedData,
      matched_client_id: matchedClientId,
      match_method: matchMethod,
      match_status: isUnknown
        ? "INVALID"
        : matchedClientId
          ? "MATCHED_CLIENT"
          : isExplicitNewClient
            ? "NEW_CLIENT"
            : "PENDING",
      validation_errors: isUnknown ? ["UNSUPPORTED_ROW_FORMAT"] : [],
      validation_warnings: [],
    };
  });

  const stageRes = await supabaseFetch(supabaseUrl, serviceKey, `/rest/v1/import_records`, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(stagingRows),
  });

  if (!stageRes.ok) {
    await supabaseFetch(supabaseUrl, serviceKey, `/rest/v1/import_jobs?id=eq.${encodeURIComponent(importJobId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "Failed",
        failed_rows: rows.length,
        error_summary: "Staging failed before commit RPC.",
        completed_at: new Date().toISOString(),
      }),
    });
    return json(500, { error: stageRes.data?.message || "Failed to stage import rows." });
  }

  // 6. Execute atomic commit RPC
  const rpcRes = await supabaseFetch(supabaseUrl, serviceKey, `/rest/v1/rpc/commit_financial_import_job`, {
    method: "POST",
    body: JSON.stringify({
      p_import_job_id: importJobId,
      p_actor_user_id: userId,
    }),
  });

  if (!rpcRes.ok) {
    const safeError = rpcRes.data?.message || rpcRes.data?.hint || "Atomic import RPC failed; all changes rolled back.";
    await supabaseFetch(supabaseUrl, serviceKey, `/rest/v1/import_jobs?id=eq.${encodeURIComponent(importJobId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "Failed",
        failed_rows: rows.length,
        error_summary: safeError.slice(0, 500),
        completed_at: new Date().toISOString(),
      }),
    });
    return json(400, { error: safeError, import_job_id: importJobId });
  }

  return json(200, rpcRes.data);
};