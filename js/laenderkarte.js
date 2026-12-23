// Länderkarte im Profil: besuchte Länder, Wohnorte und Wunschliste
import { sb, html, fehlertext, mehrzahl } from './lib.js';
import { erstelleKarte, laender } from './karte.js';
import { zeigeMeldungJetzt } from './app.js';

export const ARTEN = {
  besucht: { label: 'Besucht', mehrzahl: 'Besucht', farbe: '#7CC4A4' },
  gelebt: { label: 'Gelebt', mehrzahl: 'Gelebt', farbe: '#9B8AD8' },
  wunsch: { label: 'Wunschliste', mehrzahl: 'Wunschliste', farbe: '#F2B84B' }
};
const LEER = '#FBF3E4';

// Platzhalter im Seiten-HTML; der Inhalt wird in laenderkarteVerbinden() gefüllt
export function laenderkarteHtml({ name, bearbeiten }) {
  return html`<section class="breite abschnitt" id="laender">
    <h2>${bearbeiten ? 'Meine Länderkarte' : 'Länderkarte'}</h2>
    <p class="leise" style="margin:6px 0 20px" data-laender-satz>${bearbeiten
      ? 'Klick auf ein Land in der Karte oder such es in der Liste, um es zu markieren.'
      : `Wo ${name} schon war, gelebt hat und noch hin möchte.`}</p>
    <div class="laender-layout">
      <div class="papier innen laender-seite">
        <div class="tabs" role="tablist" aria-label="Länder filtern" data-laender-tabs></div>
        <label class="verborgen" for="land-suche">Land suchen</label>
        <input id="land-suche" type="search" placeholder="Land suchen …" data-land-suche>
        <ul class="laender-liste" data-laender-liste></ul>
      </div>
      <div>
        <div class="karte-rahmen"><div id="laenderkarte" class="karte" role="region" aria-label="Länderkarte"></div></div>
        <div class="legende" aria-label="Legende">${Object.values(ARTEN).map((a) => html`<span><i style="background:${a.farbe};border-radius:4px"></i>${a.label}</span>`)}
          <span><i style="background:#F08A5D;width:12px;height:12px"></i>Orte aus Reiseheften</span></div>
      </div>
    </div>
  </section>`;
}

// eintraege: [{ land, art }], orte: öffentliche Orte der Person (für Punkte und Anzahl)
export async function laenderkarteVerbinden(app, { nutzerId, name, eintraege, orte, bearbeiten }) {
  const div = app.querySelector('#laenderkarte');
  if (!div || !window.L) return;
  const stand = new Map(eintraege.map((e) => [e.land, e.art]));
  const ebenen = new Map();
  let tab = bearbeiten && !eintraege.length ? 'alle' : 'besucht';

  const karte = erstelleKarte(div, {
    kacheln: false,
    stil: (land) => {
      const art = stand.get(land.properties.code);
      return { fillColor: art ? ARTEN[art].farbe : LEER, fillOpacity: 1, color: '#1E2433', weight: 1.1, opacity: 0.8 };
    },
    beiKlick: (props, ebene) => zeigeLand(props.code, ebene)
  });
  karte.setView([30, 10], 2);

  // Orte aus den Reiseheften als kleine Punkte
  orte.filter((o) => o.lat != null).forEach((o) => {
    L.circleMarker([o.lat, o.lng], { radius: 5, color: '#1E2433', weight: 1.5, fillColor: '#F08A5D', fillOpacity: 1 })
      .bindTooltip(o.name, { className: 'land-name' })
      .on('click', () => { location.hash = '/ort/' + o.id; })
      .addTo(karte);
  });

  const daten = await laender();
  const geo = await karte.laenderFertig;
  if (!daten || !geo) return;
  geo.eachLayer((e) => ebenen.set(e.feature.properties.code, e));
  const alle = daten.features.map((f) => f.properties).filter((p) => p.liste)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const nameVon = new Map(daten.features.map((f) => [f.properties.code, f.properties.name]));
  const orteJeLand = new Map();
  orte.forEach((o) => orteJeLand.set(o.land, (orteJeLand.get(o.land) || 0) + 1));

  const tabs = app.querySelector('[data-laender-tabs]');
  const liste = app.querySelector('[data-laender-liste]');
  const suche = app.querySelector('[data-land-suche]');
  const satz = app.querySelector('[data-laender-satz]');

  function zeichneTabs() {
    const anzahl = (art) => Array.from(stand.values()).filter((a) => a === art).length;
    const eintraegeTabs = Object.entries(ARTEN).map(([id, a]) => [id, `${a.mehrzahl} (${anzahl(id)})`]);
    if (bearbeiten) eintraegeTabs.push(['alle', 'Alle Länder']);
    tabs.innerHTML = eintraegeTabs.map(([id, text]) => html`<button type="button" role="tab" class="tab klein" aria-selected="${id === tab}" data-tab="${id}">${text}</button>`.s).join('');
    const warSchon = anzahl('besucht') + anzahl('gelebt');
    if (!bearbeiten) satz.textContent = warSchon ? `${name} war schon in ${mehrzahl(warSchon, 'Land', 'Ländern')}.` : `${name} hat noch keine Länder markiert.`;
  }

  function zeichneListe() {
    const begriff = suche.value.trim().toLowerCase();
    let zeilen = tab === 'alle' ? alle : alle.filter((p) => stand.get(p.code) === tab);
    if (begriff) zeilen = (tab === 'alle' ? alle : zeilen).filter((p) => p.name.toLowerCase().includes(begriff));
    if (!zeilen.length) {
      liste.innerHTML = html`<li class="leise klein" style="padding:12px 4px">${begriff ? 'Kein Land gefunden.' : bearbeiten ? 'Noch nichts hier. Wähle „Alle Länder“ oder klick in die Karte.' : 'Noch keine Länder.'}</li>`.s;
      return;
    }
    liste.innerHTML = zeilen.map((p) => {
      const art = stand.get(p.code);
      const n = orteJeLand.get(p.name) || 0;
      return html`<li><button type="button" data-land="${p.code}">
        <i style="background:${art ? ARTEN[art].farbe : LEER}"></i><span class="land-titel">${p.name}</span>
        ${n ? html`<span class="leise klein">${mehrzahl(n, 'Ort', 'Orte')}</span>` : ''}
        ${art ? html`<span class="etikett klein" style="background:${ARTEN[art].farbe}">${ARTEN[art].label}</span>` : ''}</button></li>`.s;
    }).join('');
  }

  function popupInhalt(code) {
    const art = stand.get(code);
    const box = document.createElement('div');
    box.innerHTML = html`<span class="pop-titel">${nameVon.get(code)}</span>
      <span class="leise">${art ? ARTEN[art].label : bearbeiten ? 'Noch nicht markiert' : 'Nicht markiert'}</span>
      ${bearbeiten ? html`<div class="land-wahl">${Object.entries(ARTEN).map(([id, a]) => html`<button type="button" class="knopf klein" data-art="${id}" aria-pressed="${art === id}" style="--farbe:${a.farbe}">${a.label}</button>`)}
        ${art ? html`<button type="button" class="link-knopf klein" data-art="">Entfernen</button>` : ''}</div>` : ''}`.s;
    box.querySelectorAll('[data-art]').forEach((k) => k.addEventListener('click', () => setze(code, k.dataset.art || null)));
    return box;
  }

  function zeigeLand(code, ebene, zoomen) {
    ebene = ebene || ebenen.get(code);
    if (!ebene) return;
    if (zoomen) karte.fitBounds(ebene.getBounds(), { maxZoom: 5, padding: [30, 30] });
    ebene.unbindPopup().bindPopup(() => popupInhalt(code), { minWidth: 200 }).openPopup(zoomen ? ebene.getBounds().getCenter() : undefined);
  }

  async function setze(code, art) {
    const vorher = stand.get(code);
    if (art === vorher) return;
    const anfrage = art
      ? sb.from('laender').upsert({ nutzer_id: nutzerId, land: code, art }, { onConflict: 'nutzer_id,land' })
      : sb.from('laender').delete().eq('nutzer_id', nutzerId).eq('land', code);
    const { error } = await anfrage;
    if (error) { zeigeMeldungJetzt('fehler', fehlertext(error)); return; }
    if (art) stand.set(code, art); else stand.delete(code);
    const ebene = ebenen.get(code);
    geo.resetStyle(ebene);
    zeichneTabs(); zeichneListe();
    karte.closePopup();
  }

  // Karte auf die Länder des gewählten Tabs ausrichten (oder die ganze Welt zeigen)
  function zeigeTab() {
    karte.closePopup();
    const auswahl = Array.from(stand).filter(([, art]) => art === tab).map(([code]) => ebenen.get(code)).filter(Boolean);
    if (tab === 'alle' || !auswahl.length) karte.setView([30, 10], 2);
    else karte.fitBounds(L.featureGroup(auswahl).getBounds(), { maxZoom: 5, padding: [30, 30] });
  }

  tabs.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (!t) return;
    tab = t.dataset.tab; zeichneTabs(); zeichneListe(); zeigeTab();
  });
  liste.addEventListener('click', (e) => {
    const z = e.target.closest('[data-land]');
    if (z) { zeigeLand(z.dataset.land, null, true); div.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });
  suche.addEventListener('input', () => {
    if (suche.value.trim() && bearbeiten && tab !== 'alle') { tab = 'alle'; zeichneTabs(); }
    zeichneListe();
  });
  zeichneTabs(); zeichneListe();
}
