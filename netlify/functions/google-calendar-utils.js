const supabaseUrl = () => process.env.SUPABASE_URL;
const serviceHeaders = () => ({ apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" });
export const rest = (path, options = {}) => fetch(`${supabaseUrl()}/rest/v1/${path}`, { ...options, headers: { ...serviceHeaders(), ...(options.headers || {}) } });
export async function currentUser(request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const response = await fetch(`${supabaseUrl()}/auth/v1/user`, { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
  return response.ok ? response.json() : null;
}
export async function connectionFor(userId) {
  const response = await rest(`google_calendar_connections?user_id=eq.${encodeURIComponent(userId)}&select=*&limit=1`);
  if (!response.ok) throw Error(await response.text());
  return (await response.json())[0] || null;
}
export async function calendarToken(connection) {
  if (connection.access_token && connection.token_expires_at && new Date(connection.token_expires_at) > new Date(Date.now() + 60000)) return connection.access_token;
  const body = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, refresh_token: connection.refresh_token, grant_type: "refresh_token" });
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  if (!response.ok) throw Error("Google Calendar authorization expired; reconnect the account.");
  const data = await response.json();
  const expires = new Date(Date.now() + Number(data.expires_in || 3600) * 1000).toISOString();
  await rest(`google_calendar_connections?id=eq.${connection.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ access_token: data.access_token, token_expires_at: expires, updated_at: new Date().toISOString() }) });
  return data.access_token;
}
export const calendarApi = (token, path, options = {}) => fetch(`https://www.googleapis.com/calendar/v3/${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(options.headers || {}) } });
