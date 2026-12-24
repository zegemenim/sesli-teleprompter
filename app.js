'use strict';
const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

/* ---------- Kayıt ---------- */
const KEY = 'sesli-teleprompter-3';
const settings = {
  ui: (navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en',
  mode: Recognition ? 'voice' : 'auto',
  lang: '', ahead: 6, size: 52, lead: 2, wpm: 130, place: 50, mirror: false, scripts: [], current: 0,
};
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) Object.assign(settings, saved);
    else { // önceki sürümün tek metni
      const old = JSON.parse(localStorage.getItem('sesli-teleprompter'));
      if (old && old.text) {
        settings.scripts = [old.text];
        for (const k of ['lang', 'mirror']) if (old[k] !== undefined) settings[k] = old[k];
        if (old.v === 2) for (const k of ['ahead', 'size', 'lead']) if (old[k] !== undefined) settings[k] = old[k];
      }
    }
  } catch {}
  if (!DIL[settings.ui]) settings.ui = 'en';
  if (!settings.lang) settings.lang = settings.ui === 'tr' ? 'tr-TR' : 'en-US';
  if (!Array.isArray(settings.scripts) || !settings.scripts.length) settings.scripts = [DIL[settings.ui].sample];
  settings.current = Math.max(0, Math.min(settings.scripts.length - 1, settings.current | 0));
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} };
load();

let T = DIL[settings.ui];
const text = () => settings.scripts[settings.current];
const useVoice = () => settings.mode === 'voice';

/* ---------- Hazırlık ekranı ---------- */
function translate() {
  T = DIL[settings.ui];
  document.documentElement.lang = settings.ui;
  document.title = T.title;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = T[e.dataset.t];
  for (const e of document.querySelectorAll('[data-placeholder]')) e.placeholder = T[e.dataset.placeholder];
  for (const e of document.querySelectorAll('[data-label]')) e.setAttribute('aria-label', T[e.dataset.label]);
  $('ui').textContent = DIL[settings.ui === 'tr' ? 'en' : 'tr'].name;
}
const titleOf = (s) => {
  const first = s.replace(/\[[^\]\n]*\]/g, ' ').split('\n').map((l) => l.replace(/^[#\s]+/, '').trim()).find(Boolean);
  return !first ? T.untitled : first.length > 48 ? first.slice(0, 47).trimEnd() + '…' : first;
};
function showScripts() {
  $('scripts').replaceChildren(...settings.scripts.map((s, i) => new Option(titleOf(s), i)));
  $('scripts').value = settings.current;
  $('text').value = text();
}
function updateSetup() {
  for (const k of ['ahead', 'size', 'wpm']) $(k + 'Out').textContent = settings[k];
  $('placeOut').textContent = T.percent(settings.place);
  const n = Takip.parseScript(text(), settings.lang.slice(0, 2)).words.length;
  const sec = Math.round(n / (useVoice() ? 130 : settings.wpm) * 60);
  $('count').textContent = n ? T.count(n, sec < 60 ? T.seconds(sec) : T.minutes(Math.round(sec / 60))) : T.noText;
  $('setup').classList.toggle('auto', !useVoice());
  $('unsupported').hidden = !!Recognition || !useVoice();
  $('start').disabled = !n || (useVoice() && !Recognition);
}
function showSettings() {
  translate();
  showScripts();
  for (const k of ['mode', 'lang', 'ahead', 'size', 'lead', 'wpm', 'place']) $(k).value = settings[k];
  $('mirror').checked = settings.mirror;
  updateSetup();
}
function addScript(s) {
  // Boş metin varken yenisi açılmaz, onun yerine kullanılır.
  if (text().trim()) { settings.scripts.push(s); settings.current = settings.scripts.length - 1; }
  else settings.scripts[settings.current] = s;
  save(); showScripts(); updateSetup(); $('text').focus();
}
async function openFile(file) {
  if (!file) return;
  try {
    const bytes = await file.arrayBuffer();
    if (new Uint8Array(bytes).includes(0)) throw new Error('binary');
    let s;
    try { s = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { s = new TextDecoder('windows-1254').decode(bytes); } // eski Windows Türkçe dosyaları
    addScript(s.replace(/\r\n?/g, '\n'));
  } catch { alert(T.badFile); }
}

$('text').oninput = (e) => {
  settings.scripts[settings.current] = e.target.value;
  $('scripts').options[settings.current].text = titleOf(text());
  updateSetup(); save();
};
$('scripts').onchange = (e) => { settings.current = Number(e.target.value); save(); showScripts(); updateSetup(); };
$('add').onclick = () => addScript('');
$('import').onclick = () => $('file').click();
$('file').onchange = (e) => { openFile(e.target.files[0]); e.target.value = ''; };
$('remove').onclick = () => {
  if (text().trim() && !confirm(T.confirmRemove)) return;
  settings.scripts.splice(settings.current, 1);
  if (!settings.scripts.length) settings.scripts.push('');
  settings.current = Math.min(settings.current, settings.scripts.length - 1);
  save(); showScripts(); updateSetup();
};
const area = document.querySelector('.write');
area.ondragover = (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); area.classList.add('drop'); } };
area.ondragleave = () => area.classList.remove('drop');
area.ondrop = (e) => {
  area.classList.remove('drop');
  if (e.dataTransfer.files.length) { e.preventDefault(); openFile(e.dataTransfer.files[0]); }
};
$('ui').onclick = () => { settings.ui = settings.ui === 'tr' ? 'en' : 'tr'; save(); showSettings(); };
for (const k of ['mode', 'lang']) $(k).onchange = (e) => { settings[k] = e.target.value; updateSetup(); save(); };
for (const k of ['ahead', 'size', 'lead', 'wpm', 'place']) {
  $(k).oninput = (e) => { settings[k] = Number(e.target.value); updateSetup(); save(); };
}
$('mirror').onchange = (e) => { settings.mirror = e.target.checked; save(); };

/* ---------- Okuma durumu ---------- */
let script, follower;
let said = 0;    // söylendiği duyulan ekran kelimesi sayısı
let shown = 0;   // pencerenin başladığı kelime (en çok "lead" kadar önde)
let saidAt = 0;  // son ilerleme anı
let pace = 2.3;  // kelime / saniye
let track = [];  // hız ölçümü için son ilerlemeler
let running = false;
let elapsed = 0;     // konuşulan süre (ms), duraklamalar hariç
let spokenWords = 0; // atlanan yerler sayılmadan söylenen kelime
let flow = 0;        // sabit hızda, sıradaki kelimenin geçen kısmı
const shortLang = () => settings.lang.slice(0, 2);
const wordOf = (token) => (token >= script.tokens.length ? script.words.length : script.owner[token]);
const ended = () => said >= script.words.length;

function clock(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ---------- Çizim: kelimeler yatay bir şeritte, pencere hep ortada ---------- */
const FONT = '"Segoe UI", system-ui, sans-serif';
const ruler = document.createElement('canvas').getContext('2d');
let x = [], width = [], meanLength = 1;
const nodes = new Map();

function measure() {
  ruler.font = `600 ${settings.size}px ${FONT}`;
  const gap = settings.size * 0.32;
  let at = 0;
  x = []; width = [];
  for (const w of script.words) {
    const size = ruler.measureText(w).width;
    x.push(at); width.push(size);
    at += size + gap;
  }
  meanLength = script.words.reduce((n, w) => n + w.length, 0) / script.words.length;
  for (const n of nodes.values()) n.remove();
  nodes.clear();
  $('view').style.setProperty('--place', settings.place + '%');
  $('cue').style.bottom = `calc(${100 - settings.place}% + ${settings.size * 0.6 + 14}px)`;
}

function render(jump) {
  const total = script.words.length;
  const end = ended();
  $('done').hidden = !end;
  $('strip').hidden = end;
  $('pct').textContent = T.percent(Math.round(said / total * 100));
  if (end) {
    $('cue').hidden = true;
    $('summary').textContent = spokenWords && elapsed > 1000
      ? T.summary(clock(elapsed), Math.round(spokenWords / elapsed * 60000)) : '';
    return;
  }

  const first = Math.min(shown, total - 1);
  const room = innerWidth * 0.9;
  let last = first;
  while (last + 1 < total && last + 1 < first + settings.ahead && x[last + 1] + width[last + 1] - x[said] <= room) last++;
  const span = x[last] + width[last] - x[first];
  const scale = Math.min(1, room / span, room / width[said]); // ekrandan uzun tek kelime
  // Pencere ortalanır, ama henüz söylenmemiş kelime sol kenardan taşmaz.
  const center = Math.min(x[first] + span / 2, x[said] + room / 2 / scale);

  const cue = script.cues.find((c) => c.at >= said && c.at <= last);
  $('cue').hidden = !cue;
  if (cue) $('cue').textContent = cue.text;

  const strip = $('strip');
  strip.classList.toggle('jump', !!jump);
  strip.style.transform = `scale(${scale}) translateX(${-center}px)`;

  const from = Math.max(0, said - 4), to = Math.min(total - 1, last + 3);
  for (const [i, n] of nodes) if (i < from || i > to) { n.remove(); nodes.delete(i); }
  for (let i = from; i <= to; i++) {
    let n = nodes.get(i);
    if (!n) {
      n = document.createElement('span');
      n.textContent = script.words[i];
      n.style.left = x[i] + 'px';
      n.style.fontSize = settings.size + 'px';
      strip.append(n);
      nodes.set(i, n);
    }
    n.className = 'w' + (i >= said && i <= last ? ' on' : '') + (i === said - 1 ? ' said' : '');
  }
}

function setSaid(next) {
  const now = performance.now();
  const step = next - said;
  if (!step) return;
  if (step > 0 && step <= 10) spokenWords += step;
  // Hız, son birkaç saniyeden ölçülür; sonuçlar toplu gelse de şaşmaz.
  if (step < 0 || step > 6 || now - saidAt > 1500) track = [];
  track.push({ at: now, word: next });
  while (now - track[0].at > 4000) track.shift();
  const seconds = (now - track[0].at) / 1000;
  if (seconds > 1) pace = Math.min(5, Math.max(1.5, (next - track[0].word) / seconds));
  said = next;
  saidAt = now;
  shown = step < 0 ? said : Math.max(said, Math.min(shown, said + settings.lead));
  render();
  predict();
}

// Duyulan kelime ekrana geldiğinde konuşmacı zaten ilerlemiştir: pencere, tanıma
// gecikmesi boyunca söylenmiş olması beklenen kelime kadar önden gider.
const LATENCY = 0.5; // saniye
function predict() {
  if (!running || !settings.lead || !saidAt || ended()) return;
  const ahead = Math.min(settings.lead, Math.round(((performance.now() - saidAt) / 1000 + LATENCY) * pace));
  const target = Math.min(script.words.length - 1, said + ahead);
  if (target > shown) { shown = target; render(); }
}

// Sabit hız: uzun kelimeler ekranda biraz daha uzun kalır, ortalama hız değişmez.
function advance(ms) {
  flow += ms * settings.wpm / 60000;
  let moved = false;
  while (!ended()) {
    const cost = 0.5 + 0.5 * script.words[said].length / meanLength;
    if (flow < cost) break;
    flow -= cost;
    said++; spokenWords++;
    moved = true;
  }
  if (!moved) return;
  shown = said;
  render();
  if (ended()) setRunning(false);
}

let lastTick = performance.now();
function tick() {
  const now = performance.now();
  const ms = now - lastTick;
  lastTick = now;
  if (!running || ended()) return;
  // Sesle takipte süre ilk kelimeyle başlar.
  if (!useVoice() || spokenWords) elapsed += ms;
  if (useVoice()) predict(); else advance(ms);
  $('clock').textContent = clock(elapsed);
}
setInterval(tick, 50);

function goTo(word) {
  word = Math.max(0, Math.min(script.words.length, word));
  const token = script.owner.indexOf(word);
  follower.moveTo(token < 0 ? script.tokens.length : token);
  said = shown = word;
  saidAt = 0; flow = 0;
  render();
}
function restart() {
  elapsed = spokenWords = 0;
  $('clock').textContent = clock(0);
  goTo(0);
}
function goToLine(dir) {
  const target = dir > 0 ? script.lines.find((l) => l > said) : script.lines.filter((l) => l < said).pop();
  if (target !== undefined) goTo(target);
}

/* ---------- Konuşma tanıma ---------- */
let rec = null, retry = 0, retryTimer;
function message(s) { $('msg').textContent = s || ''; $('msg').hidden = !s; }

function listen() {
  const r = rec = new Recognition();
  r.lang = settings.lang;
  r.continuous = true;
  r.interimResults = true;
  follower.newSession();
  r.onstart = () => { if (r === rec) showState(true); };
  r.onresult = (e) => {
    if (r !== rec || !running) return;
    retry = 0;
    message('');
    const heard = Array.from(e.results, (q) => q[0].transcript).join(' ');
    $('heard').textContent = '\u200e' + heard.slice(-160);
    setSaid(wordOf(follower.hear(Takip.tokenize(heard, shortLang()))));
  };
  r.onerror = (e) => {
    if (r !== rec || e.error === 'no-speech' || e.error === 'aborted') return;
    message(T.errors[e.error] || T.unknownError + e.error);
    if (e.error === 'network') retry++; else setRunning(false);
  };
  // Tarayıcı oturumu ara ara kapatır; konuşma sürerken hemen yenisi açılır.
  r.onend = () => {
    if (r !== rec) return;
    showState(false);
    if (running) retryTimer = setTimeout(listen, Math.min(3000, retry * 500));
  };
  try { r.start(); } catch (err) { message(T.startFailed + err.message); setRunning(false); }
}

function showState(live) {
  $('state').className = live ? 'live' : '';
  $('state').textContent = !running ? T.stopped : !useVoice() ? T.running : live ? T.listening : T.connecting;
}

let wakeLock = null;
async function keepAwake() {
  try { if (running && !document.hidden) wakeLock = await navigator.wakeLock.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', keepAwake);

function setRunning(on) {
  clearTimeout(retryTimer);
  const old = rec;
  rec = null;
  if (old) old.abort();
  if (on && ended() && !useVoice()) restart();
  running = on;
  saidAt = 0;
  $('pause').textContent = on ? T.pause : T.resume;
  showState(on && !useVoice());
  if (on) { message(''); if (useVoice()) listen(); keepAwake(); }
  else {
    wake();
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  }
}

/* ---------- Ekranlar ve tuşlar ---------- */
function open() {
  script = Takip.parseScript(text(), shortLang());
  if (!script.words.length) return;
  follower = new Takip.Follower(script.tokens);
  pace = 2.3; track = [];
  $('heard').textContent = '';
  $('setup').hidden = true;
  $('stage').hidden = false;
  $('view').classList.toggle('mirror', settings.mirror);
  measure();
  restart();
  setRunning(true);
  wake();
}
function close() {
  setRunning(false);
  message('');
  if (document.fullscreenElement) document.exitFullscreen();
  $('stage').hidden = true;
  $('setup').hidden = false;
  showSettings();
}
function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}
function resize(step) {
  settings.size = Math.max(28, Math.min(180, settings.size + step));
  save(); measure(); render(true);
}

let idleTimer;
function wake() {
  $('stage').classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { if (running) $('stage').classList.add('idle'); }, 2500);
}
$('stage').addEventListener('pointermove', wake);
$('stage').addEventListener('pointerdown', wake);

$('start').onclick = open;
$('exit').onclick = close;
$('full').onclick = toggleFull;
const buttons = {
  pause: () => setRunning(!running), back: () => goTo(said - 1), fwd: () => goTo(said + 1), restart,
};
// Odak düğmede kalırsa Boşluk tuşu iki kez çalışır.
for (const [id, fn] of Object.entries(buttons)) $(id).onclick = (e) => { fn(); e.currentTarget.blur(); wake(); };

const keys = {
  ' ': buttons.pause, ArrowLeft: buttons.back, ArrowRight: buttons.fwd, Home: restart,
  ArrowUp: () => goToLine(-1), ArrowDown: () => goToLine(1),
  PageUp: () => goTo(said - 5), PageDown: () => goTo(said + 5),
  f: toggleFull, F: toggleFull, '+': () => resize(4), '-': () => resize(-4), Escape: close,
};
addEventListener('keydown', (e) => {
  if ($('stage').hidden || e.ctrlKey || e.altKey || e.metaKey || !keys[e.key]) return;
  if (e.key === ' ' && e.target.closest('button')) return;
  e.preventDefault();
  keys[e.key]();
});
addEventListener('resize', () => { if (!$('stage').hidden) render(true); });

showSettings();
