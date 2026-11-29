/* Morgen – Web-App. Holt alles mit einer Anfrage vom Apps Script und zeigt den Tag auf einen Blick. */
(function () {
  'use strict';

  /* ---------- Hilfen ---------- */
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const hm = s => String(s || '').replace(/^0(\d)/, '$1');                 // „07:00“ → „7:00“
  const hShort = s => hm(s).replace(/:00$/, '');                          // „7:00“ → „7“
  const de = (x, n) => Number(x || 0).toLocaleString('de-DE', { maximumFractionDigits: n == null ? 1 : n });
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll oder gesperrt */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* egal */ } }
  };
  const version = (document.querySelector('meta[name="app-version"]') || {}).content || '';

  /* ---------- Zustand ---------- */
  const state = { cfg: ls.get('mo:cfg', null), data: ls.get('mo:data', null), loading: false, err: null, at: 0 };

  async function api(action) {
    const cfg = state.cfg;
    const res = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, key: cfg.key }) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    if (!j.ok) throw new Error(j.fehler || 'Fehler');
    return j.data;
  }

  async function load() {
    if (!state.cfg || state.loading) return;
    state.loading = true; state.err = null; render();
    try {
      const d = await api('morgen');
      state.data = d; ls.set('mo:data', d); state.at = Date.now();
    } catch (e) {
      state.err = /Kein Zugriff/.test(e.message) ? 'Der App-Schlüssel stimmt nicht.' : 'Gerade keine Verbindung. Du siehst den letzten Stand.';
    }
    state.loading = false; render();
  }

  /* ---------- Bausteine ---------- */
  const SVG = {
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6l2.5 2.5"/><path d="M20.5 3.5v5h-5"/></svg>',
    sunrise: '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M15 28a9 9 0 0 1 18 0z" fill="#FF9446"/><path d="M36.3 25.8L39.3 25.3M33.6 20.0L35.9 18.0M29.3 16.7L30.6 14.0M24.0 15.5L24.0 12.5M18.7 16.7L17.4 14.0M14.4 20.0L12.1 18.0M11.7 25.8L8.7 25.3" stroke="#FF9446" stroke-width="2.6"/><path d="M7 32h34" stroke="currentColor" stroke-width="3"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7l8 6 8-6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>'
  };

  /* Wetter-Symbole nach WMO-Code */
  function wxIcon(c) {
    const cloud = '<path d="M8 19h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1A3 3 0 0 0 8 19z" fill="var(--card)" stroke="#8E8E93" stroke-width="1.8"/>';
    const s = (inner) => '<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" aria-hidden="true">' + inner + '</svg>';
    if (c === 0) return s('<circle cx="12" cy="12" r="4.5" fill="#F2C230"/><g stroke="#E0A800" stroke-width="1.8"><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></g>');
    if (c <= 2) return s('<circle cx="9" cy="9" r="4" fill="#F2C230"/>' + cloud);
    if (c === 3) return s(cloud);
    if (c === 45 || c === 48) return s('<g stroke="#8E8E93" stroke-width="2"><path d="M4 9h16M6 13h14M4 17h15"/></g>');
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return s(cloud.replace('19h', '16h').replace('0-7', '0-7') + '<g fill="#4F86B8"><circle cx="9" cy="21" r="1.2"/><circle cx="13" cy="22" r="1.2"/><circle cx="17" cy="21" r="1.2"/></g>');
    if (c >= 95) return s(cloud + '<path d="M12 17l-2 4h3l-1.5 3" stroke="#E0A800" stroke-width="1.8"/>');
    return s('<path d="M8 15h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1A3 3 0 0 0 8 15z" fill="var(--card)" stroke="#8E8E93" stroke-width="1.8"/><g stroke="#4F86B8" stroke-width="1.8"><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/></g>');
  }
  function wxText(c) {
    if (c === 0) return 'Sonnig';
    if (c === 1) return 'Überwiegend sonnig';
    if (c === 2) return 'Teils bewölkt';
    if (c === 3) return 'Bewölkt';
    if (c === 45 || c === 48) return 'Nebel';
    if (c >= 51 && c <= 57) return 'Nieselregen';
    if (c >= 61 && c <= 65) return 'Regen';
    if (c === 66 || c === 67) return 'Gefrierender Regen';
    if (c >= 71 && c <= 77) return 'Schnee';
    if (c >= 80 && c <= 82) return 'Schauer';
    if (c === 85 || c === 86) return 'Schneeschauer';
    if (c >= 95) return 'Gewitter';
    return '';
  }

  const SPORT = [
    [/^schwimm/i, 'swim'], [/^rad|zwift|rolle/i, 'bike'], [/^lauf/i, 'run'],
    [/^kraft/i, 'kraft'], [/^stabi|mobility|yoga/i, 'mob']
  ];
  const sportKey = s => (SPORT.find(([re]) => re.test(s || '')) || [null, null])[1];
  const sportVars = k => k ? `--c:var(--${k});--c-t:var(--${k}-t);--c-d:var(--${k}-d);--c-mu:var(--${k}-mu)` : '';

  function header(d) {
    const now = new Date();
    const stamp = d && d.stand ? 'Stand ' + hm(d.stand.slice(11, 16)) + ' Uhr' + (d.datum !== iso(now) ? ' vom ' + d.datum.slice(8, 10) + '.' + d.datum.slice(5, 7) + '.' : '') : '';
    return `<header class="head">
      <div class="row"><span class="date">${WD[now.getDay()]}, ${now.getDate()}. ${MON[now.getMonth()]}</span>
        <button type="button" class="iconbtn${state.loading ? ' spin' : ''}" id="refresh" aria-label="Aktualisieren">${SVG.refresh}</button></div>
      <h1>${now.getHours() < 11 ? 'Guten Morgen' : now.getHours() < 18 ? 'Hallo Moritz' : 'Guten Abend'}${SVG.sunrise}</h1>
    </header>
    <div class="stamp">${state.err ? esc(state.err) : esc(stamp)}</div>`;
  }

  function shiftCard(s, err) {
    if (err) return `<section class="card shift frei" aria-label="Schicht"><span class="lbl">Schicht heute</span><span class="err">Dienstkalender nicht erreichbar.</span></section>`;
    if (s && s.vorbei && s.art === 'nacht') s = null;  // Nachtdienst von gestern, heute früh schon vorbei
    if (!s || s.art === 'frei') return `<section class="card shift frei" aria-label="Schicht">
      <div class="top"><span class="lbl">${SVG.cal}Schicht heute</span><span class="pill">frei</span></div>
      <span class="big">Frei</span><span class="sub">Kein Dienst heute</span></section>`;
    const art = { tag: 'Tagdienst', nacht: 'Nachtdienst', springer: 'Springer', eintrag: s.kuerzel }[s.art] || s.kuerzel;
    const zeit = s.ganztag ? 'ganztägig' : hShort(s.start) + '–' + hShort(s.ende) + '\u00a0Uhr';
    const sub = s.vorbei ? 'Vorbei seit ' + hm(s.ende) + ' Uhr. Schlaf gut.' : [s.wache || (s.art === 'springer' ? 'Wache nach Einteilung' : ''), s.mit ? 'mit ' + s.mit : ''].filter(Boolean).join(' · ');
    const icon = s.art === 'nacht' ? SVG.moon : s.art === 'eintrag' ? SVG.cal : SVG.sun;
    const big = s.art === 'eintrag' ? esc(art) + (s.ganztag ? '' : ' · ' + zeit) : esc(art) + ' · ' + zeit;
    return `<section class="card shift" aria-label="Schicht">
      <div class="top"><span class="lbl">${icon}Schicht heute</span>${s.art !== 'eintrag' ? `<span class="pill">${esc(s.kuerzel)}</span>` : ''}</div>
      <span class="big">${big}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</section>`;
  }

  function weatherTile(w, err) {
    if (err || !w) return `<div class="card tile"><span class="k">Wetter</span><span class="err">Gerade kein Wetter.</span></div>`;
    const h = w.heute, m = w.morgen;
    return `<div class="card tile">
      <span class="k">${wxIcon(h.code)}Wetter</span>
      <span class="temp">${h.max}°<small> / ${h.min}°</small></span>
      <span class="s">${esc(wxText(h.code))}${regenText(h)}</span>
      ${h.warnung ? `<span class="chip">${esc(h.warnung)}</span>` : ''}
      ${m ? `<span class="xs">Morgen ${m.max}° / ${m.min}°, ${esc(wxText(m.code))}</span>` : ''}
    </div>`;
  }

  /* „Regen ab 15 Uhr“ aus den Stundenwerten; ältere Apps-Script-Versionen liefern nur die Wahrscheinlichkeit */
  function regenText(h) { const r = regenRoh(h); return r ? ', <span class="nw">' + r.slice(2) + '</span>' : ''; }
  function regenRoh(h) {
    if (!('regenAb' in h)) return h.regen != null ? ', Regen ' + h.regen + '\u00a0%' : '';
    if (h.regenAb == null) return ', bleibt trocken';
    if (h.regenJetzt) return h.regenBis != null ? ', Regen bis ' + h.regenBis + '\u00a0Uhr' : ', Regen bis abends';
    return h.regenBis != null ? ', Regen ' + h.regenAb + '–' + h.regenBis + '\u00a0Uhr' : ', Regen ab ' + h.regenAb + '\u00a0Uhr';
  }

  const TRI_URL = 'https://moritzmbaer.github.io/Triathlon/#heute';
  function trainingTile(t, err) {
    if (err || !t) return `<div class="card tile train"><span class="k">Training</span><span class="err">Plan nicht erreichbar.</span>${err ? `<span class="xs">${esc(err)}</span>` : ''}</div>`;
    const list = t.heute || [];
    if (!list.length) return `<a class="card tile train link" href="${TRI_URL}"><span class="k"><span class="dot"></span>Training${SVG.chev}</span><span class="name">Ruhetag</span><span class="s">Nichts geplant</span>${t.hinweis ? `<span class="xs">${esc(t.hinweis)}</span>` : ''}</a>`;
    const first = list[0], k = sportKey(first.sport);
    const detail = [first.titel && first.titel !== first.sport ? first.titel : '', first.dauer ? first.dauer + ' min' : ''].filter(Boolean).join(', ');
    const more = list.slice(1).map(x => `<span style="${sportVars(sportKey(x.sport))}"><span class="dot"></span>${esc(x.sport)}${x.dauer ? ' · ' + x.dauer + ' min' : ''}</span>`).join('');
    return `<a class="card tile train link" href="${TRI_URL}" style="${sportVars(k)}">
      <span class="k"><span class="dot"></span>Training${SVG.chev}</span>
      <span class="name">${esc(first.sport)}</span>
      ${detail ? `<span class="s">${esc(detail)}</span>` : ''}
      ${more ? `<div class="more">${more}</div>` : ''}
    </a>`;
  }

  /* Versand- und Paketmails braucht man nie (zusätzlich zu den Regeln im Apps Script) */
  const VERSAND = /(\bdpd\b|\bdhl\b|hermes|\bgls\b|\bups\b|vinted|paket|sendung|zustell|abholbereit|ist unterwegs|ausgeliefert|tracking|versand|versendet|zugestellt|lieferung)/i;
  function mailSection(ms, err) {
    ms = (ms || []).filter(m => !VERSAND.test(m.von + ' ' + m.betreff));
    let body;
    if (err) body = `<div class="empty">Gmail nicht erreichbar.</div>`;
    else if (!ms.length) return `<div class="card mini">${SVG.mail}<span>Keine Mail braucht dich gerade</span></div>`;
    else body = ms.map(m => `<a class="mail${m.ungelesen ? '' : ' gelesen'}" href="https://mail.google.com/mail/u/0/#inbox/${esc(m.id)}" target="_blank" rel="noopener">
        <span class="t">${esc(m.betreff)}</span><span class="s">${esc(m.von)}${m.datum ? ' · ' + esc(when(m.datum)) : ''}</span></a>`).join('');
    return `<section class="sec"><h2>Braucht dich${ms && ms.length ? ` <span class="count">${ms.length}</span>` : ''}</h2><div class="card list">${body}</div></section>`;
  }
  function when(s) {
    const d = s.slice(0, 10), t = iso(new Date());
    if (d === t) return 'heute ' + hm(s.slice(11, 16));
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (d === iso(y)) return 'gestern';
    const x = new Date(d + 'T12:00:00');
    return WD[x.getDay()].slice(0, 2) + ' ' + x.getDate() + '.' + (x.getMonth() + 1) + '.';
  }

  const evRow = e => `<div class="ev" style="--e:${esc(e.farbe || '#7986CB')}"><span class="bar"></span>
      <span class="time${e.ganztag ? ' ganz' : ''}">${e.ganztag ? 'ganzt.' : hm(e.start)}</span>
      <span class="t">${esc(e.titel)}${e.ort ? `<span class="o"> · ${esc(e.ort)}</span>` : ''}</span></div>`;

  function eventsSection(d) {
    const now = new Date(), nowHM = pad(now.getHours()) + ':' + pad(now.getMinutes());
    const offen = e => e.ganztag || !e.ende || e.ende > nowHM || e.ende < e.start;
    const mine = (d.termine || []).filter(offen);
    if (!(d.fehler && d.fehler.termine) && !mine.length) return `<div class="card mini">${SVG.cal}<span>Keine Termine mehr heute</span></div>`;
    let body = d.fehler && d.fehler.termine ? `<div class="empty">Kalender nicht erreichbar.</div>`
      : mine.length ? mine.map(evRow).join('') : `<div class="empty">Keine Termine mehr heute.</div>`;
    return `<section class="sec"><h2>Termine heute</h2><div class="card list">${body}</div></section>`;
  }

  /* Traueranzeigen, Nachrufe u. Ä. nie zeigen (zusätzlich zum Filter im Apps Script) */
  const LIVE = /(live-?stream|live-?blog|live-?ticker|\blive\b)/i;  // Livestreams/Liveblogs nicht zeigen
  const TRAUER = /(trauer|todesanzeige|nachruf|gedenk|verstorben|beerdigung|beisetzung|kondolenz|in memoriam)/i;
  function newsSection(n, err) {
    const item = x => `<a class="news" href="${esc(x.url)}" target="_blank" rel="noopener"><span class="t">${esc(x.titel)}</span><span class="s">${esc(x.quelle)}</span></a>`;
    const ok = xs => (xs || []).filter(x => !TRAUER.test(x.titel + ' ' + x.url) && !LIVE.test(x.titel + ' ' + x.url));
    const block = (cls, icon, titel, xs) => `<div class="card newsbox ${cls}"><span class="nh">${icon}${titel}</span>${xs.length ? xs.map(item).join('') : '<div class="empty">Gerade nichts.</div>'}</div>`;
    if (err || !n) return `<section class="sec"><h2>Nachrichten</h2><div class="card list"><div class="empty">Gerade keine Nachrichten.</div></div></section>`;
    return `<section class="sec"><h2>Nachrichten</h2>
      ${block('welt', SVG.globe, 'Deutschland &amp; Welt', ok(n.welt))}
      ${block('region', SVG.pin, 'Reutlingen &amp; Region', ok(n.region))}</section>`;
  }

  function setup() {
    return `<section class="card setup">
      <h2>Einrichten</h2>
      <p>Trag einmal die Adresse der Web-App aus Apps Script und den App-Schlüssel ein. Beides steht in der Anleitung im Repo.</p>
      <label>Web-App-Adresse<input id="cfg-url" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(state.cfg && state.cfg.url || '')}"></label>
      <label>App-Schlüssel<input id="cfg-key" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(state.cfg && state.cfg.key || '')}"></label>
      <button type="button" class="btn" id="cfg-save">Speichern</button>
    </section>`;
  }

  /* ---------- Zeichnen ---------- */
  function render() {
    const app = $('#app');
    if (!state.cfg || state.editCfg) {
      app.innerHTML = header(null) + setup();
      bind(); return;
    }
    const d = state.data;
    if (!d) { app.innerHTML = header(null) + `<div class="card setup"><p>${state.err ? esc(state.err) : 'Lädt …'}</p></div>`; bind(); return; }
    const f = d.fehler || {};
    app.innerHTML = header(d)
      + shiftCard(d.schicht, f.schicht)
      + `<div class="duo">${weatherTile(d.wetter, f.wetter)}${trainingTile(d.training, f.training)}</div>`
      + mailSection(d.mails, f.mails)
      + eventsSection(d)
      + newsSection(d.nachrichten, f.nachrichten)
      + `<footer class="foot">Version ${esc(version.replace(/^mo-v/, ''))} · <button type="button" id="cfg-edit">Einstellungen</button></footer>`;
    bind();
  }

  function bind() {
    const r = $('#refresh'); if (r) r.onclick = () => load();
    const e = $('#cfg-edit'); if (e) e.onclick = () => { state.editCfg = true; render(); };
    const s = $('#cfg-save');
    if (s) s.onclick = () => {
      const url = $('#cfg-url').value.trim(), key = $('#cfg-key').value.trim();
      if (!/^https:\/\/script\.google\.com\//.test(url) || !key) { alert('Bitte Adresse (script.google.com) und Schlüssel eintragen.'); return; }
      state.cfg = { url, key }; ls.set('mo:cfg', state.cfg); state.editCfg = false; load();
    };
  }

  /* ---------- Zum Aktualisieren nach unten ziehen ---------- */
  (function pullToRefresh() {
    const ptr = document.getElementById('ptr');
    const GRENZE = 70;
    let y0 = null, dy = 0;
    const zeigen = d => {
      ptr.style.opacity = Math.min(1, d / GRENZE);
      ptr.style.transform = 'translate(-50%,' + Math.min(d, GRENZE) * 0.6 + 'px) rotate(' + d * 3 + 'deg)';
      ptr.classList.toggle('bereit', d >= GRENZE);
    };
    window.addEventListener('touchstart', e => { y0 = (window.scrollY <= 0 && !state.loading && state.cfg && !state.editCfg) ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    window.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) zeigen(dy); }, { passive: true });
    window.addEventListener('touchend', () => {
      if (y0 != null && dy >= GRENZE) { if (navigator.vibrate) navigator.vibrate(10); load(); }
      y0 = null; dy = 0; ptr.style.opacity = 0; ptr.style.transform = 'translate(-50%,0)'; ptr.classList.remove('bereit');
    }, { passive: true });
  })();

  /* ---------- Start ---------- */
  render();
  load();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const alt = !state.data || state.data.datum !== iso(new Date()) || Date.now() - state.at > 15 * 60000;
    if (alt) load(); else render();
  });
})();
