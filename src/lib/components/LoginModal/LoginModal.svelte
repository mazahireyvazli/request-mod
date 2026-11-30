<script lang="ts">
  import { PUBLIC_GOOGLE_OAUTH_WEB_CLIENT_ID } from "$app/env/public";
  import { page } from "$app/state";
  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { auth } from "#lib/client/firebase.ts";
  import Logo from "#lib/components/Logo/Logo.svelte";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import {
    createUserWithEmailAndPassword,
    GoogleAuthProvider,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithEmailAndPassword,
    signInWithPopup,
  } from "firebase/auth";

  const appContext = getAppContext();

  let authEmail = $state("");
  let authPassword = $state("");
  let authError = $state("");
  let authNotice = $state("");
  let showPassword = $state(false);
  let isRegistering = $state(page.params.mode === "new");
  let authLoading = $state(false);

  const ERRORS: Record<string, string> = {
    "auth/invalid-credential": "That email and password don't match. Try again or reset your password.",
    "auth/wrong-password": "That email and password don't match. Try again or reset your password.",
    "auth/user-not-found": "That email and password don't match. Try again or reset your password.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "An account with this email already exists. Sign in instead.",
    "auth/weak-password": "Use at least 6 characters for your password.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/network-request-failed": "Can't reach the server. Check your connection and try again.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  };

  const CANCELLED = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

  function describeError(error: any, fallback: string) {
    return ERRORS[error?.code] ?? fallback;
  }

  async function handleAuth(event: SubmitEvent) {
    event.preventDefault();
    if (!auth) return;

    authError = "";
    authNotice = "";
    if (!authEmail.trim() || !authPassword) {
      authError = "Enter your email and password.";
      return;
    }

    authLoading = true;
    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword);
      } else {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
      }
    } catch (err) {
      console.error(err);
      authError = describeError(err, isRegistering ? "Couldn't create your account." : "Couldn't sign you in.");
    } finally {
      authLoading = false;
    }
  }

  async function resetPassword() {
    if (!auth) return;

    authError = "";
    authNotice = "";
    if (!authEmail.trim()) {
      authError = "Enter your email first, then choose “Forgot password?” again.";
      return;
    }

    try {
      await sendPasswordResetEmail(auth, authEmail.trim());
      authNotice = "If that email has an account, a reset link is on its way.";
    } catch (err) {
      console.error(err);
      authError = describeError(err, "Couldn't send the reset email.");
    }
  }

  const extensionSignin = async () => {
    if (!auth) {
      return;
    }

    // launchWebAuthFlow works whether or not the browser profile is signed in to Chrome,
    // and in other Chromium browsers. getAuthToken does not.
    const redirectUri = chrome.identity.getRedirectURL();
    const nonce = crypto.randomUUID();
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.search = new URLSearchParams({
      client_id: PUBLIC_GOOGLE_OAUTH_WEB_CLIENT_ID,
      response_type: "id_token",
      redirect_uri: redirectUri,
      scope: "openid email profile",
      nonce,
      prompt: "select_account",
    }).toString();

    const responseUrl = await chrome.identity.launchWebAuthFlow({
      url: authUrl.toString(),
      interactive: true,
    });
    if (!responseUrl) {
      throw new Error("Google sign in was cancelled.");
    }

    const params = new URLSearchParams(new URL(responseUrl).hash.slice(1));
    const idToken = params.get("id_token");
    if (!idToken) {
      throw new Error(params.get("error_description") || params.get("error") || "No ID token returned by Google.");
    }

    return signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  };

  const browserSignin = async () => {
    if (!auth) {
      return;
    }

    const provider = new GoogleAuthProvider();
    provider.addScope("email");
    provider.setCustomParameters({
      prompt: "select_account",
    });

    const userCredential = await signInWithPopup(auth, provider);

    return userCredential;
  };

  async function handleGoogleSignIn() {
    if (!auth) return;
    authError = "";
    authNotice = "";
    authLoading = true;

    try {
      if (appContext.isExtension) {
        await extensionSignin();
      } else {
        await browserSignin();
      }
    } catch (err: any) {
      console.error("Google sign in failed:", err);
      if (!CANCELLED.has(err?.code)) {
        authError = describeError(err, err?.message || "Couldn't sign in with Google.");
      }
    } finally {
      authLoading = false;
    }
  }
</script>

<svelte:head><title>Sign in – Request Modifier Pro</title></svelte:head>

<div class="login">
  <div class="brand">
    <a class="logo" href="#/"><Logo /> Request Modifier Pro</a>
    <p class="line">Your rules, in every browser you sign in to.</p>
    <svg class="rail" viewBox="0 0 480 300" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
      <path d="M-40 70h190l90 160h280M-40 230h130" />
      <circle cx="372" cy="70" r="38" />
    </svg>
  </div>
  <div class="panel">
    <h1>{isRegistering ? "Create your account" : "Sign in"}</h1>
    <p class="lead">Change, block, and redirect browser requests. Your rules follow you to every device.</p>

    <button type="button" class="btn google" onclick={handleGoogleSignIn} disabled={authLoading}>
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      Continue with Google
    </button>

    <div class="or"><span>or use email</span></div>

    <form onsubmit={handleAuth} novalidate>
      <div class="field">
        <label for="email">Email</label>
        <input class="input" type="email" id="email" autocomplete="email" bind:value={authEmail} />
      </div>

      <div class="field">
        <div class="label-row">
          <label class="field-label" for="password">Password</label>
          {#if !isRegistering}
            <button type="button" class="btn-text" onclick={resetPassword}>Forgot password?</button>
          {/if}
        </div>
        <div class="password">
          <input
            class="input"
            type={showPassword ? "text" : "password"}
            id="password"
            autocomplete={isRegistering ? "new-password" : "current-password"}
            bind:value={authPassword}
          />
          <button
            type="button"
            class="btn-text"
            aria-pressed={showPassword}
            aria-label="Show password"
            onclick={() => (showPassword = !showPassword)}>{showPassword ? "Hide" : "Show"}</button
          >
        </div>
        {#if isRegistering}<p class="hint">At least 6 characters.</p>{/if}
      </div>

      <div role="alert">
        {#if authError}<p class="message error"><Icon name="alert" size={16} /> {authError}</p>{/if}
      </div>
      <div role="status">
        {#if authNotice}<p class="message">{authNotice}</p>{/if}
      </div>

      <button type="submit" class="btn btn-primary" disabled={authLoading}>
        {authLoading ? "One moment…" : isRegistering ? "Create account" : "Sign in"}
      </button>
    </form>

    <p class="switch-mode">
      {isRegistering ? "Already have an account?" : "New here?"}
      <button
        type="button"
        class="btn-text"
        onclick={() => {
          isRegistering = !isRegistering;
          authError = "";
          authNotice = "";
        }}>{isRegistering ? "Sign in" : "Create an account"}</button
      >
    </p>
  </div>
</div>

<style>
  .login {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    min-height: 100%;
    background: var(--surface);
  }

  .brand {
    position: relative;
    display: grid;
    grid-template-rows: auto 1fr;
    align-items: center;
    padding: 2rem clamp(1.5rem, 4vw, 3.5rem);
    overflow: hidden;
    background: var(--pine);
    color: var(--on-pine);
  }

  .brand .logo {
    display: inline-flex;
    align-items: center;
    gap: 0.625rem;
    font-weight: 700;
    text-decoration: none;
  }

  .brand :focus-visible {
    outline-color: var(--mint);
  }

  .line {
    position: relative;
    z-index: 1;
    align-self: start;
    max-width: 11ch;
    margin-top: 12vh;
    font-size: clamp(2.25rem, 4.2vw, 3.75rem);
    font-weight: 800;
    line-height: 1.02;
    letter-spacing: -0.035em;
  }

  .rail {
    position: absolute;
    inset: auto 0 6%;
    width: 100%;
  }

  .rail path {
    fill: none;
    stroke: var(--pine-line);
    stroke-width: 34;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .rail circle {
    fill: var(--mint);
  }

  .panel {
    align-self: center;
    justify-self: center;
    width: 100%;
    max-width: 27rem;
    padding: 2.5rem 1.5rem;
  }

  @media (max-width: 820px) {
    .login {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto 1fr;
    }

    .brand {
      display: block;
      padding: 1.25rem 1.5rem;
    }

    .line,
    .rail {
      display: none;
    }

    .panel {
      align-self: start;
    }
  }

  h1 {
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  .lead {
    margin: 0.5rem 0 1.5rem;
    color: var(--ink-soft);
  }

  .google,
  form .btn-primary {
    width: 100%;
    min-height: 2.75rem;
  }

  .google {
    border-color: var(--line-strong);
  }

  .or {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin: 1.25rem 0;
    color: var(--ink-soft);
    font-size: 0.875rem;
  }

  .or::before,
  .or::after {
    content: "";
    flex: 1;
    border-top: 1px solid var(--line);
  }

  form {
    display: grid;
    gap: 1rem;
  }

  form > [role]:empty {
    display: none;
  }

  .label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 1.5rem;
  }

  .label-row .btn-text {
    min-height: 1.5rem;
    padding: 0;
  }

  .password {
    position: relative;
  }

  .password .input {
    padding-right: 4rem;
  }

  .password .btn-text {
    position: absolute;
    inset: 0.25rem 0.375rem auto auto;
  }

  .message {
    display: flex;
    gap: 0.5rem;
    padding: 0.625rem 0.75rem;
    border-radius: var(--radius-s);
    background: var(--live-bg);
    font-size: 0.875rem;
  }

  .message.error {
    background: var(--stop-bg);
    color: var(--stop);
  }

  .message > :global(svg) {
    margin-top: 0.125rem;
  }

  .switch-mode {
    margin-top: 1.25rem;
    color: var(--ink-soft);
    font-size: 0.9375rem;
    text-align: center;
  }
</style>
