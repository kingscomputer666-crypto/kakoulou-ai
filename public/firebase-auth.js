
"use strict";

/*
 * NICOLA TESLA AI
 * Firebase Authentication
 * Email/password, Google sign-in, guest access,
 * password reset, persistent sessions and logout.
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

/* Firebase project configuration */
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

/* Interface elements */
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

/* Detect mobile browsers */
const isMobile = () =>
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

/* Display messages */
function showStatus(message, isError = false) {
  if (!status) return;

  status.textContent = message;
  status.style.color = isError ? "#ff9999" : "#9de2ed";
}

/* Button loading state */
function setBusy(busy) {
  if (submitButton) submitButton.disabled = busy;
  if (googleButton) googleButton.disabled = busy;
  if (guestButton) guestButton.disabled = busy;
}

/* Open login or registration */
function openPanel(nextMode) {
  if (!panel) {
    alert("Login panel could not be found.");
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
}

function closePanel() {
  if (panel) panel.hidden = true;
  showStatus("");
}

/* Friendly Firebase errors */
function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use":
      "This email already has an account. Please log in.",

    "auth/invalid-email":
      "Please enter a valid email address.",

    "auth/weak-password":
      "Your password must contain at least 6 characters.",

    "auth/invalid-credential":
      "Your email or password is incorrect.",

    "auth/user-disabled":
      "This account has been disabled.",

    "auth/user-not-found":
      "No account was found with this email address.",

    "auth/wrong-password":
      "Your password is incorrect.",

    "auth/unauthorized-domain":
      "This website domain is not authorized in Firebase.",

    "auth/network-request-failed":
      "Network error. Please check your internet connection.",

    "auth/popup-blocked":
      "Google sign-in pop-up was blocked. Please try again.",

    "auth/popup-closed-by-user":
      "The Google sign-in window closed before login completed.",

    "auth/cancelled-popup-request":
      "Another Google sign-in request is already running.",

    "auth/operation-not-allowed":
      "This sign-in method is not enabled in Firebase.",

    "auth/too-many-requests":
      "Too many attempts. Please wait and try again.",

    "auth/account-exists-with-different-credential":
      "An account already exists with this email. Try logging in with your original method.",

    "auth/web-storage-unsupported":
      "Your browser does not support the storage needed for login."
  };

  return messages[error.code] ||
    error.message ||
    "Something went wrong. Please try again.";
}

/* Email/password account creation and login */
form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!authReady) {
    showStatus("Authentication is still loading. Please wait.", true);
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  setBusy(true);
  showStatus("Please wait...");

  try {
    if (mode === "register") {
      const name = nameInput.value.trim();

      if (!name) {
        throw new Error("Please enter your full name.");
      }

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

      showStatus("You are now logged in.");
    }

    form.reset();
    closePanel();

  } catch (error) {
    showStatus(friendlyError(error), true);

  } finally {
    setBusy(false);
  }
});

/*
 * Google sign-in:
 * Android and mobile browsers use redirect.
 * Desktop browsers use a pop-up.
 */
async function googleSignIn() {
  if (!authReady) {
    showStatus("Authentication is still loading. Please wait.", true);
    return;
  }

  setBusy(true);
  showStatus("Connecting to Google...");

  try {
    if (isMobile()) {
      await signInWithRedirect(auth, googleProvider);
      return;
    }

    const result = await signInWithPopup(auth, googleProvider);

    currentUser = result.user;
    guestMode = false;

    closePanel();

  } catch (error) {
    console.error("Google sign-in error:", error);

    if (
      error.code === "auth/popup-blocked" ||
      error.code === "auth/popup-closed-by-user"
    ) {
      try {
        showStatus("Opening secure Google sign-in...");
        await signInWithRedirect(auth, googleProvider);
        return;
      } catch (redirectError) {
        showStatus(friendlyError(redirectError), true);
      }
    } else {
      showStatus(friendlyError(error), true);
    }

    setBusy(false);
  }
}

googleButton?.addEventListener("click", googleSignIn);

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
});

/* Password reset */
forgotButton?.addEventListener("click", async () => {
  const email = emailInput.value.trim();

  if (!email) {
    showStatus("Enter your email address first.", true);
    emailInput.focus();
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showStatus("Password reset email sent. Please check your inbox.");

  } catch (error) {
    showStatus(friendlyError(error), true);
  }
});

/* Logout */
logoutButton?.addEventListener("click", async () => {
  try {
    await signOut(auth);

    guestMode = false;
    currentUser = null;

    if (accountInfo) {
      accountInfo.textContent = "Guest access";
    }

    logoutButton.hidden = true;

    if (loginButton) loginButton.hidden = false;
    if (registerButton) registerButton.hidden = false;

    openPanel("login");

  } catch (error) {
    showStatus(friendlyError(error), true);
  }
});

/* Interface buttons */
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

/* Google redirect result and Firebase session */
async function initializeAuthentication() {
  try {
    await setPersistence(auth, browserLocalPersistence);

    /*
     * Check whether Google has returned from redirect.
     * A null result is normal when no redirect was started.
     */
    const redirectResult = await getRedirectResult(auth);

    if (redirectResult?.user) {
      currentUser = redirectResult.user;
      guestMode = false;

      closePanel();

      console.log("Google sign-in completed successfully.");
    }

    authReady = true;

    onAuthStateChanged(auth, (user) => {
      currentUser = user;

      if (user) {
        guestMode = false;

        if (accountInfo) {
          accountInfo.textContent =
            user.displayName || user.email || "Signed in";
        }

        if (logoutButton) logoutButton.hidden = false;
        if (loginButton) loginButton.hidden = true;
        if (registerButton) registerButton.hidden = true;

      } else if (!guestMode) {
        if (accountInfo) {
          accountInfo.textContent = "Guest access";
        }

        if (logoutButton) logoutButton.hidden = true;
        if (loginButton) loginButton.hidden = false;
        if (registerButton) registerButton.hidden = false;
      }
    });

    console.log("NICOLA TESLA AI authentication initialized.");

  } catch (error) {
    authReady = true;

    console.error("Firebase initialization error:", error);

    showStatus(
      "Authentication error: " + friendlyError(error),
      true
    );
  }
}

/* Public authentication interface for the AI application */
window.NicolaTeslaAuth = {
  getCurrentUser: () => currentUser,

  isGuest: () => guestMode,

  getIdToken: async () => {
    return currentUser ? currentUser.getIdToken() : null;
  },

  logout: async () => {
    guestMode = false;
    currentUser = null;
    await signOut(auth);
  }
};

initializeAuthentication();
