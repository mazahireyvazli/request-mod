<script lang="ts">
  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { storeExtensionEnabled } from "#lib/client/firestore.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import AccountMenu from "#lib/components/AccountMenu/AccountMenu.svelte";
  import Logo from "#lib/components/Logo/Logo.svelte";
  import Switch from "#lib/components/Switch/Switch.svelte";

  const appContext = getAppContext();

  const running = $derived(appContext.isEnabled && appContext.sync.status === "applied");
  const status = $derived.by(() => {
    if (!appContext.isEnabled) return "Rules paused";
    switch (appContext.sync.status) {
      case "applied":
        return "Rules active";
      case "error":
        return "Changes not applied";
      case "unreachable":
        return "Extension not found";
      default:
        return "Checking extension";
    }
  });

  async function setEnabled(enabled: boolean) {
    if (!appContext.authUser) return;
    try {
      await storeExtensionEnabled(appContext.authUser.uid, enabled);
    } catch (error) {
      console.error("Failed to change the global switch:", error);
      toasts.error(`Couldn't ${enabled ? "resume" : "pause"} your rules. Try again.`);
    }
  }
</script>

<header>
  <a href="#/" class="logo" aria-label="Request Modifier Pro, all rules">
    <Logo paused={!appContext.isEnabled} />
    <span class="name">Request Modifier Pro</span>
  </a>

  {#if appContext.authUser}
    <div class="right">
      {#if appContext.dbUser}
        <div class="master" class:paused={!appContext.isEnabled} class:live={running}>
          <span class="dot"></span>
          <span role="status">{status}</span>
          <Switch checked={appContext.isEnabled} label="Apply rules" onchange={setEnabled} />
        </div>
      {/if}
      <AccountMenu />
    </div>
  {/if}
</header>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    height: 4rem;
    padding: 0 clamp(1rem, 4vw, 3.5rem);
    background: var(--pine);
    color: var(--on-pine);
  }

  header :global(:focus-visible) {
    outline-color: var(--mint);
  }

  .logo,
  .right,
  .master {
    display: flex;
    align-items: center;
  }

  .logo {
    gap: 0.625rem;
    font-weight: 700;
    text-decoration: none;
  }

  .right {
    gap: 1.25rem;
  }

  .master {
    gap: 0.625rem;
    font-size: 0.875rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .master :global(input[role="switch"]) {
    margin-left: 0.25rem;
    background: var(--pine-line);
  }

  .master :global(input[role="switch"]::before) {
    background: var(--on-pine);
  }

  .master :global(input[role="switch"]:checked) {
    background: var(--mint);
  }

  .master :global(input[role="switch"]:checked::before) {
    background: var(--pine-deep);
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--on-pine-soft);
  }

  .live .dot {
    background: var(--mint);
  }

  .paused .dot {
    background: #f0b95f;
  }

  @media (max-width: 640px) {
    .name,
    .dot {
      display: none;
    }

    .right {
      gap: 0.75rem;
    }
  }
</style>
