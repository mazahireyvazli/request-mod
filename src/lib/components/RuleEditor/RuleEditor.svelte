<script lang="ts">
  import type { RequestRule, ResourceType } from "#lib/client/app_context.svelte.ts";

  import { beforeNavigate, goto } from "$app/navigation";
  import ConfirmDialog from "#lib/components/ConfirmDialog/ConfirmDialog.svelte";
  import HeaderList from "#lib/components/HeaderList/HeaderList.svelte";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import RulePreview from "#lib/components/RuleEditor/RulePreview.svelte";
  import Switch from "#lib/components/Switch/Switch.svelte";
  import { newHeader, RESOURCE_TYPES, RULE_TYPES, suggestName, toDraft, validateRule } from "#lib/utils/rules.ts";
  import { buildUrlFilter, isHost, parseScope, toHost, type Scope } from "#lib/utils/url_filter.ts";
  import { tick, untrack } from "svelte";

  interface Props {
    initial: RequestRule;
    isNew?: boolean;
    onsave: (rule: RequestRule) => Promise<void>;
    ondelete?: () => void;
  }

  const { initial, isNew = false, onsave, ondelete }: Props = $props();

  // The draft is a copy: nothing reaches the browser until it's saved.
  const draft = $state(untrack(() => toDraft($state.snapshot(initial) as RequestRule)));
  const scope = $state<Scope>(untrack(() => (isNew ? { mode: "domain", value: "" } : parseScope(initial.urlFilter ?? ""))));

  if (untrack(() => isNew) && draft.type === "modifyHeaders" && draft.requestHeaders.length + draft.responseHeaders.length === 0) {
    draft.requestHeaders.push(newHeader());
  }

  const fingerprint = () => JSON.stringify([$state.snapshot(draft), $state.snapshot(scope)]);
  const original = fingerprint();
  const dirty = $derived(fingerprint() !== original);

  let form = $state<HTMLFormElement>();
  let saving = $state(false);
  let saveError = $state("");
  let attempted = $state(false);
  let leaving = false;
  let leaveTo = $state<string | null>(null);

  const errors = $derived(attempted ? validateRule(draft, scope) : {});
  const errorCount = $derived(Object.keys(errors).length);
  const suggestedName = $derived(suggestName(draft, scope));
  const scopeError = $derived(errors.scope);

  beforeNavigate((navigation) => {
    if (leaving || !dirty) return;
    navigation.cancel();
    // For a closing tab, cancel() makes the browser show its own prompt.
    if (navigation.to && navigation.type !== "leave") {
      leaveTo = navigation.to.url.hash || "#/";
    }
  });

  function leave() {
    leaving = true;
    void goto(leaveTo ?? "#/");
  }

  function setScopeMode(mode: Scope["mode"]) {
    // Carry the value across when it still makes sense
    if (mode === "domain" && scope.mode === "pattern") {
      const host = toHost(scope.value.replace(/^\|{1,2}/, "").replace(/^\*:\/\//, "").replace(/\^$/, ""));
      scope.value = isHost(host) ? host : "";
    }
    scope.mode = mode;
  }

  function toggleResourceType(type: ResourceType, checked: boolean) {
    draft.resourceTypes = checked ? [...draft.resourceTypes, type] : draft.resourceTypes.filter((t) => t !== type);
  }

  const allTypes = $derived(draft.resourceTypes.length === RESOURCE_TYPES.length);

  async function save(event?: Event) {
    event?.preventDefault();
    if (saving) return;

    if (scope.mode === "domain") scope.value = toHost(scope.value);

    attempted = true;
    saveError = "";
    await tick();
    if (errorCount > 0) {
      form?.querySelector<HTMLElement>("[aria-invalid='true'], .field-error")?.scrollIntoView({ block: "center" });
      form?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus({ preventScroll: true });
      return;
    }

    const rule = $state.snapshot(draft) as RequestRule;
    const clean = (h: RequestRule["requestHeaders"][number]) => ({ ...h, header: h.header.trim() });
    rule.name = rule.name.trim() || suggestedName;
    rule.urlFilter = buildUrlFilter(scope);
    rule.redirectUrl = rule.redirectUrl?.trim() ?? "";
    rule.requestHeaders = rule.requestHeaders.map(clean);
    rule.responseHeaders = rule.responseHeaders.map(clean);

    saving = true;
    try {
      await onsave(rule);
      leaving = true;
      await goto("#/");
    } catch (error) {
      console.error("Failed to save rule:", error);
      saveError = "Couldn't save the rule. Check your connection and try again.";
    } finally {
      saving = false;
    }
  }

  function onkeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      void save();
    }
  }
</script>

<svelte:window {onkeydown} />

<form class="page" bind:this={form} onsubmit={save} novalidate>
  <div class="bar">
    <a class="btn-text back" href="#/"><Icon name="back" size={16} /> All rules</a>
    <div class="bar-main">
      <h1>{isNew ? "New rule" : "Edit rule"}</h1>
      <div class="bar-actions">
        <div class="state">
          <span aria-hidden="true">{draft.isActive ? "On" : "Off"}</span>
          <Switch
            checked={draft.isActive}
            label="Rule is on"
            onchange={(checked) => (draft.isActive = checked)}
          />
        </div>
        <button type="submit" class="btn btn-primary" disabled={saving || (!isNew && !dirty)}>
          {saving ? "Saving…" : isNew ? "Create rule" : "Save changes"}
        </button>
      </div>
    </div>
    {#if saveError}
      <p class="field-error" role="alert">{saveError}</p>
    {:else if errorCount > 0}
      <p class="field-error" role="alert">
        {errorCount === 1 ? "Fix 1 problem below to save." : `Fix ${errorCount} problems below to save.`}
      </p>
    {/if}
  </div>

  <div class="columns">
    <div class="sections">
      <fieldset class="section">
        <legend>What should happen?</legend>
        <div class="types">
          {#each RULE_TYPES as type (type.value)}
            <label class="type {type.value}">
              <input type="radio" name="type" value={type.value} bind:group={draft.type} />
              <Icon name={type.icon} size={20} />
              <strong>{type.label}</strong>
              <span class="hint">{type.description}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <fieldset class="section">
        <legend>Which URLs?</legend>
        <div class="segmented">
          {#each [["domain", "One domain"], ["pattern", "URL pattern"], ["all", "All sites"]] as const as [mode, label] (mode)}
            <label>
              <input
                type="radio"
                name="scope"
                value={mode}
                checked={scope.mode === mode}
                onchange={() => setScopeMode(mode)}
              />
              {label}
            </label>
          {/each}
        </div>

        {#if scope.mode === "all"}
          {#if draft.type !== "modifyHeaders"}
            <p class="warn">
              <Icon name="alert" size={16} />
              This {draft.type === "block" ? "blocks" : "redirects"} every matching request on every site, including this
              dashboard.
            </p>
          {:else}
            <p class="hint">Applies to every site you visit.</p>
          {/if}
        {:else}
          <div class="field">
            <label class="visually-hidden" for="scope-value">
              {scope.mode === "domain" ? "Domain" : "URL pattern"}
            </label>
            <input
              id="scope-value"
              class="input code"
              type="text"
              placeholder={scope.mode === "domain" ? "api.example.com" : "example.com/api/*"}
              aria-invalid={!!scopeError}
              aria-describedby="scope-help"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              bind:value={scope.value}
              onblur={() => {
                if (scope.mode === "domain") scope.value = toHost(scope.value);
              }}
            />
            <div id="scope-help">
              {#if scopeError}<p class="field-error">{scopeError}</p>{/if}
              {#if scope.mode === "domain"}
                <p class="hint">Includes subdomains. You can paste a full URL.</p>
              {:else}
                <p class="hint">Matches any URL that contains this text.</p>
                <details>
                  <summary>Special characters</summary>
                  <dl>
                    <dt><code>*</code></dt>
                    <dd>Any text</dd>
                    <dt><code>||</code></dt>
                    <dd>At the start: this domain and its subdomains</dd>
                    <dt><code>|</code></dt>
                    <dd>Start or end of the URL</dd>
                    <dt><code>^</code></dt>
                    <dd>A separator such as / ? or :, or the end of the URL</dd>
                  </dl>
                </details>
              {/if}
            </div>
          </div>
        {/if}
      </fieldset>

      {#if draft.type === "redirect"}
        <fieldset class="section">
          <legend>Where should requests go?</legend>
          <div class="field">
            <label class="visually-hidden" for="redirect-url">Redirect to</label>
            <input
              id="redirect-url"
              class="input code"
              type="url"
              placeholder="https://mocks.example.com/users.json"
              aria-invalid={!!errors.redirectUrl}
              aria-describedby={errors.redirectUrl ? "redirect-error" : undefined}
              autocomplete="off"
              spellcheck="false"
              bind:value={draft.redirectUrl}
            />
            {#if errors.redirectUrl}<p class="field-error" id="redirect-error">{errors.redirectUrl}</p>{/if}
          </div>
        </fieldset>
      {:else if draft.type === "modifyHeaders"}
        <fieldset class="section">
          <legend>Which headers?</legend>
          {#if errors.headers}<p class="field-error">{errors.headers}</p>{/if}
          <div class="header-groups">
            <HeaderList kind="request" bind:headers={draft.requestHeaders} {errors} />
            <HeaderList kind="response" bind:headers={draft.responseHeaders} {errors} />
          </div>
        </fieldset>
      {/if}

      <fieldset class="section">
        <legend>Which kinds of request?</legend>
        <div class="chips">
          {#each RESOURCE_TYPES as type (type.value)}
            <label class="chip">
              <input
                type="checkbox"
                checked={draft.resourceTypes.includes(type.value)}
                onchange={(event) => toggleResourceType(type.value, event.currentTarget.checked)}
              />
              <span class="tick"><Icon name="check" size={14} /></span>
              {type.label}
            </label>
          {/each}
          <button
            type="button"
            class="btn-text"
            onclick={() => (draft.resourceTypes = allTypes ? [] : RESOURCE_TYPES.map((t) => t.value))}
          >
            {allTypes ? "Clear all" : "Select all"}
          </button>
        </div>
        {#if errors.resourceTypes}<p class="field-error">{errors.resourceTypes}</p>{/if}
      </fieldset>

      <div class="section">
        <div class="field">
          <label class="legend" for="rule-name">Name</label>
          <input
            id="rule-name"
            class="input"
            type="text"
            placeholder={suggestedName}
            autocomplete="off"
            bind:value={draft.name}
          />
          <p class="hint">Optional. Leave it empty to use the suggestion.</p>
        </div>
      </div>

      {#if ondelete}
        <button
          type="button"
          class="btn btn-danger delete"
          onclick={() => {
            leaving = true;
            ondelete();
          }}
        >
          <Icon name="trash" /> Delete rule
        </button>
      {/if}
    </div>

    <RulePreview rule={draft} {scope} />
  </div>
</form>

<ConfirmDialog
  open={leaveTo !== null}
  title="Discard your changes?"
  body="This rule has changes you haven't saved."
  confirmLabel="Discard changes"
  cancelLabel="Keep editing"
  onconfirm={leave}
  oncancel={() => (leaveTo = null)}
/>

<style>
  .page {
    padding-top: 0;
  }

  .bar {
    position: sticky;
    z-index: 5;
    top: 0;
    margin: 0 -0.5rem 1.5rem;
    padding: 1rem 0.5rem 0.75rem;
    border-bottom: 1px solid var(--line);
    background: var(--bg);
  }

  .back {
    margin-left: -0.375rem;
    color: var(--ink-soft);
  }

  .bar-main,
  .bar-actions,
  .state {
    display: flex;
    align-items: center;
  }

  .bar-main {
    justify-content: space-between;
    gap: 1rem;
  }

  .bar-actions {
    gap: 1.25rem;
  }

  .state {
    gap: 0.5rem;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .state span {
    min-width: 1.5rem;
    text-align: right;
  }

  h1 {
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.015em;
  }

  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 18rem;
    align-items: start;
    gap: 2.5rem;
  }

  .sections {
    display: grid;
    gap: 2.25rem;
  }

  .section {
    display: grid;
    justify-items: start;
    gap: 0.75rem;
  }

  .section > .field,
  .header-groups {
    width: 100%;
  }

  legend,
  .field > .legend {
    margin-bottom: 0.75rem;
    font-size: 1.0625rem;
    font-weight: 650;
  }

  .field > .legend {
    margin-bottom: 0.25rem;
  }

  .types {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.75rem;
    width: 100%;
  }

  .type {
    position: relative;
    display: grid;
    align-content: start;
    justify-items: start;
    padding: 0.875rem 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    cursor: pointer;
  }

  .type > :global(svg) {
    margin-bottom: 0.375rem;
    color: var(--ink-soft);
  }

  .type input {
    position: absolute;
    opacity: 0;
  }

  .type:hover {
    border-color: var(--line-strong);
  }

  .type:has(:checked) {
    border-color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--ink);
  }

  .type:has(:checked) > :global(svg) {
    color: var(--ink);
  }

  .type.block:has(:checked) > :global(svg) {
    color: var(--stop);
  }

  .type.redirect:has(:checked) > :global(svg) {
    color: var(--route);
  }

  .type:has(:focus-visible),
  .chip:has(:focus-visible) {
    outline: 2px solid var(--route);
    outline-offset: 2px;
  }

  .warn {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    color: var(--paused);
    font-size: 0.875rem;
    font-weight: 500;
  }

  .warn > :global(svg) {
    margin-top: 0.125rem;
  }

  details {
    margin-top: 0.375rem;
    font-size: 0.875rem;
  }

  summary {
    width: fit-content;
    font-weight: 600;
    cursor: pointer;
  }

  dl {
    display: grid;
    grid-template-columns: 2rem 1fr;
    gap: 0.25rem 0.5rem;
    margin: 0.5rem 0 0;
    color: var(--ink-soft);
  }

  dt {
    color: var(--ink);
  }

  dd {
    margin: 0;
  }

  .header-groups {
    display: grid;
    gap: 1.5rem;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .chip {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    min-height: 2.25rem;
    padding: 0 0.875rem;
    border: 1px solid var(--line-strong);
    border-radius: 2rem;
    background: var(--surface);
    color: var(--ink-soft);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  .chip input {
    position: absolute;
    opacity: 0;
  }

  .chip .tick {
    display: none;
  }

  .chip:has(:checked) {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--ink-inverse);
  }

  .chip:has(:checked) .tick {
    display: block;
  }

  .delete {
    justify-self: start;
  }

  @media (max-width: 860px) {
    .columns {
      grid-template-columns: minmax(0, 1fr);
      gap: 2rem;
    }
  }

  @media (max-width: 640px) {
    .page {
      padding-top: 0;
    }

    .types {
      grid-template-columns: 1fr;
      gap: 0.5rem;
    }

    .type {
      grid-template-columns: auto 1fr;
      column-gap: 0.75rem;
      padding: 0.75rem;
    }

    .type > :global(svg) {
      grid-row: span 2;
      margin: 0.125rem 0 0;
    }

    .segmented {
      display: flex;
      width: 100%;
    }

    .segmented label {
      flex: 1;
      padding: 0 0.25rem;
    }

    .bar-actions {
      gap: 0.75rem;
    }

    h1 {
      font-size: 1.25rem;
    }
  }
</style>
