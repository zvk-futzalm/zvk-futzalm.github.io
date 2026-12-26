"""ZVK Futzalm push notifications, run by GitHub Actions (.github/workflows/push.yml).
Reads push/data.json (written by the site build) and push/news.json, compares with the last state kept in the
Google Sheet (tab PushStatus) and sends web pushes to the subscribers in the Sheet (tab Push)."""
import datetime, json, os, sys
from zoneinfo import ZoneInfo
import requests
from pywebpush import webpush, WebPushException

TZ = ZoneInfo('Europe/Brussels')
API, KEY, VAPID = os.environ.get('PUSH_API', ''), os.environ.get('PUSH_KEY', ''), os.environ.get('VAPID_PRIVATE_KEY', '')
KEY, VAPID = KEY.strip().strip('"\''), VAPID.strip().strip('"\'')  # tolerate spaces/quotes pasted into the GitHub secrets
VAPID = ''.join(VAPID.split()).rstrip('=')


def _vapid_fix(raw):
    """Accept the secret only if it matches the public key of the site; tolerate one stray character pasted before or after it."""
    try:
        import base64
        from py_vapid import Vapid01
        from cryptography.hazmat.primitives import serialization
        pub = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vapid_public.txt')).read().strip()
        cands = [raw, raw[:-1], raw[1:], raw[:43], raw[-43:]]
        try:  # same key written differently: standard base64, hex, or 33 bytes with a leading zero
            t = raw.replace('+', '-').replace('/', '_')
            byt = bytes.fromhex(raw) if all(c in '0123456789abcdefABCDEF' for c in raw) else base64.urlsafe_b64decode(t + '=' * (-len(t) % 4))
            print('VAPID-sleutel decodeert naar', len(byt), 'bytes')
            for bb in (byt, byt[-32:], byt[:32]):
                cands.append(base64.urlsafe_b64encode(bb).rstrip(b'=').decode())
        except Exception as e:
            print('VAPID-sleutel is geen base64/hex:', str(e)[:60])
        bad = sum(1 for c in raw if not (c.isalnum() or c in '-_'))
        print('VAPID-sleutel tekens buiten base64url:', bad)
        for cand in cands:
            try:
                v = Vapid01.from_string(cand)
                b = base64.urlsafe_b64encode(v.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)).rstrip(b'=').decode()
                if b == pub:
                    if cand != raw:
                        print('VAPID-sleutel had', len(raw) - len(cand), 'teken(s) te veel; gecorrigeerd.')
                    return cand
            except Exception:
                pass
    except Exception as e:
        print('sleutelcontrole niet mogelijk', str(e)[:80])
    return raw


VAPID = _vapid_fix(VAPID)
print('VAPID-sleutel:', len(VAPID), 'tekens,', 'PEM' if 'BEGIN' in VAPID else 'raw', '(verwacht: 43 tekens raw)')
TEST = os.environ.get('PUSH_TEST', '') == 'true' or os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'testmelding'))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if not (API and KEY and VAPID):
    print('Geheimen PUSH_KEY / VAPID_PRIVATE_KEY nog niet ingesteld: niets te doen.')
    sys.exit(0)

data = json.load(open(os.path.join(ROOT, 'push', 'data.json')))
news = json.load(open(os.path.join(ROOT, 'push', 'news.json')))
now = datetime.datetime.now(TZ)

r = requests.get(API, params={'push': KEY}, timeout=60)
r.raise_for_status()
remote = r.json()
subs, state = remote.get('subs', []), remote.get('state') or {}

if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dryrun')):  # controle zonder te versturen
    print('Controle:', 'script v4 antwoordt' if 'subs' in remote else 'GEEN v4-antwoord (sleutels: ' + ','.join(sorted(remote)) + ')',
          '|', len(subs), 'abonnee(s) | talen:', ','.join(sorted({x.get('lang', '?') for x in subs})),
          '| onderwerpen:', ','.join(sorted({t for x in subs for t in x.get('topics', [])})),
          '| geheugen:', 'ja' if state else 'nog leeg')
    try:  # print the PUBLIC key that belongs to the secret (safe to show), so the site can use the same pair
        import base64
        from py_vapid import Vapid01
        from cryptography.hazmat.primitives import serialization
        t = VAPID.replace('+', '-').replace('/', '_')
        byt = base64.urlsafe_b64decode(t + '=' * (-len(t) % 4))
        for nm, bb in (('laatste32', byt[-32:]), ('eerste32', byt[:32])):
            try:
                v = Vapid01.from_string(base64.urlsafe_b64encode(bb).rstrip(b'=').decode())
                print('PUBLIEK', nm, base64.urlsafe_b64encode(v.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)).rstrip(b'=').decode())
            except Exception as e:
                print('PUBLIEK', nm, 'ongeldig', str(e)[:60])
    except Exception as e:
        print('publiek afleiden mislukt', str(e)[:80])
    try:
        from py_vapid import Vapid01
        Vapid01.from_string(VAPID); print('Controle sleutel: OK')
    except Exception as e:
        print('Controle sleutel: FOUT', str(e)[:80])
    sys.exit(0)


def save(st, dead):
    requests.post(API, data=json.dumps({'type': 'push-save', 'key': KEY, 'state': st, 'dead': sorted(dead)}), timeout=60).raise_for_status()


def mkey(m):
    return f"{m['d']}|{m['h']}|{m['a']}"


def ko(m):
    return datetime.datetime.fromisoformat(m['d']).replace(tzinfo=TZ)


ours = [m for m in data['matches'] if 'Futzalm' in (m['h'], m['a'])]
played = [m for m in ours if m['played']]
upcoming = [m for m in ours if not m['played']]
table = data['table']

if not state:  # first run: remember the current situation; only the newest club news item is sent (Yoan 2026-12-13)
    newest = sorted(news, key=lambda n: n.get('date', ''))[-1:] if news else []
    state = {'table': table, 'results': [mkey(m) for m in played], 'morgen': [], 'aftrap': [],
             'news': [n['id'] for n in news if n not in newest]}
    save(state, [])
    print('Eerste keer: huidige stand bewaard, alleen het nieuwste clubnieuws wordt verstuurd.')
    data['matches'], news, table = [], newest, state['table']
    ours = played = upcoming = []


def ordn(n, lang):
    if lang == 'fr':
        return '1re' if n == 1 else f'{n}e'
    if lang == 'en':
        return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"
    return f'{n}e'


def hm(m, lang):
    d = ko(m)
    return f'{d:%H}h{d:%M}' if lang == 'fr' else f'{d:%H:%M}'


events = []  # (topic, tag, url, {lang: (title, body)})

# 1. standings
if table != state.get('table'):
    pos = lambda tb: next((i + 1 for i, r in enumerate(tb) if r[0] == 'Futzalm'), None)
    old, new = pos(state.get('table') or []), pos(table)
    row = next((r for r in table if r[0] == 'Futzalm'), None)
    orow = next((r for r in (state.get('table') or []) if r[0] == 'Futzalm'), None)
    # only notify when OUR place, points or matches played change (Yoan 2026-12-23: no repeats for other teams' results)
    ours_changed = not orow or (old, orow[1], orow[6]) != (new, row[1] if row else None, row[6] if row else None)
    if row and new and ours_changed:
        txt = {}
        for lg in ('nl', 'fr', 'en'):
            o = ordn(new, lg)
            if old and new < old:
                ti = {'nl': f'📈 Futzalm stijgt naar plek {new}', 'fr': f'📈 Futzalm monte à la {o} place', 'en': f'📈 Futzalm climbs to {o} place'}[lg]
            elif old and new > old:
                ti = {'nl': f'📉 Futzalm zakt naar plek {new}', 'fr': f'📉 Futzalm descend à la {o} place', 'en': f'📉 Futzalm drops to {o} place'}[lg]
            else:
                ti = {'nl': '📊 Nieuw klassement', 'fr': '📊 Nouveau classement', 'en': '📊 New standings'}[lg]
            bo = {'nl': f'Futzalm staat {o} met {row[6]} punten na {row[1]} matchen. Bekijk de stand.',
                  'fr': f'Futzalm est {o} avec {row[6]} points après {row[1]} matchs. Voir le classement.',
                  'en': f'Futzalm is {o} with {row[6]} points after {row[1]} matches. See the standings.'}[lg]
            txt[lg] = (ti, bo)
        events.append(('klassement', 'klassement', '/wedstrijden/', txt))
    state['table'] = table

# 2. results
for m in played:
    k = mkey(m)
    if k in state.get('results', []):
        continue
    state.setdefault('results', []).append(k)
    if now - ko(m) > datetime.timedelta(days=3):
        continue
    us = m['hs'] if m['h'] == 'Futzalm' else m['as']
    them = m['as'] if m['h'] == 'Futzalm' else m['hs']
    res = 'W' if us > them else 'V' if us < them else 'D'
    ti = f"🏁 {m['h']} {m['hs']} - {m['as']} {m['a']}"
    bo = {'W': {'nl': 'Gewonnen! Bekijk de doelpuntenmakers op de site.', 'fr': 'Victoire ! Découvre les buteurs sur le site.', 'en': 'We won! See the scorers on the site.'},
          'D': {'nl': 'Gelijkspel. Bekijk de details op de site.', 'fr': 'Match nul. Découvre les détails sur le site.', 'en': 'A draw. See the details on the site.'},
          'V': {'nl': 'Verloren, volgende keer beter! Bekijk de details op de site.', 'fr': 'Défaite, on fera mieux la prochaine fois ! Les détails sur le site.', 'en': 'We lost, better luck next time! See the details on the site.'}}[res]
    events.append(('uitslag', 'uitslag-' + k, '/', {lg: (ti, bo[lg]) for lg in bo}))

# 3. the day before (from 19:00) and 4. one hour before kick-off
for m in upcoming:
    k, t0 = mkey(m), ko(m)
    eve = (t0 - datetime.timedelta(days=1)).replace(hour=19, minute=0)
    if k not in state.get('morgen', []) and eve <= now < t0 - datetime.timedelta(hours=3):
        state.setdefault('morgen', []).append(k)
        txt = {lg: ({'nl': '⚽ Morgen: ', 'fr': '⚽ Demain : ', 'en': '⚽ Tomorrow: '}[lg] + f"{m['h']} – {m['a']}",
                    {'nl': f"Aftrap om {hm(m, lg)} in {m['v']}. Kom supporteren!",
                     'fr': f"Coup d'envoi à {hm(m, lg)} à {m['v']}. Viens nous encourager !",
                     'en': f"Kick-off at {hm(m, lg)} at {m['v']}. Come and support us!"}[lg]) for lg in ('nl', 'fr', 'en')}
        events.append(('morgen', 'morgen-' + k, '/#matches', txt))
    if k not in state.get('aftrap', []) and t0 - datetime.timedelta(minutes=90) <= now < t0 + datetime.timedelta(minutes=5):
        state.setdefault('aftrap', []).append(k)
        txt = {lg: ({'nl': '⏰ Over 1 uur aftrap', 'fr': "⏰ Coup d'envoi dans 1 heure", 'en': '⏰ Kick-off in 1 hour'}[lg],
                    {'nl': f"{m['h']} – {m['a']} om {hm(m, lg)} in {m['v']}. Hup de zalmen!",
                     'fr': f"{m['h']} – {m['a']} à {hm(m, lg)}, {m['v']}. Allez les saumons !",
                     'en': f"{m['h']} – {m['a']} at {hm(m, lg)}, {m['v']}. Go salmon!"}[lg]) for lg in ('nl', 'fr', 'en')}
        events.append(('aftrap', 'aftrap-' + k, '/#matches', txt))

# 5. club news (push/news.json: [{"id": "...", "url": "/...", "nl": ["titel", "tekst"], "fr": [...], "en": [...]}])
for n in news:
    if n['id'] in state.get('news', []):
        continue
    state.setdefault('news', []).append(n['id'])
    if n.get('push') is False:  # site-only news item (Yoan 2026-12-14): show on /nieuws/, no push
        continue
    events.append(('nieuws', 'nieuws-' + n['id'], n.get('url', '/'), {lg: tuple(n.get(lg) or n['nl']) for lg in ('nl', 'fr', 'en')}))

if TEST:
    _t = datetime.datetime.now(ZoneInfo('Europe/Brussels')).strftime('%H:%M')
    events.append(('*', 'test-' + _t, '/', {'nl': ('🔔 Testmelding', f'Meldingen van ZVK Futzalm werken! Verstuurd om {_t}.'), 'fr': ('🔔 Notification test', f'Les notifications de ZVK Futzalm fonctionnent ! Envoyée à {_t}.'),
                                      'en': ('🔔 Test notification', f'ZVK Futzalm notifications work! Sent at {_t}.')}))

for lst in ('results', 'morgen', 'aftrap', 'news'):
    state[lst] = state.get(lst, [])[-80:]

dead, sent = set(), 0
for topic, tag, url, txt in events:
    for s in subs:
        if topic != '*' and topic not in s.get('topics', []):
            continue
        lg = s.get('lang') if s.get('lang') in ('nl', 'fr', 'en') else 'nl'
        title, body = txt.get(lg) or txt['nl']
        try:
            webpush(subscription_info=s['sub'], data=json.dumps({'title': title, 'body': body, 'url': url, 'tag': tag, 'lang': lg}),
                    vapid_private_key=VAPID, vapid_claims={'sub': 'mailto:yoan.futzalm@outlook.com'}, ttl=6 * 3600, headers={'Urgency': 'high'})
            sent += 1
        except WebPushException as e:
            code = getattr(e.response, 'status_code', None)
            if code in (404, 410):
                dead.add(s['sub'].get('endpoint', ''))
            print('push mislukt', code, str(e)[:120])
        except Exception as e:
            print('push fout', str(e)[:120])

print(f'{len(events)} gebeurtenis(sen), {sent} melding(en) verstuurd naar {len(subs)} abonnee(s), {len(dead)} verlopen.')
if events or dead:
    save(state, dead)
