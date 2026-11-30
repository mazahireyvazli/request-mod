import type { getAppContext, RequestRule } from "#lib/client/app_context.svelte.ts";

import { deleteRuleById, getNextDNRId, insertRule } from "#lib/client/firestore.ts";
import { toasts } from "#lib/client/toasts.svelte.ts";

type AppContext = ReturnType<typeof getAppContext>;

export async function deleteRuleWithUndo(appContext: AppContext, rule: RequestRule) {
  const uid = appContext.authUser?.uid;
  if (!uid) return;

  try {
    await deleteRuleById(uid, rule.id);
  } catch (error) {
    console.error("Failed to delete rule:", error);
    toasts.error(`Couldn't delete “${rule.name}”. Try again.`);
    return;
  }

  toasts.show(`Deleted “${rule.name}”`, {
    action: { label: "Undo", run: () => void restoreRule(appContext, uid, rule) },
  });
}

async function restoreRule(appContext: AppContext, uid: string, rule: RequestRule) {
  try {
    // A rule created in the meantime may have taken the id, and Chrome rejects duplicates.
    const taken = appContext.rules?.some((r) => r.dnrId === rule.dnrId);
    await insertRule(uid, taken ? { ...rule, dnrId: await getNextDNRId(uid) } : rule);
  } catch (error) {
    console.error("Failed to restore rule:", error);
    toasts.error(`Couldn't restore “${rule.name}”.`);
  }
}

export async function duplicateRule(appContext: AppContext, rule: RequestRule) {
  const uid = appContext.authUser?.uid;
  if (!uid) return;

  try {
    const id = crypto.randomUUID();
    const dnrId = await getNextDNRId(uid);
    await insertRule(uid, { ...rule, id, dnrId, name: `${rule.name} (copy)`, isActive: false });
    toasts.show("Duplicated. The copy is off until you turn it on.");
  } catch (error) {
    console.error("Failed to duplicate rule:", error);
    toasts.error(`Couldn't duplicate “${rule.name}”. Try again.`);
  }
}
