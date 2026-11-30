<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    error: string;
    children: Snippet;
    /** Returns false when the input is invalid and editing should go on. */
    onsave: (via: "keyboard" | "blur") => boolean;
    oncancel: () => void;
  }

  const { label, error, children, onsave, oncancel }: Props = $props();

  let form = $state<HTMLFormElement>();
  let done = false;

  function save(via: "keyboard" | "blur") {
    // Removing the focused form fires focusout again
    if (done) return;
    done = true;
    if (!onsave(via)) done = false;
  }

  function cancel() {
    done = true;
    oncancel();
  }

  function onfocusout(event: FocusEvent) {
    // Switching windows also blurs the field, but isn't a decision to finish
    if (!document.hasFocus() || form?.contains(event.relatedTarget as Node | null)) return;
    save("blur");
  }

  // Keeps focus in the field, so pressing Cancel doesn't save first
  const keepFocus = (event: PointerEvent) => event.preventDefault();
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Escape and focus leaving bubble from the fields) -->
<form
  bind:this={form}
  aria-label={label}
  novalidate
  {onfocusout}
  onsubmit={(event) => {
    event.preventDefault();
    save("keyboard");
  }}
  onkeydown={(event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    }
  }}
>
  <div class="fields">{@render children()}</div>
  <div class="buttons">
    <button type="submit" class="btn btn-primary" onpointerdown={keepFocus} onmousedown={(e) => e.preventDefault()}>
      Save
    </button>
    <button
      type="button"
      class="btn"
      onpointerdown={keepFocus}
      onmousedown={(e) => e.preventDefault()}
      onclick={cancel}
    >
      Cancel
    </button>
  </div>
  {#if error}<p class="field-error" role="alert">{error}</p>{/if}
</form>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.375rem 0.5rem;
    padding: 0.5rem;
  }

  .fields {
    display: flex;
    gap: 0.5rem;
    min-width: 0;
  }

  .buttons {
    display: flex;
    gap: 0.375rem;
  }

  .btn {
    padding: 0 0.75rem;
    font-size: 0.875rem;
  }

  .field-error {
    grid-column: 1 / -1;
  }

  @media (max-width: 720px) {
    form {
      grid-template-columns: minmax(0, 1fr);
    }

    .fields {
      flex-direction: column;
    }
  }
</style>
