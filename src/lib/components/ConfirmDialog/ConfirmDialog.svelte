<script lang="ts">
  interface Props {
    open: boolean;
    title: string;
    body: string;
    confirmLabel: string;
    cancelLabel: string;
    onconfirm: () => void;
    oncancel: () => void;
  }

  const { open, title, body, confirmLabel, cancelLabel, onconfirm, oncancel }: Props = $props();

  let dialog = $state<HTMLDialogElement>();

  $effect(() => {
    if (open) dialog?.showModal();
    else dialog?.close();
  });
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="confirm-title"
  oncancel={(event) => {
    event.preventDefault();
    oncancel();
  }}
>
  <h2 id="confirm-title">{title}</h2>
  <p>{body}</p>
  <div class="actions">
    <button type="button" class="btn btn-danger" onclick={onconfirm}>{confirmLabel}</button>
    <button type="button" class="btn btn-primary" onclick={oncancel}>{cancelLabel}</button>
  </div>
</dialog>

<style>
  dialog {
    width: min(26rem, calc(100vw - 2rem));
    padding: 1.5rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--shadow-float);
  }

  dialog::backdrop {
    background: rgb(10 16 20 / 0.5);
  }

  h2 {
    font-size: 1.125rem;
  }

  p {
    margin-top: 0.5rem;
    color: var(--ink-soft);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1.5rem;
  }
</style>
