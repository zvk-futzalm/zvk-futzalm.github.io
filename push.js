// ZVK Futzalm push notifications: "🔔 Meldingen" in the menu and footer, a small dialog to pick topics.
(() => {
  const VAPID = 'BLB53oivke-LsGOGOw5afewEHR-BmIcS1zqQvSRHtbc2oKqd7s7tjsd_ITWgob56OU2RywKh5HI3ro29JmQDMKY', API = 'https://script.google.com/macros/s/AKfycbz5X3e30OaqIj2KqyjlKPCLLlycAMq_TOuxP-9uCNcaoKa9gOO3VY18VxKay-mPfvlK/exec';
  const host = location.hostname;
  if (host !== 'zvk-futzalm.github.io' && host !== 'localhost') return;
  const L = (document.documentElement.lang || 'nl').slice(0, 2).toLowerCase();
  const LANG = ['nl', 'fr', 'en'].includes(L) ? L : 'nl';
  const T = (nl, fr, en) => ({ nl, fr, en })[LANG] || nl;
  const TOPICS = [
    ['klassement', T('Het klassement verandert', 'Le classement change', 'The standings change')],
    ['morgen', T('De dag voor een match', 'La veille d’un match', 'The day before a match')],
    ['uitslag', T('De uitslag van onze match', 'Le résultat de notre match', 'Our match result')],
    ['aftrap', T('1 uur voor de aftrap', '1 heure avant le coup d’envoi', '1 hour before kick-off')],
    ['nieuws', T('Clubnieuws (spaghettifestijn, shop, ...)', 'Nouvelles du club (spaghetti, boutique, ...)', 'Club news (spaghetti party, shop, ...)')]
  ];
  const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const store = { get: () => { try { return JSON.parse(localStorage.getItem('fz-push') || 'null') } catch (e) { return null } },
                  set: v => { try { v ? localStorage.setItem('fz-push', JSON.stringify(v)) : localStorage.removeItem('fz-push') } catch (e) {} } };
  const track = (n, p) => { try { window.fzTrack && window.fzTrack(n, p) } catch (e) {} };
  if (ok) navigator.serviceWorker.register('/sw.js').catch(() => {});

  const label = '🔔 ' + T('Meldingen', 'Notifications', 'Notifications');
  // menu item
  const menu = document.getElementById('menu');
  if (menu) {
    const li = document.createElement('li'); li.className = 'push-li';
    li.innerHTML = '<a href="#meldingen" data-push data-noi18n></a>'; li.firstChild.textContent = label;
    const langLi = menu.querySelector('.lang-li'); langLi ? menu.insertBefore(li, langLi) : menu.appendChild(li);
  }
  // footer link
  const ck = document.querySelector('footer [data-cookies]');
  if (ck) { const b = document.createElement('button'); b.type = 'button'; b.className = ck.className || 'linkbtn'; b.setAttribute('data-push', ''); b.setAttribute('data-noi18n', ''); b.textContent = label;
    ck.insertAdjacentText('afterend', ' · '); ck.parentNode.insertBefore(b, ck.nextSibling.nextSibling); }

  const css = document.createElement('style');
  css.textContent = '.fzp-ov{position:fixed;inset:0;z-index:120;background:rgba(6,10,26,.6);display:flex;align-items:center;justify-content:center;padding:16px}'
    + '.fzp-ov[hidden]{display:none}.fzp{position:relative;background:#1b2550;color:#fff;border-radius:20px;max-width:420px;width:100%;padding:22px 20px 18px;box-shadow:0 24px 60px rgba(0,0,0,.45);font-family:var(--f-body,system-ui,sans-serif);max-height:calc(100vh - 32px);overflow:auto}'
    + '.fzp h2{margin:0 0 6px;font-family:var(--f-display,Impact,sans-serif);text-transform:uppercase;font-size:1.75rem;line-height:1.05;letter-spacing:.02em;padding-right:28px}.fzp p{margin:0 0 12px;font-size:.95rem;line-height:1.45;opacity:.9}'
    + '.fzp label{display:flex!important;flex-direction:row!important;justify-content:flex-start!important;text-align:left;gap:10px;align-items:center;padding:9px 4px;border-top:1px solid rgba(255,255,255,.1);font-size:.98rem;cursor:pointer;text-transform:none;letter-spacing:normal;font-weight:500;font-family:inherit;color:#fff;margin:0}.fzp label input{width:20px!important;height:20px;min-height:0;margin:0!important;padding:0;accent-color:#f4675f;flex:none}'
    + '.fzp .fzp-b{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px}.fzp button.b{font:inherit;font-weight:700;border-radius:999px;padding:10px 18px;cursor:pointer;border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff}'
    + '.fzp button.b.y{background:#f4675f;border-color:#f4675f;color:#1b2550}.fzp .x{position:absolute;top:10px;right:12px;background:none;border:0;color:#fff;font-size:1.3rem;cursor:pointer;padding:6px}'
    + '.fzp .tpd summary{cursor:pointer;font-size:.9rem;opacity:.8;text-decoration:underline;margin:4px 0 8px;list-style:none}.fzp .tpd summary::-webkit-details-marker{display:none}.fzp .fzp-b .b.y{flex:1 1 auto}'
    + '.fzp .st{min-height:1.2em;font-weight:600;color:#f9b3ab;margin:10px 0 0}';
  document.head.appendChild(css);

  let ov;
  const u8 = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const post = d => fetch(API, { method: 'POST', body: JSON.stringify({ ...d, t: 99999 }) }).then(r => r.json()).then(j => { if (!j || !j.ok) throw 0; return j; });

  // save the subscription in the background; retry on a later visit if the network or the Sheet was slow
  const saveBg = d => { try { localStorage.setItem('fz-push-pending', JSON.stringify(d)) } catch (e) {}
    post(d).then(() => { try { localStorage.removeItem('fz-push-pending') } catch (e) {} }).catch(() => {}); };
  try { const pd = JSON.parse(localStorage.getItem('fz-push-pending') || 'null'); if (pd) setTimeout(() => saveBg(pd), 3000); } catch (e) {}

  function build() {
    ov = document.createElement('div'); ov.className = 'fzp-ov'; ov.hidden = true;
    ov.innerHTML = '<div class="fzp" role="dialog" aria-modal="true" aria-labelledby="fzpT" data-noi18n><button class="x" type="button"></button><h2 id="fzpT"></h2><p class="lead"></p><details class="tpd"><summary></summary><div class="tp"></div></details><p class="st" role="status"></p><div class="fzp-b"></div></div>';
    ov.querySelector('.x').setAttribute('aria-label', T('Sluiten', 'Fermer', 'Close')); ov.querySelector('.x').textContent = '✕';
    ov.querySelector('h2').textContent = label;
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.x')) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov && !ov.hidden) close(); });
    document.body.appendChild(ov);
  }
  const later = () => { try { localStorage.setItem('fz-push-later', String(Date.now())) } catch (e) {} };
  function close() { if (ov && !ov.hidden && !store.get()) later(); ov.hidden = true; }
  async function open() {
    if (!ov) build();
    const mu = document.getElementById('menu'); if (mu && mu.classList.contains('open')) { const mb = document.getElementById('menuBtn'); mb && mb.click(); }
    const lead = ov.querySelector('.lead'), tp = ov.querySelector('.tp'), st = ov.querySelector('.st'), bb = ov.querySelector('.fzp-b');
    tp.innerHTML = ''; bb.innerHTML = ''; st.textContent = '';
    ov.hidden = false;
    if (!ok) {
      lead.textContent = ios && !standalone
        ? T('Op iPhone werken meldingen enkel als de site op je beginscherm staat: tik op Deel en dan op "Zet op beginscherm". Open Futzalm daarna via het icoontje en tik hier opnieuw op Meldingen.',
            'Sur iPhone, les notifications ne fonctionnent que si le site est sur ton écran d’accueil : touche Partager puis "Sur l’écran d’accueil". Ouvre ensuite Futzalm via l’icône et touche à nouveau Notifications.',
            'On iPhone, notifications only work when the site is on your home screen: tap Share, then "Add to Home Screen". Then open Futzalm from the icon and tap Notifications again.')
        : T('Je browser ondersteunt geen meldingen. Probeer Chrome, Edge, Firefox of Safari.', 'Ton navigateur ne prend pas en charge les notifications. Essaie Chrome, Edge, Firefox ou Safari.', 'Your browser does not support notifications. Try Chrome, Edge, Firefox or Safari.');
      return;
    }
    if (Notification.permission === 'denied') {
      lead.textContent = T('Meldingen staan geblokkeerd voor deze site. Zet ze aan via het slotje naast het webadres (of in de instellingen van je gsm) en probeer opnieuw.',
        'Les notifications sont bloquées pour ce site. Active-les via le cadenas à côté de l’adresse (ou dans les réglages de ton téléphone) et réessaie.',
        'Notifications are blocked for this site. Allow them via the padlock next to the address (or in your phone settings) and try again.');
      return;
    }
    let reg = null, sub = null;
    try { reg = await navigator.serviceWorker.register('/sw.js'); sub = await reg.pushManager.getSubscription(); } catch (e) {}
    const saved = sub ? (store.get() || TOPICS.map(t => t[0])) : TOPICS.map(t => t[0]);
    lead.textContent = sub ? T('Je krijgt meldingen van Futzalm. Je kan hieronder aanpassen waarvoor.', 'Tu reçois les notifications de Futzalm. Tu peux choisir ci-dessous pour quoi.', 'You get Futzalm notifications. You can change below what for.')
                           : T('Krijg een melding bij een nieuw klassement, onze uitslag, de dag voor een match, vlak voor de aftrap en bij clubnieuws. Eén tik en je bent mee.', 'Reçois une notification pour le nouveau classement, notre résultat, la veille d\u2019un match, juste avant le coup d\u2019envoi et les nouvelles du club. Un seul clic suffit.', 'Get a notification for new standings, our result, the day before a match, just before kick-off and club news. One tap and you are in.');
    ov.querySelector('h2').textContent = sub ? label : '🔔 ' + T('Zet meldingen aan voor onze zalmpjes', 'Active les notifications pour nos saumons', 'Turn on notifications for our salmon');
    const det = ov.querySelector('.tpd'); det.open = !!sub; det.querySelector('summary').textContent = T('Liever zelf kiezen welke?', 'Tu préfères choisir ?', 'Rather choose which ones?');
    for (const [k, txt] of TOPICS) { const l = document.createElement('label'); l.innerHTML = '<input type="checkbox"><span></span>'; l.querySelector('input').value = k; l.querySelector('input').checked = saved.includes(k); l.querySelector('span').textContent = txt; tp.appendChild(l); }
    const mk = (txt, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'b ' + cls; b.textContent = txt; b.addEventListener('click', fn); bb.appendChild(b); return b; };
    if (sub) mk(T('Uitzetten', 'Désactiver', 'Turn off'), '', async () => {
      st.textContent = '…';
      try { const ep = sub.endpoint; await sub.unsubscribe(); store.set(null); post({ type: 'push-off', endpoint: ep }).catch(() => {}); track('push_uit', {});
        st.textContent = T('Meldingen staan uit.', 'Notifications désactivées.', 'Notifications are off.'); setTimeout(close, 1200);
      } catch (e) { st.textContent = T('Dat lukte niet, probeer later opnieuw.', 'Ça n’a pas marché, réessaie plus tard.', 'That did not work, please try again later.'); }
    });
    if (!sub) mk(T('Niet nu', 'Pas maintenant', 'Not now'), '', () => close());
    mk(sub ? T('Opslaan', 'Enregistrer', 'Save') : T('Alle meldingen aanzetten', 'Activer toutes les notifications', 'Turn on all notifications'), 'y', async () => {
      const topics = [...tp.querySelectorAll('input:checked')].map(i => i.value);
      if (!topics.length) { st.textContent = T('Vink minstens 1 ding aan.', 'Coche au moins 1 option.', 'Tick at least 1 option.'); return; }
      st.textContent = T('Even geduld…', 'Un instant…', 'One moment…');
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') { st.textContent = T('Je gaf geen toestemming voor meldingen.', 'Tu n’as pas autorisé les notifications.', 'You did not allow notifications.'); return; }
        reg = reg || await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
        sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(VAPID) });
        store.set(topics); saveBg({ type: 'push', sub: sub.toJSON(), topics, lang: LANG }); track('push_aan', { onderwerpen: topics.join(',') });
        st.textContent = T('Klaar! Je krijgt nu meldingen van Futzalm.', 'C’est fait ! Tu recevras les notifications de Futzalm.', 'Done! You will now get Futzalm notifications.');
        setTimeout(close, 1200);
      } catch (e) { st.textContent = T('Dat lukte niet, probeer later opnieuw.', 'Ça n’a pas marché, réessaie plus tard.', 'That did not work, please try again later.'); }
    });
  }
  document.addEventListener('click', e => { const a = e.target.closest('[data-push]'); if (!a) return; e.preventDefault(); open(); });
  if (location.hash === '#meldingen') setTimeout(open, 400);
  // key change (2026-12-13): a subscription made with an older VAPID key is silently renewed with the current one
  (async () => {
    if (!ok || Notification.permission !== 'granted') return;
    try {
      const r = await navigator.serviceWorker.getRegistration('/'); const s = r && await r.pushManager.getSubscription(); if (!s) return;
      const cur = s.options && s.options.applicationServerKey ? btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '';
      if (!cur || cur === VAPID) return;
      const old = s.endpoint; await s.unsubscribe();
      const n = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(VAPID) });
      const topics = store.get() || TOPICS.map(t => t[0]);
      store.set(topics); post({ type: 'push-off', endpoint: old }).catch(() => {}); saveBg({ type: 'push', sub: n.toJSON(), topics, lang: LANG });
    } catch (e) {}
  })();
  // automatic pop-up: once, ~6 s after the page loads, only if notifications can be turned on here and nobody chose yet
  (async () => {
    if (!ok || location.hash === '#meldingen' || Notification.permission !== 'default' || store.get()) return;
    try { const l = +localStorage.getItem('fz-push-later') || 0; if (Date.now() - l < 14 * 864e5) return; } catch (e) { return; }
    try { const r = await navigator.serviceWorker.getRegistration('/'); if (r && await r.pushManager.getSubscription()) return; } catch (e) {}
    await new Promise(r => setTimeout(r, 6000));
    const free = () => { const cb = document.getElementById('cookieBar'), pp = document.querySelector('.pp:not([hidden]),#legal:not([hidden])'), m = document.getElementById('menu');
      return !window.fzAppFirst && (!cb || cb.hidden) && !pp && !(m && m.classList.contains('open')) && (!ov || ov.hidden); };
    for (let i = 0; i < 90 && !free(); i++) await new Promise(r => setTimeout(r, 2000));
    if (free()) { open(); track('push_popup', {}); }
  })();
})();
