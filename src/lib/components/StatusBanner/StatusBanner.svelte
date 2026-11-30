<script lang="ts">
  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { storeExtensionEnabled } from "#lib/client/firestore.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import { EXTENSION_URL } from "#lib/config.ts";
  import Icon from "#lib/components/Icon/Icon.svelte";

  const appContext = getAppContext();

  // Chrome names the offending rule by its numeric id
  const rejectedRule = $derived.by(() => {
    if (appContext.sync.status !== "error") return;
    const id = /\bid (\d+)/i.exec(appContext.sync.message)?.[1];
    return id ? appContext.rules?.find((r) => r.dnrId === Number(id)) : undefined;
  });

  async function resume() {
    if (!appContext.authUser) return;
    try {
      await storeExtensionEnabled(appContext.authUser.uid, true);
    } catch (error) {
      console.error("Failed to resume rules:", error);
      toasts.error("Couldn't resume your rules. Try again.");
    }
  }
</script>

{#if appContext.sync.status === "error"}
  <div class="banner stop" role="alert">
    <Icon name="alert" />
    <div class="text">
      <strong>Chrome couldn't apply your latest change.</strong>
      {#if rejectedRule}
        <span>The problem is in “{rejectedRule.name}”. Fix it or turn it off. Until then, your earlier rules keep running.</span>
      {:else}
        <span>Turn off the rule you changed last. Until then, your earlier rules keep running.</span>
      {/if}
      {#if appContext.sync.message}<code>{appContext.sync.message}</code>{/if}
    </div>
    {#if rejectedRule}<a class="btn" href="#/rules/edit/{rejectedRule.id}">Edit rule</a>{/if}
  </div>
{:else if !appContext.isEnabled}
  <div class="banner paused" role="status">
    <Icon name="pause" />
    <div class="text">
      <strong>Your rules are paused.</strong>
      <span>Requests go through unchanged until you turn them back on.</span>
    </div>
    <button class="btn" onclick={resume}>Turn rules on</button>
  </div>
{:else if appContext.sync.status === "unreachable"}
  <div class="banner" role="status">
    <Icon name="alert" />
    <div class="text">
      <strong>Your rules are saved, but not running in this browser yet.</strong>
      <span>Install or turn on the extension in Chrome, then reload this page.</span>
    </div>
    {#if EXTENSION_URL}<a class="btn" href={EXTENSION_URL}>Get the extension</a>{/if}
    <button class="btn" onclick={() => location.reload()}>Reload page</button>
  </div>
{/if}

<style>
  .banner {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-bottom: 1.5rem;
    padding: 0.75rem 1rem;
    border-radius: var(--radius);
    background: light-dark(#e1ebe6, #1e2c26);
    font-size: 0.9375rem;
  }

  .text {
    display: grid;
    flex: 1 1 16rem;
    min-width: 0;
  }

  code {
    margin-top: 0.25rem;
    overflow-wrap: anywhere;
  }

  .paused {
    background: var(--paused-bg);
  }

  .stop {
    background: var(--stop-bg);
  }

  .paused > :global(svg) {
    color: var(--paused);
  }

  .stop > :global(svg) {
    color: var(--stop);
  }
</style>
