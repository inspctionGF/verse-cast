/** Les proportions d'un écran projeté. */
export const SPLASH_SIZE = { width: 720, height: 405 } as const

export const SPLASH_TIMING = {
  /** Temps de lecture d'un résultat, avant l'étape suivante. */
  resultMs: 450,
  /** Temps de lecture d'un échec, avant la fermeture. */
  failureMs: 2000,
} as const

/** À changer en même temps que `assets/splash.jpg` et `NOTICE`. */
const SPLASH_PHOTO_CREDIT = 'Peter Plashkin, Unsplash'

const SPLASH_LOGO_SVG = `<svg viewBox="123 165 474 204" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M366,166.1l-104.5,202.1h-101l-37-202.1h64.1l28.3,144.9-33.8,10.1h35.8l77.4-155h70.7Z"/>
  <path d="M403.8,213.1l33.8,10.1-17.9,89.8c-.4,2.1,0,4,1.4,5.6,1.3,1.6,3.1,2.5,5.2,2.5h79.1c3.5,0,5.7-1.8,6.6-5.5l2.9-14.7h60.6l-8.1,40.1c-1.5,8.1-5.4,14.6-11.5,19.6-6.2,5-13.3,7.5-21.4,7.5h-150.4c-4.6,0-8.9-1-13-2.9-4-1.9-7.4-4.6-10.1-7.9-2.7-3.4-4.6-7.2-5.8-11.4-1.2-4.2-1.3-8.7-.3-13.3l28-139.4c1.5-8.1,5.4-14.6,11.5-19.6,6.2-5,13.3-7.5,21.4-7.5h147c5.2,0,10.1,1.1,14.6,3.3,4.5,2.2,8.3,5.2,11.4,8.9,3.1,3.8,5.3,8,6.6,12.8,1.3,4.8,1.4,9.8.3,15l-5.5,27.1h-60.6l2.6-12.1c.4-2.1-.1-4-1.4-5.6-1.3-1.6-3.1-2.5-5.2-2.5h-121.8Z"/>
</svg>`

export interface SplashAssets {
  /** Police de la régie (woff2, base64) ; sans elle, celle du système. */
  font?: string | null
  /** Photo (jpeg, base64) ; sans elle, un fond bleu nuit. */
  photo?: string | null
  version?: string
}

/** La page n'affiche que ce que `window.vcSplash.say` lui dit. */
export function buildSplashHtml({ font, photo, version }: SplashAssets = {}): string {
  const fontFace = font
    ? `@font-face { font-family: 'Instrument Sans'; font-weight: 400 700; src: url(data:font/woff2;base64,${font}) format('woff2'); }`
    : ''
  const photoLayer = photo ? `, url(data:image/jpeg;base64,${photo}) center / cover` : ''

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<style>
  ${fontFace}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { height: 100%; overflow: hidden; background: transparent; }
  body {
    font-family: 'Instrument Sans', 'Segoe UI', system-ui, sans-serif;
    cursor: default;
    user-select: none;
  }
  .vc-splash {
    display: grid;
    height: 100%;
    align-content: end;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    column-gap: 24px;
    overflow: hidden;
    border-radius: 16px;
    background: linear-gradient(to top, #060d1c 4%, rgba(6, 13, 28, 0.8) 26%, rgba(6, 13, 28, 0) 46%)${photoLayer}, #0b1529;
    padding: 36px 40px;
    color: #fff;
    -webkit-app-region: drag;
  }
  .vc-brand {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 14px;
    font-size: 40px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.025em;
  }
  .vc-brand svg { width: 74px; fill: #f4c464; }
  .vc-line {
    overflow: hidden;
    min-height: 1.4em;
    color: #e8eefb;
    font-size: 16px;
    line-height: 1.4;
    text-overflow: ellipsis;
    white-space: nowrap;
    transition: opacity 130ms linear;
  }
  .vc-version, .vc-credit { grid-column: 2; color: #a9bbd8; text-align: right; }
  .vc-version { font-size: 14px; font-variant-numeric: tabular-nums; }
  .vc-credit { font-size: 12px; }
  .vc-line[data-changing] { opacity: 0; }
  @media (prefers-reduced-motion: reduce) { .vc-line { transition: none; } }
</style>
</head>
<body>
  <main class="vc-splash">
    <div class="vc-brand">${SPLASH_LOGO_SVG}VerseCast</div>
    <span class="vc-version">${version ?? ''}</span>
    <p class="vc-line" id="vc-line" role="status"></p>
    ${photo ? `<span class="vc-credit">Photo : ${SPLASH_PHOTO_CREDIT}</span>` : ''}
  </main>
  <script>
    (() => {
      const line = document.getElementById('vc-line');
      let timer = 0;
      const say = (text) => {
        clearTimeout(timer);
        const show = () => {
          line.textContent = text;
          line.removeAttribute('data-changing');
        };
        if (!line.textContent) return show();
        line.setAttribute('data-changing', '');
        timer = setTimeout(show, 130);
      };
      window.vcSplash = { say };
    })();
  </script>
</body>
</html>`
}
