<script lang="ts">
  import type { RequestRule } from "#lib/client/app_context.svelte.ts";

  import { ResourceType } from "#lib/client/app_context.svelte.ts";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import Outcome from "#lib/components/RequestInspector/Outcome.svelte";
  import Switch from "#lib/components/Switch/Switch.svelte";
  import { newHeader, newRule } from "#lib/utils/rules.ts";
  import { simulate } from "#lib/utils/simulate.ts";

  const ALL = Object.values(ResourceType);

  // The same rules and the same engine as the app
  const rules = $state<RequestRule[]>([
    newRule({
      id: "auth",
      name: "Staging auth token",
      urlFilter: "||api.shop.example^",
      resourceTypes: ALL,
      requestHeaders: [newHeader("Authorization", "set", "Bearer staging-7f3a")],
      responseHeaders: [newHeader("Access-Control-Allow-Origin", "set", "*")],
    }),
    newRule({
      id: "block",
      name: "Block analytics",
      type: "block",
      urlFilter: "||track.example^",
      resourceTypes: ALL,
    }),
    newRule({
      id: "mock",
      name: "Mock the orders endpoint",
      type: "redirect",
      urlFilter: "||api.shop.example/orders",
      redirectUrl: "https://mocks.example/orders.json",
      resourceTypes: ALL,
      isActive: false,
    }),
  ]);

  const REQUESTS = [
    { label: "Cart", url: "https://api.shop.example/cart" },
    { label: "Orders", url: "https://api.shop.example/orders" },
    { label: "Tracker", url: "https://track.example/pixel.gif" },
  ];

  let chosen = $state(0);

  const url = $derived(REQUESTS[chosen]!.url);
  const result = $derived(simulate($state.snapshot(rules) as RequestRule[], url, ResourceType.xmlhttprequest));
  const matched = $derived(new Set(result.matched.map((r) => r.id)));

  const ICONS = { modifyHeaders: "headers", block: "block", redirect: "redirect" } as const;
</script>

<div class="demo" role="group" aria-label="Interactive demo">
  <div class="request">
    <div class="segmented">
      {#each REQUESTS as request, i (request.label)}
        <label>
          <input type="radio" name="demo-request" value={i} bind:group={chosen} />
          {request.label}
        </label>
      {/each}
    </div>
    <code><b>GET</b> {url}</code>
  </div>

  <ul class="track">
    {#key `${url} ${result.outcome} ${result.changes.length}`}<li class="pulse" aria-hidden="true"></li>{/key}
    {#each rules as rule (rule.id)}
      <li class={rule.type} class:off={!rule.isActive} class:hit={matched.has(rule.id)}>
        <span class="node"><Icon name={ICONS[rule.type]} size={16} /></span>
        <span class="rule-name">{rule.name}</span>
        <Switch
          checked={rule.isActive}
          label="{rule.isActive ? 'Turn off' : 'Turn on'} {rule.name}"
          onchange={(on) => (rule.isActive = on)}
        />
      </li>
    {/each}
  </ul>

  <div class="end" role="status">
    <Outcome {result} />
  </div>
</div>

<style>
  .demo {
    overflow: hidden;
    border-radius: 16px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 30px 80px rgb(0 0 0 / 0.35);
  }

  .request {
    display: grid;
    justify-items: start;
    gap: 0.75rem;
    padding: 1.25rem 1.5rem;
    background: var(--sunken);
  }

  .request code {
    overflow-wrap: anywhere;
  }

  .request b {
    color: var(--live);
  }

  .track {
    position: relative;
    margin: 0;
    padding: 0.75rem 1.5rem;
    list-style: none;
  }

  .track::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 calc(1.5rem + 17px);
    width: 2px;
    background: var(--line);
  }

  li {
    position: relative;
    display: grid;
    grid-template-columns: 36px minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.875rem;
    min-height: 3.25rem;
  }

  /* Runs down the track whenever the result changes */
  .pulse {
    position: absolute;
    top: 0;
    left: calc(1.5rem + 13px);
    display: block;
    width: 10px;
    min-height: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--live);
    animation: run 0.7s ease-in forwards;
  }

  @keyframes run {
    from {
      top: 0;
      opacity: 1;
    }
    90% {
      opacity: 1;
    }
    to {
      top: calc(100% - 10px);
      opacity: 0;
    }
  }

  .node {
    z-index: 1;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border: 2px solid var(--line);
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink-soft);
    transition:
      background-color 0.2s,
      border-color 0.2s,
      color 0.2s;
  }

  .rule-name {
    font-weight: 600;
  }

  .off .rule-name {
    color: var(--ink-soft);
  }

  .hit .node {
    border-color: var(--live);
    background: var(--live);
    color: var(--ink-inverse);
  }

  .hit.block .node {
    border-color: var(--stop);
    background: var(--stop);
  }

  .hit.redirect .node {
    border-color: var(--route);
    background: var(--route);
  }

  .end {
    /* Room for the tallest outcome, so switching doesn't move the page */
    min-height: 15.5rem;
    padding: 0.25rem 1.5rem 1.5rem;
  }
</style>
