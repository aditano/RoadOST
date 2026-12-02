export const landingMarkup = `
  <main class="landing-shell">
    <nav class="landing-nav" aria-label="Primary navigation">
      <a class="brand" href="${import.meta.env.BASE_URL}" aria-label="RoadOST home">Road<span>OST</span></a>
      <div class="nav-actions">
        <a href="https://github.com/aditano/RoadOST" target="_blank" rel="noreferrer" aria-label="RoadOST on GitHub (opens in a new tab)">GitHub</a>
        <button id="nav-open-studio" type="button">Open studio</button>
      </div>
    </nav>

    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">A live score for the road</p>
        <h1>Your drive<br /><span>writes the score.</span></h1>
        <p class="hero-lede">RoadOST turns speed, weather, light, and motion into a live cinematic rock arrangement. It opens in your browser. Nothing to install.</p>
        <p class="bluetooth-note"><span aria-hidden="true">●</span> Pair your phone to the car over Bluetooth, tap Start, and drive.</p>
        <div class="hero-actions">
          <button id="hero-open-studio" class="primary-cta" type="button">Open the drive studio <span>→</span></button>
          <button id="hero-play-demo" class="text-cta" type="button"><span aria-hidden="true">▶</span> Play a 90s demo</button>
        </div>
      </div>
      <div class="hero-stage" aria-label="RoadOST drive studio preview">
        <div class="stage-glow"></div>
        <div class="road-preview">
          <div class="preview-sky"><span class="preview-moon"></span></div>
          <div class="preview-ridge"></div>
          <div class="preview-road"><i></i><i></i><i></i></div>
          <span class="rain-line r1"></span><span class="rain-line r2"></span><span class="rain-line r3"></span><span class="rain-line r4"></span><span class="rain-line r5"></span>
          <div class="preview-top"><span>ROADOST // LIVE</span><b>NIGHT RAIN HIGHWAY</b></div>
          <div class="preview-speed"><b>70</b><span>MPH</span></div>
          <div class="preview-section"><span>CHORUS</span><b>160 BPM</b></div>
          <div class="floating-chip chip-energy"><span>ENERGY</span><b>92%</b></div>
          <div class="floating-chip chip-rain"><span>RAIN BED</span><b>HEAVY</b></div>
        </div>
      </div>
    </section>

    <div class="proof-strip" aria-label="Product qualities">
      <span><b>01</b> Runs in your browser</span>
      <span><b>02</b> Synthesized live</span>
      <span><b>03</b> Local by design</span>
    </div>

    <section class="product-definition section-wrap">
      <div>
        <p class="eyebrow">What it is</p>
        <h2>A score engine that listens to the road.</h2>
      </div>
      <div class="definition-copy">
        <p>RoadOST uses a bank of synthesized drums, bass, guitar, pads, hooks, and weather textures. The mapper reshapes the arrangement as the drive changes.</p>
        <p class="not-generator"><span>Not a song generator.</span> No waiting for a model. No random full songs. Every change stays locked to the beat and key.</p>
      </div>
    </section>

    <section class="how-section section-wrap">
      <div class="section-intro">
        <p class="eyebrow">How it works</p>
        <h2>Road in. Score out.</h2>
        <p>Three fast stages turn live conditions into music without sending your drive to a server.</p>
      </div>
      <div class="signal-flow">
        <article><span class="flow-number">01</span><div class="flow-icon">⌁</div><h3>Sensors</h3><p>Speed, motion, heading, light, time, and weather.</p></article>
        <div class="flow-arrow" aria-hidden="true">→</div>
        <article><span class="flow-number">02</span><div class="flow-icon">⌘</div><h3>Mapper</h3><p>Energy, tempo, texture, key color, and section decisions.</p></article>
        <div class="flow-arrow" aria-hidden="true">→</div>
        <article><span class="flow-number">03</span><div class="flow-icon">≋</div><h3>Live stem mix</h3><p>A reactive rock and cinema arrangement, always on beat.</p></article>
      </div>
    </section>

    <section class="features-section section-wrap">
      <div class="section-intro centered">
        <p class="eyebrow">Built for a real drive</p>
        <h2>Glanceable. Reactive. Yours.</h2>
      </div>
      <div class="feature-grid">
        <article>
          <div class="feature-art live-art"><span></span><span></span><span></span><span></span><span></span></div>
          <p class="feature-kicker">LIVE MIX</p><h3>The arrangement moves with you.</h3>
          <p>Rain pulls in texture. Highway energy opens the chorus. Tunnels break the brightness and reveal the pad.</p>
        </article>
        <article>
          <div class="feature-art sim-art"><span>70<small>MPH</small></span><i></i></div>
          <p class="feature-kicker">SIMULATOR</p><h3>Hear it before the first mile.</h3>
          <p>Ten road presets and a 90 second timeline make the full engine easy to explore from a desk.</p>
        </article>
        <article>
          <div class="feature-art share-art"><b>CHORUS</b><span>8 BARS</span><i>↗</i></div>
          <p class="feature-kicker">SAVE + SHARE</p><h3>Keep the drive, not the data trail.</h3>
          <p>Record the mix, review a local recap, and share a compact preset link. No account required.</p>
        </article>
      </div>
    </section>

    <section class="final-cta section-wrap">
      <p class="eyebrow">The road is ready</p>
      <h2>Give the next drive<br />its own soundtrack.</h2>
      <button id="footer-open-studio" class="primary-cta" type="button">Open the drive studio <span>→</span></button>
      <p>Browser audio starts only after your tap.</p>
    </section>

    <footer class="landing-footer">
      <a class="brand" href="${import.meta.env.BASE_URL}">Road<span>OST</span></a>
      <p>Sensor honesty: availability varies by browser. Missing inputs are labeled and never presented as live.</p>
      <div><a href="https://github.com/aditano/RoadOST" target="_blank" rel="noreferrer" aria-label="RoadOST on GitHub (opens in a new tab)">GitHub</a><span>GPL-3.0-or-later</span></div>
    </footer>
  </main>
`;
