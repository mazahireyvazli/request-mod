<script lang="ts">
  import type { ResourceType } from "#lib/client/app_context.svelte.ts";
  import type { Simulation } from "#lib/utils/simulate.ts";

  import { getAppContext, ResourceType as Types } from "#lib/client/app_context.svelte.ts";
  import Icon from "#lib/components/Icon/Icon.svelte";
  import Outcome from "#lib/components/RequestInspector/Outcome.svelte";
  import { RESOURCE_TYPES } from "#lib/utils/rules.ts";
  import { PersistedState } from "#lib/utils/persisted-state.ts";
  import { simulate } from "#lib/utils/simulate.ts";
  import { normalizeUrl, parseScope } from "#lib/utils/url_filter.ts";

  interface Props {
    open: boolean;
    ontoggle: (open: boolean) => void;
    /** Reports the rules that act on the request, or null when none is being tested. */
    onresult: (matched: Set<string> | null) => void;
  }

  const { open, ontoggle, onresult }: Props = $props();
  const appContext = getAppContext();

  // The kind is a lasting preference. URLs can hold secrets, so they last only for this tab.
  const lastUrl = new PersistedState("tryRequestUrl", "", { storage: sessionStorage, syncTabs: false });
  const lastType = new PersistedState<ResourceType>("tryRequestType", Types.xmlhttprequest);

  let input = $state(lastUrl.value);

  $effect(() => {
    lastUrl.value = input;
  });

  const type = $derived(
    RESOURCE_TYPES.some((t) => t.value === lastType.value) ? lastType.value : Types.xmlhttprequest,
  );

  const url = $derived(open ? normalizeUrl(input) : null);
  const result = $derived<Simulation | null>(url ? simulate(appContext.rules ?? [], url, type) : null);

  // Domains the user already has rules for
  const suggestions = $derived(
    [
      ...new Set(
        (appContext.rules ?? [])
          .map((r) => parseScope(r.urlFilter ?? ""))
          .filter((s) => s.mode === "domain")
          .map((s) => s.value),
      ),
    ].slice(0, 3),
  );

  $effect(() => {
    onresult(result ? new Set(result.matched.map((r) => r.id)) : null);
  });
</script>

<div class="inspector" class:closed={!open}>
  <button
    class="heading"
    aria-expanded={open}
    aria-controls="try-request"
    title={open ? "Hide this panel" : "Try a request"}
    onclick={() => ontoggle(!open)}
  >
    <h2>Try a request</h2>
    <span class="chevron"><Icon name="chevron" size={18} /></span>
  </button>

  {#if open}
  <div class="body" id="try-request">
  <p class="hint intro">See what your rules would do to a URL. Nothing is sent.</p>

  <div class="form">
    <div class="box">
      <input
        class="input code"
        type="text"
        inputmode="url"
        placeholder="https://api.example.com/users"
        aria-label="URL to try"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        bind:value={input}
        onkeydown={(event) => {
          if (event.key === "Escape") input = "";
        }}
      />
      {#if input}
        <button class="btn-icon" aria-label="Clear URL" title="Clear" onclick={() => (input = "")}>
          <Icon name="close" size={16} />
        </button>
      {/if}
    </div>
    <select class="input" aria-label="Kind of request" value={type} onchange={(event) => (lastType.value = event.currentTarget.value as ResourceType)}>
      {#each RESOURCE_TYPES as option (option.value)}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
  </div>

  <div class="result" role="status">
    {#if result}
      <Outcome {result} paused={!appContext.isEnabled} />
    {:else if input.trim()}
      <p class="hint">That isn't a valid URL yet.</p>
    {:else if suggestions.length > 0}
      <div class="suggestions">
        {#each suggestions as host (host)}
          <button class="chip" onclick={() => (input = `https://${host}/`)}>{host}</button>
        {/each}
      </div>
    {/if}
  </div>
  </div>
  {/if}
</div>

<style>
  .inspector {
    display: grid;
    align-content: start;
    gap: 1rem;
  }

  .body {
    display: grid;
    gap: 1rem;
  }

  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 2.25rem;
    padding: 0;
    border: 0;
    border-radius: var(--radius-s);
    background: none;
    text-align: left;
    cursor: pointer;
  }

  .chevron {
    color: var(--ink-soft);
  }

  .heading:hover .chevron {
    color: var(--ink);
  }

  .closed .chevron {
    rotate: 180deg;
  }

  .intro {
    margin-top: -0.75rem;
  }

  @media (min-width: 1081px) {
    .inspector.closed {
      padding: 1.5rem 0;
    }

    .closed .heading {
      flex-direction: column-reverse;
      justify-content: start;
      gap: 0.75rem;
      padding: 0.5rem 0;
    }

    .closed h2 {
      writing-mode: vertical-rl;
    }
  }

  h2 {
    font-size: 1.125rem;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .form {
    display: grid;
    gap: 0.5rem;
  }

  .box {
    position: relative;
  }

  .box .input {
    padding-right: 2.5rem;
  }

  .box .btn-icon {
    position: absolute;
    inset: 0.125rem 0.125rem auto auto;
  }

  .suggestions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .chip {
    max-width: 100%;
    min-height: 2rem;
    padding: 0 0.75rem;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: 2rem;
    background: none;
    font-family: var(--mono);
    font-size: 0.8125rem;
    text-overflow: ellipsis;
    cursor: pointer;
  }

  .chip:hover {
    border-color: var(--live);
    color: var(--live);
  }

  .result:empty {
    display: none;
  }

  @media (max-width: 1080px) {
    .form {
      grid-template-columns: minmax(0, 1fr) 10rem;
    }

    .inspector {
      gap: 0.75rem;
    }

    /* Opens downwards here, not sideways */
    .chevron {
      rotate: -90deg;
    }

    .closed .chevron {
      rotate: 90deg;
    }
  }

  @media (max-width: 640px) {
    .form {
      grid-template-columns: minmax(0, 1fr) 7rem;
    }

    .suggestions,
    .intro {
      display: none;
    }
  }
</style>
