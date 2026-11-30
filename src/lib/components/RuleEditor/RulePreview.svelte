<script lang="ts">
  import type { RequestRule } from "#lib/client/app_context.svelte.ts";

  import Icon from "#lib/components/Icon/Icon.svelte";
  import { describeResourceTypes, operationInfo } from "#lib/utils/rules.ts";
  import { buildUrlFilter, matchesUrlFilter, normalizeUrl, type Scope } from "#lib/utils/url_filter.ts";

  const { rule, scope }: { rule: RequestRule; scope: Scope } = $props();

  let testUrl = $state("");

  const incomplete = $derived(scope.mode !== "all" && !scope.value.trim());
  const url = $derived(normalizeUrl(testUrl));
  const matches = $derived(!incomplete && url !== null && matchesUrlFilter(buildUrlFilter(scope), url));

  const changes = $derived(
    (["request", "response"] as const).flatMap((kind) =>
      (kind === "request" ? rule.requestHeaders : rule.responseHeaders)
        .filter((h) => h.header.trim() && h.isActive !== false)
        .map((h) => ({ kind, name: h.header.trim(), verb: operationInfo(h.operation).verb })),
    ),
  );
</script>

<aside>
  <section>
    <h2>What this rule does</h2>
    <p>
      {#if rule.type === "block"}
        Blocks requests
      {:else if rule.type === "redirect"}
        Redirects requests
      {:else}
        Changes headers on requests
      {/if}
      {#if scope.mode === "all"}
        to <strong>any site</strong>{:else if scope.mode === "domain"}
        to <code>{scope.value.trim() || "a domain"}</code>{:else}
        with URLs matching <code>{scope.value.trim() || "a pattern"}</code>{/if}{#if rule.type === "redirect"}
        {" "}to <code>{rule.redirectUrl?.trim() || "another URL"}</code>{/if}.
    </p>
    {#if rule.type === "modifyHeaders"}
      {#if changes.length > 0}
        <ul>
          {#each changes as change, i (i)}
            <li>{change.verb} <code>{change.name}</code> on the {change.kind}</li>
          {/each}
        </ul>
      {:else}
        <p class="hint">No headers are changed yet.</p>
      {/if}
    {/if}
    <p class="hint">
      {rule.resourceTypes.length ? `Applies to: ${describeResourceTypes(rule.resourceTypes)}` : "No request types chosen"}
    </p>
  </section>

  <section>
    <label for="test-url">Test a URL</label>
    <input
      id="test-url"
      class="input code"
      type="text"
      inputmode="url"
      placeholder="Paste a URL"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      bind:value={testUrl}
      onkeydown={(event) => {
        // Don't submit the rule
        if (event.key === "Enter") event.preventDefault();
      }}
    />
    <p class="result" class:yes={matches} role="status">
      {#if !testUrl.trim()}
        <span class="hint">Check if a URL matches before you save.</span>
      {:else if incomplete}
        <span class="hint">Fill in “Which URLs?” first.</span>
      {:else if url === null}
        <span class="hint">That isn't a valid URL.</span>
      {:else if matches}
        <Icon name="check" size={16} /> This URL matches
      {:else}
        <Icon name="close" size={16} /> This URL doesn't match
      {/if}
    </p>
  </section>
</aside>

<style>
  aside {
    position: sticky;
    top: 8rem;
    display: grid;
    gap: 1.25rem;
    padding: 1.25rem;
    border-radius: var(--radius);
    background: light-dark(#e1e8eb, #1f272c);
    font-size: 0.9375rem;
  }

  section {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
  }

  section + section {
    padding-top: 1.25rem;
    border-top: 1px solid light-dark(#c9d3d8, #35424a);
  }

  h2,
  label {
    font-size: 0.9375rem;
    font-weight: 650;
  }

  p,
  li {
    overflow-wrap: anywhere;
  }

  code {
    font-weight: 600;
  }

  ul {
    display: grid;
    gap: 0.25rem;
    margin: 0;
    padding-left: 1.125rem;
  }

  .result {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-height: 1.5rem;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .result .hint {
    font-weight: 400;
  }

  .result.yes {
    color: var(--live);
  }

  @media (max-width: 860px) {
    aside {
      position: static;
    }
  }
</style>
