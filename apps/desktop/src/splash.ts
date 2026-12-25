export interface SplashStep {
  id: string
  label: string
  detail: string
}

export const SPLASH_STEPS = [
  { id: 'server', label: 'Démarrage du serveur local', detail: 'Initialisation des services VerseCast…' },
  { id: 'bible', label: 'Chargement des Écritures', detail: 'Ouverture de la base biblique…' },
  { id: 'ndi', label: 'Préparation du NDI', detail: 'Détection des sorties et du module NDI…' },
  { id: 'outputs', label: 'Ouverture des sorties', detail: 'Connexion des écrans de sortie…' },
  { id: 'interface', label: 'Chargement de l’interface', detail: 'Affichage de la régie…' },
] as const satisfies readonly SplashStep[]

export type SplashStepId = (typeof SPLASH_STEPS)[number]['id']

export const SPLASH_TIMING = {
  /** Durée minimale d'une étape, pour que chacune reste lisible même sur un poste rapide. */
  stepMinMs: 520,
  /** Durée minimale d'affichage du splash, de son apparition à sa fermeture. */
  minVisibleMs: 3400,
  /** Pause sur « Prêt » avant le fondu de fermeture. */
  finalHoldMs: 500,
  /** Durée du fondu de fermeture. */
  fadeMs: 380,
} as const

const SPLASH_LOGO_SVG = `<svg viewBox="0 0 720 720" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path fill="#f4c464" stroke="#ffe6ad" stroke-width="10" stroke-miterlimit="10" d="M669.3,360.2c0-270.6-38.7-309.3-309.3-309.3-270.6,0-309.3,38.7-309.3,309.3v-.4c0,270.6,38.7,309.3,309.3,309.3,270.6,0,309.3-38.7,309.3-309.3"/>
  <path fill="#0b1529" d="M366,166.1l-104.5,202.1h-101l-37-202.1h64.1l28.3,144.9-33.8,10.1h35.8l77.4-155h70.7Z"/>
  <path fill="#0b1529" d="M403.8,213.1l33.8,10.1-17.9,89.8c-.4,2.1,0,4,1.4,5.6,1.3,1.6,3.1,2.5,5.2,2.5h79.1c3.5,0,5.7-1.8,6.6-5.5l2.9-14.7h60.6l-8.1,40.1c-1.5,8.1-5.4,14.6-11.5,19.6-6.2,5-13.3,7.5-21.4,7.5h-150.4c-4.6,0-8.9-1-13-2.9-4-1.9-7.4-4.6-10.1-7.9-2.7-3.4-4.6-7.2-5.8-11.4-1.2-4.2-1.3-8.7-.3-13.3l28-139.4c1.5-8.1,5.4-14.6,11.5-19.6,6.2-5,13.3-7.5,21.4-7.5h147c5.2,0,10.1,1.1,14.6,3.3,4.5,2.2,8.3,5.2,11.4,8.9,3.1,3.8,5.3,8,6.6,12.8,1.3,4.8,1.4,9.8.3,15l-5.5,27.1h-60.6l2.6-12.1c.4-2.1-.1-4-1.4-5.6-1.3-1.6-3.1-2.5-5.2-2.5h-121.8Z"/>
</svg>`

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export function buildSplashHtml(steps: readonly SplashStep[] = SPLASH_STEPS): string {
  const rows = steps
    .map(
      (step, index) => `
      <li class="vc-step" data-step="${escapeHtml(step.id)}" data-state="pending" data-detail="${escapeHtml(step.detail)}">
        <span class="vc-step-mark" aria-hidden="true">
          <span class="vc-step-pending"></span>
          <span class="vc-step-spinner"></span>
          <span class="vc-step-check">
            <svg class="vc-check-ok" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <svg class="vc-check-ko" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </span>
        </span>
        <span class="vc-step-label">${escapeHtml(step.label)}</span>
        <span class="vc-step-index">${String(index + 1).padStart(2, '0')}</span>
      </li>`,
    )
    .join('')

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @import url('https://fonts.bunny.net/css?family=dm-sans:400,500,600,700');
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 100%;
    height: 100%;
    background: transparent;
    overflow: hidden;
    font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
    -webkit-user-select: none;
    user-select: none;
    cursor: default;
  }
  .vc-splash {
    position: relative;
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    padding: 32px 38px 30px;
    border-radius: 22px;
    background:
      radial-gradient(120% 120% at 12% 0%, #16284a 0%, #0b1529 52%, #070e1d 100%);
    border: 1px solid rgba(212, 160, 84, 0.16);
    box-shadow: 0 28px 70px rgba(0, 0, 0, 0.55);
    overflow: hidden;
    opacity: 0;
    transform: scale(0.985);
    transition: opacity 360ms ease, transform 360ms ease;
    -webkit-app-region: drag;
  }
  .vc-splash.vc-show { opacity: 1; transform: scale(1); }
  .vc-splash.vc-hide { opacity: 0; transform: scale(0.99); }
  .vc-glow {
    position: absolute;
    width: 320px;
    height: 320px;
    top: -120px;
    right: -90px;
    background: radial-gradient(circle, rgba(212, 160, 84, 0.22) 0%, rgba(212, 160, 84, 0) 70%);
    filter: blur(6px);
    pointer-events: none;
    animation: vc-float 6s ease-in-out infinite;
  }
  @keyframes vc-float {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(16px) scale(1.06); }
  }
  .vc-head {
    display: flex;
    align-items: center;
    gap: 18px;
    position: relative;
    z-index: 1;
  }
  .vc-logo-ring {
    position: relative;
    width: 76px;
    height: 76px;
    flex: 0 0 auto;
    display: grid;
    place-items: center;
  }
  .vc-logo-ring::before {
    content: '';
    position: absolute;
    inset: -6px;
    border-radius: 50%;
    border: 2px solid transparent;
    border-top-color: #d4a054;
    border-right-color: rgba(212, 160, 84, 0.35);
    animation: vc-spin 1.1s linear infinite;
  }
  .vc-logo-ring svg {
    width: 60px;
    height: 60px;
    border-radius: 16px;
    box-shadow: 0 6px 18px rgba(11, 11, 170, 0.4);
  }
  @keyframes vc-spin { to { transform: rotate(360deg); } }
  .vc-title-block { text-align: left; }
  .vc-title {
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.5px;
    color: #f4f7fc;
    line-height: 1.05;
  }
  .vc-title b { color: #d4a054; font-weight: 700; }
  .vc-subtitle {
    margin-top: 6px;
    font-size: 13.5px;
    font-weight: 500;
    color: #9fb0cc;
    letter-spacing: 0.2px;
  }
  .vc-steps {
    position: relative;
    z-index: 1;
    margin-top: 24px;
  }
  .vc-steps-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .vc-step {
    display: flex;
    align-items: center;
    gap: 11px;
    min-height: 30px;
    margin: 0 -10px;
    padding: 0 10px;
    border-radius: 8px;
    color: #7f90aa;
    font-size: 13.5px;
    font-weight: 500;
    letter-spacing: 0.1px;
    transition: color 200ms ease, background 200ms ease, box-shadow 200ms ease;
  }
  .vc-step[data-state='active'] {
    color: #f4f7fc;
    background: rgba(212, 160, 84, 0.08);
    box-shadow: inset 0 0 0 1px rgba(212, 160, 84, 0.14);
  }
  .vc-step[data-state='done'] { color: #c2d0e6; }
  .vc-step[data-state='failed'] { color: #ffd7d2; background: rgba(255, 107, 94, 0.1); }
  .vc-step-mark {
    position: relative;
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    flex: 0 0 auto;
  }
  .vc-step-pending {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: rgba(159, 176, 204, 0.35);
    transition: opacity 160ms ease;
  }
  .vc-step-spinner {
    position: absolute;
    inset: 1px;
    border-radius: 50%;
    border: 2px solid rgba(212, 160, 84, 0.22);
    border-top-color: #d4a054;
    opacity: 0;
    transition: opacity 160ms ease;
  }
  .vc-step-check {
    position: absolute;
    inset: 1px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: rgba(212, 160, 84, 0.16);
    color: #d4a054;
    opacity: 0;
    transform: scale(0.6);
    transition: opacity 200ms ease, transform 240ms cubic-bezier(0.2, 0, 0, 1);
  }
  .vc-step-check svg { width: 12px; height: 12px; display: block; }
  .vc-step-check .vc-check-ko { display: none; }
  .vc-step[data-state='active'] .vc-step-pending { opacity: 0; }
  .vc-step[data-state='active'] .vc-step-spinner { opacity: 1; animation: vc-spin 0.9s linear infinite; }
  .vc-step[data-state='done'] .vc-step-pending,
  .vc-step[data-state='done'] .vc-step-spinner,
  .vc-step[data-state='failed'] .vc-step-pending,
  .vc-step[data-state='failed'] .vc-step-spinner { opacity: 0; animation: none; }
  .vc-step[data-state='done'] .vc-step-check,
  .vc-step[data-state='failed'] .vc-step-check { opacity: 1; transform: scale(1); }
  .vc-step[data-state='failed'] .vc-step-check { background: rgba(255, 107, 94, 0.16); color: #ff8f84; }
  .vc-step[data-state='failed'] .vc-step-check .vc-check-ok { display: none; }
  .vc-step[data-state='failed'] .vc-step-check .vc-check-ko { display: block; }
  .vc-step-label {
    min-width: 0;
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .vc-step-index {
    flex: 0 0 auto;
    color: rgba(159, 176, 204, 0.42);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.4px;
    transition: color 200ms ease;
  }
  .vc-step[data-state='active'] .vc-step-index { color: #d4a054; }
  .vc-step[data-state='done'] .vc-step-index { color: rgba(194, 208, 230, 0.55); }
  .vc-foot {
    position: relative;
    z-index: 1;
    margin-top: auto;
    text-align: left;
  }
  .vc-bar {
    position: relative;
    height: 4px;
    width: 100%;
    border-radius: 999px;
    background: rgba(159, 176, 204, 0.16);
    overflow: hidden;
  }
  .vc-bar-fill {
    position: relative;
    height: 100%;
    width: 0%;
    border-radius: 999px;
    background: linear-gradient(90deg, #b8863e 0%, #d4a054 55%, #f0c986 100%);
    transition: width 520ms cubic-bezier(0.2, 0, 0, 1);
    overflow: hidden;
  }
  .vc-bar-fill::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.35) 50%, rgba(255, 255, 255, 0) 100%);
    transform: translateX(-100%);
    animation: vc-shimmer 1.6s ease-in-out infinite;
  }
  @keyframes vc-shimmer {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(100%); }
  }
  .vc-status-row {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-top: 14px;
  }
  .vc-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #d4a054;
    box-shadow: 0 0 0 0 rgba(212, 160, 84, 0.55);
    animation: vc-pulse 1.6s ease-out infinite;
    flex: 0 0 auto;
  }
  @keyframes vc-pulse {
    0% { box-shadow: 0 0 0 0 rgba(212, 160, 84, 0.5); }
    70% { box-shadow: 0 0 0 8px rgba(212, 160, 84, 0); }
    100% { box-shadow: 0 0 0 0 rgba(212, 160, 84, 0); }
  }
  #vc-splash-status {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
    color: #c2d0e6;
    letter-spacing: 0.2px;
    transition: opacity 200ms ease, color 200ms ease;
  }
  .vc-counter {
    flex: 0 0 auto;
    color: #8ea0bd;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.4px;
  }
  .vc-splash.vc-done .vc-dot {
    animation: none;
    box-shadow: 0 0 0 3px rgba(212, 160, 84, 0.18);
  }
  .vc-splash.vc-done #vc-splash-status { color: #f4f7fc; }
  .vc-splash.vc-error .vc-dot {
    background: #ff6b5e;
    animation: none;
    box-shadow: 0 0 0 3px rgba(255, 107, 94, 0.18);
  }
  .vc-splash.vc-error #vc-splash-status { color: #ffd7d2; }
</style>
</head>
<body>
  <div class="vc-splash" id="vc-splash">
    <div class="vc-glow"></div>
    <div class="vc-head">
      <div class="vc-logo-ring">${SPLASH_LOGO_SVG}</div>
      <div class="vc-title-block">
        <div class="vc-title">Verse<b>Cast</b></div>
        <div class="vc-subtitle">Régie de versets pour le direct</div>
      </div>
    </div>
    <div class="vc-steps">
      <ol class="vc-steps-list" id="vc-splash-steps" aria-label="Étapes de démarrage">
        ${rows}
      </ol>
    </div>
    <div class="vc-foot">
      <div class="vc-bar" id="vc-splash-bar" role="progressbar" aria-label="Progression du démarrage" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="0">
        <div class="vc-bar-fill" id="vc-bar-fill"></div>
      </div>
      <div class="vc-status-row">
        <span class="vc-dot"></span>
        <span id="vc-splash-status" role="status">Initialisation…</span>
        <span class="vc-counter" id="vc-splash-count">0 / ${steps.length}</span>
      </div>
    </div>
  </div>
  <script>
    (() => {
      const splash = document.getElementById('vc-splash');
      const rows = Array.from(document.querySelectorAll('.vc-step'));
      const total = rows.length;
      const fill = document.getElementById('vc-bar-fill');
      const bar = document.getElementById('vc-splash-bar');
      const status = document.getElementById('vc-splash-status');
      const counter = document.getElementById('vc-splash-count');
      const rowById = (id) => rows.find((row) => row.dataset.step === id);
      const setProgress = (value) => {
        const ratio = Math.max(0, Math.min(1, value));
        fill.style.width = (ratio * 100).toFixed(1) + '%';
        bar.setAttribute('aria-valuenow', String(Math.round(ratio * total)));
      };
      window.vcSplash = {
        activate(id) {
          const row = rowById(id);
          if (!row) return;
          const index = rows.indexOf(row);
          row.dataset.state = 'active';
          status.textContent = row.dataset.detail || row.querySelector('.vc-step-label').textContent;
          counter.textContent = (index + 1) + ' / ' + total;
          setProgress((index + 0.35) / total);
        },
        complete(id) {
          const row = rowById(id);
          if (!row) return;
          const index = rows.indexOf(row);
          row.dataset.state = 'done';
          setProgress((index + 1) / total);
        },
        fail(id) {
          const row = rowById(id);
          if (!row) return;
          row.dataset.state = 'failed';
          status.textContent = 'Échec : ' + row.querySelector('.vc-step-label').textContent;
          splash.classList.add('vc-error');
        },
        finish() {
          rows.forEach((row) => { if (row.dataset.state !== 'done') row.dataset.state = 'done'; });
          status.textContent = 'Prêt';
          counter.textContent = total + ' / ' + total;
          setProgress(1);
          splash.classList.add('vc-done');
        },
      };
      requestAnimationFrame(() => splash.classList.add('vc-show'));
    })();
  </script>
</body>
</html>`
}
