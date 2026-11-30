<script lang="ts">
  interface Props {
    checked: boolean;
    label: string;
    small?: boolean;
    /** Shown on but not taking effect, e.g. while all rules are paused. */
    held?: boolean;
    onchange: (checked: boolean) => void;
  }

  const { checked, label, small = false, held = false, onchange }: Props = $props();
</script>

<input
  type="checkbox"
  role="switch"
  class:small
  class:held
  {checked}
  aria-label={label}
  title={label}
  onchange={(event) => onchange(event.currentTarget.checked)}
/>

<style>
  input {
    --w: 2.5rem;
    --h: 1.5rem;
    position: relative;
    appearance: none;
    flex: none;
    width: var(--w);
    height: var(--h);
    margin: 0;
    border-radius: var(--h);
    background: var(--line-strong);
    cursor: pointer;
    transition: background-color 0.15s;
  }

  /* Larger hit area without changing the layout */
  input::after {
    content: "";
    position: absolute;
    inset: -8px;
  }

  input::before {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: calc(var(--h) - 6px);
    height: calc(var(--h) - 6px);
    border-radius: 50%;
    background: light-dark(#fff, #14191c);
    transition: translate 0.15s;
  }

  input:checked {
    background: var(--live);
  }

  input:checked.held {
    background: var(--paused);
  }

  input:checked::before {
    translate: calc(var(--w) - var(--h)) 0;
  }

  input.small {
    --w: 1.75rem;
    --h: 1.0625rem;
  }

  input.small::after {
    inset: -5px -8px;
  }

  input.small::before {
    top: 2px;
    left: 2px;
    width: calc(var(--h) - 4px);
    height: calc(var(--h) - 4px);
  }
</style>
