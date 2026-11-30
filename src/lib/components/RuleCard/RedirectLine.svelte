<script lang="ts">
  import Icon from "#lib/components/Icon/Icon.svelte";
  import QuickEdit from "#lib/components/QuickEdit/QuickEdit.svelte";
  import { validateRedirectUrl } from "#lib/utils/rules.ts";
  import { tick } from "svelte";

  interface Props {
    url: string;
    ruleName: string;
    /** Resolves to false when saving failed. */
    onsave: (url: string) => Promise<boolean>;
  }

  const { url, ruleName, onsave }: Props = $props();

  let draft = $state<string | null>(null);
  let error = $state("");
  let box = $state<HTMLDivElement>();

  async function edit() {
    draft = url;
    error = "";
    await tick();
    const input = box?.querySelector("input");
    input?.focus();
    input?.select();
  }

  async function close(returnFocus: boolean) {
    draft = null;
    if (!returnFocus) return;
    await tick();
    box?.querySelector<HTMLElement>("button")?.focus();
  }

  function save(via: "keyboard" | "blur") {
    if (draft === null) return true;

    const updated = draft.trim();
    if (updated !== url) {
      error = validateRedirectUrl(updated) ?? "";
      if (error) return false;

      void onsave(updated).then((saved) => {
        if (!saved && draft === null) draft = updated;
      });
    }

    void close(via === "keyboard");
    return true;
  }
</script>

<div bind:this={box}>
  {#if draft !== null}
    <QuickEdit label="Edit redirect of {ruleName}" {error} onsave={save} oncancel={() => close(true)}>
      <input
        class="input code"
        type="url"
        aria-label="Redirect to"
        aria-invalid={!!error}
        placeholder="https://mocks.example.com/users.json"
        autocomplete="off"
        spellcheck="false"
        bind:value={draft}
      />
    </QuickEdit>
  {:else}
    <div class="view">
      <Icon name="redirect" size={15} />
      <button title="Click to edit" aria-label="Edit redirect URL: {url || 'empty'}" onclick={edit}>
        {#if url}{url}{:else}<em>No target URL</em>{/if}
      </button>
    </div>
  {/if}
</div>

<style>
  .view {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    min-height: 2.25rem;
    padding: 0.125rem 0.75rem;
    color: var(--route);
  }

  button {
    min-width: 0;
    min-height: 1.75rem;
    padding: 0.125rem 0.375rem;
    border: 1px solid transparent;
    border-radius: 4px;
    background: none;
    color: var(--ink);
    font-family: var(--mono);
    font-size: 0.8125rem;
    text-align: left;
    overflow-wrap: anywhere;
    cursor: text;
  }

  button:hover {
    border-color: var(--line-strong);
    background: var(--surface);
  }

  @media (max-width: 640px) {
    button {
      min-height: 2.5rem;
    }
  }
</style>
