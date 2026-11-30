<script lang="ts">
  import type { HeaderOperation } from "#lib/client/app_context.svelte.ts";

  import QuickEdit from "#lib/components/QuickEdit/QuickEdit.svelte";
  import Switch from "#lib/components/Switch/Switch.svelte";
  import { COMMON_HEADERS, operationInfo, OPERATIONS, validateHeader } from "#lib/utils/rules.ts";
  import { tick } from "svelte";

  interface Props {
    kind: "request" | "response";
    header: HeaderOperation;
    ruleName: string;
    ruleOff: boolean;
    held: boolean;
    ontoggle: (isActive: boolean) => void;
    /** Resolves to false when saving failed. */
    onsave: (original: HeaderOperation, updated: HeaderOperation) => Promise<boolean>;
  }

  const { kind, header, ruleName, ruleOff, held, ontoggle, onsave }: Props = $props();
  const uid = $props.id();

  let editing = $state(false);
  // Never null: input bindings still read it once while the form is being removed
  let draft = $state<HeaderOperation>({ header: "", operation: "set", value: "" });
  let original: HeaderOperation | null = null;
  let error = $state("");
  let row = $state<HTMLLIElement>();

  const op = $derived(operationInfo(header.operation));
  const on = $derived(header.isActive !== false);

  async function edit(field: "name" | "value") {
    original = $state.snapshot(header) as HeaderOperation;
    draft = { ...original, value: original.value ?? "" };
    editing = true;
    error = "";
    await tick();
    const input = row?.querySelector<HTMLInputElement>(`input.${field}`);
    input?.focus();
    input?.select();
  }

  async function close(returnFocus: boolean) {
    editing = false;
    if (!returnFocus) return;
    await tick();
    row?.querySelector<HTMLElement>("button")?.focus();
  }

  function save(via: "keyboard" | "blur") {
    if (!editing || !original) return true;

    const before = original;
    const updated = { ...($state.snapshot(draft) as HeaderOperation), header: draft.header.trim() };
    const unchanged =
      updated.header === before.header &&
      updated.operation === before.operation &&
      (updated.value ?? "") === (before.value ?? "");

    if (!unchanged) {
      error = validateHeader(kind, updated) ?? "";
      if (error) return false;

      void onsave(before, updated).then((saved) => {
        // Give the typed text back so it isn't lost
        if (!saved && !editing) {
          original = before;
          draft = updated;
          editing = true;
        }
      });
    }

    void close(via === "keyboard");
    return true;
  }
</script>

<li bind:this={row} class="line {header.operation}" class:line-off={!on} class:rule-off={ruleOff}>
  {#if editing}
    <QuickEdit label="Edit {header.header} in {ruleName}" {error} onsave={save} oncancel={() => close(true)}>
      <select class="input op" bind:value={draft.operation} aria-label="Operation">
        {#each OPERATIONS as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <input
        class="input code name"
        type="text"
        list="{uid}-names"
        placeholder="Header name"
        aria-label="Header name"
        aria-invalid={!!error}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        bind:value={draft.header}
      />
      {#if draft.operation !== "remove"}
        <input
          class="input code value"
          type="text"
          placeholder="Value"
          aria-label="Header value"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          bind:value={draft.value}
        />
      {/if}
      <datalist id="{uid}-names">
        {#each COMMON_HEADERS[kind] as name (name)}<option value={name}></option>{/each}
      </datalist>
    </QuickEdit>
  {:else}
    <div class="view">
      <span class="sign" title={op.label} aria-label={op.label} role="img">{op.sign}</span>
      <div class="text">
        <button
          class="part name"
          title="Click to edit"
          aria-label="Edit header name {header.header}"
          onclick={() => edit("name")}>{header.header}</button
        >
        {#if header.operation !== "remove"}
          <button
            class="part value"
            title={header.value || "Click to add a value"}
            aria-label="Edit value of {header.header}: {header.value || 'empty'}"
            onclick={() => edit("value")}
          >
            {#if header.value}{header.value}{:else}<em>empty</em>{/if}
          </button>
        {/if}
      </div>
      <span class="kind">{kind}</span>
      <Switch
        small
        checked={on}
        held={held || ruleOff}
        label="{on ? 'Turn off' : 'Turn on'} {header.header} in {ruleName}"
        onchange={ontoggle}
      />
    </div>
  {/if}
</li>

<style>
  .line + :global(.line) {
    border-top: 1px solid var(--line);
  }

  .view {
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.25rem;
    padding-right: 0.75rem;
  }

  .sign {
    display: grid;
    place-items: center;
    align-self: stretch;
    background: var(--route-bg);
    color: var(--route);
    font-family: var(--mono);
    font-weight: 700;
  }

  .append .sign {
    background: var(--live-bg);
    color: var(--live);
  }

  .remove .sign {
    background: var(--stop-bg);
    color: var(--stop);
  }

  .text {
    display: flex;
    min-width: 0;
  }

  .part {
    min-height: 1.75rem;
    padding: 0 0.375rem;
    overflow: hidden;
    border: 1px solid transparent;
    border-radius: 4px;
    background: none;
    font-family: var(--mono);
    font-size: 0.8125rem;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: text;
  }

  .part:hover {
    border-color: var(--line-strong);
    background: var(--surface);
  }

  .part:focus-visible {
    outline-offset: -2px;
  }

  .part.name {
    flex: 0 1 auto;
    font-weight: 600;
  }

  .part.value {
    flex: 0 1 auto;
    min-width: 4rem;
    color: var(--ink-soft);
  }

  .remove .part.name,
  .line-off .part {
    text-decoration: line-through;
  }

  .line-off .part,
  .rule-off .part {
    color: var(--ink-soft);
  }

  .line-off .sign,
  .rule-off .sign {
    background: none;
    color: var(--ink-soft);
  }

  .kind {
    margin-right: 0.25rem;
    color: var(--ink-soft);
    font-size: 0.8125rem;
  }

  .input.op {
    flex: 0 0 6rem;
    width: auto;
    padding: 0 0.5rem;
  }

  .input.name {
    flex: 1 1 40%;
  }

  .input.value {
    flex: 1 1 60%;
  }

  @media (max-width: 720px) {
    .input:is(.op, .name, .value) {
      flex: none;
      width: 100%;
    }
  }

  @media (max-width: 640px) {
    .view {
      min-height: 2.75rem;
    }

    .text {
      flex-direction: column;
      align-items: flex-start;
      padding: 0.25rem 0;
    }

    .part {
      max-width: 100%;
      min-height: 2.25rem;
    }

    .part.name {
      white-space: normal;
      overflow-wrap: anywhere;
    }
  }
</style>
