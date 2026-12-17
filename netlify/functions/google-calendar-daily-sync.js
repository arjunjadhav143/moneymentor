import { calendarApi, calendarToken, rest } from "./google-calendar-utils.js";

// Runs independently of the browser at 08:15 Asia/Kolkata (UTC cron).
export const config = { schedule: "45 2 * * *" };

export default async () => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return new Response("Calendar sync is not configured", { status: 503 });
  const response = await rest("google_calendar_connections?select=*");
  if (!response.ok) return new Response(await response.text(), { status: 502 });
  const connections = await response.json();
  let imported = 0;
  for (const connection of connections) {
    try {
      if (!connection.refresh_token) continue;
      const token = await calendarToken(connection);
      const params = new URLSearchParams({ timeMin: new Date().toISOString(), timeMax: new Date(Date.now() + 30 * 86400000).toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "100" });
      const eventsResponse = await calendarApi(token, `calendars/${encodeURIComponent(connection.calendar_id)}/events?${params}`);
      if (!eventsResponse.ok) continue;
      const events = await eventsResponse.json();
      const alerts = (events.items || []).filter(x => x.status !== "cancelled").map(x => ({ user_id: connection.user_id, title: x.summary || "Google Calendar event", description: x.description || "Upcoming Google Calendar event", category: "Important Notifications", priority: "Medium", scheduled_at: x.start?.dateTime || `${x.start?.date}T00:00:00Z`, unique_key: `google-calendar:${connection.id}:${x.id}` }));
      if (alerts.length) { await rest("notifications?on_conflict=user_id,unique_key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(alerts) }); imported += alerts.length; }
      await rest(`google_calendar_connections?id=eq.${connection.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
    } catch { /* A single expired connection must not stop other advisors' syncs. */ }
  }
  return Response.json({ imported });
};
