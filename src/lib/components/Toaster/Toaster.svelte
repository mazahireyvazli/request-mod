<script lang="ts">
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import Icon from "#lib/components/Icon/Icon.svelte";
</script>

<div class="toaster" role="status" aria-live="polite">
  {#each toasts.items as toast (toast.id)}
    <div class="toast">
      {#if toast.kind === "error"}<Icon name="alert" />{/if}
      <span>{toast.message}</span>
      {#if toast.action}
        {@const action = toast.action}
        <button
          class="action"
          onclick={() => {
            toasts.dismiss(toast.id);
            action.run();
          }}>{action.label}</button
        >
      {/if}
      <button class="close" aria-label="Dismiss" onclick={() => toasts.dismiss(toast.id)}>
        <Icon name="close" size={16} />
      </button>
    </div>
  {/each}
</div>

<style>
  .toaster {
    position: fixed;
    z-index: 20;
    inset: auto 1rem 1.25rem;
    display: grid;
    justify-items: center;
    gap: 0.5rem;
    pointer-events: none;
  }

  .toast {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    max-width: min(32rem, 100%);
    padding: 0.5rem 0.5rem 0.5rem 1rem;
    border-radius: var(--radius);
    background: var(--ink);
    color: var(--ink-inverse);
    font-size: 0.9375rem;
    box-shadow: var(--shadow-float);
    pointer-events: auto;
    animation: rise 0.18s ease-out;
  }

  .toast span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  button {
    display: inline-grid;
    place-items: center;
    min-width: 2rem;
    min-height: 2rem;
    border: 0;
    border-radius: var(--radius-s);
    background: none;
    cursor: pointer;
  }

  button:focus-visible {
    outline-color: currentColor;
  }

  .action {
    padding: 0 0.5rem;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  @keyframes rise {
    from {
      opacity: 0;
      translate: 0 8px;
    }
  }
</style>
