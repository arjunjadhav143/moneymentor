import { db, setSessionPersistence } from "./supabase.js";

const form = document.querySelector("#login-form");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const rememberInput = document.querySelector("#remember-me");
const submitButton = document.querySelector("#login-submit");
const message = document.querySelector("#message");
const passwordToggle = document.querySelector("#toggle-password");
const forgotButton = document.querySelector("#forgot");

function showMessage(text, type = "") { message.textContent = text; message.dataset.state = type; }

if (new URLSearchParams(location.search).get("reason") === "session-expired") {
  showMessage("Your session ended. Please sign in again.", "info");
}

passwordToggle.addEventListener("click", () => {
  const visible = passwordInput.type === "text";
  passwordInput.type = visible ? "password" : "text";
  passwordToggle.setAttribute("aria-pressed", String(!visible));
  passwordToggle.setAttribute("aria-label", visible ? "Show password" : "Hide password");
  passwordToggle.textContent = visible ? "Show" : "Hide";
  passwordInput.focus();
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  showMessage("Signing in…", "info");
  submitButton.disabled = true;
  submitButton.textContent = "Signing in…";
  try {
    setSessionPersistence(rememberInput.checked);
    const result = await (await db()).auth.signInWithPassword({ email: emailInput.value.trim(), password: passwordInput.value });
    if (result.error) throw result.error;
    location.assign("dashboard.html");
  } catch (error) {
    showMessage(error.message || "Unable to sign in. Please try again.", "error");
    submitButton.disabled = false;
    submitButton.textContent = "Sign in";
  }
});

forgotButton.addEventListener("click", async () => {
  const email = emailInput.value.trim() || prompt("Enter your account email");
  if (!email) return;
  forgotButton.disabled = true;
  showMessage("Sending password-reset instructions…", "info");
  try {
    const result = await (await db()).auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/login.html` });
    if (result.error) throw result.error;
    showMessage("Password-reset instructions have been sent if the account exists.", "success");
  } catch (error) {
    showMessage(error.message || "Unable to request a password reset.", "error");
  } finally { forgotButton.disabled = false; }
});
