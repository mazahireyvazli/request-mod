<script lang="ts">
  import type { HeaderOperation, RequestRule } from "#lib/client/app_context.svelte.ts";

  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { updateRuleById } from "#lib/client/firestore.ts";
  import { deleteRuleWithUndo, duplicateRule } from "#lib/client/rule_actions.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import RuleCard from "#lib/components/RuleCard/RuleCard.svelte";
  import StatusBanner from "#lib/components/StatusBanner/StatusBanner.svelte";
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

  const countOf = (type: RuleType | "all") =>
    type === "all" ? rules.length : rules.filter((r) => r.type === type).length;

  const summary = $derived(
    !appContext.isEnabled ? `${onCount} of ${rules.length} on, all paused` : `${onCount} of ${rules.length} on`,
  );

  async function update(rule: RequestRule, changes: Partial<RequestRule>) {
    if (!appContext.authUser) return false;
    try {
      await updateRuleById(appContext.authUser.uid, rule.id, changes);
      return true;
    } catch (error) {
      console.error("Failed to update rule:", error);
      toasts.error(`Couldn't update “${rule.name}”. Try again.`);
      return false;
    }
  }

  async function saveHeader(
    ruleId: string,
    kind: "request" | "response",
    index: number,
    original: HeaderOperation,
    updated: HeaderOperation,
  ) {
    // Read the latest rule: it may have changed on another device during the edit
    const rule = appContext.rules?.find((r) => r.id === ruleId);
    const key = kind === "request" ? "requestHeaders" : "responseHeaders";
    const headers = rule ? ($state.snapshot(rule) as RequestRule)[key] : [];
    const current = headers[index];

    if (
      !rule ||
      !current ||
      current.header !== original.header ||
      current.operation !== original.operation ||
      (current.value ?? "") !== (original.value ?? "")
    ) {
      toasts.error("This header changed on another device. Check it, then edit again.");
      return false;
    }

    const { header, operation, value } = updated;
    return update(rule, {
      [key]: headers.map((h, i) => (i === index ? { ...h, header, operation, value: value ?? "" } : h)),
    });
  }

  function toggleHeader(rule: RequestRule, kind: "request" | "response", index: number, isActive: boolean) {
    const key = kind === "request" ? "requestHeaders" : "responseHeaders";
    const headers = ($state.snapshot(rule) as RequestRule)[key];
    return update(rule, { [key]: headers.map((h, i) => (i === index ? { ...h, isActive } : h)) });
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

<div class="page">
  <StatusBanner />

  {#if rules.length === 0}
    <div class="empty">
      <h1>Create your first rule</h1>
      <p>A rule changes, blocks, or redirects the requests your browser makes. Pick a starting point.</p>
      <ul>
        {#each TEMPLATES as template (template.id)}
          <li>
            <a href="#/rules/create/{template.id}">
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
        {#each shown as rule (rule.id)}
          <RuleCard
            {rule}
            held={!appContext.isEnabled}
            ontoggle={(isActive) => update(rule, { isActive })}
            ontoggleheader={(kind, index, isActive) => toggleHeader(rule, kind, index, isActive)}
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

<style>
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  h1 {
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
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
    gap: 0.75rem;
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
    width: 100%;
    margin: 0.5rem 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    list-style: none;
  }

  .empty li + li {
    border-top: 1px solid var(--line);
  }

  .empty li a {
    display: grid;
    padding: 0.875rem 1.25rem;
    text-decoration: none;
  }

  .empty li a:hover {
    background: var(--sunken);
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
