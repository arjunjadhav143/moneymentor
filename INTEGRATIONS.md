# Integration configuration

The browser contains only the Supabase URL and publishable key. Configure provider credentials as Netlify or Supabase Edge Function secrets using the placeholder names in `.env.example`; do not store tokens in localStorage or source control.

The current `send-email` endpoint intentionally reports “not configured” until a server-side provider adapter and `EMAIL_API_KEY` are installed. Treat that state as simulation/unavailable, not as a sent message. For WhatsApp, Meta, Google Calendar, OpenAI, and webhooks, add an authenticated Edge Function that reads secrets server-side, records a communication or automation run, and returns a masked status plus last-tested timestamp. Never return full credentials to the Admin UI.
