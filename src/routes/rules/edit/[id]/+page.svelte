<script lang="ts">
  import type { RequestRule } from "#lib/client/app_context.svelte.ts";
  import type { PageProps } from "./$types";

  import { goto } from "$app/navigation";
  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { updateRuleById } from "#lib/client/firestore.ts";
  import { deleteRuleWithUndo } from "#lib/client/rule_actions.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import RuleEditor from "#lib/components/RuleEditor/RuleEditor.svelte";

  const { params }: PageProps = $props();
  const appContext = getAppContext();

  const rule = $derived(appContext.rules?.find((r) => r.id === params.id));

  async function save(updated: RequestRule) {
    const uid = appContext.authUser?.uid;
    if (!uid) throw new Error("Not signed in");

    await updateRuleById(uid, updated.id, updated);
    toasts.show("Changes saved");
  }

  async function remove() {
    if (!rule) return;
    const doomed = $state.snapshot(rule) as RequestRule;
    await goto("#/");
    await deleteRuleWithUndo(appContext, doomed);
  }
</script>

<svelte:head><title>Edit rule – Request Modifier Pro</title></svelte:head>

{#if rule}
  {#key params.id}
    <RuleEditor initial={rule} onsave={save} ondelete={remove} />
  {/key}
{:else}
  <div class="page">
    <h1>This rule doesn't exist</h1>
    <p>It may have been deleted on another device.</p>
    <a class="btn" href="#/">Go to all rules</a>
  </div>
{/if}

<style>
  .page {
    display: grid;
    justify-items: start;
    gap: 0.75rem;
  }

  h1 {
    font-size: 1.5rem;
  }
</style>
