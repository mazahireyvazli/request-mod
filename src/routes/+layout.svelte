<script lang="ts">
  import "@fontsource-variable/schibsted-grotesk/wght.css";
  import "#lib/assets/css/global.css";

  import { onNavigate } from "$app/navigation";
  import favicon from "#lib/assets/favicon.svg";
  import { setAppContext, type DBUser, type RequestRule } from "#lib/client/app_context.svelte.ts";
  import { auth, db } from "#lib/client/firebase.ts";
  import { removeAllDNRRules, updateExtensionDNRRules } from "#lib/client/rules_manager.ts";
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
      if (!user) {
        loadLoginModalComponent();
      }
      const signedOut = !user && !!appContext.authUser;
      if (user?.uid !== appContext.authUser?.uid) {
        // Never show or apply one account's rules under another
        appContext.rules = undefined;
        appContext.dbUser = undefined;
        appContext.loadError = false;
        appContext.sync = { status: "pending" };
      }

      appContext.authUser = user;

      // Only on an actual sign-out: loading the site signed out must not stop rules that the
      // extension's own signed-in page applied.
      if (signedOut) void stopRules();
    });
  });

  async function stopRules() {
    syncAttempt++; // ignore results of updates still in flight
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
        appContext.rules = snapshot.docs.map((doc) => doc.data() as RequestRule);
      },
      handleLoadError,
    );
  });

  $effect(() => {
    const { rules, dbUser, isEnabled } = appContext;
    if (!dbUser || !rules) {
      return;
    }

    const attempt = ++syncAttempt;
    const request = isEnabled
      ? updateExtensionDNRRules($state.snapshot(rules).filter((r) => r.isActive))
      : removeAllDNRRules();

    void request.then((result) => {
      if (attempt === syncAttempt) appContext.sync = result;
    });
  });
</script>

<svelte:head>
  <link rel="icon" href={favicon} type="image/svg+xml" />
</svelte:head>

<div class="app-shell">
  <Header />
  <main>
    {#if !auth}
      <div class="notice" role="alert">
        <h1>Firebase isn't configured</h1>
        <p>Add the PUBLIC_FIREBASE_ variables to .env, then rebuild.</p>
      </div>
    {:else if appContext.authUser === null}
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
    height: 100dvh;
  }

  main {
    overflow-y: auto;
    scrollbar-gutter: stable;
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
