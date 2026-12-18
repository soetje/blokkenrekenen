// BlokkenRekenen: rekenspel voor een slimme 5-jarige (rekenniveau ~7 jaar)

function loadStarsByLevel() {
  const saved = JSON.parse(localStorage.getItem('nb_stars_by_level') || '{}');
  return { 1: saved[1] || 0, 2: saved[2] || 0, 3: saved[3] || 0, 4: saved[4] || 0 };
}

const state = {
  mode: 'plusmin', // 'plusmin' | 'aanvullen' | 'keer' | 'delen' | 'bouwen'
  level: 1,        // 1: tot 10, 2: tot 20, 3: tot 50, 4: tot 100
  tafel: 1,        // gekozen tafel bij de tafelmodus (1-10)
  starsByLevel: loadStarsByLevel(),
  streak: 0,
  soundEnabled: true,
  voiceEnabled: false,
  currentQuestion: null,
  answered: false,
  buildNumber: 5,
};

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

// DOM-elementen
const soundToggleBtn = document.getElementById('sound-toggle');
const voiceToggleBtn = document.getElementById('voice-toggle');
const resetScoresBtn = document.getElementById('reset-scores');
const downloadAppBtn = document.getElementById('download-app');
const downloadDialog = document.getElementById('download-dialog');
const downloadForm = document.getElementById('download-form');
const downloadCodeInput = document.getElementById('download-code');
const downloadError = document.getElementById('download-error');
// This is a convenience prompt only; the public GitHub release URL is not access-controlled.
const APK_DOWNLOAD_CODE = '684';
const APK_DOWNLOAD_URL = 'https://github.com/soetje/blokkenrekenen/releases/latest/download/BlokkenRekenen.apk';
const modeButtons = document.querySelectorAll('.mode-btn');
const diffButtons = document.querySelectorAll('.diff-btn[data-level]');
const tafelButtons = document.querySelectorAll('.diff-btn[data-tafel]');
const levelBar = document.getElementById('level-bar');
const tafelBar = document.getElementById('tafel-bar');
const quizView = document.getElementById('quiz-view');
const buildView = document.getElementById('build-view');
const visualStage = document.getElementById('visual-stage');
const questionTextEl = document.getElementById('question-text');
const speakBtn = document.getElementById('speak-btn');
const feedbackBanner = document.getElementById('feedback-banner');
const answersGrid = document.getElementById('answers-grid');
const AUTO_NEXT_DELAY_MS = 1500;
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const trophyCaseEl = document.getElementById('trophy-case');
const LEVEL_NAMES = { 1: 'Tot 10', 2: 'Tot 20', 3: 'Super (tot 50)', 4: 'Mega (tot 100)' };
const rewardPopupEl = document.getElementById('reward-popup');
let rewardPopupTimer = null;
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

function playErrorSound() {
  playTone(220, 0.18, 'sawtooth', 0);
  playTone(185, 0.22, 'sawtooth', 0.14);
}

function speakDutch(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'nl-NL';
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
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
function createBlockFigure(n, compact = false) {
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

function generateOptions(answer, minVal = 0, maxVal = 50) {
  const options = new Set([answer]);
  while (options.size < 4) {
    const offset = randInt(-4, 4);
    const candidate = answer + offset;
    if (candidate >= minVal && candidate <= maxVal && candidate !== answer) {
      options.add(candidate);
    } else {
      const fallback = randInt(minVal, Math.max(minVal + 5, answer + 5));
      if (fallback !== answer) options.add(fallback);
    }
  }
  return shuffle([...options]);
}

const TAFELS_PER_LEVEL = { 1: [1, 2, 3], 2: [4, 5, 6], 3: [7, 8], 4: [9, 10] };

function generateQuestion() {
  const lvl = state.level;
  const maxSum = lvl === 1 ? 10 : lvl === 2 ? 20 : lvl === 3 ? 50 : 100;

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
    const target = randInt(1, 10) * 10;
    const a = randInt(1, target - 1);
    const ans = target - a;
    return {
      text: `${a} + ? = ${target}`,
      speech: `${a} plus hoeveel is ${target}?`,
      answer: ans,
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
    const divisors = lvl === 1 ? [2, 3, 5] : lvl === 2 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 6, 10];
    let divisor = divisors[randInt(0, divisors.length - 1)];
    let maxQuotient = Math.floor(maxSum / divisor);
    if (maxQuotient < 1) {
      divisor = 2;
      maxQuotient = Math.floor(maxSum / 2);
    }
    const ans = randInt(1, Math.min(maxQuotient, lvl === 1 ? 5 : 10));
    const total = divisor * ans;

    return {
      text: `${total} ÷ ${divisor} = ?`,
      speech: `Als je ${total} eerlijk verdeelt over ${divisor} groepjes, hoeveel zitten er dan in elk groepje?`,
      answer: ans,
      divisor,
      visuals: [
        { type: 'block', value: total },
        { type: 'op', value: '÷' },
        { type: 'baskets', count: divisor },
      ],
      maxOption: Math.max(10, ans + 5),
    };
  }

  // Keer: per niveau een paar tafels; Tafels 1-10: elk niveau een deel van de tafels
  let table;
  let mult;
  if (state.mode === 'tafels') {
    table = state.tafel;
    mult = randInt(1, 10);
  } else {
    const tables = lvl === 1 ? [2] : lvl === 2 ? [2, 5, 10] : [2, 3, 4, 5, 10];
    table = tables[randInt(0, tables.length - 1)];
    mult = randInt(1, lvl === 1 ? 5 : 10);
  }
  const ans = mult * table;
  const visuals = [];
  for (let i = 0; i < mult; i++) {
    if (i > 0) visuals.push({ type: 'op', value: '+' });
    visuals.push({ type: 'block', value: table });
  }

  return {
    text: `${mult} × ${table} = ?`,
    speech: `Hoeveel is ${mult} keer ${table}?`,
    answer: ans,
    visuals,
    maxOption: Math.max(20, ans + 6),
  };
}

function renderQuestion() {
  state.answered = false;
  state.currentQuestion = generateQuestion();
  const q = state.currentQuestion;

  feedbackBanner.className = 'feedback-banner hidden';

  questionTextEl.textContent = q.text;

  // Teken de blokkenfiguren
  visualStage.innerHTML = '';
  visualStage.classList.toggle('share-mode', state.mode === 'delen');
  const compact = q.visuals.length > 3 || state.level >= 3;
  q.visuals.forEach((item) => {
    if (item.type === 'block') {
      visualStage.appendChild(createBlockFigure(item.value, compact));
    } else if (item.type === 'mystery') {
      visualStage.appendChild(createMysteryBlock());
    } else if (item.type === 'baskets') {
      const groups = document.createElement('div');
      groups.className = 'nb-share-groups';
      const showBaskets = Math.min(item.count, 5);
      for (let b = 0; b < showBaskets; b++) {
        const basket = document.createElement('div');
        basket.className = 'nb-share-basket';
        basket.textContent = '?';
        groups.appendChild(basket);
      }
      if (item.count > 5) {
        const extra = document.createElement('span');
        extra.className = 'nb-operator';
        extra.textContent = `(${item.count}×)`;
        groups.appendChild(extra);
      }
      visualStage.appendChild(groups);
    } else if (item.type === 'op') {
      const op = document.createElement('span');
      op.className = 'nb-operator';
      op.textContent = item.value;
      visualStage.appendChild(op);
    }
  });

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
    state.starsByLevel[state.level] += 1;
    state.streak += 1;
    localStorage.setItem('nb_stars_by_level', JSON.stringify(state.starsByLevel));
    updateStatsUI();
    pulseProgress();
    if (state.starsByLevel[state.level] % STARS_PER_REWARD === 0) {
      showRewardPopup();
      launchConfetti();
    }

    playSuccessSound();
    launchConfetti();

    // Vul mandjes bij delen en laat alle blokkenfiguren vrolijk springen
    if (state.mode === 'delen') {
      visualStage.querySelectorAll('.nb-share-basket').forEach((basket) => {
        basket.innerHTML = '';
        basket.appendChild(createBlockFigure(q.answer, true));
      });
    }
    visualStage.querySelectorAll('.nb-character').forEach((el) => el.classList.add('celebrate'));

    feedbackBanner.textContent =
      state.streak >= 3
        ? `🎉 Supergoed! ${state.streak} op een rij!`
        : '🌟 Helemaal goed! Knap gedaan!';
    feedbackBanner.className = 'feedback-banner success';

    if (state.voiceEnabled) {
      speakDutch(`Goed zo! Het antwoord is ${q.answer}.`);
    }

    document.querySelectorAll('.answer-btn').forEach((b) => (b.disabled = true));
    setTimeout(renderQuestion, AUTO_NEXT_DELAY_MS);
  } else {
    btnEl.classList.add('wrong');
    btnEl.disabled = true;
    state.streak = 0;
    updateStatsUI();
    playErrorSound();

    // Figuurtjes kijken even bezorgd en wiebelen
    visualStage.querySelectorAll('.nb-character').forEach((el) => {
      el.classList.remove('worried');
      void el.offsetWidth;
      el.classList.add('worried');
    });

    feedbackBanner.textContent = 'Oeps, tel de blokken nog eens rustig!';
    feedbackBanner.className = 'feedback-banner error';
  }
}

// Voortgang: elke 10 sterren is een beloning
const STARS_PER_REWARD = 10;

function updateStatsUI() {
  const stars = state.starsByLevel[state.level];
  const inReward = stars % STARS_PER_REWARD;
  const rewardReached = stars > 0 && inReward === 0;
  progressFill.style.width = `${rewardReached ? 100 : (inReward / STARS_PER_REWARD) * 100}%`;
  progressText.textContent = rewardReached
    ? '🎉 Beloning gehaald!'
    : `Nog ${STARS_PER_REWARD - inReward} sterren voor een beloning`;

  document.querySelectorAll('[data-level-trophies]').forEach((el) => {
    const s = state.starsByLevel[el.dataset.levelTrophies];
    el.textContent = `🏆 ${Math.floor(s / STARS_PER_REWARD)}`;
  });

  trophyCaseEl.innerHTML = '';
  Object.entries(state.starsByLevel).forEach(([level, s]) => {
    for (let i = 0; i < Math.floor(s / STARS_PER_REWARD); i++) {
      const icon = document.createElement('span');
      icon.className = 'trophy-icon';
      icon.textContent = '🏆';
      icon.title = LEVEL_NAMES[level];
      trophyCaseEl.appendChild(icon);
    }
  });
}

function pulseProgress() {
  progressFill.classList.remove('pulse');
  void progressFill.offsetWidth;
  progressFill.classList.add('pulse');
}

function showRewardPopup() {
  rewardPopupEl.classList.remove('show');
  void rewardPopupEl.offsetWidth;
  rewardPopupEl.classList.add('show');
  clearTimeout(rewardPopupTimer);
  rewardPopupTimer = setTimeout(() => rewardPopupEl.classList.remove('show'), 2200);
}

// Vrij bouwen modus
function renderBuildCharacter() {
  const n = state.buildNumber;
  buildNumberEl.textContent = n;
  buildCharacterEl.innerHTML = '';
  buildCharacterEl.appendChild(createBlockFigure(n, false));
  if (state.voiceEnabled) {
    speakDutch(String(n));
  }
}

// Event listeners
function levelForTafel(t) {
  const level = Object.keys(TAFELS_PER_LEVEL).find((l) => TAFELS_PER_LEVEL[l].includes(t));
  return Number(level);
}

function setTafel(t) {
  state.tafel = t;
  state.level = levelForTafel(t);
  tafelButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.tafel) === t));
  diffButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.level) === state.level));
  updateStatsUI();
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    modeButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.mode = btn.dataset.mode;

    const isTafels = state.mode === 'tafels';
    levelBar.classList.toggle('hidden', isTafels);
    tafelBar.classList.toggle('hidden', !isTafels);
    if (isTafels) {
      setTafel(state.tafel);
    }

    if (state.mode === 'bouwen') {
      quizView.classList.add('hidden');
      buildView.classList.remove('hidden');
      renderBuildCharacter();
    } else {
      buildView.classList.add('hidden');
      quizView.classList.remove('hidden');
      renderQuestion();
    }
  });
});

diffButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    diffButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.level = Number(btn.dataset.level);
    updateStatsUI();
    renderQuestion();
  });
});

tafelButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    setTafel(Number(btn.dataset.tafel));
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
  if (state.voiceEnabled && state.currentQuestion && state.mode !== 'bouwen') {
    speakDutch(state.currentQuestion.speech);
  }
});

resetScoresBtn.addEventListener('click', () => {
  if (!window.confirm('Wil je alle sterren en trofeeën wissen?')) return;

  state.starsByLevel = { 1: 0, 2: 0, 3: 0, 4: 0 };
  state.streak = 0;
  localStorage.setItem('nb_stars_by_level', JSON.stringify(state.starsByLevel));
  updateStatsUI();
  if (state.mode !== 'bouwen') {
    renderQuestion();
  }
  playTone(330, 0.14, 'triangle');
});

downloadAppBtn.addEventListener('click', () => {
  downloadCodeInput.value = '';
  downloadError.textContent = '';
  downloadCodeInput.removeAttribute('aria-invalid');
  downloadDialog.showModal();
  downloadCodeInput.focus();
});

document.getElementById('download-cancel').addEventListener('click', () => {
  downloadDialog.close();
});

downloadForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (downloadCodeInput.value.trim() !== APK_DOWNLOAD_CODE) {
    downloadCodeInput.setAttribute('aria-invalid', 'true');
    downloadError.textContent = 'De code klopt niet. Probeer het opnieuw.';
    downloadCodeInput.focus();
    downloadCodeInput.select();
    return;
  }

  downloadDialog.close();
  window.location.assign(APK_DOWNLOAD_URL);
});

speakBtn.addEventListener('click', () => {
  if (state.currentQuestion) {
    speakDutch(state.currentQuestion.speech);
  }
});


document.querySelectorAll('.build-action').forEach((btn) => {
  btn.addEventListener('click', () => {
    const delta = Number(btn.dataset.delta);
    state.buildNumber = Math.max(1, Math.min(50, state.buildNumber + delta));
    playTone(delta > 0 ? 540 : 360, 0.1, 'triangle');
    renderBuildCharacter();
  });
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.buildNumber = Number(btn.dataset.set);
    playTone(620, 0.12, 'triangle');
    renderBuildCharacter();
  });
});

menuToggleBtn.addEventListener('click', () => {
  const closed = menuEl.classList.toggle('closed');
  menuToggleBtn.setAttribute('aria-expanded', String(!closed));
});

// Start
updateStatsUI();
voiceToggleBtn.classList.add('muted');
renderQuestion();
