'use strict';

/**
 * CLIMA — HTML, CSS y JavaScript puro.
 * La integración original con Visual Crossing se mantiene.
 * La API devuelve los valores en sistema métrico; el cambio °C / °F se hace en la interfaz.
 * IMPORTANTE: en una app pública, una API key incluida en JS es visible en el navegador.
 */
const API_KEY = 'AD2XUC4M9DXJY3KNG5CFGBZU5';
const API_URL = 'https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline/';
const DEFAULT_CITY = 'Buenos Aires, Argentina';

const $ = (selector) => document.querySelector(selector);
const UI = {
  form: $('#search-form'), input: $('#ubicacion'), submit: $('#boton'), geo: $('#geo-button'),
  recent: $('#recent-searches'), status: $('#status-message'), content: $('#app-content'),
  city: $('#city-name'), updated: $('#updated-at'), date: $('#intro-date'),
  refresh: $('#refresh-button'), unitSwitch: $('#unit-switch'), theme: $('#theme-toggle'),
  hero: $('#hero-card'), mainTemp: $('#main-temp'), condition: $('#main-condition'),
  heroSummary: $('#hero-summary'), illustration: $('#hero-illustration'),
  feels: $('#feels-like'), todayRange: $('#today-range'), wind: $('#hero-wind'),
  sunrise: $('#sunrise'), sunset: $('#sunset'), sunProgress: $('#sun-progress-path'),
  sunDot: $('#sun-curve-dot'), rainProbability: $('#rain-probability'),
  rainDescription: $('#rain-description'), rainProgress: $('#rain-progress'),
  rainFootnote: $('#rain-footnote'), hourly: $('#hourly-list'),
  weekly: $('#weekly-list'), selectedDay: $('#selected-day'), metrics: $('#metric-grid')
};

function readStorage(key, fallback) {
  try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); }
  catch { return fallback; }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* almacenamiento deshabilitado */ }
}

const app = {
  unit: readStorage('clima-unit', 'C') === 'F' ? 'F' : 'C',
  theme: readStorage('clima-theme', 'light') === 'dark' ? 'dark' : 'light',
  recent: (function () { const v = readStorage('clima-recent', []); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 5) : []; })(),
  query: readStorage('clima-last-city', DEFAULT_CITY),
  locationLabel: '',
  data: null,
  controller: null,
  requestId: 0,
  loading: false,
  selectedDay: null
};
if (typeof app.query !== 'string' || !app.query.trim()) app.query = DEFAULT_CITY;

const hasNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const round = (v) => hasNumber(v) ? Math.round(v) : null;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const displayNumber = (v, suffix = '') => hasNumber(v) ? `${Math.round(v)}${suffix}` : '—';
const tempValue = (v) => hasNumber(v) ? (app.unit === 'F' ? (v * 9 / 5) + 32 : v) : null;
const temperature = (v) => displayNumber(tempValue(v), '°');
const windSpeed = (kmh) => hasNumber(kmh) ? `${Math.round(app.unit === 'F' ? kmh / 1.609344 : kmh)} ${app.unit === 'F' ? 'mph' : 'km/h'}` : '—';
const timeOnly = (v) => typeof v === 'string' && /^\d\d:\d\d/.test(v) ? v.slice(0, 5) : '--:--';
const titleCase = (v) => { const t = String(v || '').trim(); return t ? t[0].toLocaleUpperCase('es') + t.slice(1) : ''; };

const safeTimezone = (tz) => {
  try { new Intl.DateTimeFormat('es-AR', { timeZone: tz }).format(new Date()); return tz; }
  catch { return 'UTC'; }
};
function dateFromEpoch(epoch, timeZone, options) {
  if (!hasNumber(epoch)) return '—';
  return new Intl.DateTimeFormat('es-AR', { timeZone: safeTimezone(timeZone), ...options }).format(new Date(epoch * 1000));
}
function dateDayName(dateString, todayIndex = -1) {
  if (todayIndex === 0) return 'Hoy';
  if (todayIndex === 1) return 'Mañana';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString || '')) return '—';
  return titleCase(new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(dateString + 'T12:00:00Z')).replace('.', ''));
}
function fullDayName(dateString) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString || '')) return 'el día seleccionado';
  return new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(dateString + 'T12:00:00Z'));
}

// Ilustraciones SVG propias: no se necesita ninguna biblioteca externa de iconos.
function weatherIcon(icon) {
  const name = String(icon || 'cloudy').toLowerCase();
  const sun = `<g stroke="#FFB84D" stroke-width="4.5" stroke-linecap="round"><path d="M42 9v7M42 66v7M9 41h7M68 41h7M19 18l5 5M60 59l5 5M65 18l-5 5M24 59l-5 5"/></g><circle cx="42" cy="41" r="18" fill="#FFCA66"/>`;
  const moon = `<path d="M62 13A25 25 0 1 0 67 59 26 26 0 0 1 62 13Z" fill="#B7C9FE"/><path d="m21 16 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#FFD887"/><circle cx="72" cy="23" r="2.5" fill="#FFE5AC"/>`;
  const cloud = `<path d="M22 67c-11.6 0-18-7.1-18-16.4 0-9.1 7.4-16.5 16.5-16.5 2.1 0 4.2.4 6 1.1C30.3 23.6 40.8 17 51 19c10 1.8 16.9 9 18.7 18.5C80 38.1 86 44.2 86 52.5 86 61.2 79.3 67 69.8 67Z" fill="#fff" stroke="#CBD7F3" stroke-width="1.6"/>`;
  const cloudBack = `<path d="M31 64c-10.7 0-17-6.1-17-14.7 0-8.8 7.1-15.7 15.7-15.7 2 0 4 .4 5.7 1.1 3.7-10.4 12.8-15.3 21.7-13.8C65.9 22.4 72.8 29 74 37c9 .6 15 7 15 14.8C89 59.1 83.2 64 74.8 64Z" fill="#C9D6F0"/>`;
  const rain = `<g stroke="#65A6F5" stroke-linecap="round" stroke-width="5"><path d="m24 75-5 9m28-9-5 9m28-9-5 9"/></g>`;
  const snow = `<g stroke="#80B5F0" stroke-width="3" stroke-linecap="round"><path d="M23 76v13m-6-6h12m18-7v13m-6-6h12m18-7v13m-6-6h12"/></g>`;
  const thunder = `<path d="M50 66 36 85h13l-5 13 24-27H54l7-14" fill="#FFBB53" stroke="#D18C2E" stroke-width="1.6" stroke-linejoin="round"/>`;
  let content;
  if (name === 'clear-day') content = sun;
  else if (name === 'clear-night') content = moon;
  else if (name.includes('thunder')) content = cloudBack + cloud + thunder;
  else if (name.includes('snow')) content = cloudBack + cloud + snow;
  else if (name.includes('rain') || name.includes('showers')) content = cloudBack + cloud + rain;
  else if (name.includes('fog') || name.includes('wind')) content = cloudBack + cloud + `<g stroke="#8EA9D3" stroke-width="3" stroke-linecap="round"><path d="M9 76h64M17 85h51"/></g>`;
  else if (name.includes('partly') && name.includes('night')) content = moon + cloud;
  else if (name.includes('partly')) content = sun + cloud;
  else content = cloudBack + cloud;
  return `<svg class="weather-icon" viewBox="-8 -9 106 115" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
}
function conditionType(icon) {
  const i = String(icon || '').toLowerCase();
  if (i.includes('night')) return 'night';
  if (i.includes('rain') || i.includes('snow') || i.includes('thunder') || i.includes('showers')) return 'rain';
  if (i.includes('cloud') || i.includes('fog')) return 'cloud';
  return 'clear';
}
function featureIcon(name) {
  const shapes = {
    humidity: '<path d="M12 2C9 7 5.5 11 5.5 15a6.5 6.5 0 0 0 13 0C18.5 11 15 7 12 2Z"/>',
    wind: '<path d="M2 8h14a3 3 0 1 0-3-3M2 12h18M2 16h11a3 3 0 1 1-3 3"/>',
    uv: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    pressure: '<circle cx="12" cy="12" r="9"/><path d="M7.5 15.5a6 6 0 1 1 9 0M12 12l3-3"/>',
    visibility: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>',
    cloud: '<path d="M6 19h12a4 4 0 0 0 .2-8A6 6 0 0 0 6.7 9 5 5 0 0 0 6 19Z"/>',
    rain: '<path d="M12 2C9 7 5.5 11 5.5 15a6.5 6.5 0 0 0 13 0C18.5 11 15 7 12 2Z"/>'
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] || shapes.cloud}</svg>`;
}

function setStatus(message = '', success = false) {
  UI.status.hidden = !message;
  UI.status.classList.toggle('success', success);
  UI.status.textContent = message;
}
function setLoading(isLoading) {
  app.loading = isLoading;
  UI.content.setAttribute('aria-busy', String(isLoading));
  UI.submit.disabled = isLoading;
  UI.refresh.disabled = isLoading;
  UI.geo.disabled = isLoading;
  UI.refresh.classList.toggle('is-loading', isLoading);
  UI.submit.querySelector('span:first-child').textContent = isLoading ? 'Buscando...' : 'Buscar clima';
  if (isLoading && !app.data) UI.content.classList.add('is-initial-loading');
  else UI.content.classList.remove('is-initial-loading');
}
function addRecent(query) {
  // No se persisten coordenadas de la ubicación precisa.
  if (/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(query.replace(/\s/g, ''))) return;
  app.recent = [query, ...app.recent.filter(x => x.toLowerCase() !== query.toLowerCase())].slice(0, 4);
  writeStorage('clima-recent', app.recent);
  renderRecent();
}
function renderRecent() {
  UI.recent.replaceChildren();
  UI.recent.hidden = app.recent.length === 0;
  if (!app.recent.length) return;
  const label = document.createElement('span');
  label.className = 'recent-label'; label.textContent = 'Recientes:';
  UI.recent.append(label);
  for (const location of app.recent) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'recent-chip'; btn.textContent = location;
    btn.addEventListener('click', () => { UI.input.value = location; getWeather(location); });
    UI.recent.append(btn);
  }
}

async function getWeather(place, options = {}) {
  const query = String(place || '').trim();
  if (!query) { setStatus('Escribí una ciudad para realizar la búsqueda.'); UI.input.focus(); return; }
  // Abortamos una solicitud previa para que una respuesta antigua no pise una búsqueda nueva.
  if (app.controller) app.controller.abort();
  const controller = new AbortController();
  app.controller = controller;
  const id = ++app.requestId;
  setLoading(true);
  setStatus();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const params = new URLSearchParams({
      unitGroup: 'metric', include: 'current,days,hours,alerts',
      key: API_KEY, contentType: 'json', lang: 'es'
    });
    const response = await fetch(`${API_URL}${encodeURIComponent(query)}?${params.toString()}`, { signal: controller.signal });
    if (!response.ok) {
      let text = '';
      try { text = (await response.text()).slice(0, 250); } catch { /* sin respuesta */ }
      if (response.status === 400) throw new Error('No encontramos esa ubicación. Probá con “Ciudad, País”.');
      if (response.status === 401 || response.status === 403) throw new Error('Visual Crossing rechazó la clave de API. Revisá que esté activa y tenga permisos.');
      if (response.status === 429) throw new Error('Se alcanzó el límite de consultas de la API. Probá nuevamente más tarde.');
      throw new Error(`Visual Crossing no pudo responder (HTTP ${response.status}).${text && response.status >= 500 ? ' Intentá nuevamente más tarde.' : ''}`);
    }
    const responseData = await response.json();
    if (!responseData || !responseData.currentConditions || !Array.isArray(responseData.days) || responseData.days.length === 0) {
      throw new Error('La API devolvió datos incompletos para esta ciudad.');
    }
    if (id !== app.requestId) return;
    app.data = responseData;
    app.locationLabel = options.geo ? 'Tu ubicación' : (responseData.resolvedAddress || query);
    app.query = query;
    app.selectedDay = null;
    // No guardar las coordenadas de la geolocalización en el dispositivo.
    if (!options.geo) { writeStorage('clima-last-city', query); addRecent(query); }
    renderAll();
  } catch (error) {
    if (id !== app.requestId) return;
    if (error.name === 'AbortError') setStatus('La consulta tardó demasiado. Revisá tu conexión e intentá otra vez.');
    else if (error instanceof TypeError) setStatus('No pudimos conectarnos a Visual Crossing. Revisá la conexión a internet y probá de nuevo.');
    else setStatus(error.message || 'Ocurrió un problema al consultar el clima.');
    if (!app.data) {
      UI.updated.textContent = 'Sin datos disponibles';
      UI.condition.textContent = 'No hay datos disponibles';
      UI.heroSummary.textContent = 'Probá otra búsqueda o volvé a actualizar.';
      UI.hourly.innerHTML = '<div class="loading-text">No se pudo cargar el pronóstico.</div>';
      UI.weekly.innerHTML = '<div class="loading-text">No se pudo cargar el pronóstico.</div>';
      UI.metrics.innerHTML = '<div class="loading-text">No se pudieron cargar los detalles.</div>';
    }
  } finally {
    clearTimeout(timeoutId);
    if (id === app.requestId) { app.controller = null; setLoading(false); }
  }
}

function renderAll() {
  if (!app.data) return;
  const data = app.data;
  const current = data.currentConditions;
  const today = data.days[0] || {};
  const tz = data.timezone;
  UI.city.textContent = app.locationLabel;
  UI.date.textContent = titleCase(dateFromEpoch(current.datetimeEpoch, tz, { weekday: 'long', day: 'numeric', month: 'long' }));
  UI.updated.textContent = 'Actualizado · ' + dateFromEpoch(current.datetimeEpoch, tz, { hour: '2-digit', minute: '2-digit', hour12: false }) + ' hs';
  UI.mainTemp.innerHTML = `${escapeHtml(displayNumber(tempValue(current.temp)))}<span class="degree">°</span>`;
  UI.condition.textContent = titleCase(current.conditions || today.conditions || 'Clima actual');
  UI.heroSummary.textContent = today.description || 'Consultá el pronóstico para planear mejor tu día.';
  UI.illustration.innerHTML = weatherIcon(current.icon);
  UI.hero.dataset.condition = conditionType(current.icon);
  UI.feels.textContent = temperature(current.feelslike);
  UI.todayRange.textContent = `${temperature(today.tempmax)} / ${temperature(today.tempmin)}`;
  UI.wind.textContent = windSpeed(current.windspeed);
  UI.sunrise.textContent = timeOnly(current.sunrise || today.sunrise);
  UI.sunset.textContent = timeOnly(current.sunset || today.sunset);
  renderSun(today, current);
  const rain = hasNumber(today.precipprob) ? today.precipprob : current.precipprob;
  UI.rainProbability.textContent = displayNumber(rain, '%');
  UI.rainDescription.textContent = (hasNumber(rain) && rain >= 60) ? 'Es probable que llueva hoy' : (hasNumber(rain) && rain >= 25) ? 'Podría llover durante el día' : 'Pocas chances de lluvia';
  UI.rainProgress.style.width = `${clamp(hasNumber(rain) ? rain : 0, 0, 100)}%`;
  UI.rainFootnote.textContent = 'Probabilidad prevista para hoy';
  for (const btn of UI.unitSwitch.querySelectorAll('[data-unit]')) {
    const selected = btn.dataset.unit === app.unit;
    btn.classList.toggle('active', selected);
    btn.setAttribute('aria-pressed', String(selected));
  }
  renderHours();
  renderWeek();
  renderMetrics();
}

function renderSun(today, current) {
  const rise = current.sunriseEpoch || today.sunriseEpoch;
  const set = current.sunsetEpoch || today.sunsetEpoch;
  const now = current.datetimeEpoch;
  const t = hasNumber(now) && hasNumber(rise) && hasNumber(set) && rise < set
    ? clamp((now - rise) / (set - rise), 0, 1) : 0;
  UI.sunProgress.setAttribute('stroke-dasharray', `${Math.round(t * 100)} 100`);
  const px = 12 + 316 * t;
  const py = (1 - t) ** 2 * 95 + 2 * (1 - t) * t * (-85) + t ** 2 * 95;
  UI.sunDot.style.left = `${px / 340 * 100}%`;
  UI.sunDot.style.top = `${py / 108 * 100}%`;
  UI.sunDot.style.opacity = hasNumber(rise) && hasNumber(set) && now >= rise && now <= set ? '1' : '0';
}

function hourlyItems() {
  const data = app.data;
  const current = data.currentConditions;
  const all = data.days.slice(0, 3).flatMap(day => Array.isArray(day.hours) ? day.hours : []);
  const now = current.datetimeEpoch;
  const future = all.filter(h => hasNumber(h.datetimeEpoch) && (!hasNumber(now) || h.datetimeEpoch > now + 60));
  return [{ ...current, isCurrent: true }, ...future.slice(0, 11)];
}
function renderHours() {
  const items = hourlyItems();
  const timeZone = safeTimezone(app.data.timezone);
  if (!items.length) { UI.hourly.innerHTML = '<div class="loading-text">No hay datos horarios disponibles.</div>'; return; }
  UI.hourly.innerHTML = items.map(h => {
    const time = h.isCurrent ? 'Ahora' : dateFromEpoch(h.datetimeEpoch, timeZone, { hour: '2-digit', minute: '2-digit', hour12: false });
    return `<div class="hour-item"><span class="hour-time">${escapeHtml(time)}</span>${weatherIcon(h.icon)}<strong class="hour-temp">${escapeHtml(temperature(h.temp))}</strong><span class="hour-rain">${featureIcon('rain')} ${escapeHtml(displayNumber(h.precipprob, '%'))}</span></div>`;
  }).join('');
}
function renderWeek() {
  const days = app.data.days.slice(0, 7);
  if (!days.length) { UI.weekly.innerHTML = '<div class="loading-text">No hay datos diarios disponibles.</div>'; return; }
  const values = days.flatMap(d => [d.tempmin, d.tempmax]).filter(hasNumber);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const span = max - min || 1;
  UI.weekly.innerHTML = days.map((day, index) => {
    const left = clamp(((hasNumber(day.tempmin) ? day.tempmin : min) - min) / span * 100, 0, 100);
    const right = clamp(((hasNumber(day.tempmax) ? day.tempmax : max) - min) / span * 100, 0, 100);
    const label = dateDayName(day.datetime, index);
    return `<button type="button" class="day-row ${index === app.selectedDay ? 'selected' : ''}" data-day="${index}" aria-expanded="${index === app.selectedDay}" aria-label="Ver detalles de ${escapeHtml(label)}"><span class="day-name">${escapeHtml(label)}</span>${weatherIcon(day.icon)}<span class="day-condition" title="${escapeHtml(day.conditions || '')}">${escapeHtml(day.conditions || '—')}</span><span class="temp-range-bar"><span style="left:${left}%;width:${Math.max(4,right-left)}%"></span></span><span class="day-temps">${escapeHtml(temperature(day.tempmax))}<span class="low">${escapeHtml(temperature(day.tempmin))}</span></span></button>`;
  }).join('');
  if (app.selectedDay !== null && days[app.selectedDay]) {
    const day = days[app.selectedDay];
    UI.selectedDay.hidden = false;
    UI.selectedDay.innerHTML = `<strong>${escapeHtml(titleCase(fullDayName(day.datetime)))}</strong><div>${escapeHtml(day.description || day.conditions || 'Sin descripción disponible.')}</div><div class="day-pills"><span>Lluvia: ${escapeHtml(displayNumber(day.precipprob, '%'))}</span><span>Humedad: ${escapeHtml(displayNumber(day.humidity, '%'))}</span><span>Viento: ${escapeHtml(windSpeed(day.windspeed))}</span></div>`;
  } else { UI.selectedDay.hidden = true; UI.selectedDay.innerHTML = ''; }
}
function uvDescription(v) {
  if (!hasNumber(v)) return 'Sin datos disponibles';
  if (v < 3) return 'Índice bajo';
  if (v < 6) return 'Índice moderado';
  if (v < 8) return 'Índice alto';
  if (v < 11) return 'Índice muy alto';
  return 'Índice extremo';
}
function renderMetrics() {
  const c = app.data.currentConditions;
  const metrics = [
    { label: 'HUMEDAD', icon: 'humidity', value: displayNumber(c.humidity), unit: '%', foot: 'Humedad relativa' },
    { label: 'ÍNDICE UV', icon: 'uv', value: displayNumber(c.uvindex), unit: '', foot: uvDescription(c.uvindex) },
    { label: 'VISIBILIDAD', icon: 'visibility', value: hasNumber(c.visibility) ? String(Math.round(c.visibility * 10) / 10) : '—', unit: 'km', foot: 'Distancia visible' },
    { label: 'PRESIÓN', icon: 'pressure', value: displayNumber(c.pressure), unit: 'hPa', foot: 'Presión atmosférica' },
    { label: 'NUBOSIDAD', icon: 'cloud', value: displayNumber(c.cloudcover), unit: '%', foot: 'Cobertura de nubes' },
    { label: 'RÁFAGAS', icon: 'wind', value: hasNumber(c.windgust) ? displayNumber(app.unit === 'F' ? c.windgust / 1.609344 : c.windgust) : '—', unit: app.unit === 'F' ? 'mph' : 'km/h', foot: 'Velocidad máxima del viento' }
  ];
  UI.metrics.innerHTML = metrics.map(m => `<article class="metric-card"><div class="metric-top"><span class="metric-label">${escapeHtml(m.label)}</span><span class="metric-icon">${featureIcon(m.icon)}</span></div><div><div class="metric-value">${escapeHtml(m.value)} <span class="metric-unit">${escapeHtml(m.unit)}</span></div><div class="metric-foot">${escapeHtml(m.foot)}</div></div></article>`).join('');
}

UI.form.addEventListener('submit', event => {
  event.preventDefault();
  const query = UI.input.value.trim();
  if (!query) { UI.input.focus(); return; }
  getWeather(query);
});
UI.unitSwitch.addEventListener('click', event => {
  const button = event.target.closest('[data-unit]');
  if (!button) return;
  app.unit = button.dataset.unit === 'F' ? 'F' : 'C';
  writeStorage('clima-unit', app.unit);
  if (app.data) renderAll();
  else for (const btn of UI.unitSwitch.querySelectorAll('[data-unit]')) {
    const active = btn.dataset.unit === app.unit;
    btn.classList.toggle('active', active); btn.setAttribute('aria-pressed', String(active));
  }
});
UI.weekly.addEventListener('click', event => {
  const row = event.target.closest('[data-day]');
  if (!row || !app.data) return;
  const index = Number(row.dataset.day);
  app.selectedDay = app.selectedDay === index ? null : index;
  renderWeek();
});
UI.refresh.addEventListener('click', () => { if (!app.loading) getWeather(app.query, { geo: app.locationLabel === 'Tu ubicación' }); });
UI.theme.addEventListener('click', () => {
  app.theme = app.theme === 'light' ? 'dark' : 'light';
  writeStorage('clima-theme', app.theme);
  applyTheme();
});
function applyTheme() {
  document.body.dataset.theme = app.theme;
  UI.theme.setAttribute('aria-label', app.theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro');
  UI.theme.innerHTML = app.theme === 'dark'
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 13.1A8.5 8.5 0 0 1 10.9 3.5 8.5 8.5 0 1 0 20.5 13.1Z"/></svg>';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', app.theme === 'dark' ? '#101727' : '#f5f7fb');
}
UI.geo.addEventListener('click', () => {
  if (!navigator.geolocation) { setStatus('Tu navegador no ofrece geolocalización. Podés buscar una ciudad manualmente.'); return; }
  if (!window.isSecureContext) { setStatus('Para usar tu ubicación, abrí la app desde localhost o HTTPS.'); return; }
  setStatus();
  UI.geo.disabled = true;
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      UI.geo.disabled = false;
      const place = `${coords.latitude.toFixed(4)},${coords.longitude.toFixed(4)}`;
      UI.input.value = '';
      getWeather(place, { geo: true });
    },
    error => {
      UI.geo.disabled = false;
      const messages = { 1: 'No se otorgó permiso para acceder a la ubicación.', 2: 'No pudimos determinar tu ubicación actual.', 3: 'La búsqueda de ubicación tardó demasiado.' };
      setStatus(messages[error.code] || 'No pudimos acceder a tu ubicación.');
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 5 * 60 * 1000 }
  );
});

applyTheme();
renderRecent();
UI.input.value = (app.query === DEFAULT_CITY ? '' : app.query);
getWeather(app.query);
