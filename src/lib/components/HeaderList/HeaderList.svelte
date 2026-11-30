<script lang="ts">
  import type { HeaderOperation } from "#lib/client/app_context.svelte.ts";

  import Icon from "#lib/components/Icon/Icon.svelte";
  import Switch from "#lib/components/Switch/Switch.svelte";
  import { COMMON_HEADERS, newHeader, OPERATIONS } from "#lib/utils/rules.ts";
  import { tick } from "svelte";

  interface Props {
    kind: "request" | "response";
    headers: HeaderOperation[];
    errors: Record<string, string>;
  }

  let { kind, headers = $bindable(), errors }: Props = $props();

  let list = $state<HTMLElement>();

  const title = $derived(kind === "request" ? "Request headers" : "Response headers");

  async function add() {
    headers.push(newHeader());
    await tick();
    list?.querySelector<HTMLInputElement>(".row:last-of-type .name")?.focus();
  }
</script>

<div class="group" bind:this={list}>
  <div class="head">
    <h3>{title}</h3>
    <p class="hint">
      {kind === "request" ? "Sent from the browser to the server." : "Received from the server, before the page sees them."}
    </p>
  </div>

  {#each headers as header, i (header)}
    {@const error = errors[`${kind}-${i}`]}
    <div class="row" class:row-off={header.isActive === false}>
      <Switch
        small
        checked={header.isActive !== false}
        label="Use this header"
        onchange={(checked) => (header.isActive = checked)}
      />
      <select class="input op" bind:value={header.operation} aria-label="Operation">
        {#each OPERATIONS as op (op.value)}
          <option value={op.value}>{op.label}</option>
        {/each}
      </select>
      <input
        class="input code name"
        type="text"
        list="{kind}-header-names"
        placeholder="Header name"
        aria-label="Header name"
        aria-invalid={!!error}
        aria-describedby={error ? `${kind}-${i}-error` : undefined}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        bind:value={header.header}
      />
      {#if header.operation !== "remove"}
        <input
          class="input code value"
          type="text"
          placeholder="Value"
          aria-label="Header value"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          bind:value={header.value}
        />
      {/if}
      <button
        type="button"
        class="btn-icon danger remove"
        aria-label="Delete {header.header || 'header'}"
        title="Delete"
        onclick={() => headers.splice(i, 1)}
      >
        <Icon name="trash" />
      </button>
      {#if error}<p class="field-error" id="{kind}-{i}-error">{error}</p>{/if}
    </div>
  {/each}

  <button type="button" class="btn-text" onclick={add}>
    <Icon name="plus" size={16} />
    Add {kind} header
  </button>

  <datalist id="{kind}-header-names">
    {#each COMMON_HEADERS[kind] as name (name)}<option value={name}></option>{/each}
  </datalist>
</div>

<style>
  .group {
    display: grid;
    justify-items: start;
    gap: 0.625rem;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 0.625rem;
  }

  h3 {
    font-size: 0.9375rem;
    font-weight: 650;
  }

  .row {
    display: grid;
    grid-template-columns: auto 6.5rem minmax(0, 1fr) minmax(0, 1.2fr) auto;
    grid-template-areas: "switch op name value remove" ". . error error error";
    align-items: center;
    gap: 0.375rem 0.5rem;
    width: 100%;
  }

  .row > :global(input[role="switch"]) {
    grid-area: switch;
    margin-right: 0.25rem;
  }

  .op {
    grid-area: op;
    padding: 0 0.5rem;
  }

  .name {
    grid-area: name;
  }

  .row:not(:has(.value)) .name {
    grid-column: name / value;
  }

  .value {
    grid-area: value;
  }

  .remove {
    grid-area: remove;
  }

  .field-error {
    grid-area: error;
  }

  .row-off .input {
    border-color: var(--line);
    color: var(--ink-soft);
  }

  .btn-text {
    margin-left: -0.375rem;
  }

  @media (max-width: 720px) {
    .row {
      grid-template-columns: auto minmax(0, 1fr) auto;
      grid-template-areas: "switch op remove" "name name name" "value value value" "error error error";
      padding: 0.625rem;
      border-radius: var(--radius-s);
      background: var(--sunken);
    }

    .row:not(:has(.value)) {
      grid-template-areas: "switch op remove" "name name name" "error error error";
    }

    .row:not(:has(.value)) .name {
      grid-area: name;
    }
  }
</style>
