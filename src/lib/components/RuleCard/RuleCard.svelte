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
    /** Acts on the request being tried: true, false, or null when none is. */
    hit: boolean | null;
    ontoggle: (isActive: boolean) => void;
    ontoggleheader: (kind: "request" | "response", index: number, isActive: boolean) => void;
    onsaveheader: (
      kind: "request" | "response",
      index: number,
      original: HeaderOperation,
      updated: HeaderOperation,
    ) => Promise<boolean | "conflict">;
    onsaveredirect: (url: string) => Promise<boolean>;
    onduplicate: () => void;
    ondelete: () => void;
  }

  const { rule, held, hit, ontoggle, ontoggleheader, onsaveheader, onsaveredirect, onduplicate, ondelete }: Props = $props();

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

<article class={rule.type} class:off={!rule.isActive} class:held class:hit={hit === true} class:miss={hit === false}>
  <span class="node" title={typeLabel(rule.type)}>
    <Icon name={rule.type === "modifyHeaders" ? "headers" : rule.type === "block" ? "block" : "redirect"} size={17} />
  </span>

  <div class="top">
    <div class="title">
      <h2><a href="#/rules/edit/{rule.id}">{rule.name}</a></h2>
      <p class="meta">
        <span class="type">{typeLabel(rule.type)}</span>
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

    <Switch
      checked={rule.isActive}
      {held}
      label="{rule.isActive ? 'Turn off' : 'Turn on'} {rule.name}"
      onchange={ontoggle}
    />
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
    position: relative;
    padding: 1.25rem 0 1.5rem 3.75rem;
    transition: opacity 0.15s;
  }

  /* The track. Each row draws its own piece, so it stays whole when the list is filtered. */
  article::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 18px;
    width: 2px;
    background: var(--live);
  }

  article.held::before {
    background: var(--paused);
  }

  article:first-child::before {
    top: 1.5rem;
  }

  article:last-child::before {
    bottom: auto;
    height: 1.5rem;
  }

  article:only-child::before {
    display: none;
  }

  .node {
    position: absolute;
    top: 1.125rem;
    left: 0;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border: 2px solid var(--live);
    border-radius: 50%;
    background: var(--bg);
    color: var(--live);
    /* Cuts the track around the node */
    box-shadow: 0 0 0 4px var(--bg);
    transition:
      background-color 0.2s,
      color 0.2s;
  }

  .block .node {
    border-color: var(--stop);
    color: var(--stop);
  }

  .redirect .node {
    border-color: var(--route);
    color: var(--route);
  }

  .held .node {
    border-color: var(--paused);
    color: var(--paused);
  }

  .off .node {
    border-color: var(--line-strong);
    border-style: dashed;
    color: var(--ink-soft);
  }

  .hit:not(.held) .node {
    background: var(--live);
    color: var(--ink-inverse);
  }

  .hit.block:not(.held) .node {
    background: var(--stop);
  }

  .hit.redirect:not(.held) .node {
    background: var(--route);
  }

  .miss:not(:hover, :focus-within) {
    opacity: 0.45;
  }

  .top {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .top > :global(input) {
    margin-top: 0.25rem;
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
    opacity: 0.55;
    transition: opacity 0.15s;
  }

  article:hover .actions,
  article:focus-within .actions {
    opacity: 1;
  }

  .off :is(h2, .type, .scope code) {
    color: var(--ink-soft);
  }

  .detail {
    margin: 0.75rem 0 0;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    list-style: none;
  }

  .more {
    margin: 0.375rem 0 0;
  }

  @media (max-width: 640px) {
    article {
      padding-left: 3.25rem;
    }

    .top {
      flex-wrap: wrap;
    }

    .title {
      flex-basis: calc(100% - 4rem);
    }

    .actions {
      order: 3;
      width: 100%;
      margin: 0 0 0 -0.75rem;
      opacity: 1;
    }

    .actions :global(.btn-icon) {
      width: 2.75rem;
      height: 2.75rem;
    }
  }
</style>
