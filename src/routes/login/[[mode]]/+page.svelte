<script lang="ts">
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";

  // The layout shows the sign-in screen while signed out. Once signed in, this route has nothing to show.
  onMount(() => goto("#/", { replace: true }));
</script>
