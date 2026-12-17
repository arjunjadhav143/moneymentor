import { calendarApi, calendarToken, connectionFor, currentUser, rest } from "./google-calendar-utils.js";

export default async request => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const user = await currentUser(request);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { taskId } = await request.json().catch(() => ({}));
  if (!taskId) return Response.json({ error: "taskId is required" }, { status: 400 });
  const taskResponse = await rest(`tasks?id=eq.${encodeURIComponent(taskId)}&select=*&limit=1`);
  const task = taskResponse.ok ? (await taskResponse.json())[0] : null;
  if (!task || task.assigned_user_id !== user.id) return new Response("Not found", { status: 404 });
  const connection = await connectionFor(user.id);
  if (!connection?.refresh_token) return Response.json({ error: "Connect Google Calendar before syncing tasks." }, { status: 409 });
  const token = await calendarToken(connection);
  const event = { summary: task.title, description: task.description || "Money Mentor CRM task", status: task.status === "Completed" ? "cancelled" : "confirmed", start: { date: task.due_date || new Date().toISOString().slice(0, 10) }, end: { date: task.due_date || new Date().toISOString().slice(0, 10) }, extendedProperties: { private: { moneyMentorTaskId: task.id } } };
  const path = `calendars/${encodeURIComponent(connection.calendar_id)}/events${task.google_calendar_event_id ? `/${encodeURIComponent(task.google_calendar_event_id)}` : ""}`;
  const response = await calendarApi(token, path, { method: task.google_calendar_event_id ? "PATCH" : "POST", body: JSON.stringify(event) });
  if (!response.ok) return Response.json({ error: await response.text() }, { status: 502 });
  const googleEvent = await response.json();
  await rest(`tasks?id=eq.${encodeURIComponent(task.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ google_calendar_event_id: googleEvent.id, google_calendar_synced_at: new Date().toISOString() }) });
  return Response.json({ eventId: googleEvent.id });
};
