
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

// NICOLA TESLA AI Firebase configuration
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

    $("switchAuthMode").textContent =
      "Create an account";
  }
}

function closePanel() {
  if (!panel) return;

  panel.hidden = true;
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

    "auth/unauthorized-domain":
      "This website domain is not authorised in Firebase.",

    "auth/network-request-failed":
      "Network error. Please check your internet connection.",

    "auth/account-exists-with-different-credential":
      "This email is already registered using another sign-in method.",

    "auth/popup-closed-by-user":
      "Google sign-in was cancelled."
  };

  return messages[error.code] ||
    error.message ||
    "Something went wrong. Please try again.";
}

// Open login and registration panels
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

// Email registration and login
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
    console.error("Email authentication error:", error);
    showStatus(friendlyError(error), true);

  } finally {
    submitButton.disabled = false;
  }
});

// Google sign-in: use redirect for reliable mobile authentication
$("googleLogin")?.addEventListener("click", async () => {
  try {
    showStatus("Connecting to Google...");

    await setPersistence(auth, browserLocalPersistence);

    await signInWithRedirect(auth, googleProvider);

  } catch (error) {
    console.error("Google sign-in error:", error);
    showStatus(friendlyError(error), true);
  }
});

// Process the result after returning from Google
async function processGoogleRedirect() {
  try {
    const result = await getRedirectResult(auth);

    if (result && result.user) {
      currentUser = result.user;
      guestMode = false;

      closePanel();

      console.log(
        "Google sign-in successful:",
        result.user.email
      );
    }
  } catch (error) {
    console.error("Google redirect result error:", error);
    showStatus(friendlyError(error), true);
  }
}

// Password reset
$("forgotPassword")?.addEventListener("click", async () => {
  const email = emailInput.value.trim();

  if (!email) {
    showStatus("Enter your email address first.", true);
    emailInput.focus();
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);

    showStatus(
      "Password reset email sent. Check your inbox."
    );

  } catch (error) {
    console.error("Password reset error:", error);
    showStatus(friendlyError(error), true);
  }
});

// Guest access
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

  if ($("openLogin")) {
    $("openLogin").hidden = false;
  }

  if ($("openRegister")) {
    $("openRegister").hidden = false;
  }
});

// Logout
$("logoutButton")?.addEventListener("click", async () => {
  try {
    await signOut(auth);

    guestMode = false;
    currentUser = null;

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

    openPanel("login");

  } catch (error) {
    console.error("Logout error:", error);
    showStatus(friendlyError(error), true);
  }
});

// Keep the website interface synchronised with Firebase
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

// Public authentication helpers for the main application
window.NicolaTeslaAuth = {
  getCurrentUser: () => currentUser,

  isGuest: () => guestMode,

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

// Initialise redirect handling
processGoogleRedirect();

console.log(
  "NICOLA TESLA AI authentication initialised."
);
