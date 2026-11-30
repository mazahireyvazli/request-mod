<script lang="ts">
  const { paused = false, size = 30 }: { paused?: boolean; size?: number } = $props();
</script>

<!-- For pine grounds -->
<svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
  <rect width="28" height="28" rx="7" fill="#f2faf6" />
  <g transform="translate(14 14) scale(1.08) translate(-14 -14)">
    <path
      d="M5.5 10h7l3.5 8h6.5M5.5 18h4"
      fill="none"
      stroke="#0c3429"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle cx="21" cy="9.5" r="2.6" fill={paused ? "#d98a14" : "#12a673"} />
  </g>
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>
