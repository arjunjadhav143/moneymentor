// Netlify Scheduled Function. Runs without a browser and uses the service role
// only on the server. Configure HOLIDAY_CALENDAR_URL for an authoritative
// India/Maharashtra feed; it must return [{date,name,region?,greeting?,id?}].
export const config = { schedule: "30 2 * * *" }; // 08:00 Asia/Kolkata (UTC cron)

const json = (path, options = {}) => fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
  ...options,
  headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json", ...(options.headers || {}) }
});
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
const indiaToday = () => { const p = Object.fromEntries(day.formatToParts(new Date()).filter(x => x.type !== "literal").map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}`; };

export default async () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ error: "Supabase server credentials are not configured" }, { status: 503 });
  const today = indiaToday();
  const tasksResponse = await json(`tasks?select=id,title,client_id,assigned_user_id,priority,due_date,status&status=neq.Completed&due_date=lte.${today}`);
  if (!tasksResponse.ok) return Response.json({ error: await tasksResponse.text() }, { status: 502 });
  const rows = await tasksResponse.json();
  const alerts = rows.filter(x => x.assigned_user_id).map(task => ({
    user_id: task.assigned_user_id, client_id: task.client_id, task_id: task.id,
    title: task.title, description: task.due_date < today ? `Task overdue since ${task.due_date}.` : "Task is due today.",
    category: "Tasks & Follow-ups", priority: task.due_date < today || task.priority === "Urgent" ? "Critical" : task.priority === "High" ? "High" : "Medium",
    scheduled_at: `${today}T02:30:00Z`, unique_key: `task:${task.id}:${task.due_date}`
  }));
  if (alerts.length) {
    const insert = await json("notifications?on_conflict=user_id,unique_key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(alerts) });
    if (!insert.ok) return Response.json({ error: await insert.text() }, { status: 502 });
  }
  // Calendar is optional but never silently fabricated. The configured source
  // owns festival dates and can include Maharashtra state holidays.
  if (process.env.HOLIDAY_CALENDAR_URL) {
    const response = await fetch(process.env.HOLIDAY_CALENDAR_URL.replace("{year}", today.slice(0, 4)));
    if (response.ok) {
      const events = await response.json();
      const holidays = (Array.isArray(events) ? events : []).filter(x => x.date && x.name).map(x => ({ region: x.region || "IN-MH", event_date: x.date, name: x.name, event_type: x.type || "Holiday", greeting: x.greeting || null, source: process.env.HOLIDAY_CALENDAR_URL, source_event_id: x.id || null }));
      if (holidays.length) await json("holiday_events?on_conflict=region,event_date,name", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(holidays) });
    }
  }
  return Response.json({ generated: alerts.length, date: today });
};
