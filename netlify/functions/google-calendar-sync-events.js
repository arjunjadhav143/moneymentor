import { calendarApi, calendarToken, connectionFor, currentUser, rest } from "./google-calendar-utils.js";

export default async request => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const user = await currentUser(request);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const connection = await connectionFor(user.id);
  if (!connection?.refresh_token) return Response.json({ error: "Connect Google Calendar first." }, { status: 409 });
  const token = await calendarToken(connection);
  const now = new Date(), end = new Date(Date.now() + 30 * 86400000);
  const params = new URLSearchParams({ timeMin: now.toISOString(), timeMax: end.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "100" });
  const response = await calendarApi(token, `calendars/${encodeURIComponent(connection.calendar_id)}/events?${params}`);
  if (!response.ok) return Response.json({ error: await response.text() }, { status: 502 });
  const calendar = await response.json();
  const alerts = (calendar.items || []).filter(event => event.status !== "cancelled").map(event => ({ user_id: user.id, title: event.summary || "Google Calendar event", description: event.description || "Upcoming Google Calendar event", category: "Important Notifications", priority: "Medium", scheduled_at: event.start?.dateTime || `${event.start?.date}T00:00:00Z`, unique_key: `google-calendar:${connection.id}:${event.id}` }));
  if (alerts.length) await rest("notifications?on_conflict=user_id,unique_key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(alerts) });
  await rest(`google_calendar_connections?id=eq.${connection.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
  return Response.json({ imported: alerts.length });
};
