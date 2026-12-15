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

const state = {
  mode: 'glossary',
  domain: 'all',
  progress: store.get('progress', {}),   // { idTerme: 'known' | 'review' }
  queue: [],
  index: 0
};

const domainById = Object.fromEntries(DOMAINS.map(d => [d.id, d]));
const inDomain = () => TERMS.filter(t => state.domain === 'all' || t.domain === state.domain);
const normalize = s => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/’/g, "'").toLowerCase();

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
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function renderGlossary() {
  const words = normalize($('search').value).split(/\s+/).filter(Boolean);
  const results = inDomain().filter(t => {
    const haystack = normalize(`${t.en} ${t.fr} ${t.use}`);
    return words.every(w => haystack.includes(w));
  });
  $('list').replaceChildren(...results.map(t => {
    const li = document.createElement('li');
    li.append(
      element('span', 'tag', domainById[t.domain].short),
      element('h2', '', t.en),
      element('p', 'fr', t.fr),
      element('p', '', t.use)
    );
    li.querySelector('h2').lang = 'en';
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

/* Série : les cartes non maîtrisées du domaine (ou seulement « À revoir »). */
function buildQueue() {
  const onlyReview = $('only-review').checked;
  state.queue = shuffle(inDomain().filter(t =>
    onlyReview ? state.progress[t.id] === 'review' : state.progress[t.id] !== 'known'
  ));
  state.index = 0;
  renderCard();
}

function renderStats() {
  const terms = inDomain();
  const known = terms.filter(t => state.progress[t.id] === 'known').length;
  const review = terms.filter(t => state.progress[t.id] === 'review').length;
  $('progress-fill').style.width = `${terms.length ? (known / terms.length) * 100 : 0}%`;
  const position = state.index < state.queue.length ? ` · carte ${state.index + 1}/${state.queue.length}` : '';
  $('stats').textContent = `${known}/${terms.length} maîtrisés · ${review} à revoir${position}`;
}

function renderCard() {
  const term = state.queue[state.index];
  const card = $('card');
  /* Retour face avant sans animation, pour ne pas dévoiler la réponse suivante. */
  card.classList.add('no-anim');
  card.classList.remove('flipped');
  card.hidden = $('answers').hidden = !term;
  $('done').hidden = !!term;
  renderStats();

  if (!term) {
    const remaining = inDomain().filter(t => state.progress[t.id] !== 'known').length;
    $('done-text').textContent = $('only-review').checked
      ? 'Aucune autre carte « À revoir » dans cette série.'
      : remaining ? `Série terminée. Encore ${remaining} carte(s) à maîtriser.` : 'Bravo, tout est maîtrisé dans ce domaine !';
    $('restart').hidden = !$('only-review').checked && !remaining;
    return;
  }

  const reverse = $('reverse').checked;
  const label = domainById[term.domain].short;
  $('front-tag').textContent = `${label} · ${reverse ? 'Français' : 'English'}`;
  $('back-tag').textContent = `${label} · ${reverse ? 'English' : 'Français'}`;
  $('front-text').textContent = reverse ? term.fr : term.en;
  $('back-text').textContent = reverse ? term.en : term.fr;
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

function grade(value) {
  const term = state.queue[state.index];
  if (!term) return;
  state.progress[term.id] = value;
  store.set('progress', state.progress);
  state.index++;
  renderCard();
}

$('card').onclick = () => setFace(!$('card').classList.contains('flipped'));
$('know').onclick = () => grade('known');
$('review').onclick = () => grade('review');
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
  if (e.key === 'ArrowRight') grade('known');
  if (e.key === 'ArrowLeft') grade('review');
});

/* ---------- Modes et filtres ---------- */
function refresh() {
  if (state.mode === 'cards') buildQueue(); else renderGlossary();
}

function setMode(mode) {
  state.mode = mode;
  $('glossary').hidden = mode !== 'glossary';
  $('cards').hidden = mode !== 'cards';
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
