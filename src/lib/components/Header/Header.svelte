<script lang="ts">
  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { storeExtensionEnabled } from "#lib/client/firestore.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import AccountMenu from "#lib/components/AccountMenu/AccountMenu.svelte";
  import Switch from "#lib/components/Switch/Switch.svelte";

  const appContext = getAppContext();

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
  <div class="inner">
    <a href="#/" class="logo" aria-label="Request Modifier Pro, all rules">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="7" fill="var(--ink)" />
        <path
          d="M6 10h7l3 8h6M6 18h4"
          fill="none"
          stroke="var(--ink-inverse)"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="21" cy="10" r="2.2" fill={appContext.isEnabled ? "#3dbb88" : "#e0a040"} />
      </svg>
      <span class="name">Request Modifier Pro</span>
    </a>

    {#if appContext.authUser && appContext.dbUser}
      <div class="right">
        <div class="master" class:paused={!appContext.isEnabled}>
          <span aria-hidden="true">{appContext.isEnabled ? "Rules on" : "Rules paused"}</span>
          <Switch checked={appContext.isEnabled} label="Apply rules in this browser" onchange={setEnabled} />
        </div>
        <AccountMenu />
      </div>
    {:else if appContext.authUser}
      <AccountMenu />
    {/if}
  </div>
</header>

<style>
  header {
    border-bottom: 1px solid var(--line);
    background: var(--surface);
  }

  .inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    max-width: 62rem;
    height: 3.75rem;
    margin: 0 auto;
    padding: 0 1.5rem;
  }

  .logo {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    font-weight: 700;
    text-decoration: none;
  }

  .right {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .master {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    color: var(--live);
    font-size: 0.875rem;
    font-weight: 650;
    white-space: nowrap;
  }

  .master.paused {
    color: var(--paused);
  }

  @media (max-width: 640px) {
    .inner {
      padding: 0 1rem;
    }

    .name {
      display: none;
    }
  }
</style>
