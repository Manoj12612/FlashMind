// =====================
// STATE
// =====================
let flashcards = [];
let currentIndex = 0;
let selectedCount = 5;
let isFlipped = false;
let visitedCards = new Set();
let allCardsVisible = false;

// =====================
// COUNT SELECTOR
// =====================
document.querySelectorAll('.count-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.count-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedCount = parseInt(btn.dataset.count);
  });
});

// =====================
// GENERATE FLASHCARDS
// =====================
async function generateFlashcards() {
  const topic = document.getElementById('topicInput').value.trim();
  const apiKey = document.getElementById('apiKey').value.trim();

  if (!topic) return showError('Please enter a topic or paste some text.');
  if (!apiKey) return showError('Please enter your Gemini API key.');

  showSection('loading');

  const prompt = `You are a flashcard generator. Given the topic or text below, generate exactly ${selectedCount} flashcards.

Each flashcard must have:
- A clear, concise question
- A precise, educational answer (1-3 sentences max)

Return ONLY a valid JSON array, no markdown, no explanation. Format:
[
  { "question": "...", "answer": "..." },
  ...
]

Topic/Text:
"""
${topic}
"""`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
        })
      }
    );

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err?.error?.message || `API error ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // Strip markdown fences if present
    const cleaned = rawText.replace(/```json|```/gi, '').trim();
    const parsed = JSON.parse(cleaned);

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Invalid response format from API.');
    }

    flashcards = parsed;
    currentIndex = 0;
    visitedCards = new Set([0]);
    isFlipped = false;

    renderCards();
    showSection('cards');

  } catch (err) {
    showSection('input');
    showError(err.message || 'Something went wrong. Check your API key and try again.');
  }
}

// =====================
// RENDER
// =====================
function renderCards() {
  updateCard(false);
  renderProgressDots();
  renderAllCardsList();

  const topicInput = document.getElementById('topicInput').value.trim();
  document.getElementById('topicLabel').textContent =
    topicInput.length > 30 ? topicInput.slice(0, 30) + '…' : topicInput;
}

function updateCard(animate = true, direction = 'next') {
  const card = flashcards[currentIndex];
  if (!card) return;

  const flashcard = document.getElementById('flashcard');
  const cardInner = document.getElementById('cardInner');

  // Reset flip
  isFlipped = false;
  cardInner.classList.remove('flipped');

  if (animate) {
    const outClass = direction === 'next' ? 'slide-out-left' : 'slide-out-right';
    const inClass  = direction === 'next' ? 'slide-in-right' : 'slide-in-left';

    flashcard.classList.add(outClass);
    setTimeout(() => {
      flashcard.classList.remove(outClass);
      document.getElementById('frontText').textContent = card.question;
      document.getElementById('backText').textContent  = card.answer;
      flashcard.classList.add(inClass);
      setTimeout(() => flashcard.classList.remove(inClass), 250);
    }, 200);
  } else {
    document.getElementById('frontText').textContent = card.question;
    document.getElementById('backText').textContent  = card.answer;
  }

  document.getElementById('cardCounter').textContent =
    `Card ${currentIndex + 1} / ${flashcards.length}`;

  visitedCards.add(currentIndex);
  renderProgressDots();
  updateNavBtns();
}

function renderProgressDots() {
  const container = document.getElementById('progressDots');
  container.innerHTML = '';
  flashcards.forEach((_, i) => {
    const dot = document.createElement('div');
    dot.className = 'dot';
    if (i === currentIndex) dot.classList.add('active');
    else if (visitedCards.has(i)) dot.classList.add('visited');
    dot.addEventListener('click', () => goToCard(i));
    container.appendChild(dot);
  });
}

function renderAllCardsList() {
  const list = document.getElementById('allCardsList');
  list.innerHTML = '';
  flashcards.forEach((card, i) => {
    const el = document.createElement('div');
    el.className = 'mini-card';
    el.innerHTML = `
      <div class="mini-card-q">${i + 1}. ${card.question}</div>
      <div class="mini-card-a">${card.answer}</div>
    `;
    el.addEventListener('click', () => goToCard(i));
    list.appendChild(el);
  });
}

function updateNavBtns() {
  document.getElementById('prevBtn').disabled = currentIndex === 0;
  document.getElementById('nextBtn').disabled = currentIndex === flashcards.length - 1;
}

// =====================
// CARD CONTROLS
// =====================
function flipCard() {
  const cardInner = document.getElementById('cardInner');
  isFlipped = !isFlipped;
  cardInner.classList.toggle('flipped', isFlipped);
}

function nextCard() {
  if (currentIndex < flashcards.length - 1) {
    currentIndex++;
    updateCard(true, 'next');
  }
}

function prevCard() {
  if (currentIndex > 0) {
    currentIndex--;
    updateCard(true, 'prev');
  }
}

function goToCard(i) {
  if (i === currentIndex) return;
  const dir = i > currentIndex ? 'next' : 'prev';
  currentIndex = i;
  updateCard(true, dir);
}

function shuffleCards() {
  for (let i = flashcards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [flashcards[i], flashcards[j]] = [flashcards[j], flashcards[i]];
  }
  currentIndex = 0;
  visitedCards = new Set([0]);
  updateCard(false);
  renderAllCardsList();
}

function toggleAllCards() {
  allCardsVisible = !allCardsVisible;
  const list = document.getElementById('allCardsList');
  const label = document.getElementById('toggleLabel');
  list.classList.toggle('hidden', !allCardsVisible);
  label.textContent = allCardsVisible ? '▲ Hide all cards' : '▼ Show all cards';
}

// =====================
// KEYBOARD NAVIGATION
// =====================
document.addEventListener('keydown', e => {
  if (document.getElementById('cardsSection').classList.contains('hidden')) return;
  if (e.key === 'ArrowRight') nextCard();
  else if (e.key === 'ArrowLeft') prevCard();
  else if (e.key === ' ') { e.preventDefault(); flipCard(); }
});

// =====================
// RESET
// =====================
function resetAll() {
  flashcards = [];
  currentIndex = 0;
  isFlipped = false;
  allCardsVisible = false;
  document.getElementById('allCardsList').classList.add('hidden');
  document.getElementById('toggleLabel').textContent = '▼ Show all cards';
  document.getElementById('cardInner').classList.remove('flipped');
  showSection('input');
}

// =====================
// SECTION VISIBILITY
// =====================
function showSection(name) {
  document.getElementById('inputSection').classList.toggle('hidden', name !== 'input');
  document.getElementById('loadingSection').classList.toggle('hidden', name !== 'loading');
  document.getElementById('cardsSection').classList.toggle('hidden', name !== 'cards');
}

// =====================
// ERROR TOAST
// =====================
function showError(msg) {
  const toast = document.getElementById('errorToast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 4000);
}
