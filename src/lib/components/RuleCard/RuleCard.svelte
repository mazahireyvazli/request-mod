<script lang="ts">
  import type { HeaderOperation, RequestRule } from "#lib/client/app_context.svelte.ts";

  import HeaderLine from "#lib/components/RuleCard/HeaderLine.svelte";
  import RedirectLine from "#lib/components/RuleCard/RedirectLine.svelte";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import Switch from "#lib/components/Switch/Switch.svelte";
  import { describeResourceTypes, describeScope, typeLabel } from "#lib/utils/rules.ts";

  interface Props {
    rule: RequestRule;
    /** All rules are paused. */
    held: boolean;
    ontoggle: (isActive: boolean) => void;
    ontoggleheader: (kind: "request" | "response", index: number, isActive: boolean) => void;
    onsaveheader: (
      kind: "request" | "response",
      index: number,
      original: HeaderOperation,
      updated: HeaderOperation,
    ) => Promise<boolean>;
    onsaveredirect: (url: string) => Promise<boolean>;
    onduplicate: () => void;
    ondelete: () => void;
  }

  const { rule, held, ontoggle, ontoggleheader, onsaveheader, onsaveredirect, onduplicate, ondelete }: Props = $props();

  const COLLAPSED = 4;

  let expanded = $state(false);

  const lines = $derived.by(() => {
    if (rule.type !== "modifyHeaders") return [];
    const toLines = (kind: "request" | "response", headers: HeaderOperation[] | undefined) =>
      (headers ?? []).map((header, index) => ({ kind, header, index }));
    return [...toLines("request", rule.requestHeaders), ...toLines("response", rule.responseHeaders)];
  });
  const visible = $derived(expanded || lines.length <= COLLAPSED + 1 ? lines : lines.slice(0, COLLAPSED));
</script>

<article class:off={!rule.isActive}>
  <div class="top">
    <Switch
      checked={rule.isActive}
      {held}
      label="{rule.isActive ? 'Turn off' : 'Turn on'} {rule.name}"
      onchange={ontoggle}
    />

    <div class="title">
      <h2><a href="#/rules/edit/{rule.id}">{rule.name}</a></h2>
      <p class="meta">
        <span class="type {rule.type}">
          <Icon
            name={rule.type === "modifyHeaders" ? "headers" : rule.type === "block" ? "block" : "redirect"}
            size={15}
          />
          {typeLabel(rule.type)}
        </span>
        <span class="scope" title={rule.urlFilter}>on <code>{describeScope(rule.urlFilter)}</code></span>
        <span class="kinds">{describeResourceTypes(rule.resourceTypes)}</span>
      </p>
    </div>

    <div class="actions">
      <a class="btn-icon" href="#/rules/edit/{rule.id}" aria-label="Edit {rule.name}" title="Edit">
        <Icon name="edit" />
      </a>
      <button class="btn-icon" onclick={onduplicate} aria-label="Duplicate {rule.name}" title="Duplicate">
        <Icon name="copy" />
      </button>
      <button class="btn-icon danger" onclick={ondelete} aria-label="Delete {rule.name}" title="Delete">
        <Icon name="trash" />
      </button>
    </div>
  </div>

  {#if rule.type === "redirect"}
    <div class="detail">
      <RedirectLine url={rule.redirectUrl ?? ""} ruleName={rule.name} onsave={onsaveredirect} />
    </div>
  {:else if lines.length > 0}
    <ul class="detail">
      {#each visible as { kind, header, index } (`${kind}-${index}`)}
        <HeaderLine
          {kind}
          {header}
          {held}
          ruleName={rule.name}
          ruleOff={!rule.isActive}
          ontoggle={(isActive) => ontoggleheader(kind, index, isActive)}
          onsave={(original, updated) => onsaveheader(kind, index, original, updated)}
        />
      {/each}
    </ul>
    {#if visible.length < lines.length || expanded}
      <button class="btn-text more" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>
        {expanded ? "Show fewer" : `Show ${lines.length - visible.length} more headers`}
      </button>
    {/if}
  {/if}
</article>

<style>
  article {
    padding: 1rem 1rem 1rem 1.25rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .top {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
  }

  .top > :global(input) {
    margin-top: 0.125rem;
  }

  .title {
    flex: 1;
    min-width: 0;
  }

  h2 {
    font-size: 1.0625rem;
    font-weight: 650;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  h2 a {
    text-decoration: none;
  }

  h2 a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.125rem 0.625rem;
    margin-top: 0.125rem;
    color: var(--ink-soft);
    font-size: 0.875rem;
  }

  .type {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    font-weight: 600;
  }

  .type.block {
    color: var(--stop);
  }

  .type.redirect {
    color: var(--route);
  }

  .scope {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .scope code {
    color: var(--ink);
  }

  .kinds {
    flex-basis: 100%;
  }

  .actions {
    display: flex;
    margin: -0.25rem 0;
  }

  .off :is(h2, .type, .scope code) {
    color: var(--ink-soft);
  }

  .detail {
    margin: 0.75rem 0 0 3.5rem;
    padding: 0;
    overflow: hidden;
    border-radius: var(--radius-s);
    background: var(--sunken);
    list-style: none;
  }

  .more {
    margin: 0.375rem 0 0 3.125rem;
  }

  @media (max-width: 640px) {
    article {
      padding: 1rem;
    }

    .top {
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .title {
      flex-basis: calc(100% - 4rem);
    }

    .actions {
      order: 3;
      width: 100%;
      justify-content: flex-end;
      margin: 0;
    }

    .actions :global(.btn-icon) {
      width: 2.75rem;
      height: 2.75rem;
    }

    .detail {
      margin-left: 0;
    }

    .more {
      margin-left: 0;
    }
  }
</style>
