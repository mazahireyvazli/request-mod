<script lang="ts">
  import type { RequestRule } from "$lib/client/app_context.svelte";
  import type { PageProps } from "./$types";

  import { getAppContext } from "$lib/client/app_context.svelte";
  import { getNextDNRId, insertRule } from "$lib/client/firestore";
  import { toasts } from "$lib/client/toasts.svelte";
  import RuleEditor from "$lib/components/RuleEditor/RuleEditor.svelte";
  import { newRule, TEMPLATES } from "$lib/utils/rules";

  const { params }: PageProps = $props();
  const appContext = getAppContext();

  const initial = $derived(newRule(TEMPLATES.find((t) => t.id === params.template)?.rule()));

  async function create(rule: RequestRule) {
    const uid = appContext.authUser?.uid;
    if (!uid) throw new Error("Not signed in");

    await insertRule(uid, { ...rule, dnrId: await getNextDNRId(uid) });
    toasts.show("Rule created");
  }
</script>

<svelte:head><title>New rule – Request Modifier Pro</title></svelte:head>

{#key params.template}
  <RuleEditor {initial} isNew onsave={create} />
{/key}
