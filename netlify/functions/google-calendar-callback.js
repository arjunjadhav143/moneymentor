import { rest } from "./google-calendar-utils.js";

export default async request => {
  const url = new URL(request.url);
  const code = url.searchParams.get("code"), state = url.searchParams.get("state");
  const fail = message => Response.redirect(`${process.env.GOOGLE_CALENDAR_RETURN_URL || "/dashboard.html"}#calendar-error=${encodeURIComponent(message)}`, 302);
  if (!code || !state) return fail("Authorization was cancelled or invalid.");
  const rowResponse = await rest(`google_calendar_connections?oauth_state=eq.${encodeURIComponent(state)}&select=*&limit=1`);
  const connection = rowResponse.ok ? (await rowResponse.json())[0] : null;
  if (!connection) return fail("Authorization state was not recognized.");
  const body = new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: process.env.GOOGLE_REDIRECT_URI, grant_type: "authorization_code" });
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  if (!tokenResponse.ok) return fail("Google token exchange failed.");
  const token = await tokenResponse.json();
  const info = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: `Bearer ${token.access_token}` } }).then(x => x.ok ? x.json() : {});
  await rest(`google_calendar_connections?id=eq.${connection.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ access_token: token.access_token, refresh_token: token.refresh_token || connection.refresh_token, token_expires_at: new Date(Date.now() + Number(token.expires_in || 3600) * 1000).toISOString(), google_email: info.email || null, oauth_state: null, connected_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
  return Response.redirect(`${process.env.GOOGLE_CALENDAR_RETURN_URL || "/dashboard.html"}#calendar=connected`, 302);
};
