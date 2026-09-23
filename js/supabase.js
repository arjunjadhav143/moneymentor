import{SUPABASE_URL,SUPABASE_ANON_KEY}from"./config.js";
let client=null;
export async function db(){if(client)return client;if(!SUPABASE_URL||!SUPABASE_ANON_KEY)throw Error("CRM is not configured. Add public Supabase settings before signing in.");const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2");return client=createClient(SUPABASE_URL,SUPABASE_ANON_KEY)}
export async function requireUser(){const s=await (await db()).auth.getSession();if(!s.data.session){location.href="login.html";throw Error("Sign in required")};return s.data.session.user}
