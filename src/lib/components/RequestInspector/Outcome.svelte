<script lang="ts">
  import type { Simulation } from "#lib/utils/simulate.ts";

  import Icon, { type IconName } from "#lib/components/Icon/Icon.svelte";
  import { operationInfo } from "#lib/utils/rules.ts";

  const { result, paused = false }: { result: Simulation; paused?: boolean } = $props();

  const verdict = $derived.by((): { tone: string; icon: IconName; title: string; detail: string } => {
    if (paused) {
      return { tone: "paused", icon: "pause", title: "Sent unchanged", detail: "Your rules are paused." };
    }
    const by = result.decidedBy?.name ?? "";
    switch (result.outcome) {
      case "blocked":
        return { tone: "stop", icon: "block", title: "Blocked", detail: `By “${by}”.` };
      case "redirected":
        return { tone: "route", icon: "redirect", title: "Redirected", detail: `By “${by}”, to:` };
      case "loop":
        return { tone: "stop", icon: "alert", title: "Redirect loop", detail: `“${by}” leads back to the same URL.` };
      case "changed": {
        // Rules that disagree about a header still change it once
        const n = new Set(
          result.changes.map((c, i) => (c.conflict ? `${c.kind} ${c.header.toLowerCase()}` : i)),
        ).size;
        return {
          tone: "live",
          icon: "send",
          title: n === 1 ? "Sent with 1 header change" : `Sent with ${n} header changes`,
          detail: "",
        };
      }
      default:
        return { tone: "plain", icon: "send", title: "Sent unchanged", detail: "None of your active rules match it." };
    }
  });

  const groups = $derived(
    paused
      ? []
      : (["request", "response"] as const)
          .map((kind) => ({ kind, changes: result.changes.filter((c) => c.kind === kind) }))
          .filter((g) => g.changes.length > 0),
  );
</script>

<div class="outcome">
  <div class="verdict {verdict.tone}">
    <Icon name={verdict.icon} size={20} />
    <div>
      <strong>{verdict.title}</strong>
      {#if verdict.detail}<p>{verdict.detail}</p>{/if}
      {#if !paused && result.outcome === "redirected"}<code class="url">{result.finalUrl}</code>{/if}
    </div>
  </div>

  {#each groups as group (group.kind)}
    <section>
      <h3>{group.kind === "request" ? "Request headers" : "Response headers"}</h3>
      <ul>
        {#each group.changes as change, i (i)}
          {@const op = operationInfo(change.operation)}
          <li class={change.operation}>
            <span class="sign" role="img" aria-label={op.label} title={op.label}>{op.sign}</span>
            <div>
              <code><b>{change.header}</b>{#if change.operation !== "remove"}: {change.value || '""'}{/if}</code>
              <small>{change.rule.name}</small>
              {#if change.conflict}
                <small class="conflict">Two rules change this header. Chrome uses only one.</small>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .outcome {
    display: grid;
    gap: 1.25rem;
  }

  .verdict {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.75rem;
    padding: 0.875rem 1rem;
    border-radius: var(--radius);
    background: var(--sunken);
    color: var(--ink-soft);
  }

  .verdict strong {
    font-size: 1.0625rem;
    line-height: 1.25;
  }

  .verdict p {
    color: var(--ink);
    font-size: 0.875rem;
    overflow-wrap: anywhere;
  }

  .verdict.live {
    background: var(--live-bg);
    color: var(--live);
  }

  .verdict.stop {
    background: var(--stop-bg);
    color: var(--stop);
  }

  .verdict.route {
    background: var(--route-bg);
    color: var(--route);
  }

  .verdict.paused {
    background: var(--paused-bg);
    color: var(--paused);
  }

  .url {
    display: block;
    margin-top: 0.25rem;
    color: var(--ink);
    overflow-wrap: anywhere;
  }

  h3 {
    margin-bottom: 0.5rem;
    font-size: 0.875rem;
    font-weight: 650;
  }

  ul {
    display: grid;
    gap: 0.625rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr);
    gap: 0.625rem;
  }

  .sign {
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 5px;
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

  code {
    overflow-wrap: anywhere;
  }

  .remove b {
    text-decoration: line-through;
  }

  small {
    display: block;
    color: var(--ink-soft);
    font-size: 0.8125rem;
    overflow-wrap: anywhere;
  }

  .conflict {
    color: var(--paused);
  }
</style>
