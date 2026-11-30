<script lang="ts" module>
  // 24×24 stroke icons
  const paths = {
    headers: "M4 6h16M4 12h10M4 18h7M18 14v6M15 17h6",
    block: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM5.6 5.6l12.8 12.8",
    redirect: "M4 18v-3a5 5 0 0 1 5-5h11M15 5l5 5-5 5",
    plus: "M12 5v14M5 12h14",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4",
    close: "M6 6l12 12M18 6 6 18",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
    edit: "M4 20h4L19 9l-4-4L4 16v4ZM13 7l4 4",
    back: "M19 12H5M11 6l-6 6 6 6",
    check: "M5 12.5l4.5 4.5L19 7.5",
    alert: "M12 4 2.5 20h19L12 4ZM12 10v5M12 17.5v.01",
    chevron: "M9 6l6 6-6 6",
    send: "M4 12h15M13 6l6 6-6 6",
    sync: "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6l8-3ZM8.500 12l2.500 2.500 4.500-5",
    pause: "M8 5v14M16 5v14",
    sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5",
    moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
    system: "M3 5h18v11H3zM9 20h6M12 16v4",
  };
  export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  const { name, size = 18 }: { name: IconName; size?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.1"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={paths[name]} />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>
