<script lang="ts">
  import type { HeaderOperation, RequestRule } from "#lib/client/app_context.svelte.ts";

  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { deleteRuleWithUndo, duplicateRule, patchRule } from "#lib/client/rule_actions.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import HeroDemo from "#lib/components/Landing/HeroDemo.svelte";
  import RequestInspector from "#lib/components/RequestInspector/RequestInspector.svelte";
  import RuleCard from "#lib/components/RuleCard/RuleCard.svelte";
  import StatusBanner from "#lib/components/StatusBanner/StatusBanner.svelte";
  import { PersistedState } from "#lib/utils/persisted-state.ts";
  import { TEMPLATES, type RuleType } from "#lib/utils/rules.ts";

  const FILTERS: { value: RuleType | "all"; label: string }[] = [
    { value: "all", label: "All" },
    { value: "modifyHeaders", label: "Headers" },
    { value: "block", label: "Block" },
    { value: "redirect", label: "Redirect" },
  ];

  const appContext = getAppContext();

  let search = $state("");
  let filter = $state<RuleType | "all">("all");
  const panel = new PersistedState("tryRequestOpen", true);
  let matched = $state<Set<string> | null>(null);
  let searchInput = $state<HTMLInputElement>();

  // Newest first
  const rules = $derived([...(appContext.rules ?? [])].sort((a, b) => b.dnrId - a.dnrId));
  const onCount = $derived(rules.filter((r) => r.isActive).length);
  const shown = $derived.by(() => {
    const term = search.trim().toLowerCase();
    return rules.filter((rule) => {
      if (filter !== "all" && rule.type !== filter) return false;
      if (!term) return true;
      const headers = [...(rule.requestHeaders ?? []), ...(rule.responseHeaders ?? [])];
      return [rule.name, rule.urlFilter, rule.redirectUrl, ...headers.flatMap((h) => [h.header, h.value])].some((text) =>
        text?.toLowerCase().includes(term),
      );
    });
  });

  // While a request is being tried, the rules that act on it come first
  const ordered = $derived.by(() => {
    const hits = matched;
    return hits ? shown.toSorted((a, b) => Number(hits.has(b.id)) - Number(hits.has(a.id))) : shown;
  });

  const countOf = (type: RuleType | "all") =>
    type === "all" ? rules.length : rules.filter((r) => r.type === type).length;

  const summary = $derived(
    !appContext.isEnabled ? `${onCount} of ${rules.length} on, all paused` : `${onCount} of ${rules.length} on`,
  );

  const update = (rule: RequestRule, changes: Partial<RequestRule>) => patchRule(appContext, rule.id, changes);

  /** The stored headers, from the latest copy of the rule. */
  function headersOf(ruleId: string, kind: "request" | "response") {
    const rule = appContext.rules?.find((r) => r.id === ruleId);
    return (kind === "request" ? rule?.requestHeaders : rule?.responseHeaders) ?? [];
  }

  const keyOf = (kind: "request" | "response") => (kind === "request" ? "requestHeaders" : "responseHeaders");

  async function saveHeader(
    ruleId: string,
    kind: "request" | "response",
    index: number,
    original: HeaderOperation,
    updated: HeaderOperation,
  ) {
    const headers = headersOf(ruleId, kind);
    const current = headers[index];
    if (
      !current ||
      current.header !== original.header ||
      current.operation !== original.operation ||
      (current.value ?? "") !== (original.value ?? "")
    ) {
      toasts.error("This header changed on another device, so your edit wasn't saved.");
      return "conflict" as const;
    }

    const { header, operation, value } = updated;
    return patchRule(appContext, ruleId, {
      [keyOf(kind)]: headers.map((h, i) => (i === index ? { ...h, header, operation, value: value ?? "" } : h)),
    });
  }

  function toggleHeader(ruleId: string, kind: "request" | "response", index: number, isActive: boolean) {
    const headers = headersOf(ruleId, kind).map((h, i) => (i === index ? { ...h, isActive } : h));
    return patchRule(appContext, ruleId, { [keyOf(kind)]: headers });
  }

  function clearFilters() {
    search = "";
    filter = "all";
  }

  function onkeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    const typing = target.closest("input:not([type=checkbox], [type=radio]), textarea, select");
    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && searchInput) {
      event.preventDefault();
      searchInput.focus();
    }
  }
</script>

<svelte:head><title>Rules – Request Modifier Pro</title></svelte:head>
<svelte:window {onkeydown} />

<div class="frame" class:first-run={rules.length === 0} class:collapsed={rules.length > 0 && !panel.value}>
<div class="work">
  <StatusBanner />

  {#if rules.length === 0}
    <div class="empty">
      <h1>Create your first rule</h1>
      <p>A rule changes, blocks, or redirects the requests your browser makes. Pick a starting point.</p>
      <ul>
        {#each TEMPLATES as template (template.id)}
          <li>
            <a href="#/rules/create/{template.id}">
              <span class="start"><Icon name="plus" size={16} /></span>
              <strong>{template.title}</strong>
              <span class="hint">{template.description}</span>
            </a>
          </li>
        {/each}
      </ul>
      <a class="btn btn-primary" href="#/rules/create"><Icon name="plus" /> Start from a blank rule</a>
    </div>
  {:else}
    <div class="head">
      <div>
        <h1>Rules</h1>
        <p class="hint">{summary}</p>
      </div>
      <a class="btn btn-primary" href="#/rules/create"><Icon name="plus" /> New rule</a>
    </div>

    <div class="tools">
      <div class="search">
        <Icon name="search" size={16} />
        <input
          class="input"
          type="search"
          placeholder="Search rules, URLs, headers"
          aria-label="Search rules"
          aria-keyshortcuts="/"
          bind:this={searchInput}
          bind:value={search}
        />
      </div>
      <fieldset class="filters">
        <legend class="visually-hidden">Filter by type</legend>
        <div class="segmented">
          {#each FILTERS as option (option.value)}
            <label>
              <input type="radio" name="filter" value={option.value} bind:group={filter} />
              {option.label} <span class="count">{countOf(option.value)}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    </div>

    {#if shown.length === 0}
      <div class="none">
        <p><strong>No rules match.</strong></p>
        <button class="btn" onclick={clearFilters}>Clear search and filter</button>
      </div>
    {:else}
      <div class="list">
        {#each ordered as rule (rule.id)}
          <RuleCard
            {rule}
            held={!appContext.isEnabled}
            hit={matched ? matched.has(rule.id) : null}
            ontoggle={(isActive) => update(rule, { isActive })}
            ontoggleheader={(kind, index, isActive) => toggleHeader(rule.id, kind, index, isActive)}
            onsaveheader={(kind, index, original, updated) => saveHeader(rule.id, kind, index, original, updated)}
            onsaveredirect={(redirectUrl) => update(rule, { redirectUrl })}
            onduplicate={() => duplicateRule(appContext, $state.snapshot(rule) as RequestRule)}
            ondelete={() => deleteRuleWithUndo(appContext, $state.snapshot(rule) as RequestRule)}
          />
        {/each}
      </div>
    {/if}
  {/if}
</div>

{#if rules.length > 0}
  <aside class="side" aria-label="Try a request">
    <RequestInspector
      open={panel.value}
      ontoggle={(open) => (panel.value = open)}
      onresult={(result) => (matched = result)}
    />
  </aside>
{:else}
  <aside class="side" aria-label="How rules work">
    <div><HeroDemo /></div>
  </aside>
{/if}
</div>

<style>
  .first-run > .side {
    background: var(--pine);
  }

  @media (min-width: 1081px) {
    .collapsed > .work > :global(*) {
      max-width: 68rem;
      margin-inline: auto;
    }

    .collapsed {
      grid-template-columns: minmax(0, 1fr) 3.5rem;
    }

    .first-run {
      grid-template-columns: minmax(0, 1fr) minmax(26rem, 40%);
    }
  }

  @media (max-width: 1080px) {
    .first-run > .side {
      grid-row: 2;
    }
  }


  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  h1 {
    font-size: 2.25rem;
    font-weight: 800;
    line-height: 1.1;
    letter-spacing: -0.03em;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin: 1.25rem 0 1rem;
  }

  .search {
    position: relative;
    flex: 1 1 16rem;
  }

  .search > :global(svg) {
    position: absolute;
    top: 50%;
    left: 0.75rem;
    translate: 0 -50%;
    color: var(--ink-soft);
    pointer-events: none;
  }

  .search .input {
    padding-left: 2.25rem;
  }

  .filters {
    max-width: 100%;
  }

  .count {
    color: var(--ink-soft);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  .list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  .none {
    display: grid;
    justify-items: start;
    gap: 0.75rem;
    padding: 2rem 0;
  }

  .empty {
    display: grid;
    justify-items: start;
    gap: 1rem;
    max-width: 44rem;
    padding-top: 2rem;
  }

  .empty p {
    max-width: 34rem;
    color: var(--ink-soft);
    font-size: 1.0625rem;
  }

  .empty ul {
    position: relative;
    width: 100%;
    margin: 0.75rem 0;
    padding: 0;
    list-style: none;
  }

  .empty ul::before {
    content: "";
    position: absolute;
    inset: 1.75rem auto 1.75rem 18px;
    width: 2px;
    background: var(--line);
  }

  .empty li a {
    position: relative;
    display: grid;
    min-height: 3.5rem;
    padding: 0.75rem 0 0.75rem 3.75rem;
    text-decoration: none;
  }

  .start {
    position: absolute;
    top: 0.875rem;
    left: 0;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border: 2px solid var(--live);
    border-radius: 50%;
    background: var(--bg);
    color: var(--live);
  }

  .empty li a:hover .start {
    background: var(--live);
    color: var(--ink-inverse);
  }

  .empty li a:hover strong {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .empty li a:focus-visible {
    outline-offset: -2px;
  }

  @media (max-width: 640px) {
    .filters,
    .segmented {
      width: 100%;
    }

    .segmented {
      display: flex;
    }

    .segmented label {
      flex: 1;
      padding: 0 0.25rem;
    }
  }
</style>
