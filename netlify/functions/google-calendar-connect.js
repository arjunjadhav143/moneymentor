import { currentUser, rest } from "./google-calendar-utils.js";

export default async request => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REDIRECT_URI) return Response.json({ error: "Google Calendar is not configured on the server." }, { status: 503 });
  const user = await currentUser(request);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const state = crypto.randomUUID();
  const saved = await rest("google_calendar_connections?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: user.id, oauth_state: state, updated_at: new Date().toISOString() }) });
  if (!saved.ok) return Response.json({ error: await saved.text() }, { status: 502 });
  const query = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: process.env.GOOGLE_REDIRECT_URI, response_type: "code", access_type: "offline", prompt: "consent", scope: "https://www.googleapis.com/auth/calendar.events", state });
  return Response.json({ authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${query}` });
};
