import type { getAppContext, RequestRule } from "#lib/client/app_context.svelte.ts";

import { deleteRuleById, getNextDNRId, insertRule, updateRuleById } from "#lib/client/firestore.ts";
import { toasts } from "#lib/client/toasts.svelte.ts";

type AppContext = ReturnType<typeof getAppContext>;

/**
 * Changes a rule locally at once, then saves it. Changes made right after each other build on one
 * another instead of on a stale copy. If saving fails, Firestore restores the old rule.
 */
export async function patchRule(appContext: AppContext, ruleId: string, changes: Partial<RequestRule>) {
  const uid = appContext.authUser?.uid;
  const rule = appContext.rules?.find((r) => r.id === ruleId);
  if (!uid || !rule) return false;

  appContext.rules = appContext.rules?.map((r) => (r.id === ruleId ? { ...r, ...changes } : r));
  try {
    await updateRuleById(uid, ruleId, changes);
    return true;
  } catch (error) {
    console.error("Failed to update rule:", error);
    toasts.error(`Couldn't save “${rule.name}”. Check your connection and try again.`);
    return false;
  }
}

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
