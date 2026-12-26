// ZVK Futzalm: "Zet op je gsm": menu item, one-time card at the bottom, help per phone.
// window.FZ_TEST = {mode} only exists on the test page and simulates a phone.
(() => {
  const TEST = window.FZ_TEST || null, SITE = 'zvk-futzalm.github.io';
  const T = (nl, fr, en) => ({ nl, fr, en })[(document.documentElement.lang || 'nl').slice(0, 2).toLowerCase()] || nl;
  const track = (n, p) => { try { window.fzTrack && window.fzTrack(n, p) } catch (e) {} };
  const ua = navigator.userAgent;
  // which explanation fits this phone?
  const kind = () => {
    if (TEST) return TEST.mode;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), and = /android/i.test(ua);
    const inapp = /Instagram|FBAN|FBAV|FB_IAB|Messenger/i.test(ua);
    return and ? (inapp ? 'android-app' : 'android') : ios ? (inapp ? 'ios-app' : /CriOS/i.test(ua) ? 'ios-chrome' : 'ios') : 'pc';
  };
  const standalone = () => !TEST && (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);

  // remember that this phone has the app, so the card stays away in the normal browser too
  const installed = v => { try { v ? localStorage.setItem('fz-app-ok', '1') : localStorage.removeItem('fz-app-ok'); } catch (e) {} };
  if (standalone()) installed(true);

  // Android hands us the install question once the visitor tapped once and looked at the site for about 30 seconds
  let ask = null, onReady = null, waited = false;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; installed(false); show(); if (onReady) onReady(); });
  addEventListener('appinstalled', () => { track('app_geinstalleerd', {}); installed(true); ask = null; show(); if (ov && !ov.hidden) done(); });

  const css = document.createElement('style');
  css.textContent = `
.fza-card{position:fixed;left:12px;right:12px;bottom:calc(12px + var(--fza-lift,0px));z-index:94;max-width:460px;margin:auto;display:grid;grid-template-columns:52px minmax(0,1fr);gap:4px 14px;align-items:center;padding:16px;border-radius:20px;background:#1b2550;color:#fff;font-family:var(--f-body,system-ui,sans-serif);line-height:1.35;box-shadow:0 14px 44px rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.16);animation:fzaUp .35s ease-out}
@keyframes fzaUp{from{transform:translateY(40px);opacity:0}}@media(prefers-reduced-motion:reduce){.fza-card{animation:none}}
.fza-card img{width:52px;height:52px;border-radius:13px}.fza-card b{display:block;font-size:1.1rem}.fza-card p{grid-column:1/-1;display:flex;gap:10px;margin:10px 0 0}
.fza-card button{flex:1;min-height:46px;border-radius:999px;border:1.5px solid rgba(255,255,255,.35);background:none;color:#fff;font:inherit;font-weight:700;cursor:pointer}.fza-card button.y{flex:1.6;background:#f4675f;border-color:#f4675f;color:#0d1b3d}
.fza-ov{position:fixed;inset:0;z-index:121;background:rgba(6,10,26,.65);display:flex;align-items:flex-end;justify-content:center;padding:12px}
.fza-ov[hidden]{display:none}@media(min-width:700px){.fza-ov{align-items:center}}
.fza{position:relative;box-sizing:border-box;width:100%;max-width:440px;max-height:calc(100dvh - 24px);overflow:auto;background:#1b2550;color:#fff;border-radius:22px;padding:22px 20px 20px;font-family:var(--f-body,system-ui,sans-serif);line-height:1.45;box-shadow:0 24px 60px rgba(0,0,0,.45)}
.fza h2{margin:0 40px 8px 0;font-family:var(--f-display,Impact,sans-serif);font-size:1.8rem;line-height:1.05;text-transform:uppercase;letter-spacing:.02em;color:#fff}
.fza p{margin:0 0 14px}.fza .sm{font-size:.9rem;opacity:.85;margin:14px 0 0}
.fza .x{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;background:none;color:#fff;font-size:1.3rem;cursor:pointer}
.fza .go{display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:52px;border:0;border-radius:999px;background:#f4675f;color:#0d1b3d;font:inherit;font-weight:800;font-size:1.08rem;text-decoration:none;cursor:pointer}
.fza:focus{outline:0}.fza ol{counter-reset:s;list-style:none;margin:0;padding:0;display:grid;gap:10px}.fza li{display:grid;grid-template-columns:minmax(0,1fr) 128px;gap:12px;align-items:center;background:rgba(255,255,255,.07);border-radius:14px;padding:12px}
.fza li b{display:block;font-size:1.05rem}.fza li b::before{counter-increment:s;content:counter(s) ". "}.fza li svg{width:128px;height:72px;display:block;border-radius:10px}
.fza .bar{height:8px;border-radius:9px;background:rgba(255,255,255,.16);overflow:hidden;margin:4px 0 0}.fza .bar i{display:block;height:100%;width:0;background:#f4675f;border-radius:9px}
.fza .sheet{background:#fff;color:#1c1c1e;border-radius:18px;padding:16px;margin-top:4px}.fza .sheet div{display:flex;gap:12px;align-items:center;margin-bottom:14px}.fza .sheet img{width:48px;height:48px;border-radius:12px}.fza .sheet small{display:block;color:#555}
.fza .sheet p{display:flex;justify-content:flex-end;gap:8px;margin:0}.fza .sheet button{border:0;background:none;color:#0b57d0;font:inherit;font-weight:700;min-height:44px;padding:0 14px;cursor:pointer}
.fza .ok{display:block;width:84px;height:84px;border-radius:20px;margin:6px auto 14px}`;
  document.head.appendChild(css);

  // ---- small drawings for the steps
  const box = c => `<svg viewBox="0 0 128 72" aria-hidden="true" font-family="system-ui,sans-serif"><rect width="128" height="72" fill="#eef0f5"/>${c}</svg>`;
  const ring = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#e8453c" stroke-width="3.5"/>`;
  const shareIc = (x, y) => `<g transform="translate(${x} ${y})" fill="none" stroke="#0a63e0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M-4-2h-3v11H7V-2H4M0 4v-13M-4-5l4-4 4 4"/></g>`;
  const row = (y, t, ic, hot) => `<rect x="8" y="${y}" width="112" height="22" rx="6" fill="#fff"${hot ? ' stroke="#e8453c" stroke-width="2.5"' : ''}/><text x="15" y="${y + 14.5}" font-size="8.4" fill="#1c1c1e">${t}</text>${ic || ''}`;
  const plus = y => `<g transform="translate(110 ${y})" fill="none" stroke="#1c1c1e" stroke-width="1.5"><rect x="-5.5" y="-5.5" width="11" height="11" rx="3"/><path d="M0-3v6M-3 0h6"/></g>`;
  const dots = (x, y, v) => [-5, 0, 5].map(d => `<circle cx="${x + (v ? 0 : d)}" cy="${y + (v ? d : 0)}" r="1.9" fill="#1c1c1e"/>`).join('');
  const url = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="#fff"/><text x="${x + w / 2}" y="${y + 15}" font-size="8" text-anchor="middle" fill="#1c1c1e">zvk-futzalm</text>`;
  const PIC = {
    iosDots: box(url(12, 34, 74) + `<circle cx="104" cy="46" r="12" fill="#fff"/>` + dots(104, 46) + ring(104, 46, 15)),
    iosShare: box(url(12, 8, 82) + shareIc(108, 22) + `<rect x="8" y="42" width="112" height="22" rx="6" fill="#fff"/><text x="15" y="56" font-size="8.4" fill="#1c1c1e">${T('Deel', 'Partager', 'Share')}</text>` + shareIc(108, 54) + ring(108, 53, 14)),
    chromeShare: box(url(12, 24, 82) + shareIc(108, 37) + ring(108, 36, 15)),
    add: () => box(row(8, T('Zet in bladwijzers', 'Ajouter un signet', 'Add Bookmark')) + row(38, T('Zet op beginscherm', 'Sur l’écran d’accueil', 'Add to Home Screen'), plus(49), true)),
    ok: () => box(`<rect x="8" y="10" width="112" height="52" rx="8" fill="#fff"/><image href="${icon}" x="16" y="24" width="28" height="28"/><text x="50" y="41" font-size="9" fill="#1c1c1e">Futzalm</text><rect x="76" y="14" width="40" height="17" rx="8.5" fill="#0a63e0"/><text x="96" y="25.5" font-size="7.6" text-anchor="middle" fill="#fff">${T('Voeg toe', 'Ajouter', 'Add')}</text>`),
    chromeDots: box(url(12, 24, 86) + dots(112, 36, true) + ring(112, 36, 13)),
    chromeAdd: () => box(row(8, T('Zoeken op pagina', 'Rechercher', 'Find in page')) + row(38, T('Toev. aan startscherm', 'Aj. à l’écran d’accueil', 'Add to home screen'), '', true)),
    igDots: box(`<rect width="128" height="30" fill="#fff"/><text x="12" y="19" font-size="9" fill="#1c1c1e">✕   zvk-futzalm</text>` + dots(110, 16) + ring(110, 16, 12)),
    igOpen: () => box(row(8, T('Link kopiëren', 'Copier le lien', 'Copy link')) + row(38, T('Open in browser', 'Ouvrir navigateur', 'Open in browser'), '', true))
  };
  const icon = (TEST ? '' : '/') + 'app/icon-192.png';
  const step = (pic, big, small) => `<li><span><b>${big}</b>${small || ''}</span>${typeof pic === 'function' ? pic() : pic}</li>`;

  let ov, timer;
  function box2(html) {
    if (!ov) {
      ov = document.createElement('div'); ov.className = 'fza-ov'; ov.setAttribute('data-noi18n', '');
      ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.x')) close(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) close(); });
      document.body.appendChild(ov);
    }
    clearInterval(timer); onReady = null;
    ov.innerHTML = `<div class="fza" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="fzaT"><button class="x" type="button" aria-label="${T('Sluiten', 'Fermer', 'Close')}">✕</button>${html}</div>`;
    ov.hidden = false; ov.querySelector('.fza').focus({ preventScroll: true });
    return ov;
  }
  function close() { clearInterval(timer); onReady = null; if (ov) ov.hidden = true; }
  const head = t => `<h2 id="fzaT">${t}</h2>`;
  const title = head(T('Zet Futzalm op je gsm', 'Mets Futzalm sur ton gsm', 'Put Futzalm on your phone'));
  const done = () => { box2(head(T('Gelukt!', 'C’est fait !', 'Done!')) + `<img class="ok" src="${icon}" alt=""><p>${T('Futzalm staat op je gsm. Zoek dit icoontje tussen je apps: route, uitslagen en klassement zijn nu één tik weg.', 'Futzalm est sur ton gsm. Cherche cette icône parmi tes applis : itinéraire, résultats et classement en un clic.', 'Futzalm is on your phone. Look for this icon among your apps: directions, results and standings are one tap away.')}</p>`); };

  const WHY = `<p>${T('Gratis, geen app store nodig en het neemt bijna geen plaats in.', 'Gratuit, sans app store et presque sans prendre de place.', 'Free, no app store needed and it takes up almost no space.')}</p>`;
  function ready() {
    const o = box2(title + WHY + `<button class="go" type="button">${T('Zet op je gsm', 'Mettre sur mon gsm', 'Put on my phone')}</button>`);
    o.querySelector('.go').addEventListener('click', prompt);
  }
  async function prompt() {
    track('app_knop', { soort: 'android' });
    if (TEST) {
      const o = box2(title + `<div class="sheet"><div><img src="${icon}" alt=""><span><b>${T('App installeren', 'Installer l’appli', 'Install app')}</b><small>Futzalm · ${SITE}</small></span></div><p><button type="button" class="x2">${T('Annuleren', 'Annuler', 'Cancel')}</button><button type="button" class="in">${T('Installeren', 'Installer', 'Install')}</button></p></div><p class="sm">Test: op de echte site toont Android zelf dit witte venster. Het kan er op jouw gsm iets anders uitzien.</p>`);
      o.querySelector('.x2').addEventListener('click', close); o.querySelector('.in').addEventListener('click', done); return;
    }
    const p = ask; ask = null; if (!p) return manual();
    p.prompt(); const r = await p.userChoice.catch(() => ({}));
    track('app_antwoord', { antwoord: r.outcome || 'onbekend' });
    if (r.outcome !== 'accepted') close(); else done();
  }
  // Android is not ready yet: count along (time already spent on the page counts), then offer the one button; after 35 s fall back to the menu steps
  function wait() {
    const total = TEST ? 5000 : 35000, t0 = Date.now() - (TEST ? 0 : Math.min(performance.now(), 25000));
    const o = box2(title + `<p>${T('Nog heel even. Android wil dat je eerst een halve minuut op de site bent. Daarna verschijnt hier de knop.', 'Encore un instant. Android veut que tu restes d’abord une demi-minute sur le site. Le bouton apparaîtra ensuite ici.', 'Just a moment. Android wants you to spend half a minute on the site first. Then the button appears here.')}</p><div class="bar"><i></i></div>`);
    onReady = ready;
    timer = setInterval(() => { const f = (Date.now() - t0) / total; o.querySelector('.bar i').style.width = Math.min(100, f * 100) + '%';
      if (f >= 1) { clearInterval(timer); waited = true; TEST ? ready() : manual(); } }, 200);
  }
  function manual() {
    box2(title + `<ol>${step(PIC.chromeDots, T('Tik op de 3 puntjes', 'Touche les 3 points', 'Tap the 3 dots'), T('Rechts naast het adres.', 'À droite de l’adresse.', 'Next to the address.'))}${step(PIC.chromeAdd, T('Tik op "Toevoegen aan startscherm"', 'Touche « Ajouter à l’écran d’accueil »', 'Tap "Add to home screen"'), T('Soms staat er "App installeren".', 'Parfois « Installer l’appli ».', 'Sometimes "Install app".'))}</ol><p class="sm">${T('Staat Futzalm al tussen je apps? Dan ben je klaar.', 'Futzalm est déjà parmi tes applis ? Alors c’est bon.', 'Is Futzalm already among your apps? Then you are all set.')}</p>`);
  }
  function open() {
    const k = kind(); track('app_uitleg', { soort: k });
    if (k === 'android' || k === 'pc') return ask || (TEST && waited) ? (TEST ? ready() : prompt()) : k === 'pc' ? phoneOnly() : wait();
    if (k === 'android-app') {
      const intent = `intent://${SITE}${location.pathname}#installeer#Intent;scheme=https;package=com.android.chrome;end`;
      const o = box2(title + `<p>${T('Je kijkt nu via Instagram of Facebook. Installeren kan alleen in Chrome.', 'Tu regardes via Instagram ou Facebook. L’installation ne marche que dans Chrome.', 'You are viewing this inside Instagram or Facebook. Installing only works in Chrome.')}</p><a class="go">${T('Open in Chrome', 'Ouvrir dans Chrome', 'Open in Chrome')}</a><p class="sm">${T('Gebeurt er niets? Tik rechtsboven op de puntjes en kies "Openen in externe browser".', 'Rien ne se passe ? Touche les points en haut à droite et choisis « Ouvrir dans un navigateur externe ».', 'Nothing happens? Tap the dots at the top right and choose "Open in external browser".')}</p>`);
      const a = o.querySelector('.go');
      if (TEST) { a.setAttribute('role', 'button'); a.tabIndex = 0; a.addEventListener('click', () => { TEST.set('android'); wait(); }); } else a.href = intent;
      return;
    }
    const add = step(PIC.add, T('Tik op "Zet op beginscherm"', 'Touche « Sur l’écran d’accueil »', 'Tap "Add to Home Screen"'), T('Even naar beneden scrollen.', 'Fais défiler un peu vers le bas.', 'Scroll down a little.')) + step(PIC.ok, T('Tik op "Voeg toe"', 'Touche « Ajouter »', 'Tap "Add"'), T('Klaar!', 'C’est fait !', 'Done!'));
    if (k === 'ios-app') return void box2(title + `<p>${T('Je kijkt nu via Instagram of Facebook. Open de site eerst in Safari.', 'Tu regardes via Instagram ou Facebook. Ouvre d’abord le site dans Safari.', 'You are viewing this inside Instagram or Facebook. Open the site in Safari first.')}</p><ol>${step(PIC.igDots, T('Tik op de puntjes', 'Touche les points', 'Tap the dots'), T('Rechtsboven.', 'En haut à droite.', 'At the top right.'))}${step(PIC.igOpen, T('Kies "Open in browser"', 'Choisis « Ouvrir dans le navigateur »', 'Choose "Open in browser"'), T('Tik daar opnieuw op "Zet op je gsm".', 'Touche là-bas à nouveau « Mettre sur mon gsm ».', 'Then tap "Put on my phone" again there.'))}</ol>`);
    const first = k === 'ios-chrome' ? step(PIC.chromeShare, T('Tik op het deelicoon', 'Touche l’icône de partage', 'Tap the share icon'), T('Rechts in de adresbalk.', 'À droite dans la barre d’adresse.', 'On the right of the address bar.'))
      : step(PIC.iosDots, T('Tik op de 3 puntjes', 'Touche les 3 points', 'Tap the 3 dots'), T('Zie je ze niet? Ga dan meteen naar stap 2.', 'Tu ne les vois pas ? Passe à l’étape 2.', 'Can’t see them? Go straight to step 2.')) + step(PIC.iosShare, T('Tik op "Deel"', 'Touche « Partager »', 'Tap "Share"'), T('Het vierkantje met de pijl.', 'Le carré avec la flèche.', 'The square with the arrow.'));
    box2(title + `<p>${T('Eén keer doen, daarna open je Futzalm zoals elke app.', 'À faire une seule fois, ensuite tu ouvres Futzalm comme une appli.', 'Do this once, then open Futzalm like any other app.')}</p><ol>${first}${add}</ol>`);
  }
  function phoneOnly() { box2(title + `<p>${T('Open zvk-futzalm.github.io op je gsm en tik daar op "Zet op je gsm".', 'Ouvre zvk-futzalm.github.io sur ton gsm et touche « Mettre sur mon gsm ».', 'Open zvk-futzalm.github.io on your phone and tap "Put on my phone" there.')}</p>`); }

  // ---- where it shows menu item (every device, on a computer it says to open the site on the phone) and, on phones only, one card at the bottom
  const label = T('Zet op je gsm', 'Mettre sur mon gsm', 'Put on my phone');
  const menu = document.getElementById('menu'); let li, crd;
  if (menu) { li = document.createElement('li'); li.innerHTML = '<a href="#installeer" data-app data-noi18n></a>'; li.firstChild.textContent = '📲 ' + label; menu.appendChild(li);
    // right below "Meldingen", which push.js adds after this script
    const below = () => { const m = menu.querySelector('.push-li'); if (m) m.after(li); }; below(); document.addEventListener('DOMContentLoaded', below); }
  function show() { if (li) li.hidden = standalone(); }
  show();
  document.addEventListener('click', e => { const a = e.target.closest('[data-app]'); if (!a) return; e.preventDefault(); hideCard();
    const b = document.getElementById('menuBtn'); if (menu && menu.classList.contains('open') && b) b.click(); open(); });

  // The card comes once and stays away for 14 days after "Niet nu". It shows 10 s after the visit starts (Yoan, 2026-12-22); if Android is not ready to install yet, its button opens wait().
  // window.fzAppFirst keeps the notifications pop-up (push.js) quiet meanwhile: never two pop-ups in one visit.
  const KEY = 'fz-app-later';
  const mayCard = () => { if (TEST) return true; if (standalone() || kind() === 'pc' || location.hash === '#installeer') return false; try { return !localStorage.getItem('fz-app-ok') && Date.now() - (+localStorage.getItem(KEY) || 0) > 14 * 864e5; } catch (e) { return false; } };
  const later = () => { try { TEST || localStorage.setItem(KEY, String(Date.now())); } catch (e) {} };
  function hideCard() { if (crd) { crd.remove(); crd = null; later(); } }
  let waiting = false;
  async function card() {
    if (crd || waiting || !mayCard()) return; waiting = true;
    const busy = () => { const c = document.getElementById('cookieBar'); return (c && !c.hidden) || (menu && menu.classList.contains('open')) || (ov && !ov.hidden) || document.querySelector('.fzp-ov:not([hidden]),.pp:not([hidden]),#legal:not([hidden]),.lightbox:not([hidden])'); };
    while (busy()) await new Promise(r => setTimeout(r, 1000));
    waiting = false; if (crd || !mayCard()) return;
    crd = document.createElement('div'); crd.className = 'fza-card'; crd.setAttribute('role', 'region'); crd.setAttribute('aria-label', label); crd.setAttribute('data-noi18n', '');
    crd.innerHTML = `<img src="${icon}" alt=""><div><b>${T('Zet Futzalm op je gsm', 'Mets Futzalm sur ton gsm', 'Put Futzalm on your phone')}</b>${T('Route en uitslagen in 1 tik.', 'Itinéraire et résultats en 1 clic.', 'Directions and results in 1 tap.')}</div><p><button type="button" class="n">${T('Niet nu', 'Pas maintenant', 'Not now')}</button><button type="button" class="y">${label}</button></p>`;
    crd.querySelector('.n').addEventListener('click', () => { hideCard(); track('app_later', {}); });
    crd.querySelector('.y').addEventListener('click', () => { hideCard(); if (TEST) waited = true; open(); });
    document.body.appendChild(crd); track('app_popup', { soort: kind() });
  }
  // The card only comes after a tap on a route or calendar link: then it is clear what the app is good for.
  function naTik() { document.addEventListener('click', e => { if (e.target.closest('a[href*="google.com/maps"],a[href*="calendar.google.com"],a[href^="webcal:"],#icsDl')) setTimeout(card, 1200); }, true); }
  if (mayCard() && !TEST) {
    window.fzAppFirst = true;
    if (kind() !== 'pc') naTik();
  }
  if (TEST) { TEST.refresh = () => { waited = false; show(); if (ov) close(); hideCard(); setTimeout(card, 1200); }; TEST.note = h => box2(h); naTik(); }
  if (location.hash === '#installeer' && !standalone()) setTimeout(open, 400);
})();
