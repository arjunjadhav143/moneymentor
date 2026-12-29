import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const PERSISTENCE_KEY = "money-mentor-auth-persistence";
let client = null;

function selectedStorage() {
  // This stores only the user's persistence preference, never credentials.
  // Supabase owns session/token values in the selected browser storage.
  return localStorage.getItem(PERSISTENCE_KEY) === "session"
    ? window.sessionStorage
    : window.localStorage;
}

export function setSessionPersistence(rememberMe) {
  if (client) throw new Error("Session persistence must be selected before signing in.");
  localStorage.setItem(PERSISTENCE_KEY, rememberMe ? "local" : "session");
}

export function clearSessionPersistence() {
  localStorage.removeItem(PERSISTENCE_KEY);
}

export async function db() {
  if (client) return client;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw Error("CRM is not configured. Add public Supabase settings before signing in.");
  }
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: selectedStorage() }
  });
  return client;
}

export async function getAccessToken() {
  const sessionResult = await (await db()).auth.getSession();
  return sessionResult.data?.session?.access_token || null;
}

export async function requireUser() {
  const sessionResult = await (await db()).auth.getSession();
  if (!sessionResult.data.session) {
    location.replace("login.html?reason=session-expired");
    throw Error("Sign in required");
  }
  return sessionResult.data.session.user;
}