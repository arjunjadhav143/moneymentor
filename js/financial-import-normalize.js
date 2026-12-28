/**
 * Money Mentor CRM — Pure Financial Import Normalization & Mapping Module
 * Drop-in path: js/financial-import-normalize.js
 *
 * Security rules enforced:
 *  - Zero console.log / console.warn / console.error calls with client data or PII.
 *  - Never auto-matches clients by investor name alone.
 *  - Keeps final commit disabled until server-side RPC & Netlify Functions are deployed.
 */

export const IMPORT_FORMATS = Object.freeze({
  RTA_CLIENT_DETAILS: 'RTA_CLIENT_DETAILS',
  NJ_LIVE_FOLIO_PDF: 'NJ_LIVE_FOLIO_PDF',
  NJ_AUM_SUMMARY: 'NJ_AUM_SUMMARY',
  UNKNOWN: 'UNKNOWN',
});

const SENTINEL_NULLS = new Set(['', '-', '--', '---', 'n/a', 'na', 'null', 'none', 'nil']);

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PIN_REGEX = /^[1-9][0-9]{5}$/;
const MOBILE_10_REGEX = /^[6-9][0-9]{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const MODE_OF_HOLDING_MAP = Object.freeze({
  SI: 'SINGLE',
  SINGLY: 'SINGLE',
  SINGLE: 'SINGLE',
  JO: 'JOINT',
  JOINT: 'JOINT',
  AS: 'ANYONE_OR_SURVIVOR',
  'ANYONE OR SURVIVOR': 'ANYONE_OR_SURVIVOR',
  ES: 'EITHER_OR_SURVIVOR',
  'EITHER OR SURVIVOR': 'EITHER_OR_SURVIVOR',
});

const ACCOUNT_TYPE_MAP = Object.freeze({
  SB: 'SAVINGS',
  SAV: 'SAVINGS',
  SAVINGS: 'SAVINGS',
  'SAVINGS ACCOUNT': 'SAVINGS',
  CA: 'CURRENT',
  CURRENT: 'CURRENT',
  NRE: 'NRE',
  NRO: 'NRO',
});

const STATE_MAP = Object.freeze({
  MA: 'Maharashtra',
  MH: 'Maharashtra',
  MAHARASHTRA: 'Maharashtra',
});

/**
 * Exact header aliases (normalized lowercase single-spaced keys) -> canonical field name.
 * Preserves source typo 'Bank Adrress' alongside 'Bank Address'.
 */
export const HEADER_ALIASES = Object.freeze({
  [IMPORT_FORMATS.RTA_CLIENT_DETAILS]: Object.freeze({
    'sr no': 'source_row_number',
    'sr. no.': 'source_row_number',
    amc: 'amc',
    'folio no': 'folio_number',
    'partner/ employee': 'partner_name',
    'partner/employee': 'partner_name',
    'investor name': 'full_name',
    'first holder pan': 'pan',
    'first holder dob': 'dob',
    address: 'address_line',
    city: 'city',
    'pin code': 'pin_code',
    state: 'state',
    country: 'country',
    'mobile no': 'mobile',
    email: 'email',
    phone_off: 'phone_off',
    phone_res: 'phone_res',
    occupation: 'occupation',
    'mode of holding': 'mode_of_holding',
    'guardian dob': 'guardian_dob',
    'bank ac no.': 'account_number',
    'bank acc no': 'account_number',
    bank_name: 'bank_name',
    'bank name': 'bank_name',
    'bank branch': 'branch_name',
    'bank adrress': 'bank_address', // literal typo in NJ/RTA export
    'bank address': 'bank_address',
    'bank pincode': 'bank_pincode',
    'account type': 'account_type',
    'ifsc code': 'ifsc_code',
    '1st nominee name': 'nominee_name',
    '1st nominee': 'nominee_name',
    'relation with investor': 'nominee_relation',
    '1st nominee %': 'nominee_percent',
    bo_id: 'bo_id',
  }),

  [IMPORT_FORMATS.NJ_LIVE_FOLIO_PDF]: Object.freeze({
    'sr.no.': 'source_row_number',
    'sr no': 'source_row_number',
    group: 'partner_name',
    investor: 'investor_name',
    'client ucc': 'client_ucc',
    'folio no': 'folio_number',
    'folio status': 'folio_status',
    amc: 'amc',
    scheme: 'scheme',
    option: 'scheme_option',
    'balance units': 'balance_units',
    'current value': 'current_value',
  }),

  [IMPORT_FORMATS.NJ_AUM_SUMMARY]: Object.freeze({
    'sr. no.': 'source_row_number',
    'sr no': 'source_row_number',
    'partner/employee': 'partner_name',
    'partner/ employee': 'partner_name',
    investor: 'investor_name',
    equity: 'equity_value',
    debt: 'debt_value',
    hybrid: 'hybrid_value',
    total: 'total_value',
  }),
});

export function normalizeHeaderKey(header) {
  return String(header ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function cleanText(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).replace(/\s+/g, ' ').trim();
  if (SENTINEL_NULLS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

export function normalizeFolioBase(folioNumber) {
  const cleaned = cleanText(folioNumber);
  if (!cleaned) return null;
  const base = cleaned.split('/')[0].trim().toUpperCase();
  return base || null;
}

export function normalizePan(value) {
  const cleaned = cleanText(value);
  if (!cleaned) return { value: null, valid: true };
  const pan = cleaned.toUpperCase();
  return { value: pan, valid: PAN_REGEX.test(pan) };
}

export function normalizeIfsc(value) {
  const cleaned = cleanText(value);
  if (!cleaned) return { value: null, valid: true };
  const ifsc = cleaned.toUpperCase();
  return { value: ifsc, valid: IFSC_REGEX.test(ifsc) };
}

export function normalizePin(value) {
  const cleaned = cleanText(value);
  if (!cleaned) return { value: null, valid: true };
  const pin = cleaned.replace(/\.0+$/, '').replace(/\s+/g, '');
  return { value: pin, valid: PIN_REGEX.test(pin) };
}

export function normalizeEmail(value) {
  const cleaned = cleanText(value);
  if (!cleaned) return { value: null, valid: true };
  const email = cleaned.toLowerCase();
  return { value: email, valid: EMAIL_REGEX.test(email) };
}

export function normalizeMobile(value) {
  const cleaned = cleanText(value);
  if (!cleaned) return { value: null, valid: true, warning: null };
  let digits = cleaned.replace(/\.0+$/, '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (MOBILE_10_REGEX.test(digits)) {
    return { value: digits, valid: true, warning: null };
  }
  return {
    value: null,
    valid: true, // mobile is nullable in schema; keep raw in raw_data for manual review
    warning: 'NON_STANDARD_MOBILE_FORMAT',
  };
}

export function normalizeDate(value) {
  if (value === null || value === undefined || value === '') return { value: null, valid: true };

  // Handle Excel serial date numbers (1900 epoch)
  if (typeof value === 'number' && Number.isFinite(value) && value > 20000 && value < 80000) {
    const excelEpoch = Date.UTC(1899, 11, 30);
    const d = new Date(excelEpoch + Math.round(value) * 86400000);
    return { value: d.toISOString().slice(0, 10), valid: true };
  }

  const cleaned = cleanText(value);
  if (!cleaned) return { value: null, valid: true };

  // ISO YYYY-MM-DD
  let m = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (m) return { value: `${m[1]}-${m[2]}-${m[3]}`, valid: isValidIsoDate(m[1], m[2], m[3]) };

  // DD-MM-YYYY or DD/MM/YYYY
  m = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    const yyyy = m[3];
    const valid = isValidIsoDate(yyyy, mm, dd);
    return { value: valid ? `${yyyy}-${mm}-${dd}` : null, valid };
  }

  return { value: null, valid: false };
}

function isValidIsoDate(yyyy, mm, dd) {
  const y = Number(yyyy);
  const m = Number(mm);
  const d = Number(dd);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function normalizeNumber(value) {
  const cleaned = cleanText(value);
  if (!cleaned) return { value: null, valid: true };
  const stripped = cleaned.replace(/[₹,\s]/g, '');
  const num = Number(stripped);
  if (!Number.isFinite(num)) return { value: null, valid: false };
  return { value: num, valid: true };
}

export function normalizeNomineePercent(value) {
  const numRes = normalizeNumber(value);
  if (!numRes.valid) return { value: null, valid: false };
  // AMCs frequently export '0' / '0.00' when nominee % is omitted.
  if (numRes.value === null || numRes.value === 0) return { value: null, valid: true };
  if (numRes.value < 0 || numRes.value > 100) return { value: null, valid: false };
  return { value: Number(numRes.value.toFixed(2)), valid: true };
}

export function normalizeEnum(value, map) {
  const cleaned = cleanText(value);
  if (!cleaned) return null;
  return map[cleaned.toUpperCase()] ?? cleaned.toUpperCase();
}

export function extractAsOfDate(titleText) {
  const text = String(titleText ?? '');
  const match = text.match(/as\s+on\s+(\d{1,2}[-/]\d{1,2}[-/]\d{4})/i);
  if (!match) return null;
  const res = normalizeDate(match[1]);
  return res.valid ? res.value : null;
}

export function detectImportFormat(headers = [], titleText = '') {
  const h = new Set(headers.map(normalizeHeaderKey));
  const title = String(titleText ?? '').toLowerCase();

  if (h.has('first holder pan') && h.has('folio no') && h.has('bo_id')) {
    return IMPORT_FORMATS.RTA_CLIENT_DETAILS;
  }
  if (title.includes('live folio report') || (h.has('client ucc') && h.has('balance units') && h.has('current value'))) {
    return IMPORT_FORMATS.NJ_LIVE_FOLIO_PDF;
  }
  if (title.includes('investor wise aum report') || (h.has('equity') && h.has('debt') && h.has('hybrid') && h.has('total'))) {
    return IMPORT_FORMATS.NJ_AUM_SUMMARY;
  }
  return IMPORT_FORMATS.UNKNOWN;
}

export function buildInvestmentImportKey({ clientId, amc, folioNumber, scheme, schemeOption, asOfDate }) {
  const norm = (s) => (cleanText(s) ?? '').toUpperCase();
  return [
    clientId ?? 'UNMATCHED',
    norm(amc),
    normalizeFolioBase(folioNumber) ?? '',
    norm(scheme),
    norm(schemeOption),
    asOfDate ?? '1900-01-01',
  ].join('|');
}

/**
 * Normalizes a single raw row object keyed by original column headers.
 * Returns { skip, normalized, errors, warnings }.
 */
export function normalizeImportRow(rawRow, format, options = {}) {
  const aliases = HEADER_ALIASES[format];
  if (!aliases) {
    return { skip: false, normalized: null, errors: ['UNSUPPORTED_FORMAT'], warnings: [] };
  }

  const mapped = {};
  for (const [rawKey, rawVal] of Object.entries(rawRow ?? {})) {
    const target = aliases[normalizeHeaderKey(rawKey)];
    if (target) mapped[target] = rawVal;
  }

  const errors = [];
  const warnings = [];
  const asOfDate = options.asOfDate ?? null;

  // Skip footer/total rows (e.g. 'Total' row in AUM Excel and Live Folio PDF)
  if (format === IMPORT_FORMATS.NJ_AUM_SUMMARY || format === IMPORT_FORMATS.NJ_LIVE_FOLIO_PDF) {
    const srRaw = cleanText(mapped.source_row_number);
    if (!srRaw || !/^\d+$/.test(srRaw)) {
      return { skip: true, normalized: null, errors: [], warnings: [] };
    }
  }

  if (format === IMPORT_FORMATS.RTA_CLIENT_DETAILS) {
    const panRes = normalizePan(mapped.pan);
    const dobRes = normalizeDate(mapped.dob);
    const gDobRes = normalizeDate(mapped.guardian_dob);
    const emailRes = normalizeEmail(mapped.email);
    const mobileRes = normalizeMobile(mapped.mobile);
    const pinRes = normalizePin(mapped.pin_code);
    const ifscRes = normalizeIfsc(mapped.ifsc_code);
    const nomPctRes = normalizeNomineePercent(mapped.nominee_percent);
    const folioNumber = cleanText(mapped.folio_number);

    if (!folioNumber && !panRes.value) {
      return { skip: true, normalized: null, errors: [], warnings: [] };
    }
    if (!panRes.value) errors.push('MISSING_PAN');
    if (!panRes.valid) errors.push('INVALID_PAN');
    if (!dobRes.valid) errors.push('INVALID_DOB');
    if (!gDobRes.valid) warnings.push('INVALID_GUARDIAN_DOB');
    if (!emailRes.valid) warnings.push('INVALID_EMAIL');
    if (mobileRes.warning) warnings.push(mobileRes.warning);
    if (!pinRes.valid) warnings.push('INVALID_PIN_CODE');
    if (!ifscRes.valid) warnings.push('INVALID_IFSC_CODE');
    if (!nomPctRes.valid) warnings.push('INVALID_NOMINEE_PERCENT');

    return {
      skip: false,
      errors,
      warnings,
      normalized: {
        format,
        source_row_number: Number(cleanText(mapped.source_row_number)) || options.rowNumber || null,
        client: {
          full_name: cleanText(mapped.full_name),
          partner_name: cleanText(mapped.partner_name),
          pan: panRes.value,
          dob: dobRes.value,
          mobile: mobileRes.value,
          email: emailRes.value,
          phone_off: cleanText(mapped.phone_off),
          phone_res: cleanText(mapped.phone_res),
          city: cleanText(mapped.city),
          occupation: cleanText(mapped.occupation),
          mode_of_holding: normalizeEnum(mapped.mode_of_holding, MODE_OF_HOLDING_MAP),
          guardian_dob: gDobRes.value,
        },
        address: cleanText(mapped.address_line)
          ? {
              address_line: cleanText(mapped.address_line),
              city: cleanText(mapped.city),
              pin_code: pinRes.value,
              state: normalizeEnum(mapped.state, STATE_MAP),
              country: cleanText(mapped.country),
              address_type: 'RESIDENTIAL',
            }
          : null,
        bank: cleanText(mapped.account_number)
          ? {
              account_number: cleanText(mapped.account_number).replace(/\.0+$/, ''),
              bank_name: cleanText(mapped.bank_name),
              branch_name: cleanText(mapped.branch_name),
              bank_address: cleanText(mapped.bank_address),
              account_type: normalizeEnum(mapped.account_type, ACCOUNT_TYPE_MAP),
              ifsc_code: ifscRes.value,
            }
          : null,
        nominee: cleanText(mapped.nominee_name)
          ? {
              full_name: cleanText(mapped.nominee_name),
              relationship_to_investor: cleanText(mapped.nominee_relation),
              allocation_percent: nomPctRes.value,
              nominee_order: 1,
            }
          : null,
        folio: folioNumber
          ? {
              amc: cleanText(mapped.amc),
              folio_number: folioNumber,
              folio_base: normalizeFolioBase(folioNumber),
              bo_id: cleanText(mapped.bo_id),
            }
          : null,
      },
    };
  }

  if (format === IMPORT_FORMATS.NJ_LIVE_FOLIO_PDF) {
    const unitsRes = normalizeNumber(mapped.balance_units);
    const valueRes = normalizeNumber(mapped.current_value);
    const ucc = cleanText(mapped.client_ucc);
    const folioNumber = cleanText(mapped.folio_number);

    if (!folioNumber) errors.push('MISSING_FOLIO_NUMBER');
    if (!ucc) warnings.push('MISSING_CLIENT_UCC');
    if (!unitsRes.valid || (unitsRes.value !== null && unitsRes.value < 0)) errors.push('INVALID_BALANCE_UNITS');
    if (!valueRes.valid || (valueRes.value !== null && valueRes.value < 0)) errors.push('INVALID_CURRENT_VALUE');

    return {
      skip: false,
      errors,
      warnings,
      normalized: {
        format,
        source_row_number: Number(cleanText(mapped.source_row_number)),
        as_of_date: asOfDate,
        client_hint_name: cleanText(mapped.investor_name),
        client_ucc: ucc,
        partner_name: cleanText(mapped.partner_name),
        folio_number: folioNumber,
        folio_base: normalizeFolioBase(folioNumber),
        folio_status: cleanText(mapped.folio_status),
        amc: cleanText(mapped.amc),
        scheme: cleanText(mapped.scheme),
        scheme_option: cleanText(mapped.scheme_option)?.toUpperCase() ?? null,
        balance_units: unitsRes.value,
        current_value: valueRes.value,
      },
    };
  }

  // IMPORT_FORMATS.NJ_AUM_SUMMARY
  const eqRes = normalizeNumber(mapped.equity_value);
  const dtRes = normalizeNumber(mapped.debt_value);
  const hyRes = normalizeNumber(mapped.hybrid_value);
  const totRes = normalizeNumber(mapped.total_value);

  for (const [label, res] of [
    ['EQUITY', eqRes],
    ['DEBT', dtRes],
    ['HYBRID', hyRes],
    ['TOTAL', totRes],
  ]) {
    if (!res.valid || (res.value !== null && res.value < 0)) errors.push(`INVALID_${label}`);
  }

  const equity = eqRes.value ?? 0;
  const debt = dtRes.value ?? 0;
  const hybrid = hyRes.value ?? 0;
  const total = totRes.value ?? 0;

  if (errors.length === 0 && Math.abs(equity + debt + hybrid - total) > 0.5) {
    warnings.push('AUM_SUM_MISMATCH');
  }

  return {
    skip: false,
    errors,
    warnings,
    normalized: {
      format,
      source_row_number: Number(cleanText(mapped.source_row_number)),
      as_of_date: asOfDate,
      partner_name: cleanText(mapped.partner_name),
      client_hint_name: cleanText(mapped.investor_name),
      equity_value: equity,
      debt_value: debt,
      hybrid_value: hybrid,
      total_value: total,
      requires_manual_match: true, // AUM summary has no PAN, UCC, or Folio
    },
  };
}

/**
 * Deduplicates multi-row client child records (addresses, bank accounts, nominees)
 * and marks only the first distinct item per category as is_primary = true.
 */
export function deduplicateClientChildren({ addresses = [], banks = [], nominees = [] }) {
  const dedupe = (items, keyFn) => {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      if (!item) continue;
      const key = keyFn(item);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...item, is_primary: out.length === 0 });
    }
    return out;
  };

  return {
    addresses: dedupe(addresses, (a) => `${(a.address_line ?? '').toUpperCase()}|${a.pin_code ?? ''}`),
    banks: dedupe(banks, (b) => `${(b.account_number ?? '').toUpperCase()}|${(b.ifsc_code ?? '').toUpperCase()}`),
    nominees: dedupe(
      nominees,
      (n) => `${(n.full_name ?? '').toUpperCase()}|${(n.relationship_to_investor ?? '').toUpperCase()}`
    ),
  };
}