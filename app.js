// BlokkenRekenen: Nederlandstalige reken- en ontdekactiviteiten

const LEVEL_MAX = { 1: 20, 2: 50, 3: 100 };
const savedLevel = Number(localStorage.getItem('nb_global_level'));
const state = {
  mode: 'plusmin', // Rekenspel, bouwspel of een begeleide activiteit
  level: Object.prototype.hasOwnProperty.call(LEVEL_MAX, savedLevel) ? savedLevel : 1,
  tafel: 2,
  soundEnabled: true,
  voiceEnabled: false,
  currentQuestion: null,
  answered: false,
  attempts: 0,
  modelJoined: false,
  modelRemoved: [],
  modelAdded: 0,
  divisionCounts: [],
  buildNumber: 5,
  splitTotal: 5,
  splitLeft: 0,
  splitRight: 0,
  splitVariant: 'tens',
  splitTenCards: [],
  splitTenSelections: [],
  splitTenFound: [],
  splitFeedback: '',
  splitSolved: false,
  splitOperation: null,
  splitProblem: null,
  numberTarget: randInt(1, 10),
  numberDice: [],
  numberPhase: 'look',
  numberOptions: [],
  numberFeedback: '',
  pattern: [],
  patternShown: 0,
  patternFilled: 0,
  routeStart: 0,
  routePosition: 0,
  routeFinish: 0,
  routeSize: 4,
  routeObstacles: [],
  routeSteps: [],
  routeLength: 0,
  routeProgress: 0,
  routeVisited: [],
  routePhase: 'plan',
  exploreFeedback: '',
  exploreSolved: false,
  shopPrice: 0,
  shopItem: null,
  shopMoney: {},
  shopFeedback: '',
  shopSolved: false,
  lastActivitySpeech: '',
};

let splitNextTimer = null;
let routeTimer = null;

// Kleuren voor 1 t/m 10 (en hergebruik/combinaties daarboven)
const BLOCK_COLORS = {
  1: '#ef4444', // Rood
  2: '#f97316', // Oranje
  3: '#eab308', // Geel
  4: '#22c55e', // Groen
  5: '#06b6d4', // Lichtblauw
  6: '#6366f1', // Indigo / Paars
  8: '#ec4899', // Roze / Magenta (Octoblock)
  9: '#94a3b8', // Grijs (3x3 vierkant)
  10: '#ffffff', // Wit met rode rand
};

const RAINBOW_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7'
];
const ACTIVITY_MODES = ['splits', 'getalbeeld', 'patronen', 'schat', 'winkel'];

// DOM-elementen
const soundToggleBtn = document.getElementById('sound-toggle');
const voiceToggleBtn = document.getElementById('voice-toggle');
const voiceStatus = document.getElementById('voice-status');
const modeButtons = document.querySelectorAll('.mode-btn');
const diffButtons = document.querySelectorAll('.diff-btn[data-level]');
const tafelButtons = document.querySelectorAll('.diff-btn[data-tafel]');
const tafelBar = document.getElementById('tafel-bar');
const quizView = document.getElementById('quiz-view');
const buildView = document.getElementById('build-view');
const activityView = document.getElementById('activity-view');
const visualStage = document.getElementById('visual-stage');
const actionStage = document.getElementById('action-stage');
const divisionWorkbench = document.getElementById('division-workbench');
const questionTextEl = document.getElementById('question-text');
const speakBtn = document.getElementById('speak-btn');
const feedbackBanner = document.getElementById('feedback-banner');
const answersGrid = document.getElementById('answers-grid');
const nextQuestionBtn = document.getElementById('next-question');
const buildCharacterEl = document.getElementById('build-character');
const buildNumberEl = document.getElementById('build-number');
const menuEl = document.getElementById('menu');
const menuToggleBtn = document.getElementById('menu-toggle');

// Geluid via Web Audio API (werkt altijd offline)
let audioCtx = null;
function playTone(freq, duration = 0.14, type = 'sine', delay = 0) {
  if (!state.soundEnabled) return;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function playSuccessSound() {
  playTone(523.25, 0.12, 'triangle', 0);
  playTone(659.25, 0.12, 'triangle', 0.1);
  playTone(783.99, 0.22, 'triangle', 0.2);
}

let voiceWaitTimer = null;
let voiceWaitHandler = null;
let speechGeneration = 0;

function clearVoiceWait() {
  clearTimeout(voiceWaitTimer);
  voiceWaitTimer = null;
  if (voiceWaitHandler) {
    window.speechSynthesis.removeEventListener('voiceschanged', voiceWaitHandler);
    voiceWaitHandler = null;
  }
}

function stopSpeech() {
  speechGeneration += 1;
  clearVoiceWait();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  voiceStatus.textContent = '';
}

function speakDutch(text) {
  stopSpeech();
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    voiceStatus.textContent = 'Voorlezen is niet beschikbaar in deze browser.';
    return;
  }

  const generation = speechGeneration;
  const speakWithDutchVoice = () => {
    if (generation !== speechGeneration) return false;
    const voices = window.speechSynthesis.getVoices();
    const language = (voice) => voice.lang.toLowerCase().replace(/_/g, '-');
    const voice = voices.find((item) => language(item) === 'nl-nl')
      || voices.find((item) => /^nl(?:-|$)/.test(language(item)));
    if (!voice) return false;

    clearVoiceWait();
    voiceStatus.textContent = '';
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice = voice;
    utter.lang = voice.lang.replace(/_/g, '-');
    utter.rate = 0.95;
    utter.onerror = (event) => {
      if (generation === speechGeneration && event.error !== 'canceled' && event.error !== 'interrupted') {
        voiceStatus.textContent = 'Voorlezen is niet gelukt. Controleer de Nederlandse stem en probeer opnieuw.';
      }
    };
    window.speechSynthesis.speak(utter);
    return true;
  };

  if (speakWithDutchVoice()) return;
  voiceStatus.textContent = 'De Nederlandse stem wordt gezocht...';
  voiceWaitHandler = () => speakWithDutchVoice();
  window.speechSynthesis.addEventListener('voiceschanged', voiceWaitHandler);
  voiceWaitTimer = setTimeout(() => {
    clearVoiceWait();
    voiceStatus.textContent = 'Geen Nederlandse stem gevonden. Installeer een Nederlandse stem op je apparaat en probeer opnieuw.';
  }, 2000);
  speakWithDutchVoice();
}

function launchConfetti() {
  const container = document.getElementById('confetti-container');
  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#a855f7'];
  for (let i = 0; i < 28; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = Math.random() * 0.35 + 's';
    container.appendChild(piece);
    setTimeout(() => piece.remove(), 2000);
  }
}

// Bepaal het aantal kolommen zodat grote getallen mooi als rechthoek/toren tekenen
function getColumnsForNumber(n) {
  if (n <= 3) return 1;
  if (n === 4) return 2;
  if (n === 9) return 3;
  if (n === 16) return 4;
  if (n === 25) return 5;
  if (n <= 10) return 2;
  if (n <= 20) return 4;
  if (n > 50) return 10;
  return 5;
}

function getBlockStyle(n, index) {
  if (n === 7) {
    return { background: RAINBOW_COLORS[index % RAINBOW_COLORS.length] };
  }
  if (n === 9) {
    const shades = ['#cbd5e1', '#94a3b8', '#64748b'];
    return { background: shades[index % 3] };
  }
  if (n === 10) {
    return { background: '#ffffff', borderColor: '#ef4444' };
  }
  if (n > 10) {
    // Tientallen in wit/rood (zoals 10) en eenheden in de kleur van het restgetal
    const tens = Math.floor(n / 10) * 10;
    if (index < tens) {
      return { background: '#ffffff', borderColor: '#ef4444' };
    }
    const unit = n % 10;
    return { background: BLOCK_COLORS[unit] || '#3b82f6' };
  }
  return { background: BLOCK_COLORS[n] || '#3b82f6' };
}

// Bouw een blokkenfiguur als DOM-element
function createBlockFigure(n, compact) {
  const wrapper = document.createElement('div');
  wrapper.className = 'nb-character';

  const isSquare = [4, 9, 16, 25, 36, 49].includes(n);
  const badge = document.createElement('div');
  badge.className = 'nb-numberling';
  badge.innerHTML = isSquare ? `<span class="nb-crown" title="Vierkant getal!">👑</span>${n}` : String(n);
  wrapper.appendChild(badge);

  const bodyWrap = document.createElement('div');
  bodyWrap.className = 'nb-body-wrap';

  const cols = getColumnsForNumber(n);
  const grid = document.createElement('div');
  // Grote getallen (>25) krijgen kleinere blokjes zodat het past
  const sizeClass = n > 25 ? 'small' : compact ? 'compact' : '';
  grid.className = `nb-grid ${sizeClass}`;
  grid.style.gridTemplateColumns = `repeat(${cols}, auto)`;

  // Vul eventuele lege plekken bovenaan zodat het karakter altijd stevig op de grond staat
  const remainder = n % cols;
  const topSpacers = remainder === 0 ? 0 : cols - remainder;
  for (let s = 0; s < topSpacers; s++) {
    const spacer = document.createElement('div');
    spacer.className = 'nb-spacer';
    grid.appendChild(spacer);
  }

  for (let i = 0; i < n; i++) {
    const block = document.createElement('div');
    block.className = 'nb-block';

    const style = getBlockStyle(n, i);
    block.style.backgroundColor = style.background;
    if (style.borderColor) {
      block.style.borderColor = style.borderColor;
    }

    grid.appendChild(block);
  }

  // Gecentreerd gezichtje bovenaan het hele karakter
  if (n > 0) {
    const face = document.createElement('div');
    face.className = 'nb-face';
    // Als er een enkel top-blokje is, schuif gezichtje iets omlaag naar de eerste volle rij als het te smal is
    if (cols > 1 && remainder === 1 && n > 2) {
      face.classList.add('shift');
    }
    face.innerHTML = `
      <div class="nb-eyes">
        <span class="nb-eye"></span>
        ${n > 1 ? '<span class="nb-eye"></span>' : ''}
      </div>
      <div class="nb-mouth"></div>
    `;
    grid.appendChild(face);
  }

  const arms = document.createElement('div');
  arms.className = 'nb-arms';
  arms.innerHTML = '<span class="nb-arm left"></span><span class="nb-arm right"></span>';
  bodyWrap.appendChild(arms);

  bodyWrap.appendChild(grid);

  const feet = document.createElement('div');
  feet.className = 'nb-feet';
  feet.innerHTML = n === 1 ? '<span class="nb-foot"></span>' : '<span class="nb-foot"></span><span class="nb-foot"></span>';
  bodyWrap.appendChild(feet);

  wrapper.appendChild(bodyWrap);
  return wrapper;
}

function createMysteryBlock() {
  const box = document.createElement('div');
  box.className = 'nb-mystery';
  box.textContent = '?';
  return box;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateOptions(answer, minVal, maxVal) {
  if (!Number.isInteger(answer) || !Number.isInteger(minVal) || !Number.isInteger(maxVal) ||
      minVal > maxVal || answer < minVal || answer > maxVal) {
    throw new RangeError('Het juiste antwoord moet binnen het gehele optie-bereik vallen.');
  }
  const candidates = [];
  for (let value = minVal; value <= maxVal; value++) {
    if (value !== answer) candidates.push(value);
  }
  const optionCount = Math.min(4, candidates.length + 1);
  return shuffle([answer, ...shuffle(candidates).slice(0, optionCount - 1)]);
}

const TAFELS_PER_LEVEL = {
  1: [2, 5, 10],
  2: [2, 3, 4, 5, 10],
  3: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
};

function generateQuestion() {
  const lvl = state.level;
  const maxSum = LEVEL_MAX[lvl];

  if (state.mode === 'plusmin') {
    const isPlus = Math.random() < 0.55;
    if (isPlus) {
      const a = randInt(1, Math.max(2, maxSum - 2));
      const b = randInt(1, maxSum - a);
      const ans = a + b;
      return {
        text: `${a} + ${b} = ?`,
        speech: `Hoeveel is ${a} plus ${b}?`,
        answer: ans,
        operation: 'plus',
        addendA: a,
        addendB: b,
        hint: `Kijk eerst naar ${a}. Hoeveel krijg je als je vanaf daar ${b} verder telt?`,
        visuals: [
          { type: 'block', value: a },
          { type: 'op', value: '+' },
          { type: 'block', value: b },
        ],
        maxOption: maxSum,
      };
    } else {
      const a = randInt(3, maxSum);
      const b = randInt(1, a - 1);
      const ans = a - b;
      return {
        text: `${a} - ${b} = ?`,
        speech: `Hoeveel is ${a} min ${b}?`,
        answer: ans,
        operation: 'min',
        startAmount: a,
        removeAmount: b,
        hint: `Begin met ${a} blokjes en haal er ${b} weg. Hoeveel blijven er over?`,
        visuals: [
          { type: 'block', value: a },
          { type: 'op', value: '-' },
          { type: 'block', value: b },
        ],
        maxOption: maxSum,
      };
    }
  }

  if (state.mode === 'aanvullen') {
    const target = randInt(1, maxSum / 10) * 10;
    const a = randInt(1, target - 1);
    const ans = target - a;
    return {
      text: `${a} + ? = ${target}`,
      speech: `${a} plus hoeveel is ${target}?`,
      answer: ans,
      startAmount: a,
      target,
      hint: `Je hebt ${a}. Hoeveel blokjes heb je nog nodig om ${target} te maken?`,
      visuals: [
        { type: 'block', value: a },
        { type: 'op', value: '+' },
        { type: 'mystery' },
        { type: 'op', value: '=' },
        { type: 'block', value: target },
      ],
      maxOption: target,
    };
  }

  if (state.mode === 'delen') {
    const divisors = lvl === 1 ? [2, 5] : lvl === 2 ? [2, 5, 10] : [2, 3, 4, 5, 6, 7, 8, 9, 10];
    const divisor = divisors[randInt(0, divisors.length - 1)];
    const maxQuotient = Math.floor(maxSum / divisor);
    const ans = randInt(1, Math.min(maxQuotient, 10));
    const total = divisor * ans;

    return {
      text: `${total} ÷ ${divisor} = ?`,
      speech: lvl === 1
        ? `Leg ${total} blokjes in ${divisor} bakjes. In elk bakje evenveel. Hoeveel blokjes liggen er in elk bakje?`
        : `Hoeveel is ${total} gedeeld door ${divisor}?`,
      answer: ans,
      total,
      divisor,
      hint: lvl === 1
        ? 'Leg de blokjes in de bakjes. In elk bakje evenveel.'
        : `Denk aan ${divisor} gelijke groepjes. Hoeveel blokjes zitten er in elk groepje?`,
      visuals: [],
      maxOption: maxSum,
    };
  }

  let table;
  if (state.mode === 'tafels') {
    table = state.tafel;
  } else {
    const tables = lvl === 2 ? [2, 5, 10] : TAFELS_PER_LEVEL[lvl];
    table = tables[randInt(0, tables.length - 1)];
  }
  const mult = randInt(1, Math.min(10, Math.floor(maxSum / table)));
  const ans = mult * table;
  return {
    text: `${mult} × ${table} = ?`,
    speech: `Hoeveel is ${mult} keer ${table}?`,
    answer: ans,
    hint: `Teken of tel ${mult} gelijke groepjes van ${table}.`,
    visuals: [{ type: 'equal-groups', groups: mult, each: table }],
    maxOption: maxSum,
  };
}

function createCounterTokens(count, className = '') {
  const tokens = document.createElement('div');
  tokens.className = `counter-tokens ${className}`.trim();
  for (let i = 0; i < count; i++) {
    const token = document.createElement('span');
    token.className = 'counter-token';
    token.setAttribute('aria-hidden', 'true');
    tokens.appendChild(token);
  }
  return tokens;
}

function renderActionModel(q) {
  actionStage.innerHTML = '';
  const hasActionModel = (state.mode === 'aanvullen' && state.level <= 2) ||
    (state.mode === 'plusmin' && state.level === 1);
  actionStage.classList.toggle('hidden', !hasActionModel);
  if (!hasActionModel) return;

  const instruction = document.createElement('p');
  instruction.className = 'action-model-instruction';
  actionStage.appendChild(instruction);

  if (state.mode === 'plusmin' && q.operation === 'plus') {
    instruction.textContent = state.modelJoined
      ? 'De groepjes liggen nu bij elkaar. Tel de blokjes of gebruik je eigen aanpak.'
      : 'Kijk naar de twee groepjes. Schuif ze bij elkaar om te zien wat samen is.';
    const trays = document.createElement('div');
    trays.className = `action-model-trays${state.modelJoined ? ' joined' : ''}`;
    if (state.modelJoined) {
      const combined = document.createElement('div');
      combined.className = 'action-model-tray';
      combined.setAttribute('aria-label', 'De twee samengevoegde groepjes');
      combined.appendChild(createCounterTokens(q.addendA, 'counter-a'));
      combined.appendChild(createCounterTokens(q.addendB, 'counter-b'));
      trays.appendChild(combined);
    } else {
      [q.addendA, q.addendB].forEach((amount, index) => {
        const tray = document.createElement('div');
        tray.className = 'action-model-tray';
        tray.setAttribute('aria-label', `Groepje met ${amount} blokje${amount === 1 ? '' : 's'}`);
        tray.appendChild(createCounterTokens(amount, index === 0 ? 'counter-a' : 'counter-b'));
        trays.appendChild(tray);
      });
    }
    actionStage.appendChild(trays);
    if (!state.modelJoined) {
      const joinButton = document.createElement('button');
      joinButton.className = 'model-action-btn';
      joinButton.type = 'button';
      joinButton.textContent = 'Schuif de groepjes samen';
      joinButton.addEventListener('click', () => {
        state.modelJoined = true;
        renderActionModel(q);
      });
      actionStage.appendChild(joinButton);
    }
    return;
  }

  if (state.mode === 'plusmin' && q.operation === 'min') {
    instruction.textContent = `Tik ${q.removeAmount} blokje${q.removeAmount === 1 ? '' : 's'} aan om ze weg te halen.`;
    const tray = document.createElement('div');
    tray.className = 'action-model-tray removable-counters';
    tray.setAttribute('aria-label', `${q.startAmount} blokje${q.startAmount === 1 ? '' : 's'}; tik er ${q.removeAmount} aan om ze weg te halen`);
    for (let index = 0; index < q.startAmount; index++) {
      const token = document.createElement('button');
      token.type = 'button';
      token.className = `counter-token counter-token-button${state.modelRemoved.includes(index) ? ' removed' : ''}`;
      token.setAttribute('aria-label', state.modelRemoved.includes(index) ? 'Blokje terugleggen' : 'Haal een blokje weg');
      token.setAttribute('aria-pressed', String(state.modelRemoved.includes(index)));
      token.addEventListener('click', () => {
        const removed = state.modelRemoved.includes(index);
        if (!removed && state.modelRemoved.length >= q.removeAmount) return;
        state.modelRemoved = removed
          ? state.modelRemoved.filter((item) => item !== index)
          : [...state.modelRemoved, index];
        renderActionModel(q);
      });
      tray.appendChild(token);
    }
    actionStage.appendChild(tray);
    const status = document.createElement('p');
    status.className = 'action-model-status';
    status.textContent = `Weggehaald: ${state.modelRemoved.length} van ${q.removeAmount}`;
    actionStage.appendChild(status);
    return;
  }

  instruction.textContent = `Je hebt ${q.startAmount}. Vul aan tot ${q.target}.`;
  const trays = document.createElement('div');
  trays.className = 'action-model-trays';
  const startTray = document.createElement('div');
  startTray.className = 'action-model-tray';
  startTray.setAttribute('aria-label', `Startgroep met ${q.startAmount} blokjes`);
  startTray.appendChild(createCounterTokens(q.startAmount, 'counter-a'));
  const addedTray = document.createElement('div');
  addedTray.className = 'action-model-tray';
  addedTray.setAttribute('aria-label', `Erbij gelegde blokjes: ${state.modelAdded}`);
  addedTray.appendChild(createCounterTokens(state.modelAdded, 'counter-b'));
  trays.append(startTray, addedTray);
  actionStage.appendChild(trays);

  const controls = document.createElement('div');
  controls.className = 'model-counter-controls';
  const removeButton = document.createElement('button');
  removeButton.className = 'model-action-btn';
  removeButton.type = 'button';
  removeButton.textContent = '− 1 blokje';
  removeButton.disabled = state.modelAdded === 0;
  removeButton.addEventListener('click', () => {
    state.modelAdded = Math.max(0, state.modelAdded - 1);
    renderActionModel(q);
  });
  const addButton = document.createElement('button');
  addButton.className = 'model-action-btn';
  addButton.type = 'button';
  addButton.textContent = '+ 1 blokje';
  addButton.disabled = state.modelAdded >= q.answer;
  addButton.addEventListener('click', () => {
    state.modelAdded = Math.min(q.answer, state.modelAdded + 1);
    renderActionModel(q);
  });
  controls.append(removeButton, addButton);
  actionStage.appendChild(controls);
  const status = document.createElement('p');
  status.className = 'action-model-status';
  status.textContent = `Erbij gelegd: ${state.modelAdded}.`;
  actionStage.appendChild(status);
}

function renderDivisionWorkbench(q) {
  divisionWorkbench.innerHTML = '';
  const showWorkbench = state.mode === 'delen' && state.level === 1;
  divisionWorkbench.classList.toggle('hidden', !showWorkbench);
  if (!showWorkbench) return;

  const distributed = state.divisionCounts.reduce((sum, count) => sum + count, 0);
  const remaining = q.total - distributed;
  const intro = document.createElement('div');
  intro.className = 'division-intro';
  const heading = document.createElement('p');
  heading.className = 'action-model-instruction';
  heading.textContent = state.answered
    ? `Zo verdeel je ${q.total} blokjes eerlijk over ${q.divisor} bakjes.`
    : `Leg ${q.total} blokjes in ${q.divisor} bakjes.`;
  intro.appendChild(heading);
  const speak = document.createElement('button');
  speak.type = 'button';
  speak.className = 'speak-btn';
  speak.setAttribute('aria-label', 'Lees de verdeelopdracht voor');
  speak.textContent = '🔈';
  speak.addEventListener('click', () => speakDutch(q.speech));
  intro.appendChild(speak);
  divisionWorkbench.appendChild(intro);

  if (!state.answered) {
    const rule = document.createElement('p');
    rule.className = 'division-rule';
    rule.textContent = 'In elk bakje evenveel.';
    divisionWorkbench.appendChild(rule);
  }

  const pool = document.createElement('div');
  pool.className = 'division-pool';
  const poolLabel = document.createElement('p');
  poolLabel.className = 'action-model-status';
  poolLabel.textContent = remaining === 0
    ? 'Alle blokjes zijn verdeeld.'
    : `Nog ${remaining} ${remaining === 1 ? 'blokje' : 'blokjes'}`;
  pool.appendChild(poolLabel);
  const poolTokens = createCounterTokens(remaining);
  poolTokens.setAttribute('role', 'img');
  poolTokens.setAttribute('aria-label', `${remaining} ${remaining === 1 ? 'blokje' : 'blokjes'} nog te verdelen`);
  pool.appendChild(poolTokens);
  divisionWorkbench.appendChild(pool);

  if (!state.answered) {
    const guidance = document.createElement('p');
    guidance.className = 'division-guidance';
    guidance.setAttribute('aria-live', 'polite');
    const allEqual = state.divisionCounts.every((count) => count === state.divisionCounts[0]);
    guidance.textContent = distributed === 0
      ? 'Tik op + om een blokje in een bakje te leggen.'
      : remaining > 0
        ? 'Geef elk bakje evenveel blokjes.'
        : allEqual
          ? 'Overal evenveel! Kies je antwoord hieronder.'
          : 'Nog niet evenveel. Haal een blokje terug en leg het in een ander bakje.';
    divisionWorkbench.appendChild(guidance);
  }

  const groups = document.createElement('div');
  groups.className = 'division-groups';
  for (let index = 0; index < q.divisor; index++) {
    const group = document.createElement('div');
    group.className = 'division-group';
    const label = document.createElement('span');
    label.textContent = `Bakje ${index + 1}`;
    group.appendChild(label);
    const groupTokens = createCounterTokens(state.divisionCounts[index]);
    groupTokens.setAttribute('role', 'img');
    const count = state.divisionCounts[index];
    groupTokens.setAttribute('aria-label', `Bakje ${index + 1}: ${count} ${count === 1 ? 'blokje' : 'blokjes'}`);
    group.appendChild(groupTokens);
    const countLabel = document.createElement('span');
    countLabel.className = 'division-count';
    countLabel.textContent = `${count} ${count === 1 ? 'blokje' : 'blokjes'}`;
    group.appendChild(countLabel);
    const controls = document.createElement('div');
    controls.className = 'division-controls';
    [1, -1].forEach((change) => {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = `model-action-btn ${change > 0 ? 'division-add' : 'division-remove'}`;
      control.innerHTML = change > 0
        ? '<span aria-hidden="true">+</span><span>Erbij</span>'
        : '<span aria-hidden="true">−</span><span>Terug</span>';
      control.setAttribute('aria-label', change < 0
        ? `Haal een blokje uit bakje ${index + 1}`
        : `Doe een blokje in bakje ${index + 1}`);
      control.dataset.group = String(index);
      control.dataset.change = String(change);
      control.disabled = state.answered || (change < 0 ? state.divisionCounts[index] === 0 : remaining === 0);
      control.addEventListener('click', () => {
        state.divisionCounts[index] += change;
        renderDivisionWorkbench(q);
        const sameControl = divisionWorkbench.querySelector(`[data-group="${index}"][data-change="${change}"]`);
        const otherControl = divisionWorkbench.querySelector(`[data-group="${index}"][data-change="${-change}"]`);
        if (sameControl && !sameControl.disabled) sameControl.focus();
        else if (otherControl && !otherControl.disabled) otherControl.focus();
      });
      controls.appendChild(control);
    });
    group.appendChild(controls);
    groups.appendChild(group);
  }
  divisionWorkbench.appendChild(groups);
  const prompt = document.createElement('p');
  prompt.className = 'division-answer-prompt';
  prompt.textContent = state.answered ? 'In elk bakje evenveel.' : 'Hoeveel blokjes liggen er in elk bakje?';
  divisionWorkbench.appendChild(prompt);
}

function renderQuestion() {
  state.answered = false;
  state.attempts = 0;
  state.modelJoined = false;
  state.modelRemoved = [];
  state.modelAdded = 0;
  state.currentQuestion = generateQuestion();
  const q = state.currentQuestion;

  feedbackBanner.className = 'feedback-banner hidden';
  nextQuestionBtn.classList.add('hidden');

  questionTextEl.textContent = q.text;

  // Teken de blokkenfiguren
  visualStage.innerHTML = '';
  const showVisuals = state.mode !== 'delen' &&
    (!['plusmin', 'keer'].includes(state.mode) || state.level === 1);
  visualStage.classList.toggle('hidden', !showVisuals);
  visualStage.classList.toggle('table-mode', state.mode === 'tafels');
  const compact = q.visuals.length > 3 || state.level >= 3;
  (showVisuals ? q.visuals : []).forEach((item) => {
    if (item.type === 'block') {
      visualStage.appendChild(createBlockFigure(item.value, compact));
    } else if (item.type === 'mystery') {
      visualStage.appendChild(createMysteryBlock());
    } else if (item.type === 'equal-groups') {
      const groups = document.createElement('div');
      groups.className = 'equal-groups';
      for (let index = 0; index < item.groups; index++) {
        const group = document.createElement('div');
        group.className = 'equal-group';
        group.setAttribute('aria-label', `Groepje met ${item.each} blokje${item.each === 1 ? '' : 's'}`);
        if (state.mode === 'tafels') {
          group.setAttribute('role', 'img');
          group.appendChild(createBlockFigure(item.each, true));
        } else {
          group.appendChild(createCounterTokens(item.each, 'counter-b'));
        }
        groups.appendChild(group);
      }
      visualStage.appendChild(groups);
    } else if (item.type === 'op') {
      const op = document.createElement('span');
      op.className = 'nb-operator';
      op.textContent = item.value;
      visualStage.appendChild(op);
    }
  });
  renderActionModel(q);
  state.divisionCounts = state.mode === 'delen' ? Array(q.divisor).fill(0) : [];
  renderDivisionWorkbench(q);

  // Antwoordknoppen
  const options = generateOptions(q.answer, 0, q.maxOption);
  answersGrid.innerHTML = '';
  options.forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = 'answer-btn';
    btn.textContent = opt;
    btn.addEventListener('click', () => handleAnswer(opt, btn));
    answersGrid.appendChild(btn);
  });

  if (state.voiceEnabled) {
    speakDutch(q.speech);
  }
}

function handleAnswer(selected, btnEl) {
  if (state.answered) return;
  const q = state.currentQuestion;

  if (selected === q.answer) {
    state.answered = true;
    btnEl.classList.add('correct');
    playSuccessSound();
    launchConfetti();

    if (state.mode === 'delen') {
      state.divisionCounts = Array(q.divisor).fill(q.answer);
      renderDivisionWorkbench(q);
    }
    visualStage.querySelectorAll('.nb-character').forEach((el) => el.classList.add('celebrate'));

    feedbackBanner.textContent = state.mode === 'delen'
      ? `Goed! In elk van de ${q.divisor} bakjes ${q.answer === 1 ? 'ligt 1 blokje' : `liggen ${q.answer} blokjes`}. ${q.total} ÷ ${q.divisor} = ${q.answer}.`
      : state.attempts > 0
        ? `Goed geprobeerd: ${q.answer} is het antwoord. ${q.hint}`
        : 'Helemaal goed! Knap gedaan!';
    feedbackBanner.className = `feedback-banner success${state.attempts > 0 ? ' with-hint' : ''}`;

    if (state.voiceEnabled) {
      speakDutch(`Goed zo! Het antwoord is ${q.answer}.`);
    }

    document.querySelectorAll('.answer-btn').forEach((b) => (b.disabled = true));
    actionStage.querySelectorAll('button').forEach((button) => (button.disabled = true));
    divisionWorkbench.querySelectorAll('.division-controls button').forEach((button) => (button.disabled = true));
    nextQuestionBtn.classList.remove('hidden');
  } else {
    state.attempts += 1;
    btnEl.classList.add('wrong');
    btnEl.disabled = true;
    feedbackBanner.textContent = state.attempts === 1
      ? `Probeer nog eens. ${q.hint}`
      : state.level > 1 && ['plusmin', 'keer', 'delen'].includes(state.mode)
        ? 'Neem rustig de tijd en kijk nog eens naar de som.'
        : 'Neem rustig de tijd en kijk nog eens naar de voorstelling.';
    feedbackBanner.className = 'feedback-banner hint';
  }
}

// Vrij bouwen modus
function renderBuildCharacter() {
  const n = state.buildNumber;
  buildNumberEl.textContent = n;
  buildCharacterEl.innerHTML = '';
  if (n <= 20) {
    buildCharacterEl.appendChild(createBlockFigure(n, false));
  } else {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    const visual = document.createElement('div');
    visual.className = 'build-place-value';
    visual.setAttribute('role', 'img');
    visual.setAttribute('aria-label', `${tens} blokken van 10 en ${ones} losse blokjes`);
    const rod = `<span class="base-ten-rod" aria-hidden="true">${'<span class="base-ten-cube"></span>'.repeat(10)}</span>`;
    visual.innerHTML = `<div class="base-ten-visual">${rod.repeat(tens)}</div>
      <div class="base-unit-visual">${'<span class="base-unit-cube" aria-hidden="true"></span>'.repeat(ones)}</div>`;
    buildCharacterEl.appendChild(visual);
  }
  if (state.voiceEnabled) {
    speakDutch(String(n));
  }
}

const PATTERN_TILES = [
  { symbol: '●', name: 'rood rondje', style: 'circle' },
  { symbol: '■', name: 'blauw vierkant', style: 'square' },
  { symbol: '▲', name: 'groene driehoek', style: 'triangle' },
];
const PATTERN_TEMPLATES = {
  1: [[0, 1]],
  2: [[0, 0, 1], [0, 0, 1, 1], [0, 1, 2]],
  3: [[0, 1, 0, 2], [0, 0, 1, 2, 1], [0, 1, 2, 2, 1]],
};
const ROUTE_DIRECTIONS = {
  up: { arrow: '↑', name: 'omhoog' },
  down: { arrow: '↓', name: 'omlaag' },
  left: { arrow: '←', name: 'links' },
  right: { arrow: '→', name: 'rechts' },
};
const ROUTE_LAYOUTS = {
  1: [{ size: 4, finish: 2, obstacles: [1], length: 4 }],
  2: [
    { size: 4, finish: 3, obstacles: [1], length: 5 },
    { size: 4, finish: 3, obstacles: [2], length: 5 },
    { size: 4, finish: 6, obstacles: [1, 5], length: 5 },
    { size: 4, finish: 7, obstacles: [1, 5], length: 6 },
  ],
  3: [
    { size: 5, finish: 4, obstacles: [1], length: 6 },
    { size: 5, finish: 9, obstacles: [1, 6], length: 7 },
    { size: 5, finish: 14, obstacles: [1, 6, 11], length: 8 },
  ],
};
const SHOP_ITEMS = [
  { name: 'boek', article: 'het', icon: '📘' },
  { name: 'bal', article: 'de', icon: '⚽' },
  { name: 'beer', article: 'de', icon: '🧸' },
  { name: 'boot', article: 'de', icon: '⛵' },
];
const SHOP_VALUES = [1, 2, 5, 10, 20, 50];
function shopValues() {
  return SHOP_VALUES.filter((value) => value <= (state.level === 1 ? 5 : state.level === 2 ? 20 : 50));
}

function startExploreRound() {
  clearTimeout(routeTimer);
  routeTimer = null;
  state.exploreFeedback = '';
  state.exploreSolved = false;
  if (state.mode === 'patronen') {
    const tileOrder = shuffle([0, 1, 2]);
    const templates = PATTERN_TEMPLATES[state.level];
    const template = templates[randInt(0, templates.length - 1)];
    state.pattern = template.map((index) => tileOrder[index]);
    state.patternShown = state.pattern.length * 2;
    state.patternFilled = 0;
  } else {
    const layouts = ROUTE_LAYOUTS[state.level];
    const layout = layouts[randInt(0, layouts.length - 1)];
    state.routeSize = layout.size;
    const flipRows = randInt(0, 1) === 1;
    const flipColumns = randInt(0, 1) === 1;
    const transpose = randInt(0, 1) === 1;
    const transform = (index) => {
      let row = Math.floor(index / state.routeSize);
      let column = index % state.routeSize;
      if (transpose) [row, column] = [column, row];
      return (flipRows ? state.routeSize - 1 - row : row) * state.routeSize +
        (flipColumns ? state.routeSize - 1 - column : column);
    };
    state.routeStart = transform(0);
    state.routeFinish = transform(layout.finish);
    state.routeObstacles = layout.obstacles.map(transform);
    state.routeLength = layout.length;
    resetRoute();
  }
}

function resetRoute() {
  clearTimeout(routeTimer);
  routeTimer = null;
  state.routeSteps = [];
  state.routePosition = state.routeStart;
  state.routeProgress = 0;
  state.routeVisited = [state.routeStart];
  state.routePhase = 'plan';
  state.exploreFeedback = '';
  state.exploreSolved = false;
}

function updateRouteDisplay() {
  const board = activityView.querySelector('.route-board');
  board.setAttribute('aria-label', getRouteBoardLabel());
  const player = board.querySelector('.route-player');
  const column = state.routePosition % state.routeSize;
  const row = Math.floor(state.routePosition / state.routeSize);
  player.style.left = `calc(${column * 100 / state.routeSize}% + ${column * 4 / state.routeSize}px)`;
  player.style.top = `calc(${row * 100 / state.routeSize}% + ${row * 4 / state.routeSize}px)`;
  board.querySelectorAll('.route-cell').forEach((cell, index) => {
    const isPlayer = index === state.routePosition;
    const isTreasure = index === state.routeFinish;
    cell.classList.toggle('visited', state.routeVisited.includes(index));
    cell.classList.toggle('at-goal', isPlayer && isTreasure);
  });
  activityView.querySelectorAll('.route-step').forEach((step, index) => {
    const done = index < state.routeProgress;
    const current = index === state.routeProgress;
    step.classList.toggle('done', done);
    step.classList.toggle('current', current);
    step.setAttribute('aria-label', `Stap ${index + 1}: ${ROUTE_DIRECTIONS[state.routeSteps[index]].name}${done ? ', gedaan' : current ? ', nu' : ''}`);
  });
}

function getRouteBoardLabel() {
  const location = (index) => `rij ${Math.floor(index / state.routeSize) + 1}, vak ${index % state.routeSize + 1}`;
  const obstacles = state.routeObstacles.map(location).join(' en ');
  return `Je staat op ${location(state.routePosition)}. De schat ligt op ${location(state.routeFinish)}. Obstakels op ${obstacles}.`;
}

function renderRouteResult(action) {
  const focused = document.activeElement;
  let focus = action;
  if (focused && focused !== document.body) {
    if (!activityView.contains(focused)) focus = null;
    else if (focused.dataset.action === 'activity-speak') {
      focus = 'activity-speak';
    }
  }
  renderActivity(focus);
}

function advanceRoute() {
  routeTimer = null;
  if (state.mode !== 'schat' || state.routePhase !== 'running') return;
  const direction = state.routeSteps[state.routeProgress];
  const delta = { up: -state.routeSize, down: state.routeSize, left: -1, right: 1 }[direction];
  const next = state.routePosition + delta;
  const crossesRow = (direction === 'left' || direction === 'right') &&
    Math.floor(next / state.routeSize) !== Math.floor(state.routePosition / state.routeSize);
  if (next < 0 || next >= state.routeSize ** 2 || crossesRow) {
    state.routePhase = 'failed';
    state.exploreFeedback = 'Oeps, daar is de rand. Probeer een andere route.';
    renderRouteResult('route-retry');
    return;
  }
  if (state.routeObstacles.includes(next)) {
    state.routePhase = 'failed';
    state.exploreFeedback = 'Oeps, daar staat een obstakel. Probeer eromheen te lopen.';
    renderRouteResult('route-retry');
    return;
  }
  state.routePosition = next;
  state.routeVisited.push(next);
  state.routeProgress += 1;
  updateRouteDisplay();
  routeTimer = setTimeout(() => {
    routeTimer = null;
    if (state.mode !== 'schat' || state.routePhase !== 'running') return;
    if (state.routePosition === state.routeFinish || state.routeProgress === state.routeLength) {
      state.exploreSolved = state.routePosition === state.routeFinish;
      state.routePhase = state.exploreSolved ? 'won' : 'failed';
      state.exploreFeedback = state.exploreSolved
        ? 'Goed gedaan! Je hebt de schat gevonden.'
        : 'Je bent nog niet bij de schat. Probeer een andere route.';
      renderRouteResult(state.exploreSolved ? 'explore-next' : 'route-retry');
    } else {
      advanceRoute();
    }
  }, 750);
}

function startShopRound() {
  const previous = state.shopPrice;
  const prices = Array.from({ length: LEVEL_MAX[state.level] - 2 }, (_, index) => index + 3).filter((price) => price !== previous);
  state.shopPrice = prices[randInt(0, prices.length - 1)];
  state.shopItem = SHOP_ITEMS[randInt(0, SHOP_ITEMS.length - 1)];
  state.shopMoney = Object.fromEntries(SHOP_VALUES.map((value) => [value, 0]));
  state.shopFeedback = '';
  state.shopSolved = false;
}

function shopTotal() {
  return SHOP_VALUES.reduce((total, value) => total + value * state.shopMoney[value], 0);
}

function renderActivity(focusAction) {
  if (state.mode === 'splits') {
    renderSplitActivity();
  } else if (state.mode === 'getalbeeld') {
    renderNumberActivity();
  } else if (state.mode === 'patronen' || state.mode === 'schat') {
    renderExploreActivity();
  } else if (state.mode === 'winkel') {
    renderShopActivity();
  }

  const speech = getActivitySpeech();
  if (state.voiceEnabled && speech && speech !== state.lastActivitySpeech) {
    state.lastActivitySpeech = speech;
    speakDutch(speech);
  }

  if (focusAction) {
    const selector = focusAction.startsWith('[')
      ? focusAction
      : `[data-action="${focusAction}"]`;
    const focusTarget = activityView.querySelector(selector);
    if (focusTarget && !focusTarget.disabled) focusTarget.focus();
  }
}

function getActivitySpeech() {
  if (state.mode === 'splits') {
    if (state.splitVariant === 'tens') {
      return `Maak het getal ${state.splitTotal} met blokken van tien en losse blokjes.`;
    }
    if (state.splitVariant === 'make-ten') {
      return `Zoek drie paren van twee kaartjes. Elk paar maakt samen ${state.splitTotal} blokjes.`;
    }
    if (state.splitVariant === 'missing') {
      const known = state.splitLeft === 1 ? '1 blokje ligt' : `${state.splitLeft} blokjes liggen`;
      return `Er zijn ${state.splitTotal} blokjes samen. ${known} al in het bakje. Hoeveel ontbreken er?`;
    }
    return getPartsInstruction();
  }
  if (state.mode === 'getalbeeld') {
    return state.numberPhase === 'answer'
      ? 'Hoeveel zag je?'
      : state.numberPhase === 'result'
        ? 'Hoe zag je het aantal?'
        : 'Kijk goed naar de dobbelstenen. Hoeveel stippen zie je samen?';
  }
  if (state.mode === 'patronen') return 'Kijk naar de rij. Welke vorm komt hierna? Maak de drie lege vakjes af.';
  if (state.mode === 'schat') return 'Kies pijlen naar de schat. Loop om de gekleurde obstakels heen. Als alle vakjes vol zijn, gaat het poppetje lopen.';
  if (state.mode === 'winkel') {
    return `${state.shopItem.article === 'het' ? 'Het' : 'De'} ${state.shopItem.name} kost ${state.shopPrice} euro. Leg precies genoeg geld neer en druk op betalen.`;
  }
  return '';
}

function startSplitRound(variant = state.splitVariant) {
  clearTimeout(splitNextTimer);
  splitNextTimer = null;
  const previousTarget = state.splitVariant === 'make-ten' ? state.splitTotal : null;
  state.splitVariant = variant;
  state.splitLeft = 0;
  state.splitRight = 0;
  state.splitTenSelections = [];
  state.splitTenFound = [];
  state.splitFeedback = '';
  state.splitSolved = false;

  if (variant === 'tens') {
    state.splitTotal = randInt(10, LEVEL_MAX[state.level]);
  } else if (variant === 'parts') {
    startPartsProblem();
  } else if (variant === 'make-ten') {
    const minTarget = state.level === 1 ? 6 : state.level === 2 ? 11 : 21;
    const targets = Array.from({ length: LEVEL_MAX[state.level] - minTarget + 1 }, (_, index) => index + minTarget).filter((target) => target !== previousTarget);
    state.splitTotal = targets[randInt(0, targets.length - 1)];
    const combinations = [];
    for (let a = 1; a <= Math.floor(state.splitTotal / 2); a++) {
      const b = state.splitTotal - a;
      combinations.push([a, b]);
    }
    state.splitTenCards = shuffle(shuffle(combinations).slice(0, 3).flat());
  } else {
    state.splitTotal = randInt(state.level === 1 ? 7 : state.level === 2 ? 11 : 21, LEVEL_MAX[state.level]);
    state.splitLeft = randInt(1, state.splitTotal - 1);
  }
}

function startPartsProblem() {
  const operations = ['add', 'multiply', 'divide'];
  const operation = operations[randInt(0, operations.length - 1)];
  const maxPart = Math.floor(LEVEL_MAX[state.level] / 2);
  const a = randInt(2, maxPart);
  const b = operation === 'add' ? randInt(2, LEVEL_MAX[state.level] - a) : a;
  const answer = operation === 'add' ? a + b : operation === 'multiply' ? 2 * a : a;
  state.splitOperation = operation;
  state.splitProblem = { a, b, answer, ready: false, options: partsAnswerOptions(answer) };
  state.splitLeft = 0;
  state.splitRight = 0;
  state.splitFeedback = '';
  state.splitSolved = false;
}

function partsAnswerOptions(answer) {
  return generateOptions(answer, Math.max(0, answer - 2), Math.min(LEVEL_MAX[state.level], answer + 2));
}

function getPartsInstruction() {
  const problem = state.splitProblem;
  if (state.splitOperation === 'add') return `In het ene bakje liggen ${problem.a} blokjes en in het andere ${problem.b}. Hoeveel zijn het er samen?`;
  if (state.splitOperation === 'multiply') return `Er zijn 2 bakjes met elk ${problem.a} blokjes. Hoeveel blokjes zijn het samen?`;
  return `Verdeel ${problem.a * 2} blokjes eerlijk over 2 bakjes. Hoeveel liggen er dan in elk bakje?`;
}

function renderSplitActivity() {
  const tokens = (count) => {
    const tens = count > 20 ? Math.floor(count / 10) : 0;
    const units = count - tens * 10;
    const group = `<span class="activity-token-ten" aria-hidden="true">${'<i></i>'.repeat(10)}</span>`;
    return group.repeat(tens) + '<span class="activity-token" aria-hidden="true"></span>'.repeat(units);
  };
  const feedback = state.splitFeedback
    ? `<div class="activity-feedback${state.splitSolved ? ' success' : ''}" aria-live="polite">${state.splitFeedback}</div>`
    : '';
  const variantTabs = `
    <div class="split-variant-tabs" role="group" aria-label="Kies een splitsopdracht">
      <button class="split-variant-btn${state.splitVariant === 'tens' ? ' active' : ''}" data-action="split-variant" data-variant="tens" aria-pressed="${state.splitVariant === 'tens'}">Blokken van 10</button>
      <button class="split-variant-btn${state.splitVariant === 'parts' ? ' active' : ''}" data-action="split-variant" data-variant="parts" aria-pressed="${state.splitVariant === 'parts'}">Rekenen met bakjes</button>
      <button class="split-variant-btn${state.splitVariant === 'make-ten' ? ' active' : ''}" data-action="split-variant" data-variant="make-ten" aria-pressed="${state.splitVariant === 'make-ten'}">Maak een getal</button>
      <button class="split-variant-btn${state.splitVariant === 'missing' ? ' active' : ''}" data-action="split-variant" data-variant="missing" aria-pressed="${state.splitVariant === 'missing'}">Ontbrekend deel</button>
    </div>`;
  let instruction = '';
  let activity = '';
  let controls = '';

  if (state.splitVariant === 'tens') {
    instruction = `Maak ${state.splitTotal} met lange blokken van 10 en losse blokjes. Hoeveel heb je van elk nodig?`;
    const tenCubes = Array.from({ length: 10 }, () => '<span class="base-ten-cube"></span>').join('');
    const rods = Array.from({ length: state.splitLeft }, () => `<span class="base-ten-rod" aria-hidden="true">${tenCubes}</span>`).join('');
    const units = Array.from({ length: state.splitRight }, () => '<span class="base-unit-cube" aria-hidden="true"></span>').join('');
    activity = `
      <div class="split-number-card"><span>Getal</span><strong>${state.splitTotal}</strong></div>
      <div class="split-place-grid">
        <section class="split-place-part" aria-label="${state.splitLeft * 10} blokjes in lange blokken van 10">
          <strong class="split-place-count">${state.splitLeft * 10}</strong>
          <div class="base-ten-visual">${rods || '<span class="pool-empty">Nog geen lange blokken</span>'}</div>
          <span class="split-place-label">Blokken van 10</span>
          <div class="activity-step-controls">
            <button class="activity-step" data-action="split-tens-remove" aria-label="10 minder" ${state.splitLeft === 0 || state.splitSolved ? 'disabled' : ''}>− 10</button>
            <button class="activity-step" data-action="split-tens-add" aria-label="10 erbij" ${state.splitLeft * 10 + state.splitRight + 10 > LEVEL_MAX[state.level] || state.splitSolved ? 'disabled' : ''}>+ 10</button>
          </div>
        </section>
        <section class="split-place-part" aria-label="${state.splitRight} losse blokjes">
          <strong class="split-place-count">${state.splitRight}</strong>
          <div class="base-unit-visual">${units || '<span class="pool-empty">Nog geen losse blokjes</span>'}</div>
          <span class="split-place-label">Losse blokjes</span>
          <div class="activity-step-controls">
            <button class="activity-step" data-action="split-ones-remove" aria-label="Een los blokje minder" ${state.splitRight === 0 || state.splitSolved ? 'disabled' : ''}>− 1</button>
            <button class="activity-step" data-action="split-ones-add" aria-label="Een los blokje erbij" ${state.splitRight >= 9 || state.splitLeft * 10 + state.splitRight >= LEVEL_MAX[state.level] || state.splitSolved ? 'disabled' : ''}>+ 1</button>
          </div>
        </section>
      </div>
      <p class="activity-hint">Elk lang blok heeft 10 kleine vakjes. De losse blokjes tel je één voor één.</p>
      ${state.splitSolved ? `<p class="split-equation">${state.splitTotal} = ${state.splitLeft * 10} + ${state.splitRight}</p>` : ''}`;
    controls = state.splitSolved
      ? '<button class="primary-btn" data-action="split-next">Volgend getal</button>'
      : '<button class="primary-btn" data-action="split-check">Klaar</button>';
  } else if (state.splitVariant === 'parts') {
    const problem = state.splitProblem;
    const operation = state.splitOperation;
    instruction = getPartsInstruction();
    const bin = (label, count) => `<div class="split-bin"><div class="split-bin-label">${label} <strong>${count}</strong></div><div class="split-bin-tokens" aria-label="${count} blokjes">${tokens(count)}</div></div>`;
    let workspace = '';
    let question = '';
    if (operation === 'add' || operation === 'multiply') {
      workspace = `<div class="split-bins">${bin('Bakje 1', problem.a)}${bin('Bakje 2', problem.b)}</div>`;
      question = 'Hoeveel blokjes zijn er samen?';
    } else {
      const remaining = problem.a * 2 - state.splitLeft - state.splitRight;
      workspace = `<p class="split-whole-label">Nog te verdelen: ${remaining}</p>
        <div class="split-pool" aria-label="${remaining} blokjes nog te verdelen">${tokens(remaining) || '<span class="pool-empty">Alle blokjes zijn verdeeld</span>'}</div>
        <div class="split-bins">${[1, 2].map((part) => {
          const value = part === 1 ? state.splitLeft : state.splitRight;
          const side = part === 1 ? 'left' : 'right';
          return `<div class="split-bin"><div class="split-bin-label">Bakje ${part} <strong>${value}</strong></div>
            <div class="split-bin-tokens" aria-label="${value} blokjes">${tokens(value) || '<span class="pool-empty">Leeg</span>'}</div>
            <div class="activity-step-controls">
              ${state.level > 1 ? `<button class="activity-step" data-action="split-${side}-remove-ten" aria-label="Haal tien blokjes uit bakje ${part}" ${value < 10 || state.splitSolved ? 'disabled' : ''}>− 10</button>` : ''}
              <button class="activity-step" data-action="split-${side}-remove" aria-label="Haal een blokje uit bakje ${part}" ${value === 0 || state.splitSolved ? 'disabled' : ''}>− 1</button>
              <button class="activity-step" data-action="split-${side}-add" aria-label="Doe een blokje in bakje ${part}" ${remaining === 0 || state.splitSolved ? 'disabled' : ''}>+ 1</button>
              ${state.level > 1 ? `<button class="activity-step" data-action="split-${side}-add-ten" aria-label="Doe tien blokjes in bakje ${part}" ${remaining < 10 || state.splitSolved ? 'disabled' : ''}>+ 10</button>` : ''}
            </div></div>`;
        }).join('')}</div>`;
      question = problem.ready ? 'Hoeveel blokjes liggen er in elk bakje?' : '';
      if (!problem.ready && !state.splitSolved) controls = '<button class="primary-btn" data-action="parts-check-bins">Controleer de bakjes</button>';
    }
    const equation = operation === 'add' ? `${problem.a} + ${problem.b} = ${problem.answer}`
      : operation === 'multiply' ? `2 × ${problem.a} = ${problem.answer}`
        : `${problem.a * 2} ÷ 2 = ${problem.answer}`;
    activity = `${workspace}
      ${state.splitSolved ? `<p class="split-equation">${equation}</p>` : question ? `<p class="split-whole-label">${question}</p>
        <div class="parts-options" role="group" aria-label="${question}">${problem.options.map((option) => `<button class="answer-btn" data-action="parts-answer" data-answer="${option}">${option}</button>`).join('')}</div>` : ''}
      ${state.splitSolved && operation === 'multiply' ? `<p class="split-equation">${problem.a} + ${problem.a} = ${problem.answer}</p>` : ''}
      <p class="activity-hint">Je kunt ook echte blokjes en bakjes gebruiken. Vertel hoe je het hebt ontdekt.</p>`;
    if (state.splitSolved) controls = '<button class="primary-btn" data-action="split-next">Volgende uitdaging</button>';
  } else if (state.splitVariant === 'make-ten') {
    instruction = getActivitySpeech();
    const selected = new Set(state.splitTenSelections);
    const cards = state.splitTenCards.map((value, index) => {
      const isSelected = selected.has(index);
      const pairIndex = state.splitTenFound.findIndex((pair) => pair.includes(index));
      const isFound = pairIndex !== -1;
      return `<button class="make-ten-card${isSelected ? ' selected' : ''}${isFound ? ` found-pair-${pairIndex + 1}` : ''}" data-action="split-ten-card" data-card="${index}" aria-label="Kaart ${index + 1}: ${value} ${value === 1 ? 'blokje' : 'blokjes'}${isFound ? `, paar ${pairIndex + 1} gevonden` : ''}" aria-pressed="${isSelected || isFound}" ${isFound || state.splitSolved || (!isSelected && selected.size >= 2) ? 'disabled' : ''}>
        <strong aria-hidden="true">${value}</strong><span class="make-ten-card-tokens" aria-hidden="true">${tokens(value)}</span><span class="make-ten-card-state" aria-hidden="true">${isFound ? `✓ Paar ${pairIndex + 1}` : isSelected ? '✓ Gekozen' : 'Kies'}</span>
      </button>`;
    }).join('');
    activity = `<div class="split-number-card make-target">
        <span>Maak samen</span><strong>${state.splitTotal}</strong>
        <div class="make-target-tokens" role="img" aria-label="${state.splitTotal} blokjes">${tokens(state.splitTotal)}</div>
      </div>
      <div class="make-ten-cards" role="group" aria-label="Kies kaartjes met blokjes">${cards}</div>
      <p class="split-whole-label" ${state.splitSolved ? 'tabindex="-1" data-make-summary' : ''}>${state.splitTenFound.length} van de 3 paren gevonden</p>
      ${state.splitTenFound.length ? `<p class="activity-hint">Al gevonden: ${state.splitTenFound.map((pair, index) => `paar ${index + 1}: ${pair.map((card) => state.splitTenCards[card]).join(' + ')} = ${state.splitTotal}`).join('; ')}.</p>` : ''}
      <p class="activity-hint">${state.splitSolved ? 'De volgende puzzel komt zo.' : 'Tik op twee kaartjes. Tik nog eens op een gekozen kaartje om het weg te halen.'}</p>`;
  } else {
    instruction = getActivitySpeech();
    activity = `
      ${state.splitSolved ? '' : `<p class="split-whole-label">${state.splitRight === 0 ? 'Hoeveel ontbreken er?' : 'Klopt dit?'}</p>`}
      <div class="missing-part-equation">
        <div class="missing-part-card"><span>Samen</span><strong>${state.splitTotal}</strong><div class="missing-part-tokens">${tokens(state.splitTotal)}</div></div>
        <span class="missing-part-symbol">=</span>
        <div class="missing-part-card"><span>Bekend</span><strong>${state.splitLeft}</strong><div class="missing-part-tokens">${tokens(state.splitLeft)}</div></div>
        <span class="missing-part-symbol">+</span>
        <div class="missing-part-card"><span>Ontbreekt</span><strong${state.splitRight === 0 ? ' aria-label="Nog onbekend"' : ''}>${state.splitRight === 0 ? '?' : state.splitRight}</strong><div class="missing-part-tokens">${tokens(state.splitRight)}</div></div>
      </div>
      <div class="activity-step-controls">
        ${state.level > 1 ? `<button class="activity-step" data-action="split-missing-remove-ten" aria-label="Tien blokjes minder" ${state.splitRight < 10 || state.splitSolved ? 'disabled' : ''}>− 10</button>` : ''}
        <button class="activity-step" data-action="split-missing-remove" aria-label="Een blokje minder" ${state.splitRight === 0 || state.splitSolved ? 'disabled' : ''}>− 1</button>
        <button class="activity-step" data-action="split-missing-add" aria-label="Een blokje meer" ${state.splitLeft + state.splitRight >= LEVEL_MAX[state.level] || state.splitSolved ? 'disabled' : ''}>+ 1</button>
        ${state.level > 1 ? `<button class="activity-step" data-action="split-missing-add-ten" aria-label="Tien blokjes erbij" ${state.splitLeft + state.splitRight + 10 > LEVEL_MAX[state.level] || state.splitSolved ? 'disabled' : ''}>+ 10</button>` : ''}
      </div>`;
    controls = state.splitSolved
      ? '<button class="primary-btn" data-action="split-next">Volgend voorbeeld</button>'
      : '<button class="primary-btn" data-action="split-check">Klaar</button>';
  }

  activityView.innerHTML = `
    <h2 class="activity-title">Splitsen</h2>
    ${variantTabs}
    <p class="activity-instruction">${instruction} <button class="speak-btn activity-speak" data-action="activity-speak" aria-label="Lees de opdracht voor">🔈</button></p>
    <div class="split-activity-body">${activity}</div>
    ${feedback}
    <div class="activity-actions">${controls}</div>`;
}

function getDieDots(number) {
  const patterns = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const filled = new Set(patterns[number] || []);
  return Array.from({ length: 9 }, (_, index) =>
    `<span class="die-dot${filled.has(index) ? ' filled' : ''}"></span>`
  ).join('');
}

function startNumberRound(avoidPrevious = false) {
  const previous = state.numberTarget;
  const max = { 1: 10, 2: 12, 3: 18 }[state.level];
  state.numberTarget = randInt(1, max);
  if (avoidPrevious && state.numberTarget === previous) state.numberTarget = (previous % max) + 1;
  state.numberDice = [];
  let remaining = state.numberTarget;
  let diceLeft = Math.ceil(remaining / 6);
  while (diceLeft > 1) {
    const value = randInt(Math.max(1, remaining - 6 * (diceLeft - 1)), Math.min(6, remaining - diceLeft + 1));
    state.numberDice.push(value);
    remaining -= value;
    diceLeft -= 1;
  }
  state.numberDice.push(remaining);
  state.numberPhase = 'look';
  state.numberFeedback = '';
}

function renderNumberActivity() {
  const showing = state.numberPhase === 'look' || state.numberPhase === 'result';
  const picture = state.numberDice.map((number) =>
    `<div class="die-face" role="img" aria-label="${number} stip${number === 1 ? '' : 'pen'} op een dobbelsteen">${getDieDots(number)}</div>`
  ).join('');
  let prompt = getActivitySpeech();
  let controls = '<button class="primary-btn" data-action="number-hide">Ik ben klaar</button>';
  let feedback = '';

  if (state.numberPhase === 'answer') {
    prompt = 'Hoeveel zag je?';
    if (state.numberFeedback) {
      feedback = `<div class="activity-feedback">${state.numberFeedback}</div>`;
    }
    controls = `
      <div class="number-options">${state.numberOptions.map((option) =>
        `<button class="answer-btn" data-action="number-answer" data-answer="${option}">${option}</button>`
      ).join('')}</div>
      <button class="secondary-btn" data-action="number-show-again">Laat nog eens zien</button>`;
  } else if (state.numberPhase === 'result') {
    prompt = 'Hoe zag je het aantal?';
    const grouping = state.numberDice.length > 1
      ? `Je zag ${state.numberDice.slice(0, -1).join(', ')} en ${state.numberDice[state.numberDice.length - 1]} stippen.`
      : `Je zag ${state.numberTarget} stip${state.numberTarget === 1 ? '' : 'pen'} op de dobbelsteen.`;
    feedback = `<div class="activity-feedback success">Ja, ${state.numberTarget}! ${grouping}</div>`;
    controls = '<button class="primary-btn" data-action="number-next">Volgend getal</button>';
  }

  activityView.innerHTML = `
    <h2 class="activity-title">Onthouden</h2>
    <p class="activity-hint">Kijk naar de dobbelstenen. Je mag rustig tellen; er is geen tijdslimiet.</p>
    <p class="activity-instruction">${prompt} <button class="speak-btn activity-speak" data-action="activity-speak" aria-label="Lees de opdracht voor">🔈</button></p>
    <div class="number-picture-wrap${state.numberDice.length === 3 ? ' three-dice' : ''}${showing ? '' : ' hidden'}">
      ${picture}
    </div>
    ${feedback}
    <div class="activity-actions">${controls}</div>`;
}

function renderExploreActivity() {
  const isPattern = state.mode === 'patronen';
  let game;
  if (isPattern) {
    const tiles = Array.from({ length: state.patternShown + 3 }, (_, index) => {
      if (index >= state.patternShown + state.patternFilled) {
        return `<span class="pattern-tile empty${index === state.patternShown + state.patternFilled && !state.exploreSolved ? ' current' : ''}" aria-hidden="true">?</span>`;
      }
      const tile = PATTERN_TILES[state.pattern[index % state.pattern.length]];
      return `<span class="pattern-tile ${tile.style}" aria-hidden="true">${tile.symbol}</span>`;
    }).join('');
    const description = Array.from({ length: state.patternShown + state.patternFilled }, (_, index) =>
      PATTERN_TILES[state.pattern[index % state.pattern.length]].name
    ).join(', ');
    const choices = PATTERN_TILES.map((tile, index) =>
      `<button class="pattern-choice ${tile.style}" data-action="pattern-choice" data-tile="${index}" aria-label="${tile.name}" ${state.exploreSolved ? 'disabled' : ''}>${tile.symbol}</button>`
    ).join('');
    game = `<div class="pattern-row" role="img" aria-label="${description}. Nog ${3 - state.patternFilled} lege vakjes.">${tiles}</div>
      <p class="split-whole-label">${state.exploreSolved ? 'De rij is af!' : 'Welke vorm komt op de plek met de blauwe rand?'}</p>
      <div class="pattern-choices" role="group" aria-label="Kies de volgende vorm">${choices}</div>
      <p class="activity-hint">Welk stukje zie je steeds terug?</p>`;
  } else {
    const cells = Array.from({ length: state.routeSize ** 2 }, (_, index) => {
      const isPlayer = index === state.routePosition;
      const isTreasure = index === state.routeFinish;
      const isObstacle = state.routeObstacles.includes(index);
      return `<span class="route-cell${state.routeVisited.includes(index) ? ' visited' : ''}${isTreasure ? ' treasure' : ''}${isObstacle ? ' obstacle' : ''}${isPlayer && isTreasure ? ' at-goal' : ''}" aria-hidden="true">${isTreasure ? '🎁' : isObstacle ? '✕' : ''}</span>`;
    }).join('');
    const steps = Array.from({ length: state.routeLength }, (_, index) => {
      const step = state.routeSteps[index];
      const done = index < state.routeProgress;
      const current = state.routePhase === 'plan'
        ? index === state.routeSteps.length
        : state.routePhase === 'running' && index === state.routeProgress;
      const name = step ? ROUTE_DIRECTIONS[step].name : 'leeg';
      return `<span class="route-step${done ? ' done' : ''}${current ? ' current' : ''}" role="img" aria-label="Stap ${index + 1}: ${name}${done ? ', gedaan' : current ? ', nu' : ''}">${step ? ROUTE_DIRECTIONS[step].arrow : '?'}</span>`;
    }).join('');
    const directions = Object.entries(ROUTE_DIRECTIONS).map(([key, direction]) =>
      `<button class="route-direction" data-action="route-move" data-direction="${key}" aria-label="Kies ${direction.name}" ${state.routePhase !== 'plan' ? 'disabled' : ''}>${direction.arrow}<span>${direction.name}</span></button>`
    ).join('');
    const remaining = state.routeLength - state.routeSteps.length;
    const message = state.routePhase === 'plan'
      ? `Kies nog ${remaining} ${remaining === 1 ? 'pijl' : 'pijlen'}.`
      : state.routePhase === 'running' ? 'Kijk, het poppetje loopt!' : 'De route is afgelopen.';
    const playerColumn = state.routePosition % state.routeSize;
    const playerRow = Math.floor(state.routePosition / state.routeSize);
    const playerSize = `calc(${100 / state.routeSize}% - ${4 * (state.routeSize - 1) / state.routeSize}px)`;
    game = `<div class="route-board" style="grid-template-columns:repeat(${state.routeSize},minmax(0,1fr));grid-template-rows:repeat(${state.routeSize},minmax(0,1fr))" role="img" aria-label="${getRouteBoardLabel()}">${cells}<div class="route-player-layer" aria-hidden="true"><span class="route-player" style="width:${playerSize};height:${playerSize};left:calc(${playerColumn * 100 / state.routeSize}% + ${playerColumn * 4 / state.routeSize}px);top:calc(${playerRow * 100 / state.routeSize}% + ${playerRow * 4 / state.routeSize}px)">🧒</span></div></div>
      <p class="split-whole-label">${message}</p>
      <div class="route-steps" role="group" aria-label="Jouw route">${steps}</div>
      <div class="route-directions" role="group" aria-label="Kies een richting">${directions}</div>
      ${state.routePhase === 'plan' ? `<div class="activity-actions"><button class="secondary-btn" data-action="route-undo" ${state.routeSteps.length === 0 ? 'disabled' : ''}>Laatste pijl weg</button></div>` : ''}`;
  }
  const feedback = state.exploreFeedback
    ? `<div class="activity-feedback${state.exploreSolved ? ' success' : ''}" aria-live="polite">${state.exploreFeedback}</div>` : '';
  activityView.innerHTML = `<h2 class="activity-title">${isPattern ? 'Patronen' : 'Zoek de schat'}</h2>
    <p class="activity-instruction">${getActivitySpeech()} <button class="speak-btn activity-speak" data-action="activity-speak" aria-label="Lees de opdracht voor">🔈</button></p>
    ${game}${feedback}
    <div class="activity-actions">${state.exploreSolved
      ? '<button class="primary-btn" data-action="explore-next">Nog een keer</button>'
      : !isPattern && state.routePhase === 'failed' ? '<button class="primary-btn" data-action="route-retry">Probeer opnieuw</button>' : ''}</div>`;
}

function renderShopActivity() {
  const total = shopTotal();
  const moneyName = (value) => value >= 5 ? `briefje van ${value} euro` : `munt van ${value} euro`;
  const money = shopValues().flatMap((value) =>
    Array.from({ length: state.shopMoney[value] }, () => {
      return `<span class="shop-money${value >= 5 ? ' note' : ''}" role="img" aria-label="${moneyName(value)}">€${value}</span>`;
    })
  ).join('');
  const choices = shopValues().map((value) => {
    const name = moneyName(value);
    return `<div class="shop-choice">
      <span class="shop-money${value >= 5 ? ' note' : ''}" aria-hidden="true">€${value}</span>
      <div class="shop-controls">
        <button class="model-action-btn" data-action="shop-money" data-value="${value}" data-change="-1" aria-label="Haal een ${name} weg" ${state.shopSolved || state.shopMoney[value] === 0 ? 'disabled' : ''}>− 1</button>
        <button class="model-action-btn" data-action="shop-money" data-value="${value}" data-change="1" aria-label="Leg een ${name} neer" ${state.shopSolved || total + value > LEVEL_MAX[state.level] ? 'disabled' : ''}>+ 1</button>
      </div>
    </div>`;
  }).join('');
  const feedback = state.shopFeedback
    ? `<div class="activity-feedback${state.shopSolved ? ' success' : ''}" aria-live="polite">${state.shopFeedback}</div>` : '';
  activityView.innerHTML = `<h2 class="activity-title">Winkeltje</h2>
    <p class="activity-instruction">${getActivitySpeech()} <button class="speak-btn activity-speak" data-action="activity-speak" aria-label="Lees de opdracht voor">🔈</button></p>
    <div class="shop-item"><span class="shop-item-icon" aria-hidden="true">${state.shopItem.icon}</span><strong>${state.shopItem.article === 'het' ? 'Het' : 'De'} ${state.shopItem.name}</strong><span>Prijs: €${state.shopPrice}</span></div>
    <p class="split-whole-label">Leg geld neer met + 1 en haal het weg met − 1.</p>
    <div class="shop-choices">${choices}</div>
    <div class="shop-payment" role="group" aria-label="Neergelegd geld"><div class="shop-payment-money">${money || 'Nog geen geld'}</div></div>
    <p class="activity-hint">Kun je ook op een andere manier precies betalen? Probeer het met speelgeld.</p>
    ${feedback}<div class="activity-actions">${state.shopSolved
      ? '<button class="primary-btn" data-action="shop-next">Volgend voorwerp</button>'
      : '<button class="primary-btn" data-action="shop-check">Betalen</button>'}</div>`;
}

activityView.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const action = button.dataset.action;
  if (action === 'activity-speak') {
    speakDutch(getActivitySpeech());
    return;
  }
  if (action === 'split-variant') {
    const variant = button.dataset.variant;
    if (!['tens', 'parts', 'make-ten', 'missing'].includes(variant)) return;
    startSplitRound(variant);
    renderActivity(`[data-action="split-variant"][data-variant="${variant}"]`);
    return;
  } else if (action === 'parts-check-bins' && state.splitVariant === 'parts' && state.splitOperation === 'divide' && !state.splitSolved) {
    const remaining = state.splitProblem.a * 2 - state.splitLeft - state.splitRight;
    if (remaining > 0) {
      state.splitFeedback = `Er liggen nog ${remaining} blokjes buiten de bakjes. Verdeel eerst alle blokjes.`;
    } else if (state.splitLeft !== state.splitRight) {
      state.splitFeedback = 'Kijk naar de bakjes. Hoe kun je zorgen dat er in allebei evenveel liggen?';
    } else {
      state.splitProblem.ready = true;
      state.splitFeedback = 'In beide bakjes liggen evenveel blokjes. Hoeveel zijn dat er per bakje?';
    }
    renderActivity(state.splitProblem.ready ? 'parts-answer' : action);
    return;
  } else if (action === 'parts-answer' && state.splitVariant === 'parts' && !state.splitSolved) {
    const problem = state.splitProblem;
    const selected = Number(button.dataset.answer);
    if (state.splitOperation === 'divide' && !problem.ready) return;
    if (selected !== problem.answer) {
      const hints = {
        add: 'Tel de blokjes in beide bakjes samen. Je mag beginnen bij het eerste bakje.',
        multiply: `Tel twee groepjes van ${problem.a}. Je kunt ook eerst ${problem.a} zeggen en dan verder tellen.`,
        divide: 'Tel de blokjes in één bakje. In het andere bakje liggen er evenveel.',
      };
      state.splitFeedback = hints[state.splitOperation];
    } else {
      state.splitSolved = true;
      state.splitFeedback = state.splitOperation === 'divide'
        ? `Goed verdeeld! In elk bakje liggen ${problem.answer} blokjes.`
        : `Goed! Samen zijn het ${problem.answer} blokjes. Hoe heb je dat ontdekt?`;
    }
    renderActivity(state.splitSolved ? 'split-next' : `[data-action="parts-answer"][data-answer="${selected}"]`);
    return;
  } else if (action === 'split-tens-add' && state.splitVariant === 'tens' && state.splitLeft * 10 + state.splitRight + 10 <= LEVEL_MAX[state.level] && !state.splitSolved) {
    state.splitLeft += 1;
    state.splitFeedback = '';
  } else if (action === 'split-tens-remove' && state.splitVariant === 'tens' && state.splitLeft > 0 && !state.splitSolved) {
    state.splitLeft -= 1;
    state.splitFeedback = '';
  } else if (action === 'split-ones-add' && state.splitVariant === 'tens' && state.splitRight < 9 && state.splitLeft * 10 + state.splitRight < LEVEL_MAX[state.level] && !state.splitSolved) {
    state.splitRight += 1;
    state.splitFeedback = '';
  } else if (action === 'split-ones-remove' && state.splitVariant === 'tens' && state.splitRight > 0 && !state.splitSolved) {
    state.splitRight -= 1;
    state.splitFeedback = '';
  } else if (action === 'split-ten-card' && state.splitVariant === 'make-ten' && !state.splitSolved) {
    const card = Number(button.dataset.card);
    if (!Number.isInteger(card) || card < 0 || card >= state.splitTenCards.length) return;
    if (state.splitTenFound.some((pair) => pair.includes(card))) return;
    const selected = new Set(state.splitTenSelections);
    if (selected.has(card)) selected.delete(card);
    else if (selected.size < 2) selected.add(card);
    else return;
    state.splitTenSelections = [...selected];
    state.splitFeedback = '';
    let focus = `[data-action="split-ten-card"][data-card="${card}"]`;
    if (selected.size === 2) {
      const total = state.splitTenSelections.reduce((sum, index) => sum + state.splitTenCards[index], 0);
      if (total === state.splitTotal) {
        state.splitTenFound.push(state.splitTenSelections);
        state.splitTenSelections = [];
        state.splitSolved = state.splitTenFound.length === 3;
        state.splitFeedback = state.splitSolved
          ? 'Goed gedaan! Je hebt alle drie de paren gevonden.'
          : `Goed! Samen zijn het ${state.splitTotal} blokjes. Zoek nog een paar.`;
        focus = state.splitSolved ? '[data-make-summary]' : '[data-action="split-ten-card"]:not(:disabled)';
        if (state.splitSolved) {
          splitNextTimer = setTimeout(() => {
            if (state.mode !== 'splits' || state.splitVariant !== 'make-ten' || !state.splitSolved) return;
            startSplitRound();
            renderActivity('[data-action="split-ten-card"]');
          }, 3000);
        }
      } else {
        state.splitFeedback = `${total <= LEVEL_MAX[state.level] ? `Samen zijn dat ${total} blokjes. Dat is` : 'Samen is dat'} ${total < state.splitTotal ? 'minder' : 'meer'} dan ${state.splitTotal}. Tik op een kaartje om het te ruilen.`;
      }
    }
    renderActivity(focus);
    return;
  } else if (['split-left-add-ten', 'split-left-remove-ten', 'split-right-add-ten', 'split-right-remove-ten'].includes(action) &&
      state.level > 1 && state.splitVariant === 'parts' && state.splitOperation === 'divide' && !state.splitSolved) {
    const side = action.includes('left') ? 'splitLeft' : 'splitRight';
    const change = action.includes('remove') ? -10 : 10;
    if (state[side] + change < 0 || state.splitLeft + state.splitRight + change > state.splitProblem.a * 2) return;
    state[side] += change;
    state.splitProblem.ready = false;
    state.splitFeedback = '';
  } else if (action === 'split-left-add' && state.splitVariant === 'parts' && state.splitOperation === 'divide' && state.splitLeft + state.splitRight < state.splitProblem.a * 2 && !state.splitSolved) {
    state.splitLeft += 1;
    state.splitProblem.ready = false;
    state.splitFeedback = '';
  } else if (action === 'split-left-remove' && state.splitVariant === 'parts' && state.splitOperation === 'divide' && state.splitLeft > 0 && !state.splitSolved) {
    state.splitLeft -= 1;
    state.splitProblem.ready = false;
    state.splitFeedback = '';
  } else if (action === 'split-right-add' && state.splitVariant === 'parts' && state.splitOperation === 'divide' && state.splitLeft + state.splitRight < state.splitProblem.a * 2 && !state.splitSolved) {
    state.splitRight += 1;
    state.splitProblem.ready = false;
    state.splitFeedback = '';
  } else if (action === 'split-right-remove' && state.splitVariant === 'parts' && state.splitOperation === 'divide' && state.splitRight > 0 && !state.splitSolved) {
    state.splitRight -= 1;
    state.splitProblem.ready = false;
    state.splitFeedback = '';
  } else if (action === 'split-missing-add' && state.splitVariant === 'missing' && state.splitLeft + state.splitRight < LEVEL_MAX[state.level] && !state.splitSolved) {
    state.splitRight += 1;
    state.splitFeedback = '';
  } else if (action === 'split-missing-add-ten' && state.splitVariant === 'missing' && state.level > 1 && state.splitLeft + state.splitRight + 10 <= LEVEL_MAX[state.level] && !state.splitSolved) {
    state.splitRight += 10;
    state.splitFeedback = '';
  } else if (action === 'split-missing-remove-ten' && state.splitVariant === 'missing' && state.level > 1 && state.splitRight >= 10 && !state.splitSolved) {
    state.splitRight -= 10;
    state.splitFeedback = '';
  } else if (action === 'split-missing-remove' && state.splitVariant === 'missing' && state.splitRight > 0 && !state.splitSolved) {
    state.splitRight -= 1;
    state.splitFeedback = '';
  } else if (action === 'split-check') {
    if (state.splitVariant === 'make-ten') return;
    if (state.splitVariant === 'tens') {
      const expectedTens = Math.floor(state.splitTotal / 10);
      const expectedOnes = state.splitTotal % 10;
      if (state.splitLeft === expectedTens && state.splitRight === expectedOnes) {
        state.splitSolved = true;
        const longBlocks = state.splitLeft === 1 ? '1 lang blok van 10' : `${state.splitLeft} lange blokken van 10`;
        const looseBlocks = state.splitRight === 1 ? '1 los blokje' : `${state.splitRight} losse blokjes`;
        state.splitFeedback = `Mooi! ${state.splitTotal} is ${longBlocks} en ${looseBlocks}: ${state.splitLeft * 10} + ${state.splitRight}.`;
      } else {
        state.splitFeedback = state.splitLeft !== expectedTens
          ? `Kijk naar ${state.splitTotal}. Hoeveel lange blokken van 10 heb je nodig?`
          : `Je lange blokken zijn goed. Hoeveel losse blokjes horen er nog bij ${state.splitTotal}?`;
      }
    } else if (state.splitLeft + state.splitRight === state.splitTotal) {
      state.splitSolved = true;
      state.splitFeedback = `Ja: ${state.splitTotal} is ${state.splitLeft} en ${state.splitRight}.`;
    } else {
      const currentTotal = state.splitLeft + state.splitRight;
      state.splitFeedback = currentTotal > state.splitTotal
        ? `Je hebt samen ${currentTotal} blokjes. Dat is meer dan ${state.splitTotal}. Haal er een paar weg.`
        : `Je hebt samen ${currentTotal} blokjes. Hoeveel ontbreken er nog tot ${state.splitTotal}?`;
    }
    renderActivity(state.splitSolved ? 'split-next' : action);
    return;
  } else if (action === 'split-next') {
    startSplitRound();
    const focus = state.splitVariant === 'tens' ? 'split-tens-add'
      : state.splitVariant === 'missing' ? 'split-missing-add'
        : state.splitVariant === 'make-ten' ? 'split-ten-card'
          : state.splitOperation === 'divide' ? 'split-left-add' : 'parts-answer';
    renderActivity(focus);
    return;
  } else if (action === 'number-hide') {
    state.numberPhase = 'answer';
    const alternatives = Array.from({ length: { 1: 10, 2: 12, 3: 18 }[state.level] }, (_, index) => index + 1)
      .filter((number) => number !== state.numberTarget);
    state.numberOptions = shuffle([
      state.numberTarget,
      ...shuffle(alternatives).slice(0, 3),
    ]);
    state.numberFeedback = '';
    renderActivity('number-answer');
    return;
  } else if (action === 'number-answer') {
    if (Number(button.dataset.answer) === state.numberTarget) {
      state.numberPhase = 'result';
      state.numberFeedback = '';
    } else {
      state.numberFeedback = 'Probeer nog eens. Kun je de stippen in groepjes zien?';
    }
    renderActivity(state.numberPhase === 'result' ? 'number-next' : `[data-action="number-answer"][data-answer="${button.dataset.answer}"]`);
    return;
  } else if (action === 'number-show-again') {
    state.numberPhase = 'look';
    state.numberFeedback = '';
    renderActivity('number-hide');
    return;
  } else if (action === 'number-next') {
    startNumberRound(true);
    renderActivity('number-hide');
    return;
  } else if (action === 'pattern-choice' && state.mode === 'patronen' && !state.exploreSolved) {
    const tile = Number(button.dataset.tile);
    if (!Number.isInteger(tile) || tile < 0 || tile >= PATTERN_TILES.length) return;
    if (tile === state.pattern[(state.patternShown + state.patternFilled) % state.pattern.length]) {
      state.patternFilled += 1;
      state.exploreSolved = state.patternFilled === 3;
      state.exploreFeedback = state.exploreSolved
        ? 'Goed gedaan! Je hebt de rij afgemaakt.'
        : 'Goed! Welke vorm komt daarna?';
    } else {
      state.exploreFeedback = 'Kijk nog eens naar het stukje dat steeds terugkomt.';
    }
    renderActivity(state.exploreSolved ? 'explore-next' : `[data-action="pattern-choice"][data-tile="${tile}"]`);
    return;
  } else if (action === 'route-move' && state.mode === 'schat' && state.routePhase === 'plan') {
    const direction = button.dataset.direction;
    if (!Object.prototype.hasOwnProperty.call(ROUTE_DIRECTIONS, direction)) return;
    state.routeSteps.push(direction);
    if (state.routeSteps.length === state.routeLength) {
      state.routePhase = 'running';
      renderActivity();
      activityView.querySelector('.route-board').scrollIntoView({ block: 'nearest' });
      routeTimer = setTimeout(advanceRoute, 750);
    } else {
      renderActivity(`[data-action="route-move"][data-direction="${direction}"]`);
    }
    return;
  } else if (action === 'route-undo' && state.mode === 'schat' && state.routePhase === 'plan' && state.routeSteps.length > 0) {
    const direction = state.routeSteps.pop();
    renderActivity(`[data-action="route-move"][data-direction="${direction}"]`);
    return;
  } else if (action === 'route-retry' && state.mode === 'schat' && state.routePhase === 'failed') {
    resetRoute();
    renderActivity('route-move');
    return;
  } else if (action === 'explore-next' && (state.mode === 'patronen' || state.mode === 'schat')) {
    startExploreRound();
    renderActivity(state.mode === 'patronen' ? 'pattern-choice' : 'route-move');
    return;
  } else if (action === 'shop-money' && state.mode === 'winkel' && !state.shopSolved) {
    const value = Number(button.dataset.value);
    const change = Number(button.dataset.change);
    if (!shopValues().includes(value) || ![-1, 1].includes(change) ||
        state.shopMoney[value] + change < 0 || shopTotal() + value * change > LEVEL_MAX[state.level]) return;
    state.shopMoney[value] += change;
    state.shopFeedback = '';
    const same = `[data-action="shop-money"][data-value="${value}"][data-change="${change}"]`;
    const other = `[data-action="shop-money"][data-value="${value}"][data-change="${-change}"]`;
    renderActivity(`${same}:not(:disabled)`);
    if (!activityView.querySelector(same).disabled) return;
    activityView.querySelector(other).focus();
    return;
  } else if (action === 'shop-check' && state.mode === 'winkel' && !state.shopSolved) {
    const total = shopTotal();
    if (total === state.shopPrice) {
      state.shopSolved = true;
      state.shopFeedback = `Precies goed! Dat is genoeg voor ${state.shopItem.article} ${state.shopItem.name}.`;
    } else {
      state.shopFeedback = total < state.shopPrice
        ? 'Dat is nog niet genoeg. Leg er nog geld bij.'
        : 'Dat is te veel. Haal wat geld weg.';
    }
    renderActivity(state.shopSolved ? 'shop-next' : action);
    return;
  } else if (action === 'shop-next' && state.mode === 'winkel') {
    startShopRound();
    renderActivity('[data-action="shop-money"][data-change="1"]');
    return;
  } else {
    return;
  }

  renderActivity(action);
  const updatedControl = activityView.querySelector(`[data-action="${action}"]`);
  if (action.endsWith('-ten') && updatedControl && updatedControl.disabled) {
    const opposite = action.includes('-add-') ? action.replace('-add-', '-remove-') : action.replace('-remove-', '-add-');
    const focusTarget = activityView.querySelector(`[data-action="${opposite}"]:not(:disabled)`);
    if (focusTarget) focusTarget.focus();
  }
});

// Event listeners
function updateLevelControls() {
  diffButtons.forEach((button) => {
    const active = Number(button.dataset.level) === state.level;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const allowedTables = TAFELS_PER_LEVEL[state.level];
  if (!allowedTables.includes(state.tafel)) state.tafel = allowedTables[0];
  tafelButtons.forEach((button) => {
    const table = Number(button.dataset.tafel);
    button.classList.toggle('hidden', !allowedTables.includes(table));
    button.classList.toggle('active', table === state.tafel);
  });
  document.querySelectorAll('.preset-btn').forEach((button) => {
    button.classList.toggle('hidden', Number(button.dataset.set) > LEVEL_MAX[state.level]);
  });
}

function openCurrentMode(newMode = false) {
  stopSpeech();
  state.lastActivitySpeech = '';
  clearTimeout(splitNextTimer);
  splitNextTimer = null;
  clearTimeout(routeTimer);
  routeTimer = null;
  const isActivity = ACTIVITY_MODES.includes(state.mode);
  const isTafels = state.mode === 'tafels';
  tafelBar.classList.toggle('hidden', !isTafels);

  if (isActivity) {
    if (state.mode === 'splits') {
      startSplitRound(newMode ? 'tens' : state.splitVariant);
    } else if (state.mode === 'getalbeeld') {
      startNumberRound();
    } else if (state.mode === 'patronen' || state.mode === 'schat') {
      startExploreRound();
    } else if (state.mode === 'winkel') {
      startShopRound();
    }
    quizView.classList.add('hidden');
    buildView.classList.add('hidden');
    activityView.classList.remove('hidden');
    renderActivity();
  } else if (state.mode === 'bouwen') {
    activityView.classList.add('hidden');
    quizView.classList.add('hidden');
    buildView.classList.remove('hidden');
    state.buildNumber = Math.min(state.buildNumber, LEVEL_MAX[state.level]);
    renderBuildCharacter();
  } else {
    activityView.classList.add('hidden');
    buildView.classList.add('hidden');
    quizView.classList.remove('hidden');
    renderQuestion();
  }
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    modeButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.mode = btn.dataset.mode;
    openCurrentMode(true);
  });
});

diffButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const level = Number(btn.dataset.level);
    if (state.level === level) return;
    state.level = level;
    localStorage.setItem('nb_global_level', String(level));
    updateLevelControls();
    openCurrentMode();
  });
});

nextQuestionBtn.addEventListener('click', renderQuestion);

tafelButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const table = Number(btn.dataset.tafel);
    if (!TAFELS_PER_LEVEL[state.level].includes(table)) return;
    state.tafel = table;
    updateLevelControls();
    renderQuestion();
  });
});

soundToggleBtn.addEventListener('click', () => {
  state.soundEnabled = !state.soundEnabled;
  soundToggleBtn.textContent = state.soundEnabled ? '🔊' : '🔇';
  soundToggleBtn.classList.toggle('muted', !state.soundEnabled);
});

voiceToggleBtn.addEventListener('click', () => {
  state.voiceEnabled = !state.voiceEnabled;
  voiceToggleBtn.classList.toggle('muted', !state.voiceEnabled);
  if (!state.voiceEnabled) {
    stopSpeech();
  } else if (ACTIVITY_MODES.includes(state.mode)) {
    state.lastActivitySpeech = '';
    renderActivity();
  } else if (state.mode === 'bouwen') {
    speakDutch(String(state.buildNumber));
  } else if (state.currentQuestion) {
    speakDutch(state.currentQuestion.speech);
  }
});

speakBtn.addEventListener('click', () => {
  if (state.currentQuestion) {
    speakDutch(state.currentQuestion.speech);
  }
});


document.querySelectorAll('.build-action').forEach((btn) => {
  btn.addEventListener('click', () => {
    const delta = Number(btn.dataset.delta);
    state.buildNumber = Math.max(1, Math.min(LEVEL_MAX[state.level], state.buildNumber + delta));
    playTone(delta > 0 ? 540 : 360, 0.1, 'triangle');
    renderBuildCharacter();
  });
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const value = Number(btn.dataset.set);
    if (value > LEVEL_MAX[state.level]) return;
    state.buildNumber = value;
    playTone(620, 0.12, 'triangle');
    renderBuildCharacter();
  });
});

menuToggleBtn.addEventListener('click', () => {
  const closed = menuEl.classList.toggle('closed');
  menuToggleBtn.setAttribute('aria-expanded', String(!closed));
});

// Start
updateLevelControls();
voiceToggleBtn.classList.add('muted');
renderQuestion();
