# Netlify deployment

Publish the repository root and keep `netlify/functions` as the Functions directory (already configured in `netlify.toml`). Set only server-side integration credentials in Netlify environment variables. Configure `window.MONEY_MENTOR_CONFIG` at deploy time with the public Supabase URL and publishable key; never inject the service-role key. Add the Netlify URL to Supabase Auth redirect URLs and test login, import, and a protected page after deployment.
