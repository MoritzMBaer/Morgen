/**
 * Morgen – Backend für die Morgen-App (GitHub Pages).
 *
 * Liefert mit einer einzigen Anfrage alles für den Morgen: Schicht, Wetter, Training,
 * wichtige Mails, Termine und Nachrichten.
 *
 * Geheimes und Persönliches liegt nur in den Skript-Eigenschaften
 * (Projekteinstellungen → Skripteigenschaften), nie im Repo (es ist öffentlich):
 *   APP_KEY           Schlüssel der App (Funktion appSchluesselErzeugen einmal ausführen)
 *   DRK_KALENDER      Kalender-ID „DRK Reutlingen“
 *   SPORT_KALENDER    Kalender-ID „Sport“ (wird bei Terminen ausgelassen)
 *   TRI_SHEET_ID      ID des Triathlon-Sheets (für Trainingsdetails und Wochenkilometer)
 *   GEA_FEED          optional: eigene RSS-Adresse für den GEA (sonst Google News für gea.de)
 *
 * Diese Datei ist die Quelle im Repo. Nach Änderungen komplett in den Apps-Script-Editor kopieren
 * und unter Bereitstellen → Bereitstellungen verwalten eine neue Version der Web-App bereitstellen.
 */

const TZ = 'Europe/Berlin';
const ORT = { name: 'Reutlingen', lat: 48.4914, lon: 9.2043 };

const WACHEN = { '1': 'Wache Reutlingen', '2': 'Wache Bad Urach', '3': 'Wache Münsingen', '4': 'Wache Engstingen' };

/* Kalender, die nie bei „Termine“ auftauchen (zusätzlich zu DRK und Sport) */
const TERMINE_OHNE = [/kalenderwoche/i, /weeknum/i];

/* Google-Kalenderfarben (colorId des Termins) */
const FARBEN = {
  '1': '#7986CB', '2': '#33B679', '3': '#8E24AA', '4': '#E67C73', '5': '#F6BF26', '6': '#F4511E',
  '7': '#039BE5', '8': '#616161', '9': '#3F51B5', '10': '#0B8043', '11': '#D50000'
};

const NEWS = {
  welt: [
    { quelle: 'tagesschau', url: 'https://www.tagesschau.de/index~rss2.xml' },
    { quelle: 'ZEIT', url: 'https://newsfeed.zeit.de/index' }
  ],
  region: { quelle: 'GEA', google: 'https://news.google.com/rss/search?q=site:gea.de+when:2d&hl=de&gl=DE&ceid=DE:de' },
  welt_max: 4,
  live: /(live-?stream|live-?blog|live-?ticker|\blive\b)/i,  // Livestreams/Liveblogs nicht zeigen
  trauer: /(trauer|todesanzeige|nachruf|gedenk|verstorben|beerdigung|beisetzung|kondolenz|in memoriam)/i,  // nie zeigen
  region_max: 3
};

/* Mails: was nie als „braucht dich“ zählt */
const MAIL = {
  suche: 'in:inbox newer_than:5d -category:promotions -category:social -category:forums -category:updates',
  absender_weg: /(no-?reply|newsletter|notification|benachrichtigung|mailer-daemon|marketing|news@|service@.*shop|\bdpd\b|\bdhl\b|hermes|\bgls\b|\bups\b|vinted|paket)/i,
  betreff_weg: /(newsletter|rabatt|angebot|sale\b|gutschein|willkommen|bewerte|bewertung|umfrage|dein code|ihr code|sicherheitscode|bestätigungscode|verifizierung|anmeldung bei|login|passwort zurücksetzen|versand|versendet|zugestellt|bestellbestätigung|ihre bestellung|deine bestellung|lieferung|paket|sendung|zustell|abholbereit|ist unterwegs|ausgeliefert|tracking)/i,
  max: 6
};

/* ---------- Web-App ---------- */

function doPost(e) {
  return antwort_(() => {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    pruefen_(b.key);
    if (b.action === 'morgen') return morgen_();
    throw new Error('Unbekannte Aktion');
  });
}

function doGet() {
  return ContentService.createTextOutput('Morgen-Backend läuft.');
}

function morgen_() {
  const p = PropertiesService.getScriptProperties();
  const jetzt = new Date();
  const heute = tagStart_(jetzt), morgen = tagStart_(jetzt, 1);
  const out = { stand: fmt_(jetzt, "yyyy-MM-dd'T'HH:mm:ss"), datum: fmt_(jetzt, 'yyyy-MM-dd'), fehler: {} };
  const teil = (name, fn) => { try { out[name] = fn(); } catch (err) { out.fehler[name] = String(err.message || err); } };

  teil('schicht', () => schicht_(p.getProperty('DRK_KALENDER'), jetzt, heute, morgen));
  teil('wetter', () => wetter_());
  teil('training', () => training_(p.getProperty('SPORT_KALENDER'), p.getProperty('TRI_SHEET_ID'), heute, morgen));
  teil('mails', () => mails_());
  teil('termine', () => termine_(p, heute, morgen));
  teil('nachrichten', () => nachrichten_(p.getProperty('GEA_FEED')));
  return out;
}

/* ---------- Schicht ---------- */

function schicht_(id, jetzt, heute, morgen) {
  const cal = id && CalendarApp.getCalendarById(id);
  if (!cal) throw new Error('DRK_KALENDER fehlt');
  const evs = cal.getEvents(tagStart_(heute, -1), morgen)
    .filter(ev => ev.getEndTime() > heute && ev.getStartTime() < morgen)
    /* Ein Nachtdienst von gestern, der heute früh schon zu Ende ist, zählt nicht als Schicht heute */
    .filter(ev => ev.getStartTime() >= heute || ev.getEndTime() > jetzt)
    .sort((a, b) => a.getStartTime() - b.getStartTime());
  if (!evs.length) return { art: 'frei' };

  /* Laufender oder kommender Dienst zuerst */
  const offen = evs.filter(ev => ev.getEndTime() > jetzt);
  const dienste = offen.filter(ev => !ev.isAllDayEvent() || /^SP/i.test(ev.getTitle().trim()));
  const ev = dienste[0] || offen[0] || evs[evs.length - 1];
  const titel = ev.getTitle().trim();
  const ganztag = ev.isAllDayEvent();
  const r = {
    kuerzel: titel,
    ganztag,
    start: ganztag ? '' : fmt_(ev.getStartTime(), 'HH:mm'),
    ende: ganztag ? '' : fmt_(ev.getEndTime(), 'HH:mm'),
    vorbei: ev.getEndTime() <= jetzt,
    mit: String(ev.getDescription() || '').replace(/\[abgeglichen[^\]]*\]/g, '').trim().split('\n')[0].slice(0, 60)
  };
  const k = titel.toUpperCase();
  const m = k.match(/^([1-4])([A-Z]{2})/);
  if (/^SPT?\b/.test(k)) r.art = 'springer';
  else if (m && ['TR', 'TZ', 'LR', 'SR', 'SZ', 'AR'].indexOf(m[2]) >= 0) r.art = 'tag';
  else if (m && ['NR', 'NZ', 'BR'].indexOf(m[2]) >= 0) r.art = 'nacht';
  else if (!ganztag && ev.getStartTime().getHours() >= 17) r.art = 'nacht';
  else r.art = 'eintrag';
  r.wache = m ? WACHEN[m[1]] : '';
  return r;
}

/* ---------- Wetter (Open-Meteo, ohne Schlüssel) ---------- */

function wetter_() {
  return zwischenspeicher_('wetter', 20 * 60, () => {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + ORT.lat + '&longitude=' + ORT.lon +
      '&current=temperature_2m,weather_code' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_gusts_10m_max' +
      '&hourly=precipitation_probability,precipitation' +
      '&timezone=Europe%2FBerlin&forecast_days=2';
    const d = JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: false }).getContentText());
    const t = i => ({
      code: d.daily.weather_code[i],
      max: Math.round(d.daily.temperature_2m_max[i]),
      min: Math.round(d.daily.temperature_2m_min[i]),
      regen: d.daily.precipitation_probability_max[i],
      menge: d.daily.precipitation_sum[i],
      boeen: Math.round(d.daily.wind_gusts_10m_max[i])
    });
    const h = t(0);
    h.jetzt = Math.round(d.current.temperature_2m);
    h.warnung = warnung_(h);
    Object.assign(h, regenZeit_(d.hourly));
    return { ort: ORT.name, heute: h, morgen: t(1) };
  });
}

/* Wann es heute (ab jetzt) regnet: erste und letzte nasse Stunde des ersten Regenblocks */
function regenZeit_(hr) {
  if (!hr || !hr.time) return {};
  const tag = fmt_(new Date(), 'yyyy-MM-dd'), std = Number(fmt_(new Date(), 'H'));
  let ab = null, bis = null;
  for (let i = 0; i < hr.time.length; i++) {
    if (hr.time[i].slice(0, 10) !== tag) continue;
    const h = Number(hr.time[i].slice(11, 13));
    if (h < std) continue;
    const nass = (hr.precipitation_probability[i] || 0) >= 50 || (hr.precipitation[i] || 0) >= 0.3;
    if (nass && ab === null) ab = h;
    else if (!nass && ab !== null) { bis = h; break; }
  }
  return ab === null ? { regenAb: null } : { regenAb: ab, regenBis: bis, regenJetzt: ab === std };
}

function warnung_(w) {
  const c = w.code;
  if (c >= 95) return 'Gewitter möglich';
  if (c === 66 || c === 67) return 'Gefrierender Regen, glatt';
  if (w.min <= 0 && (w.regen >= 30 || (c >= 51 && c <= 86))) return 'Glätte möglich';
  if (c >= 71 && c <= 86) return 'Schnee';
  if (w.boeen >= 60) return 'Sturmböen bis ' + w.boeen + ' km/h';
  if (c === 45 || c === 48) return 'Nebel';
  if (w.min <= -1) return 'Frost am Morgen';
  return '';
}

/* ---------- Training ---------- */

function training_(sportId, sheetId, heute, morgen) {
  const out = { heute: [], woche: null };
  const tag = fmt_(heute, 'yyyy-MM-dd');
  let plan = [];
  if (!sheetId) out.hinweis = 'TRI_SHEET_ID fehlt';
  if (sheetId) try {
    const ss = SpreadsheetApp.openById(sheetId);
    const p = ss.getSheetByName('Plan');
    if (p && p.getLastRow() > 1) {
      plan = p.getRange(2, 1, p.getLastRow() - 1, 8).getValues()
        .filter(r => datum_(r[1]) === tag && !/l(ö|oe)sch/i.test(String(r[7] || '')))
        .map(r => ({ sport: String(r[2] || '').trim(), titel: String(r[3] || '').trim(), dauer: Number(r[5]) || null }))
        .filter(r => r.sport && !/^ruhe/i.test(r.sport));
    }
    const t = ss.getSheetByName('Trainings');
    if (t && t.getLastRow() > 1) {
      const mo = tagStart_(heute, -((heute.getDay() + 6) % 7));
      const ab = fmt_(mo, 'yyyy-MM-dd');
      const w = { laufen: 0, rad: 0, schwimmen: 0 };
      t.getRange(2, 1, t.getLastRow() - 1, 7).getValues().forEach(r => {
        const d = datum_(r[1]);
        if (!d || d < ab || d > tag) return;
        const km = Number(String(r[6]).replace(',', '.')) || 0, s = String(r[3] || '');
        if (/^Laufen/.test(s)) w.laufen += km;
        else if (/^Rad/.test(s)) w.rad += km;
        else if (/^Schwimmen/.test(s)) w.schwimmen += km;
      });
      out.woche = { laufen: runde_(w.laufen, 1), rad: runde_(w.rad, 0), schwimmen: Math.round(w.schwimmen * 1000) };
    }
  } catch (err) {
    out.hinweis = 'Tabelle: ' + String(err.message || err);   // Plan fehlt, Sportkalender springt ein
  }
  if (!plan.length && sportId) {
    const cal = CalendarApp.getCalendarById(sportId);
    if (cal) plan = cal.getEvents(heute, morgen).filter(ev => ev.isAllDayEvent())
      .map(ev => ({ sport: ev.getTitle().trim(), titel: '', dauer: null }));
  }
  out.heute = plan;
  return out;
}

/* ---------- Mails mit festen Regeln ---------- */

function mails_() {
  const ich = Session.getEffectiveUser().getEmail().toLowerCase();
  const threads = GmailApp.search(MAIL.suche, 0, 40);
  const out = [];
  threads.forEach(th => {
    if (out.length >= MAIL.max) return;
    const msgs = th.getMessages();
    const letzte = msgs[msgs.length - 1];
    const von = String(letzte.getFrom() || '');
    if (von.toLowerCase().indexOf(ich) >= 0) return;            // zuletzt selbst geschrieben = beantwortet
    if (!th.isUnread() && !th.isImportant()) return;            // gelesen und unwichtig
    if (MAIL.absender_weg.test(von)) return;
    const betreff = th.getFirstMessageSubject() || '(ohne Betreff)';
    if (MAIL.betreff_weg.test(betreff)) return;
    out.push({
      id: th.getId(),
      von: anzeigeName_(von),
      betreff: betreff.slice(0, 90),
      datum: fmt_(letzte.getDate(), 'yyyy-MM-dd HH:mm'),
      ungelesen: th.isUnread(),
      wichtig: th.isImportant()
    });
  });
  return out;
}

function anzeigeName_(von) {
  const m = von.match(/^\s*"?([^"<]+?)"?\s*</);
  return (m ? m[1] : von.replace(/[<>]/g, '')).trim().slice(0, 40);
}

/* ---------- Termine ---------- */

function termine_(p, heute, morgen) {
  const weg = [p.getProperty('DRK_KALENDER'), p.getProperty('SPORT_KALENDER')].filter(Boolean);
  const out = [];
  CalendarApp.getAllCalendars().forEach(cal => {
    if (cal.isHidden() || weg.indexOf(cal.getId()) >= 0) return;
    if (TERMINE_OHNE.some(re => re.test(cal.getName()) || re.test(cal.getId()))) return;
    cal.getEvents(heute, morgen).forEach(ev => out.push(termin_(ev, cal)));
  });
  return sortiert_(out);
}

function termin_(ev, cal) {
  const ganztag = ev.isAllDayEvent();
  return {
    titel: ev.getTitle() || '(ohne Titel)',
    ganztag,
    start: ganztag ? '' : fmt_(ev.getStartTime(), 'HH:mm'),
    ende: ganztag ? '' : fmt_(ev.getEndTime(), 'HH:mm'),
    ort: String(ev.getLocation() || '').split(',')[0].slice(0, 40),
    farbe: FARBEN[ev.getColor()] || cal.getColor() || '#7986CB'
  };
}

function sortiert_(xs) {
  return xs.sort((a, b) => (a.ganztag === b.ganztag ? 0 : a.ganztag ? -1 : 1) || a.start.localeCompare(b.start));
}

/* ---------- Nachrichten (RSS) ---------- */

function nachrichten_(geaFeed) {
  return zwischenspeicher_('news', 30 * 60, () => {
    const welt = [];
    const listen = NEWS.welt.map(f => { try { return feed_(f.url, f.quelle); } catch (e) { return []; } });
    listen.forEach((l, i) => { listen[i] = l.filter(x => !NEWS.trauer.test(x.titel + ' ' + x.url) && !NEWS.live.test(x.titel + ' ' + x.url)); });
    for (let i = 0; welt.length < NEWS.welt_max && i < 10; i++) listen.forEach(l => { if (l[i] && welt.length < NEWS.welt_max) welt.push(l[i]); });
    let region = [];
    try { region = feed_(geaFeed || NEWS.region.google, NEWS.region.quelle); } catch (e) { /* leer lassen */ }
    region = region.filter(x => !/(polizei|unfall|festgenommen|tot\b|leiche|prozess|gericht)/i.test(x.titel) && !NEWS.trauer.test(x.titel + ' ' + x.url) && !NEWS.live.test(x.titel + ' ' + x.url)).slice(0, NEWS.region_max);
    return { region, welt };
  });
}

function feed_(url, quelle) {
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (Morgen-App)' } });
  if (res.getResponseCode() !== 200) throw new Error(quelle + ' ' + res.getResponseCode());
  const root = XmlService.parse(res.getContentText()).getRootElement();
  const ch = root.getChild('channel');
  if (!ch) return [];
  return ch.getChildren('item').slice(0, 12).map(it => ({
    titel: String(it.getChildText('title') || '').replace(/\s+-\s+(gea\.de|Reutlinger General-Anzeiger|GEA)$/i, '').trim(),
    url: String(it.getChildText('link') || '').trim(),
    quelle
  })).filter(x => x.titel && x.url);
}

/* ---------- Einrichtung ---------- */

function appSchluesselErzeugen() {
  const key = Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('APP_KEY', key);
  Logger.log('App-Schlüssel: ' + key);
  return key;
}

/* Zum Testen im Editor: zeigt, was die App bekommen würde */
function testMorgen() {
  Logger.log(JSON.stringify(morgen_(), null, 2));
}

/* Zeigt alle Kalender mit ID, damit die Skripteigenschaften leicht auszufüllen sind */
function kalenderAuflisten() {
  CalendarApp.getAllCalendars().forEach(c => Logger.log(c.getName() + '  →  ' + c.getId()));
}

/* ---------- Hilfen ---------- */

function antwort_(fn) {
  let res;
  try { res = { ok: true, data: fn() }; }
  catch (err) { res = { ok: false, fehler: String(err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function pruefen_(key) {
  const soll = PropertiesService.getScriptProperties().getProperty('APP_KEY');
  if (!soll || !key || key !== soll) throw new Error('Kein Zugriff');
}

function zwischenspeicher_(name, sek, fn) {
  const c = CacheService.getScriptCache();
  const alt = c.get(name);
  if (alt) return JSON.parse(alt);
  const neu = fn();
  try { c.put(name, JSON.stringify(neu), sek); } catch (e) { /* zu groß: egal */ }
  return neu;
}

function fmt_(d, muster) { return Utilities.formatDate(d, TZ, muster); }

function tagStart_(d, plus) {
  const s = fmt_(d, 'yyyy-MM-dd').split('-').map(Number);
  return new Date(s[0], s[1] - 1, s[2] + (plus || 0));
}

function datum_(v) {
  if (v instanceof Date) return fmt_(v, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  const m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s.slice(0, 10);
}

function runde_(x, n) { const f = Math.pow(10, n); return Math.round(x * f) / f; }
