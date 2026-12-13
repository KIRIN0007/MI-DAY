(() => {
  const hub = document.querySelector('[data-games]');
  if (!hub) return;

  const quiz = [
    { question: '¿Qué animalito le gusta a Dayana?', options: ['Un gatito', 'Un patito', 'Un conejito'], answer: 0, note: 'El gatito ganó el papel en la película.' },
    { question: '¿En qué día del mes celebran su aniversario?', options: ['El 3', 'El 23', 'El 13'], answer: 2, note: 'El 13 se pinta con un corazón.' },
    { question: '¿Qué dulce puedes dejar fuera del regalo?', options: ['El turrón', 'El chocolate', 'El alfajor'], answer: 1, note: 'Para Dayana, el ramo de flores se roba la escena.' },
    { question: '¿Quién se puso a programar una sorpresa?', options: ['El gatito curioso', 'Un pingüino con moño', 'El cuycito enamorado'], answer: 2, note: 'Le salieron corazones por todos lados.' },
    { question: '¿Qué le ocurre al cuycito al ver el nombre de Dayana?', options: ['Su cerebro hace ¡capum!', 'Se le duerme una patita', 'Se le escapa un estornudo'], answer: 0, note: 'Parece que esa sonrisa no cabe en la pantalla.' },
    { question: '¿Qué se arma al abrir esta dedicatoria?', options: ['Una montaña de ovillos', 'Un arco de flores', 'Una rueda de la fortuna'], answer: 1, note: 'Primero crecen los tallos. Después se abre cada flor.' },
    { question: '¿Qué celebramos con esta historia?', options: ['Nuestro primer viaje', 'Nuestro primer mes', 'El cumpleaños del gatito'], answer: 1, note: 'Un mes de juntitos, risas y muchos días 13 por venir.' },
  ];

  const prompts = [
    '¿Qué momentito de este mes guardarías en un frasco?',
    '¿Qué cosa de mí te hace sonreír aunque estés de mal humor?',
    'Si nuestro próximo día 13 fuera una cita sorpresa, ¿qué tendría?',
    '¿Cómo se llamaría el gatito que aparece en nuestra historia?',
    '¿Cuál fue la primera cosa que te dio risa de mí?',
    '¿Qué plan sencillo te gustaría repetir conmigo?',
    'Si pudieras dedicarme una frase para mañana, ¿cuál sería?',
    '¿Qué canción pondrías de fondo a nuestro primer mes?',
    '¿Qué recuerdo te gustaría que tuviéramos dentro de un año?',
  ];

  const symbols = [
    { mark: '♥', label: 'corazón' }, { mark: '✿', label: 'flor' },
    { mark: '☾', label: 'luna' }, { mark: '★', label: 'estrella' },
    { mark: '☀', label: 'sol' }, { mark: '♫', label: 'música' },
  ];

  hub.innerHTML = `
    <div class="games-menu" role="group" aria-label="Elegir juego">
      <button class="games-mode" type="button" data-game="quiz" aria-pressed="true" aria-controls="game-quiz"><span aria-hidden="true">✦</span><strong>Trivia de Dayana</strong></button>
      <button class="games-mode" type="button" data-game="prompts" aria-pressed="false" aria-controls="game-prompts"><span aria-hidden="true">♥</span><strong>Para los dos</strong></button>
      <button class="games-mode" type="button" data-game="memory" aria-pressed="false" aria-controls="game-memory"><span aria-hidden="true">✿</span><strong>Encuentra la pareja</strong></button>
    </div>
    <section class="games-panel games-panel-quiz" id="game-quiz" aria-labelledby="question-title">
      <p class="games-count" data-quiz-progress></p>
      <h3 id="question-title" class="games-title" tabindex="-1"></h3>
      <div class="games-answers" data-quiz-options></div>
      <p class="games-feedback" data-quiz-feedback role="status"></p>
      <button class="button games-action" type="button" data-quiz-next hidden></button>
    </section>
    <section class="games-panel games-panel-prompts" id="game-prompts" aria-labelledby="prompt-title" hidden>
      <p class="games-instructions">Respondan por turnos. Luego saquen otra pregunta.</p>
      <div class="games-prompt-card" aria-live="polite">
        <span class="games-prompt-symbol" aria-hidden="true">♡</span>
        <h3 id="prompt-title" class="games-title"></h3>
        <p class="games-count" data-prompt-progress></p>
      </div>
      <button class="button games-action" type="button" data-prompt-next>Sacar otra pregunta <span aria-hidden="true">↻</span></button>
    </section>
    <section class="games-panel games-panel-memory" id="game-memory" aria-labelledby="memory-title" hidden>
      <div class="games-memory-top">
        <div><h3 id="memory-title" class="games-title">Encuentra las seis parejas</h3><p class="games-instructions">Voltea dos cartas para encontrar los dibujos iguales.</p></div>
        <p class="games-memory-score" data-memory-score></p>
      </div>
      <div class="games-memory-grid" data-memory-grid></div>
      <p class="games-feedback" data-memory-feedback role="status"></p>
      <button class="button games-action" type="button" data-memory-reset>Mezclar cartas <span aria-hidden="true">↻</span></button>
    </section>`;

  const modeButtons = [...hub.querySelectorAll('[data-game]')];
  modeButtons.forEach((button) => button.addEventListener('click', () => {
    modeButtons.forEach((mode) => {
      const active = mode === button;
      mode.setAttribute('aria-pressed', String(active));
      hub.querySelector(`#game-${mode.dataset.game}`).hidden = !active;
    });
  }));

  function shuffle(items) {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
    }
    return shuffled;
  }

  const quizTitle = hub.querySelector('#question-title');
  const quizProgress = hub.querySelector('[data-quiz-progress]');
  const quizOptions = hub.querySelector('[data-quiz-options]');
  const quizFeedback = hub.querySelector('[data-quiz-feedback]');
  const quizNext = hub.querySelector('[data-quiz-next]');
  let questionIndex = 0;
  let correctAnswers = 0;
  let answered = false;

  function showQuestion(focus = false) {
    const current = quiz[questionIndex];
    answered = false;
    quizFeedback.textContent = '';
    quizProgress.textContent = `Pregunta ${questionIndex + 1} de ${quiz.length}`;
    quizTitle.textContent = current.question;
    quizNext.hidden = true;
    quizOptions.replaceChildren();
    current.options.forEach((option, index) => {
      const answer = document.createElement('button');
      answer.type = 'button';
      answer.className = 'games-answer';
      answer.textContent = option;
      answer.addEventListener('click', () => answerQuestion(current, index));
      quizOptions.append(answer);
    });
    if (focus) quizTitle.focus();
  }

  function answerQuestion(current, choice) {
    if (answered) return;
    answered = true;
    const right = choice === current.answer;
    if (right) correctAnswers += 1;
    [...quizOptions.children].forEach((option, index) => {
      option.setAttribute('aria-disabled', 'true');
      if (index === current.answer) option.dataset.result = 'correct';
      if (index === choice && !right) option.dataset.result = 'incorrect';
    });
    quizFeedback.textContent = right
      ? `¡Acertaste! ${current.note}`
      : `La respuesta es «${current.options[current.answer]}». ${current.note}`;
    quizNext.textContent = questionIndex === quiz.length - 1 ? 'Ver el resultado' : 'Siguiente pregunta';
    quizNext.hidden = false;
  }

  quizNext.addEventListener('click', () => {
    if (questionIndex === quiz.length) {
      questionIndex = 0;
      correctAnswers = 0;
      showQuestion(true);
      return;
    }
    questionIndex += 1;
    if (questionIndex < quiz.length) {
      showQuestion(true);
      return;
    }
    quizOptions.replaceChildren();
    quizProgress.textContent = 'Resultado de la trivia';
    quizTitle.textContent = `Acertaste ${correctAnswers} de ${quiz.length}`;
    quizFeedback.textContent = correctAnswers === quiz.length
      ? '¡El cuycito te aplaude con las dos patitas!'
      : 'El cuycito ya está listo para otra ronda.';
    quizNext.textContent = 'Volver a jugar';
    quizTitle.focus();
  });

  const promptTitle = hub.querySelector('#prompt-title');
  const promptProgress = hub.querySelector('[data-prompt-progress]');
  let deck = shuffle(prompts);
  let promptIndex = 0;

  function showPrompt() {
    promptTitle.textContent = deck[promptIndex];
    promptProgress.textContent = `${promptIndex + 1} de ${deck.length}`;
  }

  hub.querySelector('[data-prompt-next]').addEventListener('click', () => {
    promptIndex += 1;
    if (promptIndex === deck.length) {
      const last = deck.at(-1);
      deck = shuffle(prompts);
      if (deck[0] === last) [deck[0], deck[1]] = [deck[1], deck[0]];
      promptIndex = 0;
    }
    showPrompt();
  });

  const memoryGrid = hub.querySelector('[data-memory-grid]');
  const memoryScore = hub.querySelector('[data-memory-score]');
  const memoryFeedback = hub.querySelector('[data-memory-feedback]');
  let firstCard = null;
  let pairs = 0;
  let turns = 0;
  let flipBack;

  function setFace(card, face) {
    const { index, label } = card.dataset;
    card.dataset.face = face;
    if (face === 'matched') {
      card.setAttribute('aria-label', `Carta ${index}, pareja encontrada de ${label}`);
      card.setAttribute('aria-disabled', 'true');
    } else {
      card.setAttribute('aria-label', face === 'up' ? `Carta ${index}, ${label}` : `Voltear carta ${index}`);
    }
  }

  function showMemoryScore() {
    memoryScore.textContent = `${pairs} de ${symbols.length} parejas · ${turns} ${turns === 1 ? 'intento' : 'intentos'}`;
  }

  function flipCard(card) {
    if (flipBack !== undefined || card.dataset.face !== 'down') return;
    setFace(card, 'up');
    if (!firstCard) {
      firstCard = card;
      return;
    }
    const previous = firstCard;
    firstCard = null;
    turns += 1;
    if (previous.dataset.label === card.dataset.label) {
      setFace(previous, 'matched');
      setFace(card, 'matched');
      pairs += 1;
      memoryFeedback.textContent = pairs === symbols.length
        ? `¡Todas las parejas en ${turns} intentos!`
        : `¡Pareja de ${card.dataset.label}! Llevas ${pairs} de ${symbols.length}.`;
    } else {
      memoryFeedback.textContent = `Salieron ${previous.dataset.label} y ${card.dataset.label}. Prueba otra pareja.`;
      flipBack = window.setTimeout(() => {
        setFace(previous, 'down');
        setFace(card, 'down');
        flipBack = undefined;
      }, 820);
    }
    showMemoryScore();
  }

  function resetMemory(announce = false) {
    window.clearTimeout(flipBack);
    flipBack = undefined;
    firstCard = null;
    pairs = 0;
    turns = 0;
    memoryGrid.replaceChildren();
    shuffle([...symbols, ...symbols]).forEach(({ mark, label }, index) => {
      const card = document.createElement('button');
      card.className = 'games-memory-card';
      card.type = 'button';
      card.dataset.index = String(index + 1);
      card.dataset.label = label;
      const symbol = document.createElement('span');
      symbol.setAttribute('aria-hidden', 'true');
      symbol.textContent = mark;
      card.append(symbol);
      setFace(card, 'down');
      card.addEventListener('click', () => flipCard(card));
      memoryGrid.append(card);
    });
    showMemoryScore();
    memoryFeedback.textContent = announce ? 'Las cartas están mezcladas.' : '';
  }

  hub.querySelector('[data-memory-reset]').addEventListener('click', () => resetMemory(true));
  showQuestion();
  showPrompt();
  resetMemory();
})();
