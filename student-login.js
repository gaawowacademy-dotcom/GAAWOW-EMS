
"use strict";

/* =========================================================
   GAAWOW ACADEMY EMS
   STUDENT LOGIN V3
   Email + Password
   ========================================================= */

const SUPABASE_URL =
  "https://mytyvqwrxnxpxnxpiicj.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_2AvWfupkF1b_s0RjIbAi5g_RqLCs145";

let supabaseClient = null;

/* ELEMENTS */

const form = document.getElementById("studentLoginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");
const loginButton = document.getElementById("loginButton");
const loginButtonText = document.getElementById("loginButtonText");
const loginSpinner = document.getElementById("loginSpinner");
const messageBox = document.getElementById("loginMessage");
const currentYear = document.getElementById("currentYear");

/* SUPABASE */

function initializeSupabase() {
  if (
    !window.supabase ||
    typeof window.supabase.createClient !== "function"
  ) {
    throw new Error("Supabase library lama soo degin.");
  }

  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }
  );
}

/* MESSAGE */

function showMessage(message, type = "error") {
  if (!messageBox) return;

  messageBox.textContent = message;
  messageBox.className = `message show ${type}`;
}

function clearMessage() {
  if (!messageBox) return;

  messageBox.textContent = "";
  messageBox.className = "message";
}

/* LOADING */

function setLoading(isLoading) {
  if (loginButton) loginButton.disabled = isLoading;

  if (loginButtonText) {
    loginButtonText.textContent = isLoading
      ? "Signing in..."
      : "Sign In";
  }

  if (loginSpinner) {
    loginSpinner.hidden = !isLoading;
  }
}

/* PASSWORD TOGGLE */

if (togglePassword && passwordInput) {
  togglePassword.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword ? "text" : "password";
    togglePassword.textContent = isPassword ? "🙈" : "👁";

    togglePassword.setAttribute(
      "aria-label",
      isPassword ? "Hide password" : "Show password"
    );
  });
}

/* ERROR HANDLING */

function getFriendlyAuthError(error) {
  const message = String(error?.message || "").toLowerCase();

  if (
    message.includes("invalid login") ||
    message.includes("invalid credentials") ||
    message.includes("invalid email") ||
    message.includes("invalid password")
  ) {
    return "Email ama password-ka waa khalad.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("network")
  ) {
    return "Internet connection ama Supabase connection ayaa cilad qaba.";
  }

  return error?.message ||
    "Login failed. Fadlan mar kale isku day.";
}

/* LOGIN */

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    clearMessage();

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
      showMessage("Fadlan geli email-ka iyo password-ka.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } =
        await supabaseClient.functions.invoke(
          "student-login",
          {
            body: {
              email,
              password,
            },
          }
        );

      console.log("STUDENT LOGIN RESPONSE:", data);

      if (error) {
        console.error("STUDENT LOGIN FUNCTION ERROR:", error);
        throw error;
      }

      if (!data) {
        throw new Error("Student login did not return a response.");
      }

      if (data.success !== true) {
        throw new Error(
          data.message ||
          "Email ama password-ka waa khalad."
        );
      }

      if (
        !data.session?.access_token ||
        !data.session?.refresh_token ||
        !data.student?.id
      ) {
        throw new Error(
          "Login response is incomplete. Please contact support."
        );
      }

      // Save the verified Supabase session.
      const { error: sessionError } =
        await supabaseClient.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });

      if (sessionError) {
        console.error("SESSION SET ERROR:", sessionError);
        throw new Error(
          "Login waa la xaqiijiyey, laakiin session-ka lama kaydin. Mar kale isku day."
        );
      }

      // Store only basic student information.
      sessionStorage.setItem(
        "gaawow_student",
        JSON.stringify(data.student)
      );

      showMessage(
        "Login successful. Opening your portal...",
        "success"
      );

      window.location.replace("student-portal.html");

    } catch (error) {
      console.error("STUDENT LOGIN ERROR:", error);

      showMessage(getFriendlyAuthError(error));

    } finally {
      setLoading(false);
    }
  });
}

/* START */

document.addEventListener("DOMContentLoaded", () => {
  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  try {
    initializeSupabase();
  } catch (error) {
    console.error("SUPABASE INITIALIZATION ERROR:", error);
    showMessage(error.message);
  }
});
