<script lang="ts">
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import { Autosave } from "#lib/utils/autosave.ts";
  import { validateRedirectUrl } from "#lib/utils/rules.ts";
  import { onDestroy, untrack } from "svelte";

  interface Props {
    url: string;
    ruleName: string;
    /** Resolves to false when saving failed. */
    onsave: (url: string) => Promise<boolean>;
  }

  const { url, ruleName, onsave }: Props = $props();

  let draft = $state(untrack(() => url));
  let saved = untrack(() => url);
  let atFocus = untrack(() => url);
  let focused = $state(false);
  let status = $state<"idle" | "saving" | "saved">("idle");
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  const error = $derived(validateRedirectUrl(draft));
  const autosave = new Autosave(() => void commit());

  /** Saves on their way. A failed one puts the old URL back, which isn't a change from elsewhere. */
  let inFlight = 0;

  // Follow changes from elsewhere, unless the user is in the middle of one
  function follow() {
    if (inFlight > 0 || url === saved || draft !== saved) return;
    saved = draft = url;
  }

  $effect(() => {
    void url;
    untrack(follow);
  });

  async function commit() {
    const updated = draft.trim();
    if (updated === saved || validateRedirectUrl(updated)) return;

    const before = saved;
    saved = updated;
    status = "saving";
    clearTimeout(statusTimer);

    inFlight++;
    const ok = await onsave(updated);
    inFlight--;

    if (!ok) {
      // Keep the text, so the next keystroke or blur tries again
      if (saved === updated) saved = before;
      status = "idle";
      return;
    }
    follow();
    if (saved === updated) {
      status = "saved";
      statusTimer = setTimeout(() => (status = "idle"), 1200);
    }
  }

  function onblur() {
    focused = false;
    autosave.flush();
    if (error && draft !== saved && document.hasFocus()) {
      toasts.show(`${error} Kept the previous URL.`);
      draft = saved;
    } else if (draft !== saved) {
      void commit();
    }
  }

  function onkeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (event.key === "Enter") {
      autosave.flush();
      if (!error) event.currentTarget.blur();
    } else if (event.key === "Escape") {
      autosave.cancel();
      draft = atFocus;
      void commit();
      event.currentTarget.blur();
    }
  }

  onDestroy(() => {
    autosave.flush();
    clearTimeout(statusTimer);
  });
</script>

<svelte:window onpagehide={() => autosave.flush()} />

<div class="row">
  <Icon name="redirect" size={15} />
  <input
    type="url"
    placeholder="https://mocks.example.com/users.json"
    title={focused ? undefined : draft}
    aria-label="Redirect {ruleName} to"
    aria-invalid={!!error}
    autocomplete="off"
    spellcheck="false"
    bind:value={draft}
    oninput={() => autosave.schedule()}
    onfocus={() => {
      focused = true;
      atFocus = saved;
    }}
    {onblur}
    {onkeydown}
  />
  <span class="status" role="status">{status === "saving" ? "Saving" : status === "saved" ? "Saved" : ""}</span>
  {#if focused && error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
  .row {
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) 4.25rem;
    align-items: center;
    gap: 0.25rem;
    min-height: 2.5rem;
    padding: 0 0.75rem 0 0.5rem;
    color: var(--route);
  }

  input {
    width: 100%;
    min-width: 0;
    height: 2rem;
    padding: 0 0.5rem;
    border: 1px solid transparent;
    border-radius: 5px;
    background: none;
    color: var(--ink);
    font-family: var(--mono);
    font-size: 0.8125rem;
    font-variant-ligatures: none;
    text-overflow: ellipsis;
  }

  input:hover {
    border-color: var(--line);
    background: var(--sunken);
  }

  input:focus {
    border-color: var(--live);
    outline: none;
    background: var(--bg);
    text-overflow: clip;
  }

  input[aria-invalid="true"] {
    border-color: var(--stop);
  }

  .status {
    color: var(--live);
    font-size: 0.8125rem;
    font-weight: 600;
    text-align: right;
  }

  .error {
    position: absolute;
    z-index: 3;
    top: calc(100% - 2px);
    left: 2rem;
    max-width: calc(100% - 3rem);
    padding: 0.375rem 0.625rem;
    border-radius: 6px;
    background: var(--stop);
    color: light-dark(#fff, #2a0b08);
    font-size: 0.8125rem;
    font-weight: 500;
    box-shadow: var(--shadow-float);
  }

  @media (max-width: 640px) {
    input {
      height: 2.5rem;
      font-size: 1rem;
    }
  }
</style>
