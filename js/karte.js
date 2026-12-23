// Karten mit Leaflet + OpenStreetMap
import { bildUrl, kat, komma, esc } from './lib.js';

export function nadel(kategorie, nummer, aktiv) {
  const farbe = kat(kategorie).farbe;
  const innen = nummer
    ? `<text x="16" y="19" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="800" fill="#1E2433">${Number(nummer)}</text>`
    : '<circle cx="16" cy="15" r="4.5" fill="#FFFDF9" stroke="#1E2433" stroke-width="2"/>';
  const svg = `<svg width="32" height="42" viewBox="0 0 32 42" aria-hidden="true"><path d="M16 40 C9 29 3 23 3 15 C3 7.5 9 2.5 16 2.5 C23 2.5 29 7.5 29 15 C29 23 23 29 16 40 Z" fill="${farbe}" stroke="${aktiv ? '#B4472B' : '#1E2433'}" stroke-width="${aktiv ? 3.5 : 2.5}" stroke-linejoin="round"/>${innen}</svg>`;
  return L.divIcon({ className: 'nadel', html: svg, iconSize: [32, 42], iconAnchor: [16, 40], popupAnchor: [0, -36] });
}

function el(tag, attrs = {}, kinder = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
  kinder.filter(Boolean).forEach((c) => e.appendChild(c));
  return e;
}

function popup(p) {
  const bew = p.anzahl ? `★ ${komma(p.schnitt)} · ${p.anzahl} ${p.anzahl === 1 ? 'Bewertung' : 'Bewertungen'}` : 'Noch keine Bewertung';
  return el('div', {}, [
    p.foto ? el('img', { class: 'pop-bild', src: bildUrl(p.foto), alt: '' }) : null,
    el('span', { class: 'pop-titel', text: p.name }),
    el('span', { text: kat(p.kategorie).label + (p.stadt ? ' · ' + p.stadt : '') }),
    el('br'), el('span', { text: bew }), el('br'),
    el('a', { class: 'knopf', href: '#/ort/' + p.id, text: 'Ort ansehen' })
  ]);
}

// Ländergrenzen (Natural Earth) einmal laden und für alle Karten verwenden
let laenderDaten = null;
export function laender() {
  if (!laenderDaten) laenderDaten = fetch('daten/laender.geo.json').then((r) => r.json()).catch(() => null);
  return laenderDaten;
}

const GRUND_STIL = { fillColor: '#FBF3E4', fillOpacity: 1, color: '#1E2433', weight: 1.3, opacity: 0.8 };

// optionen.stil: Farbe je Land (Funktion), optionen.beiKlick: Klick auf ein Land,
// optionen.tooltip: eigener Text beim Darüberfahren (Funktion, gibt HTML zurück),
// optionen.kacheln: false = keine OpenStreetMap-Straßenkarte beim Hineinzoomen
export function erstelleKarte(div, optionen = {}) {
  const karte = L.map(div, { scrollWheelZoom: false, worldCopyJump: false, minZoom: 2, maxZoom: optionen.kacheln === false ? 7 : 19, maxBounds: [[-85, -200], [85, 200]], maxBoundsViscosity: 0.8 });
  // Gezeichnete Länder als Grundkarte (im Stil der Website)
  karte.createPane('laender').style.zIndex = 150;
  karte.laenderFertig = laender().then((daten) => {
    if (!daten) return null;
    return L.geoJSON(daten, {
      pane: 'laender',
      style: optionen.stil || GRUND_STIL,
      onEachFeature: (land, ebene) => {
        // Ländername (deutsch) beim Darüberfahren
        if (optionen.tooltip) ebene.bindTooltip(() => optionen.tooltip(land.properties), { sticky: true, className: 'land-name' });
        else if (land.properties.name) ebene.bindTooltip(esc(land.properties.name), { sticky: true, className: 'land-name' });
        if (optionen.beiKlick) ebene.on('click', () => optionen.beiKlick(land.properties, ebene));
      }
    }).addTo(karte);
  });
  if (optionen.kacheln !== false) {
    // Beim Hineinzoomen erscheinen Straßen und Orte von OpenStreetMap
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      minZoom: 6, maxZoom: 19, className: 'osm-kacheln',
      attribution: 'Ländergrenzen: Natural Earth · &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende'
    }).addTo(karte);
  } else {
    karte.attributionControl.addAttribution('Ländergrenzen: Natural Earth');
  }
  // Mausrad-Zoom erst nach einem Klick in die Karte (damit die Seite normal scrollt)
  karte.on('focus click', () => karte.scrollWheelZoom.enable());
  karte.on('blur', () => karte.scrollWheelZoom.disable());
  // Strg + Mausrad und Zwei-Finger-Zoom am Touchpad zoomen die Karte statt der ganzen Seite
  const hinweis = L.DomUtil.create('div', 'karte-hinweis', div);
  hinweis.textContent = 'Zum Zoomen Strg gedrückt halten und scrollen – oder einmal in die Karte klicken';
  let summe = 0; let zeit = null;
  div.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      summe += e.deltaY;
      if (Math.abs(summe) >= 40) {
        karte.setZoomAround(karte.mouseEventToContainerPoint(e), karte.getZoom() + (summe < 0 ? 1 : -1));
        summe = 0;
      }
    } else if (!karte.scrollWheelZoom.enabled()) {
      hinweis.classList.add('sichtbar');
      clearTimeout(zeit); zeit = setTimeout(() => hinweis.classList.remove('sichtbar'), 1400);
    }
  }, { passive: false });
  return karte;
}

// modus: 'orte' (Popups), 'route' (nummeriert + Linie), 'einzeln'
export function zeigeKarte(div, punkte, modus = 'orte', optionen = {}) {
  if (!div || !window.L) return null;
  const karte = erstelleKarte(div, optionen);
  const gruppe = [];
  punkte.filter((p) => p.lat != null && p.lng != null).forEach((p, i) => {
    const m = L.marker([p.lat, p.lng], { icon: nadel(p.kategorie, modus === 'route' ? (p.nummer || i + 1) : null), title: p.name, alt: p.name }).addTo(karte);
    if (modus !== 'einzeln') m.bindPopup(() => popup(p));
    gruppe.push([p.lat, p.lng]);
  });
  if (modus === 'route' && gruppe.length > 1) L.polyline(gruppe, { color: '#1E2433', weight: 2.5, dashArray: '4 9', lineCap: 'round' }).addTo(karte);
  if (!gruppe.length) karte.setView([30, 10], 2);
  else if (gruppe.length === 1) karte.setView(gruppe[0], modus === 'einzeln' ? 15 : 13);
  else karte.fitBounds(gruppe, { padding: [40, 40], maxZoom: 15 });
  return karte;
}
