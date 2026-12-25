// Module 09: Heat and rain. The laptop asks Open-Meteo (free, no key) for the weather at the Basilica every 30 minutes and shares it with
// the phones through field/. Only the Basilica's public location is sent, nothing about people. Levels: PAGASA's heat index table.
const URL_ = 'https://api.open-meteo.com/v1/forecast?latitude=10.2945&longitude=123.9020&current=temperature_2m,relative_humidity_2m&hourly=precipitation_probability&forecast_hours=4&timezone=Asia%2FManila';
/** The heat index in °C from the temperature (°C) and humidity (%): the US weather service's formula (Rothfusz), the usual one. */
export function heatIndex(c, h) {
  const t = c * 9 / 5 + 32; let f = .5 * (t + 61 + (t - 68) * 1.2 + h * .094); f = (f + t) / 2;
  if (f >= 80) { f = -42.379 + 2.04901523 * t + 10.14333127 * h - .22475541 * t * h - .00683783 * t * t - .05481717 * h * h + .00122874 * t * t * h + .00085282 * t * h * h - .00000199 * t * t * h * h; if (h < 13 && t >= 80 && t <= 112) f -= (13 - h) / 4 * Math.sqrt((17 - Math.abs(t - 95)) / 17); else if (h > 85 && t >= 80 && t <= 87) f += (h - 85) / 10 * (87 - t) / 5; }
  return Math.round((f - 32) * 5 / 9);
}
export const LEVELS = [[52, 'Extreme danger', 'r', 'Heat stroke is very likely. Move people out of the heat now.'], [42, 'Danger', 'r', 'Heat exhaustion is likely, heat stroke is possible. Shorten the time at open posts.'], [33, 'Extreme caution', 'a', 'Cramps and heat exhaustion are possible. Water, shade and breaks.'], [27, 'Caution', '', 'People can get tired. Remind them to drink water.'], [-99, 'Normal', 'g', 'No heat warning.']];
export const levelOf = (hi) => LEVELS.find((l) => hi >= l[0]);
export function start(m) {
  const last = () => m.field.list('heat')[0], fresh = (x) => x && Date.now() - Date.parse(x.at) < 5400000;
  m.part({ title: 'Heat', badge: () => { const x = last(); return m.page === 'dashboard' && fresh(x) && x.hi >= 42 ? 1 : 0; }, draw(box) {
    const x = last(); if (!x) { box.innerHTML = '<h3>Heat and rain</h3><p class="md-mut">No weather yet. The dashboard gets it when there is internet.</p>'; return; }
    const l = levelOf(x.hi);
    box.innerHTML = `<h3>Heat and rain</h3><p><b style="font-size:30px">${x.hi}°C</b> heat index <span class="md-tag ${l[2]}">${l[1]}</span></p><p>${l[3]}</p><p>Chance of rain in the next 3 hours: <b>${x.rain}%</b></p><p class="md-mut">${m.hhmm(x.at)}${fresh(x) ? '' : ' (old)'} · Air ${x.temp}°C, humidity ${x.hum}%. It feels up to 9°C hotter in direct sun. An estimate from Open-Meteo.com; follow PAGASA for official warnings.</p>`;
  } });
  if (m.page !== 'dashboard') return;
  async function look() {
    const x = last(); if (navigator.onLine === false || document.hidden || (x && Date.now() - Date.parse(x.at) < 1740000)) return;
    let r; try { r = await (await fetch(URL_)).json(); } catch (e) { return; }                                // no weather is not a problem
    const c = r.current; if (!c || typeof c.temperature_2m !== 'number' || typeof c.relative_humidity_2m !== 'number') return;
    const hi = heatIndex(c.temperature_2m, c.relative_humidity_2m), was = x ? levelOf(x.hi)[1] : '', l = levelOf(hi);
    m.field.save('heat-' + m.ymd(Date.now()), { kind: 'heat', at: new Date().toISOString(), temp: c.temperature_2m, hum: c.relative_humidity_2m, hi, level: l[1], rain: Math.max(0, ...((r.hourly || {}).precipitation_probability || [0])) });
    if (hi >= 42 && was !== l[1] && typeof note === 'function') note('md9-' + l[1], 'Heat index ' + hi + '°C: ' + l[1] + '. ' + l[3]);
  }
  setTimeout(look, 4000); m.every(300000, look);
}
