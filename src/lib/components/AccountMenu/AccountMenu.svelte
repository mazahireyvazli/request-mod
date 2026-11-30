<script lang="ts">
  import { getAppContext } from "#lib/client/app_context.svelte.ts";
  import { auth } from "#lib/client/firebase.ts";
  import { toasts } from "#lib/client/toasts.svelte.ts";
  import Icon, { type IconName } from "#lib/components/Icon/Icon.svelte";
  import { PersistedState } from "#lib/utils/persisted-state.ts";

  const themes: { value: ColorScheme; label: string; icon: IconName }[] = [
    { value: "light", label: "Light", icon: "sun" },
    { value: "dark", label: "Dark", icon: "moon" },
    { value: "default", label: "Auto", icon: "system" },
  ];

  const appContext = getAppContext();
  const colorScheme = new PersistedState<ColorScheme>("colorScheme", "default");

  let menu = $state<HTMLDivElement>();

  $effect(() => {
    globalThis.colorScheme.apply(colorScheme.value);
  });

  const user = $derived(appContext.authUser);
  const initial = $derived((user?.displayName || user?.email || "?").charAt(0).toUpperCase());

  async function signOut() {
    menu?.hidePopover();
    try {
      await auth?.signOut();
    } catch (error) {
      console.error("Sign out failed:", error);
      toasts.error("Couldn't sign out. Try again.");
    }
  }
</script>

<button class="avatar" popovertarget="account-menu" aria-label="Account and appearance">
  {#if user?.photoURL}
    <img src={user.photoURL} alt="" referrerpolicy="no-referrer" />
  {:else}
    {initial}
  {/if}
</button>

<div class="menu" id="account-menu" popover="auto" bind:this={menu}>
  <div class="who">
    <span class="hint">Signed in as</span>
    <strong>{user?.email}</strong>
  </div>

  <fieldset>
    <legend class="field-label">Appearance</legend>
    <div class="segmented">
      {#each themes as theme (theme.value)}
        <label>
          <input
            type="radio"
            name="theme"
            value={theme.value}
            checked={colorScheme.value === theme.value}
            onchange={() => (colorScheme.value = theme.value)}
          />
          <Icon name={theme.icon} size={16} />
          {theme.label}
        </label>
      {/each}
    </div>
  </fieldset>

  <button class="btn" onclick={signOut}>Sign out</button>
</div>

<style>
  .avatar {
    display: grid;
    place-items: center;
    flex: none;
    width: 2.25rem;
    height: 2.25rem;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--pine-line);
    border-radius: 50%;
    background: var(--pine-line);
    color: var(--on-pine);
    font-size: 0.9375rem;
    font-weight: 700;
    cursor: pointer;
  }

  .avatar:hover {
    border-color: var(--mint);
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .menu {
    position: fixed;
    inset: 4rem 1rem auto auto;
    width: min(19rem, calc(100vw - 2rem));
    margin: 0;
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--shadow-float);
  }

  .menu:popover-open {
    display: grid;
    gap: 1rem;
  }

  .who {
    display: grid;
    overflow-wrap: anywhere;
  }

  .segmented {
    display: flex;
    margin-top: 0.375rem;
  }

  .segmented label {
    flex: 1;
    padding: 0 0.5rem;
  }
</style>
