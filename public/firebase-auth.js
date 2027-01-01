
"use strict";

/*
 * NICOLA TESLA AI
 * Firebase Authentication
 * Email registration, login, Google login,
 * password reset, guest access and logout.
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyArv_aJCC4uLjcyUIaR8jm-ta9LfsJCT48",
  authDomain: "nicola-tesla-ai.firebaseapp.com",
  projectId: "nicola-tesla-ai",
  storageBucket: "nicola-tesla-ai.firebasestorage.app",
  messagingSenderId: "582973177445",
  appId: "1:582973177445:web:42b6fe71e9c35bf72f508c"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account"
});

const $ = (id) => document.getElementById(id);

const panel = $("authPanel");
const form = $("authForm");
const title = $("authTitle");
const description = $("authDescription");
const nameInput = $("authName");
const nameLabel = $("nameLabel");
const emailInput = $("authEmail");
const passwordInput = $("authPassword");
const submitButton = $("authSubmit");
const status = $("authStatus");
const accountInfo = $("accountInfo");

const loginButton = $("openLogin");
const registerButton = $("openRegister");
const logoutButton = $("logoutButton");
const googleButton = $("googleLogin");
const guestButton = $("guestLogin");
const closeButton = $("closeAuth");
const switchButton = $("switchAuthMode");
const forgotButton = $("forgotPassword");

let mode = "login";
let currentUser = null;
let guestMode = false;
let authReady = false;

function showStatus(message, isError = false) {
  if (!status) return;

  status.textContent = message;
  status.style.color = isError ? "#ff9999" : "#9de2ed";
}

function setBusy(busy, message = "") {
  if (submitButton) submitButton.disabled = busy;
  if (googleButton) googleButton.disabled = busy;
  if (guestButton) guestButton.disabled = busy;

  if (message) showStatus(message);
}

function openPanel(nextMode) {
  if (!panel) {
    alert("Login panel could not be found. Please check index.html.");
    return;
  }

  mode = nextMode;
  panel.hidden = false;
  showStatus("");

  if (mode === "register") {
    title.textContent = "Create your account";
    description.textContent =
      "Join NICOLA TESLA AI and create your personal account.";

    nameInput.hidden = false;
    nameInput.required = true;

    if (nameLabel) nameLabel.hidden = false;

    passwordInput.autocomplete = "new-password";
    submitButton.textContent = "Create account";
    switchButton.textContent = "Already have an account? Log in";
  } else {
    title.textContent = "Welcome back";
    description.textContent =
      "Log in to continue to NICOLA TESLA AI.";

    nameInput.hidden = true;
    nameInput.required = false;

    if (nameLabel) nameLabel.hidden = true;

    passwordInput.autocomplete = "current-password";
    submitButton.textContent = "Log in";
    switchButton.textContent = "Create an account";
  }

  panel.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

function closePanel() {
  if (panel) panel.hidden = true;
  showStatus("");
}

function friendlyError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "This email already has an account. Please log in.",

    "auth/invalid-email":
      "Please enter a valid email address.",

    "auth/weak-password":
      "Your password must contain at least 6 characters.",

    "auth/invalid-credential":
      "The email or password is incorrect.",

    "auth/user-not-found":
      "No account was found with this email address.",

    "auth/wrong-password":
      "The password is incorrect.",

    "auth/user-disabled":
      "This account has been disabled.",

    "auth/popup-closed-by-user":
      "Google login was cancelled. Please try again.",

    "auth/popup-blocked":
      "The browser blocked the Google login window. Try again.",

    "auth/unauthorized-domain":
      "This website domain is not authorized in Firebase.",

    "auth/network-request-failed":
      "Network error. Check your internet connection.",

    "auth/too-many-requests":
      "Too many attempts. Please wait and try again.",

    "auth/operation-not-allowed":
      "This login method is not enabled in Firebase.",

    "auth/account-exists-with-different-credential":
      "An account with this email already uses another login method.",

    "auth/invalid-api-key":
      "The Firebase API key is invalid. Check the Firebase configuration.",

    "auth/operation-not-supported-in-this-environment":
      "This browser does not support this login method."
  };

  return messages[code] ||
    error?.message ||
    "Something went wrong. Please try again.";
}

function updateAccountDisplay(user) {
  if (user) {
    currentUser = user;
    guestMode = false;

    if (accountInfo) {
      accountInfo.textContent =
        user.displayName || user.email || "Signed in";
    }

    if (logoutButton) logoutButton.hidden = false;
    if (loginButton) loginButton.hidden = true;
    if (registerButton) registerButton.hidden = true;

    closePanel();
  } else if (!guestMode) {
    currentUser = null;

    if (accountInfo) {
      accountInfo.textContent = "Guest access";
    }

    if (logoutButton) logoutButton.hidden = true;
    if (loginButton) loginButton.hidden = false;
    if (registerButton) registerButton.hidden = false;
  }

  window.dispatchEvent(
    new CustomEvent("nicola-auth-changed", {
      detail: {
        user: currentUser,
        isGuest: guestMode,
        ready: authReady
      }
    })
  );
}

async function waitForAuthReady() {
  if (authReady) return;

  await new Promise((resolve) => {
    const timeout = setTimeout(resolve, 10000);

    const unsubscribe = onAuthStateChanged(auth, () => {
      clearTimeout(timeout);
      unsubscribe();
      resolve();
    });
  });
}

/* Open login and registration */

loginButton?.addEventListener("click", () => {
  openPanel("login");
});

registerButton?.addEventListener("click", () => {
  openPanel("register");
});

closeButton?.addEventListener("click", closePanel);

switchButton?.addEventListener("click", () => {
  openPanel(mode === "login" ? "register" : "login");
});

/* Email registration and login */

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!emailInput || !passwordInput || !submitButton) {
    showStatus("The login form is incomplete.", true);
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const name = nameInput?.value.trim() || "";

  if (!email || !password) {
    showStatus("Enter your email and password.", true);
    return;
  }

  if (password.length < 6) {
    showStatus("Your password must contain at least 6 characters.", true);
    return;
  }

  if (mode === "register" && !name) {
    showStatus("Please enter your full name.", true);
    nameInput?.focus();
    return;
  }

  setBusy(true, mode === "register"
    ? "Creating your account..."
    : "Signing you in...");

  try {
    await waitForAuthReady();

    if (mode === "register") {
      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(result.user, {
        displayName: name
      });

      currentUser = result.user;
      guestMode = false;

      showStatus("Your account has been created successfully.");
    } else {
      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      currentUser = result.user;
      guestMode = false;

      showStatus("You are now signed in.");
    }

    updateAccountDisplay(currentUser);

    form.reset();

  } catch (error) {
    console.error("NICOLA TESLA AI authentication error:", error);
    showStatus(friendlyError(error), true);

  } finally {
    setBusy(false);
  }
});

/* Google login */

googleButton?.addEventListener("click", async () => {
  setBusy(true, "Connecting to Google...");

  try {
    await waitForAuthReady();

    const result = await signInWithPopup(
      auth,
      googleProvider
    );

    currentUser = result.user;
    guestMode = false;

    updateAccountDisplay(currentUser);
    closePanel();

  } catch (error) {
    console.error("Google login error:", error);

    if (error.code === "auth/popup-blocked") {
      try {
        await signInWithRedirect(auth, googleProvider);
        return;
      } catch (redirectError) {
        showStatus(friendlyError(redirectError), true);
      }
    } else {
      showStatus(friendlyError(error), true);
    }

  } finally {
    setBusy(false);
  }
});

/* Password reset */

forgotButton?.addEventListener("click", async () => {
  const email = emailInput?.value.trim();

  if (!email) {
    showStatus("Enter your email address first.", true);
    emailInput?.focus();
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);

    showStatus(
      "Password reset email sent. Please check your inbox."
    );

  } catch (error) {
    console.error("Password reset error:", error);
    showStatus(friendlyError(error), true);
  }
});

/* Guest access */

guestButton?.addEventListener("click", () => {
  guestMode = true;
  currentUser = null;

  if (accountInfo) {
    accountInfo.textContent = "Browsing as guest";
  }

  if (logoutButton) logoutButton.hidden = false;
  if (loginButton) loginButton.hidden = false;
  if (registerButton) registerButton.hidden = false;

  closePanel();

  window.dispatchEvent(
    new CustomEvent("nicola-auth-changed", {
      detail: {
        user: null,
        isGuest: true,
        ready: true
      }
    })
  );
});

/* Logout */

logoutButton?.addEventListener("click", async () => {
  try {
    await signOut(auth);

    guestMode = false;
    currentUser = null;

    updateAccountDisplay(null);
    openPanel("login");

  } catch (error) {
    console.error("Logout error:", error);
    showStatus(friendlyError(error), true);
  }
});

/* Restore login state when the page opens */

onAuthStateChanged(auth, (user) => {
  authReady = true;

  if (user) {
    updateAccountDisplay(user);
  } else {
    updateAccountDisplay(null);
  }
});

/* Complete Google redirect login if the browser used redirect */

getRedirectResult(auth)
  .then((result) => {
    if (result?.user) {
      currentUser = result.user;
      guestMode = false;
      updateAccountDisplay(currentUser);
    }
  })
  .catch((error) => {
    console.error("Google redirect login error:", error);
    showStatus(friendlyError(error), true);
  });

/* Public interface for the AI application */

window.NicolaTeslaAuth = {
  getCurrentUser: () => currentUser,

  isGuest: () => guestMode,

  isReady: () => authReady,

  getIdToken: async () => {
    return currentUser
      ? await currentUser.getIdToken()
      : null;
  },

  logout: async () => {
    guestMode = false;
    await signOut(auth);
  }
};

console.log("NICOLA TESLA AI authentication module loaded.");
