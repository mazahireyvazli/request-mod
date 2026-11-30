<script lang="ts">
  import "@fontsource-variable/schibsted-grotesk/wght.css";
  import "@fontsource-variable/jetbrains-mono/wght.css";
  import "#lib/assets/css/global.css";

  import { onNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import favicon from "#lib/assets/favicon.svg";
  import { setAppContext, type DBUser, type RequestRule } from "#lib/client/app_context.svelte.ts";
  import { auth, db } from "#lib/client/firebase.ts";
  import { removeAllDNRRules, updateExtensionDNRRules } from "#lib/client/rules_manager.ts";
  import { latestOnly } from "#lib/utils/latest_only.ts";
  import { sameData } from "#lib/utils/same_data.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import Header from "#lib/components/Header/Header.svelte";
  import Toaster from "#lib/components/Toaster/Toaster.svelte";
  import { collection, doc, onSnapshot } from "firebase/firestore";
  import { onMount, type Component } from "svelte";
  import type { LayoutProps } from "./$types";

  let lazyLoginModalPromise = $state<Promise<{ default: Component }> | null>(null);
  function loadLoginModalComponent(): void {
    // Only trigger the network request if it hasn't been initialized yet
    if (!lazyLoginModalPromise) {
      lazyLoginModalPromise = import("#lib/components/LoginModal/LoginModal.svelte");
    }
  }

  const appContext = setAppContext();

  let syncAttempt = 0;

  // Remembered so visitors get the landing page at once instead of a loading screen
  const SESSION_KEY = "hasSession";
  let expectSession = $state(localStorage.getItem(SESSION_KEY) !== null);

  const signedOut = $derived(appContext.authUser === null || (appContext.authUser === undefined && !expectSession));
  // The extension's own page is only opened by people who already have it
  const showLanding = $derived(signedOut && !appContext.isExtension && page.route.id === "/");

  let lazyLandingPromise = $state<Promise<{ default: Component }> | null>(null);
  $effect(() => {
    if (showLanding) lazyLandingPromise ??= import("#lib/components/Landing/Landing.svelte");
    else if (signedOut) loadLoginModalComponent();
  });

  const { children }: LayoutProps = $props();

  onMount(() => {
    console.log("hydration complete", performance.now());

    setTimeout(
      () => {
        appContext.isInteractive = true;
      },
      performance.now() > 500 ? 0 : 500,
    );
  });

  $effect(() => {
    if (appContext.isInteractive) {
      console.log("interaction ready", performance.now());
    }
  });

  onNavigate((navigation) => {
    if (!document.startViewTransition || document.hidden) return;

    return new Promise((resolve) => {
      document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
    });
  });

  onMount(() => {
    if (!auth) return;

    return auth.onAuthStateChanged((user) => {
      const didSignOut = !user && !!appContext.authUser;
      if (user?.uid !== appContext.authUser?.uid) {
        // Never show or apply one account's rules under another
        appContext.rules = undefined;
        appContext.dbUser = undefined;
        appContext.loadError = false;
        appContext.sync = { status: "pending" };
        appliedKey = "";
      }

      appContext.authUser = user;
      if (user) localStorage.setItem(SESSION_KEY, "1");
      else localStorage.removeItem(SESSION_KEY);

      // Only on an actual sign-out: loading the site signed out must not stop rules that the
      // extension's own signed-in page applied.
      if (didSignOut) void stopRules();
    });
  });

  async function stopRules() {
    syncAttempt++; // ignore results of updates still in flight
    appliedKey = "";
    const result = await removeAllDNRRules();
    if (result.status === "applied") {
      toasts.show("Signed out. Rules stopped in this browser.");
    } else if (result.status === "error") {
      toasts.error("Signed out, but your rules may still be running. Turn off the extension to stop them.");
    }
  }

  function handleLoadError(error: unknown) {
    console.error("Failed to load account data:", error);
    appContext.loadError = true;
  }

  $effect(() => {
    if (!appContext.authUser || !db) {
      return;
    }

    const { uid, email } = appContext.authUser;
    return onSnapshot(
      doc(db, "users", uid),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.exists()) {
          appContext.dbUser = snapshot.data() as DBUser;
        } else if (!snapshot.metadata.fromCache) {
          // New accounts have no settings document until the switch is first used
          appContext.dbUser = { email: email ?? "", isExtensionEnabled: true };
        }
      },
      handleLoadError,
    );
  });

  $effect(() => {
    if (!appContext.authUser || !db) {
      return;
    }

    return onSnapshot(
      collection(db, "users", appContext.authUser.uid, "rules"),
      (snapshot) => {
const known = new Map((appContext.rules ?? []).map((rule) => [rule.id, rule]));
        appContext.rules = snapshot.docs.map((doc) => {
          // Our own edits come back as snapshots. Keep the object if nothing differs.
          const rule = doc.data() as RequestRule;
          const previous = known.get(rule.id);
          return previous && sameData(previous, rule) ? previous : rule;
        });
      },
      handleLoadError,
    );
  });

  /** What the browser was last told, to skip changes that don't affect it, such as a rename. */
  let appliedKey = "";

  const sync = latestOnly(async ({ key, rules }: { key: string; rules: RequestRule[] | null }) => {
    // Queued before a sign-out: those rules must stay stopped
    if (!appContext.authUser || key === appliedKey) return;

    const attempt = ++syncAttempt;
    const result = await (rules ? updateExtensionDNRRules(rules) : removeAllDNRRules());
    if (attempt !== syncAttempt) return;
    appliedKey = result.status === "applied" ? key : "";
    appContext.sync = result;
  });

  $effect(() => {
    const { rules, dbUser, isEnabled } = appContext;
    if (!dbUser || !rules) {
      return;
    }

    const active = isEnabled ? rules.filter((r) => r.isActive) : null;
    const key = JSON.stringify(active?.map(({ name: _, ...rest }) => rest) ?? null);
    void sync({ key, rules: active });
  });
</script>

<svelte:head>
  <link rel="icon" href={favicon} type="image/svg+xml" />
</svelte:head>

<div class="app-shell">
  {#if !signedOut}<Header />{/if}
  <main>
    {#if !auth}
      <div class="notice" role="alert">
        <h1>Firebase isn't configured</h1>
        <p>Add the PUBLIC_FIREBASE_ variables to .env, then rebuild.</p>
      </div>
    {:else if showLanding}
      {#if lazyLandingPromise}
        {#await lazyLandingPromise then { default: LazyLanding }}
          <LazyLanding />
        {/await}
      {/if}
    {:else if signedOut}
      {#if lazyLoginModalPromise}
        {#await lazyLoginModalPromise then { default: LazyLoginModal }}
          <LazyLoginModal />
        {/await}
      {/if}
    {:else if appContext.loadError && appContext.rules === undefined}
      <div class="notice" role="alert">
        <h1>Couldn't load your rules</h1>
        <p>Check your connection, then reload. If this keeps happening, sign out and back in.</p>
        <button class="btn" onclick={() => location.reload()}>Reload</button>
      </div>
    {:else if appContext.authUser === undefined || appContext.rules === undefined}
      <div class="page loading" role="status">
        <span class="visually-hidden">Loading your rules</span>
        {#each { length: 3 }, i (i)}
          <div class="placeholder"></div>
        {/each}
      </div>
    {:else}
      {@render children()}
    {/if}
  </main>
  <Toaster />
</div>

<style>
  .app-shell {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-areas: "header" "main";
    height: 100dvh;
  }

  main {
    grid-area: main;
    overflow-y: auto;
  }

  .loading {
    display: grid;
    gap: 0.75rem;
  }

  .placeholder {
    height: 6rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    /* Skip the flash on fast loads */
    opacity: 0;
    animation: appear 0.3s 0.3s forwards;
  }

  .notice {
    display: grid;
    justify-items: start;
    gap: 0.75rem;
    max-width: 32rem;
    margin: 4rem auto;
    padding: 0 1.5rem;
  }

  .notice h1 {
    font-size: 1.5rem;
  }

  @keyframes appear {
    to {
      opacity: 0.6;
    }
  }
</style>
