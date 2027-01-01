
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

const $ = id => document.getElementById(id);

const panel = $("authPanel");
const form = $("authForm");
const title = $("authTitle");
const description = $("authDescription");
const nameInput = $("authName");
const emailInput = $("authEmail");
const passwordInput = $("authPassword");
const submitButton = $("authSubmit");
const status = $("authStatus");
const accountInfo = $("accountInfo");

let mode = "login";
let currentUser = null;
let guestMode = false;

const isMobile = /Android|iPhone|iPad|iPod/i.test(
  navigator.userAgent
);

function showStatus(message, error = false) {
  if (!status) return;

  status.textContent = message;
  status.style.color = error ? "#ff9b9b" : "#9cc8d8";
}

function openPanel(nextMode) {
  if (!panel) return;

  mode = nextMode;
  panel.hidden = false;
  showStatus("");

  if (mode === "register") {
    title.textContent = "Create your account";
    description.textContent = "Join NICOLA TESLA AI.";
    nameInput.hidden = false;
    nameInput.required = true;
    passwordInput.autocomplete = "new-password";
    submitButton.textContent = "Create account";
    $("switchAuthMode").textContent =
      "Already have an account? Log in";
  } else {
    title.textContent = "Welcome back";
    description.textContent = "Log in to NICOLA TESLA AI.";
    nameInput.hidden = true;
    nameInput.required = false;
    passwordInput.autocomplete = "current-password";
    submitButton.textContent = "Log in";
    $("switchAuthMode").textContent = "Create an account";
  }
}

function closePanel() {
  if (panel) panel.hidden = true;
  showStatus("");
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use":
      "This email already has an account. Please log in.",
    "auth/invalid-email":
      "Please enter a valid email address.",
    "auth/weak-password":
      "Choose a stronger password with at least 6 characters.",
    "auth/invalid-credential":
      "Email or password is incorrect.",
    "auth/user-disabled":
      "This account has been disabled.",
    "auth/popup-closed-by-user":
      "Google sign-in was cancelled.",
    "auth/popup-blocked":
      "Google popup was blocked. Please try again.",
    "auth/network-request-failed":
      "Network error. Please check your internet connection.",
    "auth/unauthorized-domain":
      "This website domain is not authorised in Firebase.",
    "auth/operation-not-allowed":
      "This sign-in method is not enabled in Firebase.",
    "auth/invalid-action-code":
      "The Google sign-in action is invalid. Please try again."
  };

  return messages[error.code] ||
    error.message ||
    "Something went wrong. Please try again.";
}

// Email and password buttons.
$("openLogin")?.addEventListener("click", () => {
  openPanel("login");
});

$("openRegister")?.addEventListener("click", () => {
  openPanel("register");
});

$("closeAuth")?.addEventListener("click", closePanel);

$("switchAuthMode")?.addEventListener("click", () => {
  openPanel(mode === "login" ? "register" : "login");
});

form?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  submitButton.disabled = true;
  showStatus("Please wait...");

  try {
    await setPersistence(auth, browserLocalPersistence);

    if (mode === "register") {
      const name = nameInput.value.trim();

      if (!name) {
        throw new Error("Please enter your name.");
      }

      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(result.user, {
        displayName: name
      });

      showStatus("Your account has been created successfully.");
    } else {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      showStatus("You are now logged in.");
    }

    form.reset();
    closePanel();

  } catch (error) {
    showStatus(friendlyError(error), true);

  } finally {
    submitButton.disabled = false;
  }
});

// Google sign-in.
$("googleLogin")?.addEventListener("click", async () => {
  showStatus("Connecting to Google...");

  try {
    await setPersistence(auth, browserLocalPersistence);

    if (isMobile) {
      // Android and iPhone use redirect instead of popup.
      await signInWithRedirect(auth, googleProvider);
      return;
    }

    // Desktop browsers use popup.
    await signInWithPopup(auth, googleProvider);
    closePanel();

  } catch (error) {
    showStatus(friendlyError(error), true);
  }
});

// Process the Google redirect when the visitor returns.
async function processGoogleRedirect() {
  try {
    const result = await getRedirectResult(auth);

    if (result && result.user) {
      currentUser = result.user;
      guestMode = false;
      closePanel();

      if (accountInfo) {
        accountInfo.textContent =
          result.user.displayName ||
          result.user.email ||
          "Signed in";
      }

      console.log("Google sign-in completed successfully.");

    }
  } catch (error) {
    console.error("Google redirect error:", error);
    showStatus(friendlyError(error), true);
  }
}

// Password reset.
$("forgotPassword")?.addEventListener("click", async () => {
  const email = emailInput.value.trim();

  if (!email) {
    showStatus("Enter your email address first.", true);
    emailInput.focus();
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showStatus("Password reset email sent. Check your inbox.");
  } catch (error) {
    showStatus(friendlyError(error), true);
  }
});

// Guest access.
$("guestLogin")?.addEventListener("click", () => {
  guestMode = true;
  currentUser = null;

  if (accountInfo) {
    accountInfo.textContent = "Browsing as guest";
  }

  closePanel();

  if ($("logoutButton")) {
    $("logoutButton").hidden = false;
  }
});

// Logout.
$("logoutButton")?.addEventListener("click", async () => {
  try {
    await signOut(auth);

    guestMode = false;
    currentUser = null;

    if (accountInfo) {
      accountInfo.textContent = "Guest access";
    }

    $("logoutButton").hidden = true;
    $("openLogin").hidden = false;
    $("openRegister").hidden = false;

    openPanel("login");

  } catch (error) {
    showStatus(friendlyError(error), true);
  }
});

// Track signed-in users.
onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    guestMode = false;

    if (accountInfo) {
      accountInfo.textContent =
        user.displayName || user.email || "Signed in";
    }

    if ($("logoutButton")) {
      $("logoutButton").hidden = false;
    }

    if ($("openLogin")) {
      $("openLogin").hidden = true;
    }

    if ($("openRegister")) {
      $("openRegister").hidden = true;
    }

  } else if (!guestMode) {
    if (accountInfo) {
      accountInfo.textContent = "Guest access";
    }

    if ($("logoutButton")) {
      $("logoutButton").hidden = true;
    }

    if ($("openLogin")) {
      $("openLogin").hidden = false;
    }

    if ($("openRegister")) {
      $("openRegister").hidden = false;
    }
  }
});

// Finish any pending Google redirect.
processGoogleRedirect();

window.NicolaTeslaAuth = {
  getCurrentUser: () => currentUser,
  isGuest: () => guestMode,

  getIdToken: async () => {
    return currentUser ? currentUser.getIdToken() : null;
  },

  logout: async () => {
    guestMode = false;
    await signOut(auth);
  }
};

console.log("NICOLA TESLA AI authentication initialized.");
