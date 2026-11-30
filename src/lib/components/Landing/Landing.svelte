<script lang="ts">
  import { EXTENSION_URL } from "#lib/config.ts";
  import Icon, { type IconName } from "#lib/components/Icon/Icon.svelte";
  import HeroDemo from "#lib/components/Landing/HeroDemo.svelte";
  import Logo from "#lib/components/Logo/Logo.svelte";
  import { ResourceType } from "#lib/client/app_context.svelte.ts";
  import Outcome from "#lib/components/RequestInspector/Outcome.svelte";
  import { newHeader, newRule, TEMPLATES } from "#lib/utils/rules.ts";
  import { simulate } from "#lib/utils/simulate.ts";

  // Two rules that disagree, run through the app's own engine
  const disagreement = simulate(
    [
      newRule({ name: "Staging auth token", requestHeaders: [newHeader("Authorization", "set", "Bearer staging-7f3a")] }),
      newRule({ name: "QA auth token", requestHeaders: [newHeader("Authorization", "set", "Bearer qa-91c2")] }),
    ],
    "https://api.shop.example/cart",
    ResourceType.xmlhttprequest,
  );

  const TEMPLATE_ICONS: Record<string, IconName> = {
    auth: "headers",
    cors: "shield",
    block: "block",
    redirect: "redirect",
  };
</script>

<svelte:head><title>Request Modifier Pro – change any request your browser makes</title></svelte:head>

<div class="landing">
  <div class="top">
    <header class="wrap nav">
      <a class="logo" href="#/"><Logo /> Request Modifier Pro</a>
      <nav aria-label="Account">
        <a class="nav-link" href="#/login">Sign in</a>
        <a class="cta small" href="#/login/new">Create account</a>
      </nav>
    </header>

    <svg class="rail" viewBox="0 0 1440 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M-60 400h520l150 250h900M-60 650h380" />
    </svg>

    <section class="wrap hero">
      <div class="pitch">
        <h1>Change any request your browser makes</h1>
        <p>
          A Chrome extension for web developers. Set headers, block calls, and redirect endpoints without touching your
          code.
        </p>
        <div class="actions">
          <a class="cta" href="#/login/new">Create account</a>
          {#if EXTENSION_URL}<a class="ghost" href={EXTENSION_URL}>Get the extension</a>{/if}
        </div>
      </div>
      <HeroDemo />
    </section>
  </div>

  <section class="wrap kinds">
    <h2>Three kinds of rule</h2>
    <div class="kind">
      <div>
        <h3>Change headers</h3>
        <p>Set a token, extend a cookie, drop a security policy. Turn each header on or off by itself.</p>
      </div>
      <div class="sample">
        <p class="set"><i>=</i><code>Authorization: Bearer staging-7f3a</code></p>
        <p class="add"><i>+</i><code>Cookie: debug=1</code></p>
        <p class="remove"><i>−</i><code>Content-Security-Policy</code></p>
      </div>
    </div>
    <div class="kind">
      <div>
        <h3>Block requests</h3>
        <p>See how a page behaves when a script, tracker, or API call never arrives.</p>
      </div>
      <div class="sample">
        <p class="remove"><i><Icon name="block" size={16} /></i><code>track.example/pixel.gif</code></p>
        <p class="remove"><i><Icon name="block" size={16} /></i><code>cdn.chat.example/widget.js</code></p>
      </div>
    </div>
    <div class="kind">
      <div>
        <h3>Redirect requests</h3>
        <p>Point an endpoint at a mock file or another server, and keep working while the backend catches up.</p>
      </div>
      <div class="sample">
        <p class="plain"><i>GET</i><code>api.shop.example/orders</code></p>
        <p class="set"><i><Icon name="redirect" size={16} /></i><code>mocks.example/orders.json</code></p>
      </div>
    </div>
  </section>

  <section class="try">
    <div class="wrap try-grid">
      <div>
        <h2>Know what will happen before you reload</h2>
        <p>
          Paste a URL and see every rule that touches it, the headers that change, and where two rules disagree.
        </p>
        <div class="sheet"><Outcome result={disagreement} /></div>
      </div>
      <ul class="facts">
        <li>
          <Icon name="sync" size={24} />
          <div>
            <h3>Synced to your account</h3>
            <p>Sign in on another computer and your rules are already there.</p>
          </div>
        </li>
        <li>
          <Icon name="shield" size={24} />
          <div>
            <h3>Your traffic stays in Chrome</h3>
            <p>Chrome applies the rules itself. The extension doesn't read your requests or send them anywhere.</p>
          </div>
        </li>
        <li>
          <Icon name="pause" size={24} />
          <div>
            <h3>One switch stops everything</h3>
            <p>Pause all rules, or sign out to stop them in that browser.</p>
          </div>
        </li>
      </ul>
    </div>
  </section>

  <section class="wrap starts">
    <h2>Start from what you need</h2>
    <ul>
      {#each TEMPLATES as template (template.id)}
        <li>
          <a href="#/rules/create/{template.id}">
            <span class="badge"><Icon name={TEMPLATE_ICONS[template.id] ?? "headers"} size={28} /></span>
            <strong>{template.title}</strong>
            <span>{template.description}</span>
          </a>
        </li>
      {/each}
    </ul>
  </section>

  <footer>
    <div class="wrap close">
      <h2>Make your first rule</h2>
      <a class="cta" href="#/login/new">Create account</a>
    </div>
    <div class="wrap foot">
      <span class="logo"><Logo size={24} /> Request Modifier Pro</span>
      <a class="nav-link" href="#/login">Sign in</a>
    </div>
  </footer>
</div>

<style>
  .landing {
    background: var(--surface);
  }

  .wrap {
    width: 100%;
    max-width: 78rem;
    margin: 0 auto;
    padding-inline: clamp(1.25rem, 4vw, 3rem);
  }

  .top {
    position: relative;
    display: grid;
    overflow: hidden;
    grid-template-rows: auto 1fr;
    min-height: 100dvh;
    background: var(--pine);
    color: var(--on-pine);
  }

  .rail {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .rail path {
    fill: none;
    stroke: #123f32;
    stroke-width: 64;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .nav,
  .hero {
    position: relative;
  }

  .nav,
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: 5rem;
  }

  .nav nav {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .logo {
    display: inline-flex;
    align-items: center;
    gap: 0.625rem;
    font-weight: 700;
    text-decoration: none;
  }

  .nav-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    font-weight: 600;
    text-decoration: none;
  }

  .nav-link:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .cta,
  .ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 3.25rem;
    padding: 0 1.625rem;
    border: 1px solid var(--mint);
    border-radius: 10px;
    background: var(--mint);
    color: var(--pine-deep);
    font-size: 1.0625rem;
    font-weight: 700;
    text-decoration: none;
    white-space: nowrap;
    transition: background-color 0.15s;
  }

  .cta:hover {
    background: #a5efcb;
  }

  .cta:active,
  .ghost:active {
    translate: 0 1px;
  }

  .cta.small {
    min-height: 2.75rem;
    padding: 0 1.125rem;
    font-size: 0.9375rem;
  }

  .ghost {
    border-color: var(--on-pine-soft);
    background: none;
    color: var(--on-pine);
  }

  .ghost:hover {
    background: var(--pine-line);
  }

  .top :focus-visible,
  footer :focus-visible {
    outline-color: var(--mint);
  }

  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    align-items: center;
    gap: clamp(2rem, 5vw, 5rem);
    padding-block: 1.5rem 4rem;
  }

  h1 {
    max-width: 11ch;
    font-size: clamp(2.75rem, 6vw, 5.25rem);
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }

  .pitch p {
    max-width: 30rem;
    margin: 1.5rem 0 2.25rem;
    color: var(--on-pine-soft);
    font-size: 1.25rem;
    line-height: 1.5;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  h2 {
    max-width: 18ch;
    font-size: clamp(2rem, 4vw, 3.25rem);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.035em;
    text-wrap: balance;
  }

  h3 {
    font-size: 1.375rem;
    font-weight: 700;
    letter-spacing: -0.015em;
  }

  .kinds,
  .starts {
    padding-block: clamp(4rem, 9vw, 8rem);
  }

  .kinds h2,
  .starts h2 {
    margin-bottom: 2.5rem;
  }

  .kind {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
    align-items: center;
    gap: clamp(1.5rem, 5vw, 5rem);
    padding-block: 2.25rem;
    border-top: 1px solid var(--line);
  }

  .kind p {
    max-width: 30rem;
    margin-top: 0.5rem;
    color: var(--ink-soft);
    font-size: 1.0625rem;
  }

  .sample {
    display: grid;
    gap: 2px;
    overflow: hidden;
    border-radius: 12px;
  }

  .sample p {
    display: grid;
    grid-template-columns: 3.25rem minmax(0, 1fr);
    align-items: center;
    max-width: none;
    min-height: 3.25rem;
    margin: 0;
    color: var(--ink);
  }

  .sample i {
    display: grid;
    place-items: center;
    font-family: var(--mono);
    font-style: normal;
    font-weight: 700;
  }

  .sample code {
    padding-right: 1rem;
    font-size: 0.9375rem;
    overflow-wrap: anywhere;
  }

  .sample .plain {
    background: var(--sunken);
  }

  .sample .plain i {
    font-size: 0.8125rem;
  }

  .sample .add {
    background: var(--live-bg);
  }

  .sample .add i {
    color: var(--live);
  }

  .sample .set {
    background: var(--route-bg);
  }

  .sample .set i {
    color: var(--route);
  }

  .sample .remove {
    background: var(--stop-bg);
  }

  .sample .remove i {
    color: var(--stop);
  }

  .try {
    background: light-dark(#dff3e8, #10261e);
  }

  .try-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(2rem, 6vw, 6rem);
    padding-block: clamp(4rem, 9vw, 8rem);
  }

  .try-grid > div > p {
    max-width: 28rem;
    margin-top: 1.25rem;
    font-size: 1.1875rem;
  }

  .sheet {
    max-width: 30rem;
    margin-top: 2rem;
    padding: 1.25rem;
    border-radius: 14px;
    background: var(--surface);
  }

  .facts {
    align-content: center;
    display: grid;
    gap: 2rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .facts li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 1.125rem;
  }

  .facts li > :global(svg) {
    margin-top: 0.25rem;
    color: var(--live);
  }

  .facts p {
    margin-top: 0.25rem;
    color: var(--ink-soft);
  }

  .starts ul {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .starts li {
    position: relative;
  }

  .starts li:not(:last-child)::before {
    content: "";
    position: absolute;
    top: 34px;
    left: 0;
    width: 100%;
    height: 4px;
    background: var(--live);
  }

  .starts a {
    position: relative;
    display: grid;
    align-content: start;
    gap: 0.375rem;
    height: 100%;
    padding-right: 2rem;
    color: var(--ink-soft);
    text-decoration: none;
  }

  .starts strong {
    color: var(--ink);
    font-size: 1.25rem;
    letter-spacing: -0.01em;
  }

  .starts a:hover strong {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

  .badge {
    display: grid;
    place-items: center;
    width: 72px;
    height: 72px;
    margin-bottom: 1.25rem;
    border: 4px solid var(--live);
    border-radius: 50%;
    background: var(--surface);
    color: var(--live);
    transition:
      background-color 0.2s,
      color 0.2s;
  }

  .starts a:hover .badge {
    background: var(--live);
    color: var(--ink-inverse);
  }

  footer {
    background: var(--pine);
    color: var(--on-pine);
  }

  .close {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 2rem;
    padding-block: clamp(3.5rem, 7vw, 6rem) 2rem;
  }

  .foot {
    font-size: 0.9375rem;
  }

  @media (max-width: 960px) {
    .hero,
    .try-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .starts ul {
      grid-template-columns: minmax(0, 1fr);
    }

    .starts li:not(:last-child)::before {
      top: 0;
      left: 28px;
      width: 4px;
      height: 100%;
    }

    .starts a {
      grid-template-columns: 60px minmax(0, 1fr);
      column-gap: 1.25rem;
      padding: 0 0 2.5rem;
    }

    .badge {
      grid-row: span 2;
      width: 60px;
      height: 60px;
      margin: 0;
    }

    .starts strong {
      align-self: end;
    }
  }

  @media (max-width: 640px) {
    .kind {
      grid-template-columns: minmax(0, 1fr);
    }

    .nav .logo {
      font-size: 0.9375rem;
    }

    .nav .cta {
      display: none;
    }

    .actions > * {
      width: 100%;
    }
  }
</style>
