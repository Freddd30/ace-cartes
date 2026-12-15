'use strict';

const $ = id => document.getElementById(id);

/* localStorage peut être indisponible (navigation privée) : on ne plante jamais. */
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('ace:' + key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('ace:' + key, JSON.stringify(value)); } catch { /* ignoré */ }
  }
};

/* Répétition espacée (boîtes de Leitner) : plus la boîte est haute, plus la carte revient tard. */
const DAY = 86400000;
const INTERVALS = [0, 1, 3, 7, 14];   // jours avant le prochain passage, par boîte
const MASTERED_BOX = 3;

/* Ancien format (v1) : 'known' / 'review'. */
function migrate(saved) {
  const out = {};
  for (const [id, v] of Object.entries(saved)) {
    out[id] = typeof v === 'string'
      ? (v === 'known' ? { box: 2, due: Date.now() + 3 * DAY } : { box: 0, due: 0 })
      : v;
  }
  return out;
}

const state = {
  mode: 'glossary',
  domain: 'all',
  progress: migrate(store.get('progress', {})),
  queue: [],
  index: 0,
  requeued: new Set()
};

const domainById = Object.fromEntries(DOMAINS.map(d => [d.id, d]));
const inDomain = () => TERMS.filter(t => state.domain === 'all' || t.domain === state.domain);
const normalize = s => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/’/g, "'").toLowerCase();
const isDue = t => { const p = state.progress[t.id]; return !p || p.due <= Date.now(); };
const isMastered = t => (state.progress[t.id]?.box ?? -1) >= MASTERED_BOX;
const isReview = t => state.progress[t.id]?.box === 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* ---------- Mot à mot et prononciation ---------- */
function partsOf(en) {
  const raw = PARTS[en];
  if (!raw) return [];
  return raw.split('|').map(piece => {
    const i = piece.indexOf('=');
    return [piece.slice(0, i), piece.slice(i + 1)];
  });
}

function chips(pairs) {
  const wrap = element('span', 'parts');
  for (const [word, meaning] of pairs) {
    const chip = element('span', 'wp');
    const b = element('b', '', word);
    b.lang = 'en';
    chip.append(b, element('i', '', meaning));
    wrap.append(chip);
  }
  return wrap;
}

const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
function speak(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 0.85;
  speechSynthesis.speak(utterance);
}

function speakButton(text) {
  const button = element('button', 'speak', '🔊');
  button.type = 'button';
  button.setAttribute('aria-label', 'Écouter : ' + text);
  button.onclick = () => speak(text);
  return button;
}

/* ---------- Thème ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0f1420' : '#f4f6fb';
}
applyTheme(store.get('theme', matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
$('theme').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  store.set('theme', next);
};

/* ---------- Glossaire ---------- */
function renderGlossary() {
  const words = normalize($('search').value).split(/\s+/).filter(Boolean);
  const results = inDomain().filter(t => {
    const meanings = partsOf(t.en).map(p => p.join(' ')).join(' ');
    const haystack = normalize(`${t.en} ${t.fr} ${t.use} ${meanings}`);
    return words.every(w => haystack.includes(w));
  });
  $('list').replaceChildren(...results.map(t => {
    const li = document.createElement('li');
    const title = element('h2', '', t.en);
    title.lang = 'en';
    const row = element('div', 'term-row');
    row.append(title);
    if (canSpeak) row.append(speakButton(t.en));
    li.append(
      element('span', 'tag', domainById[t.domain].short),
      row,
      element('p', 'fr', t.fr),
      chips(partsOf(t.en)),
      element('p', '', t.use)
    );
    return li;
  }));
  $('count').textContent = results.length
    ? `${results.length} terme${results.length > 1 ? 's' : ''}`
    : 'Aucun terme trouvé. Essayez un autre mot ou un autre domaine.';
}
$('search').oninput = renderGlossary;

/* ---------- Cartes mémoire ---------- */
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/* Série du jour : cartes « à revoir » d'abord, puis nouvelles, puis cartes arrivées à échéance. */
function buildQueue() {
  const onlyReview = $('only-review').checked;
  const rank = t => { const p = state.progress[t.id]; return p ? p.box : 0.5; };
  state.queue = shuffle(inDomain().filter(t => onlyReview ? isReview(t) : isDue(t)))
    .sort((a, b) => rank(a) - rank(b));
  state.index = 0;
  state.requeued = new Set();
  renderCard();
}

function renderStats() {
  const terms = inDomain();
  const mastered = terms.filter(isMastered).length;
  const review = terms.filter(isReview).length;
  $('progress-fill').style.width = `${terms.length ? (mastered / terms.length) * 100 : 0}%`;
  const position = state.index < state.queue.length ? ` · carte ${state.index + 1}/${state.queue.length}` : '';
  $('stats').textContent = `${mastered}/${terms.length} maîtrisés · ${review} à revoir${position}`;
}

function renderCard() {
  const term = state.queue[state.index];
  const card = $('card');
  /* Retour face avant sans animation, pour ne pas dévoiler la réponse suivante. */
  card.classList.add('no-anim');
  card.classList.remove('flipped');
  card.hidden = $('answers').hidden = !term;
  $('speak-card').hidden = !term || !canSpeak;
  $('done').hidden = !!term;
  renderStats();

  if (!term) {
    const upcoming = inDomain().filter(t => !isDue(t)).length;
    $('done-text').textContent = $('only-review').checked
      ? 'Aucune carte « À revoir » pour le moment.'
      : upcoming
        ? `Série terminée. ${upcoming} carte(s) reviendront les prochains jours, au bon moment pour la mémoire.`
        : 'Tout est terminé pour ce domaine.';
    return;
  }

  const reverse = $('reverse').checked;
  const label = domainById[term.domain].short;
  const parts = chips(partsOf(term.en));
  $('front-tag').textContent = `${label} · ${reverse ? 'Français' : 'English'}`;
  $('back-tag').textContent = `${label} · ${reverse ? 'English' : 'Français'}`;
  $('front-text').textContent = reverse ? term.fr : term.en;
  $('front-text').lang = reverse ? 'fr' : 'en';
  $('front-parts').replaceChildren();
  $('back-text').textContent = reverse ? term.en : term.fr;
  $('back-text').lang = reverse ? 'en' : 'fr';
  $('back-parts').replaceChildren(parts);
  $('back-use').textContent = term.use;
  setFace(false);
  void card.offsetWidth;
  card.classList.remove('no-anim');
}

/* Les lecteurs d'écran ne doivent lire que la face visible. */
function setFace(flipped) {
  $('card').classList.toggle('flipped', flipped);
  document.querySelector('.front').setAttribute('aria-hidden', flipped);
  document.querySelector('.back').setAttribute('aria-hidden', !flipped);
}

function grade(known) {
  const term = state.queue[state.index];
  if (!term) return;
  const previous = state.progress[term.id];
  const box = known ? (previous ? Math.min(previous.box + 1, INTERVALS.length - 1) : 2) : 0;
  state.progress[term.id] = { box, due: Date.now() + INTERVALS[box] * DAY };
  store.set('progress', state.progress);
  /* Une carte ratée revient quelques cartes plus loin, une seule fois par série. */
  if (!known && !state.requeued.has(term.id)) {
    state.requeued.add(term.id);
    state.queue.splice(Math.min(state.index + 5, state.queue.length), 0, term);
  }
  state.index++;
  renderCard();
}

$('card').onclick = () => setFace(!$('card').classList.contains('flipped'));
$('know').onclick = () => grade(true);
$('review').onclick = () => grade(false);
$('speak-card').onclick = () => { const t = state.queue[state.index]; if (t) speak(t.en); };
$('restart').onclick = buildQueue;
$('shuffle').onclick = buildQueue;
$('reverse').onchange = renderCard;
$('only-review').onchange = buildQueue;
$('reset').onclick = () => {
  const scope = state.domain === 'all' ? 'tous les domaines' : domainById[state.domain].label;
  if (!confirm(`Effacer la progression pour ${scope} ?`)) return;
  inDomain().forEach(t => delete state.progress[t.id]);
  store.set('progress', state.progress);
  buildQueue();
};

document.addEventListener('keydown', e => {
  if (state.mode !== 'cards' || e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowRight') grade(true);
  if (e.key === 'ArrowLeft') grade(false);
});

/* ---------- Lire l'examen ---------- */
function renderExam() {
  const q = normalize($('exam-search').value).trim();
  const sentences = SENTENCES.filter(s => {
    const text = s.chunks.map(c => c.join(' ')).join(' ') + ' ' + s.fr;
    return !q || normalize(text).includes(q);
  });
  const words = EXAM_WORDS.filter(w => !q || normalize(w.join(' ')).includes(q));

  $('sentences').replaceChildren(...sentences.map(s => {
    const li = document.createElement('li');
    const english = s.chunks.map(c => c[0]).join(' ');
    const row = element('div', 'term-row');
    row.append(chips(s.chunks));
    if (canSpeak) row.append(speakButton(english));
    li.append(row, element('p', 'natural', s.fr));
    return li;
  }));
  if (!sentences.length) $('sentences').replaceChildren(element('li', 'muted', 'Aucune phrase trouvée.'));

  $('exam-words').replaceChildren(...words.map(([en, fr, note]) => {
    const li = document.createElement('li');
    const line = element('div');
    const b = element('span', 'en', en);
    b.lang = 'en';
    line.append(b, element('span', 'fr-word', fr));
    li.append(line);
    if (note) li.append(element('p', 'muted note', note));
    return li;
  }));
  if (!words.length) $('exam-words').replaceChildren(element('li', 'muted', 'Aucun mot trouvé.'));
}
$('exam-search').oninput = renderExam;

/* ---------- Modes et filtres ---------- */
function refresh() {
  if (state.mode === 'cards') buildQueue();
  else if (state.mode === 'exam') renderExam();
  else renderGlossary();
}

function setMode(mode) {
  state.mode = mode;
  $('glossary').hidden = mode !== 'glossary';
  $('cards').hidden = mode !== 'cards';
  $('exam').hidden = mode !== 'exam';
  $('filters').hidden = mode === 'exam';
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  refresh();
  scrollTo(0, 0);
}
document.querySelectorAll('.tabs button').forEach(b => { b.onclick = () => setMode(b.dataset.mode); });

[{ id: 'all', label: 'Tous' }, ...DOMAINS].forEach(d => {
  const button = element('button', '', d.label);
  button.setAttribute('aria-pressed', d.id === state.domain);
  button.onclick = () => {
    state.domain = d.id;
    [...$('filters').children].forEach(b => b.setAttribute('aria-pressed', b === button));
    refresh();
    scrollTo(0, 0);
  };
  $('filters').append(button);
});

/* ---------- Installation ---------- */
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installPrompt = null;

addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  $('install').hidden = false;
});
$('install').onclick = async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  $('install').hidden = true;
};
addEventListener('appinstalled', () => { $('install').hidden = true; });
$('ios-hint').hidden = !isIOS || standalone || store.get('iosHintClosed', false);
$('ios-close').onclick = () => { $('ios-hint').hidden = true; store.set('iosHintClosed', true); };

/* ---------- Hors ligne et mises à jour ---------- */
if ('serviceWorker' in navigator) {
  let updating = false;
  const offerUpdate = worker => {
    $('update').hidden = false;
    $('reload').onclick = () => { updating = true; worker.postMessage('SKIP_WAITING'); };
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) location.reload(); });
  navigator.serviceWorker.register('service-worker.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
      });
    });
  }).catch(err => console.warn('Service worker non enregistré :', err));
}

renderGlossary();
