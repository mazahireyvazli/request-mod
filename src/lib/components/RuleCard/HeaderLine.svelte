<script lang="ts">
  import type { HeaderOperation } from "#lib/client/app_context.svelte.ts";

  import { toasts } from "#lib/client/toasts.svelte.ts";
  import Switch from "#lib/components/Switch/Switch.svelte";
  import { Autosave } from "#lib/utils/autosave.ts";
  import { COMMON_HEADERS, operationInfo, OPERATIONS, validateHeader } from "#lib/utils/rules.ts";
  import { onDestroy, untrack } from "svelte";

  type Fields = Pick<HeaderOperation, "header" | "operation"> & { value: string };

  interface Props {
    kind: "request" | "response";
    header: HeaderOperation;
    ruleName: string;
    ruleOff: boolean;
    held: boolean;
    ontoggle: (isActive: boolean) => void;
    /** Resolves to "conflict" when the header changed elsewhere, and false when saving failed. */
    onsave: (original: HeaderOperation, updated: HeaderOperation) => Promise<boolean | "conflict">;
  }

  const { kind, header, ruleName, ruleOff, held, ontoggle, onsave }: Props = $props();
  const uid = $props.id();

  const fieldsOf = (h: HeaderOperation): Fields => ({ header: h.header, operation: h.operation, value: h.value ?? "" });
  const same = (a: Fields, b: Fields) => a.header === b.header && a.operation === b.operation && a.value === b.value;

  /** What's in the inputs, and what was last saved. */
  let draft = $state<Fields>(untrack(() => fieldsOf(header)));
  let saved: Fields = untrack(() => fieldsOf(header));

  let focused = $state(false);
  let atFocus: Fields = untrack(() => fieldsOf(header));
  let status = $state<"idle" | "saving" | "saved">("idle");
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  const op = $derived(operationInfo(draft.operation));
  const on = $derived(header.isActive !== false);
  const error = $derived(validateHeader(kind, draft));

  const autosave = new Autosave(() => void commit());

  /** Saves on their way. A failed one puts the old header back, which isn't a change from elsewhere. */
  let inFlight = 0;

  // Follow changes from elsewhere, unless the user is in the middle of one
  function follow() {
    const incoming = fieldsOf(header);
    if (inFlight > 0 || same(incoming, saved) || !same(draft, saved)) return;
    saved = incoming;
    draft = { ...incoming };
  }

  $effect(() => {
    void header;
    untrack(follow);
  });

  async function commit() {
    const updated = { ...$state.snapshot(draft), header: draft.header.trim() };
    if (same(updated, saved) || validateHeader(kind, updated)) return;

    const before = saved;
    saved = updated;
    status = "saving";
    clearTimeout(statusTimer);

    inFlight++;
    const ok = await onsave({ ...before, isActive: header.isActive }, { ...updated, isActive: header.isActive });
    inFlight--;
    if (ok === "conflict") {
      saved = fieldsOf(header);
      draft = { ...saved };
      status = "idle";
      return;
    }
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

  function onfocusin() {
    if (focused) return;
    focused = true;
    atFocus = { ...saved };
  }

  function onfocusout(event: FocusEvent) {
    if ((event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) return;
    focused = false;
    autosave.flush();
    // Switching windows isn't a decision to leave the field
    if (error && document.hasFocus()) {
      toasts.show(`${error} Kept “${saved.header}”.`);
      draft = { ...saved };
    } else if (!same(draft, saved)) {
      void commit();
    }
  }

  function onkeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (target.tagName !== "INPUT" || target.getAttribute("role") === "switch") return;
    if (event.key === "Enter") {
      autosave.flush();
      if (!error) target.blur();
    } else if (event.key === "Escape") {
      autosave.cancel();
      draft = { ...atFocus };
      void commit();
      target.blur();
    }
  }

  onDestroy(() => {
    autosave.flush();
    clearTimeout(statusTimer);
  });
</script>

<svelte:window onpagehide={() => autosave.flush()} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (focus and keys bubble from the fields) -->
<li
  class="line {draft.operation}"
  class:line-off={!on}
  class:rule-off={ruleOff}
  class:bad={focused && error}
  {onfocusin}
  {onfocusout}
  {onkeydown}
>
  <label class="sign" title={op.label}>
    <span aria-hidden="true">{op.sign}</span>
    <select
      aria-label="Action for {draft.header || 'header'}"
      bind:value={draft.operation}
      onchange={() => {
        autosave.cancel();
        void commit();
      }}
    >
      {#each OPERATIONS as option (option.value)}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
  </label>

  <input
    class="part name"
    type="text"
    list={focused ? `${uid}-names` : undefined}
    placeholder="Header name"
    aria-label="Header name in {ruleName}"
    aria-invalid={!!error}
    aria-describedby={focused && error ? `${uid}-error` : undefined}
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
    bind:value={draft.header}
    oninput={() => autosave.schedule()}
  />

  <input
    class="part value"
    type="text"
    placeholder={draft.operation === "remove" ? "" : "Empty"}
    title={focused ? undefined : draft.value}
    aria-label="Value of {draft.header || 'header'}"
    disabled={draft.operation === "remove"}
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
    value={draft.operation === "remove" ? "" : draft.value}
    oninput={(event) => {
      draft.value = event.currentTarget.value;
      autosave.schedule();
    }}
  />

  <span class="kind" class:saved={status === "saved"} role="status">
    {status === "saving" ? "Saving" : status === "saved" ? "Saved" : kind}
  </span>

  <Switch
    small
    checked={on}
    held={held || ruleOff}
    label="{on ? 'Turn off' : 'Turn on'} {header.header} in {ruleName}"
    onchange={ontoggle}
  />

  {#if focused}
    {#if error}<p class="error" id="{uid}-error" role="alert">{error}</p>{/if}
    <datalist id="{uid}-names">
      {#each COMMON_HEADERS[kind] as name (name)}<option value={name}></option>{/each}
    </datalist>
  {/if}
</li>

<style>
  .line {
    position: relative;
    display: grid;
    grid-template-columns: 2rem minmax(0, 2fr) minmax(0, 3fr) 4.25rem auto;
    grid-template-areas: "sign name value kind switch";
    align-items: center;
    gap: 0.25rem;
    min-height: 2.5rem;
    padding-right: 0.75rem;
  }

  .line + :global(.line) {
    border-top: 1px solid var(--line);
  }

  .sign {
    position: relative;
    display: grid;
    grid-area: sign;
    place-items: center;
    align-self: stretch;
    background: var(--route-bg);
    color: var(--route);
    font-family: var(--mono);
    font-weight: 700;
  }

  .line:first-child .sign {
    border-top-left-radius: 9px;
  }

  .line:last-child .sign {
    border-bottom-left-radius: 9px;
  }

  /* The real control, laid invisibly over the sign */
  .sign select {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .sign:hover {
    box-shadow: inset 0 0 0 1px currentColor;
  }

  .sign:has(:focus-visible) {
    outline: 2px solid var(--route);
    outline-offset: -2px;
  }

  .append .sign {
    background: var(--live-bg);
    color: var(--live);
  }

  .remove .sign {
    background: var(--stop-bg);
    color: var(--stop);
  }

  /* Same box whether or not it's being edited, so nothing moves */
  .part {
    width: 100%;
    min-width: 0;
    height: 2rem;
    padding: 0 0.5rem;
    border: 1px solid transparent;
    border-radius: 5px;
    background: none;
    font-family: var(--mono);
    font-size: 0.8125rem;
    font-variant-ligatures: none;
    text-overflow: ellipsis;
  }

  .part:not(:disabled):hover {
    border-color: var(--line);
    background: var(--sunken);
  }

  .part:focus {
    border-color: var(--live);
    outline: none;
    background: var(--bg);
    text-overflow: clip;
  }

  .part.name {
    grid-area: name;
    font-weight: 600;
  }

  .part.value {
    grid-area: value;
    color: var(--ink-soft);
  }

  .part.value:focus {
    color: var(--ink);
  }

  .bad .part.name,
  .part.name[aria-invalid="true"] {
    border-color: var(--stop);
  }

  .remove .part.name:not(:focus),
  .line-off .part:not(:focus) {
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
    grid-area: kind;
    color: var(--ink-soft);
    font-size: 0.8125rem;
    text-align: right;
  }

  .kind.saved {
    color: var(--live);
    font-weight: 600;
  }

  .line > :global(input[role="switch"]) {
    grid-area: switch;
    margin-left: 0.375rem;
  }

  /* Floats over the next row instead of pushing it */
  .error {
    position: absolute;
    z-index: 3;
    top: calc(100% - 2px);
    left: 2.25rem;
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
    .line {
      grid-template-columns: 2rem minmax(0, 1fr) auto;
      grid-template-areas: "sign name kind" "sign value switch";
      padding-block: 0.25rem;
    }

    .part {
      height: 2.5rem;
      font-size: 1rem;
    }

    .line > :global(input[role="switch"]) {
      justify-self: end;
    }
  }
</style>
