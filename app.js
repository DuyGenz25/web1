const STORAGE_KEY = 'morrow-flashcards-v1';
const DAY = 24 * 60 * 60 * 1000;

const starterCards = [
  { word: 'serendipity', meaning: 'sự tình cờ may mắn', example: 'Finding this café was pure serendipity.' },
  { word: 'resilient', meaning: 'kiên cường, có khả năng phục hồi', example: 'She is resilient in the face of change.' },
  { word: 'wander', meaning: 'đi lang thang, đi thơ thẩn', example: 'We wandered through the old town.' },
  { word: 'subtle', meaning: 'tinh tế, khó nhận ra', example: 'There was a subtle difference in the two designs.' },
  { word: 'cherish', meaning: 'trân trọng, yêu quý', example: 'I cherish the time we spent together.' },
  { word: 'accomplish', meaning: 'hoàn thành, đạt được', example: 'You can accomplish more than you think.' },
];

function createCard({ word, meaning, example = '' }) {
  return {
    id: crypto.randomUUID(),
    word: word.trim(),
    meaning: meaning.trim(),
    example: example.trim(),
    dueAt: Date.now(),
    interval: 0,
    repetitions: 0,
    ease: 2.5,
    createdAt: Date.now(),
  };
}

function loadCards() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return starterCards.map(createCard);
    const cards = JSON.parse(saved);
    if (!Array.isArray(cards)) throw new Error('Dữ liệu flashcard không hợp lệ.');
    return cards;
  } catch (error) {
    console.error('Không thể tải thư viện flashcard:', error);
    showToast('Không thể tải dữ liệu flashcard trên thiết bị.');
    return starterCards.map(createCard);
  }
}

let cards = loadCards();
let reviewQueue = [];
let reviewIndex = 0;
let answerVisible = false;
let toastTimeout;

function saveCards() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  } catch (error) {
    console.error('Không thể lưu thư viện flashcard:', error);
    showToast('Không thể lưu dữ liệu. Hãy kiểm tra dung lượng thiết bị.');
    return false;
  }
  return true;
}

function dueCards() {
  const now = Date.now();
  return cards.filter((card) => Number(card.dueAt) <= now);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function relativeDue(card) {
  const delay = Number(card.dueAt) - Date.now();
  if (delay <= 0) return 'Cần ôn hôm nay';
  if (delay < 60 * 60 * 1000) return `Sau ${Math.ceil(delay / 60000)} phút`;
  if (delay < DAY) return 'Ngày mai';
  const days = Math.ceil(delay / DAY);
  return `Sau ${days} ngày`;
}

function getStreak() {
  try {
    const history = JSON.parse(localStorage.getItem(`${STORAGE_KEY}-study-days`) || '[]');
    const studied = new Set(history);
    const today = new Date();
    const keyFor = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    let streak = 0;
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!studied.has(keyFor(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (studied.has(keyFor(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  } catch (error) {
    console.error('Không thể đọc lịch sử học tập:', error);
    return 0;
  }
}

function recordStudyDay() {
  const key = `${STORAGE_KEY}-study-days`;
  try {
    const history = JSON.parse(localStorage.getItem(key) || '[]');
    const today = new Date();
    const dateKey = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
    if (!history.includes(dateKey)) history.push(dateKey);
    localStorage.setItem(key, JSON.stringify(history.slice(-365)));
  } catch (error) {
    console.error('Không thể lưu lịch sử học tập:', error);
  }
}

function updateDashboard() {
  const due = dueCards();
  document.getElementById('due-count').textContent = due.length;
  document.getElementById('sidebar-due').textContent = due.length;
  document.getElementById('total-count').textContent = cards.length;
  document.getElementById('library-total').textContent = `${cards.length} thẻ`;
  document.getElementById('streak-count').textContent = getStreak();
  document.getElementById('streak-stat').textContent = getStreak();
  document.getElementById('new-card-label').textContent = cards.length ? 'Tiếp tục mở rộng vốn từ' : 'Hãy thêm từ đầu tiên';
  document.getElementById('review-progress-label').textContent = due.length ? 'Sẵn sàng cho lượt ôn tập' : 'Bạn đã hoàn thành hôm nay';
  document.getElementById('due-progress').style.width = due.length ? '35%' : '100%';
  const list = document.getElementById('up-next-list');
  const upcoming = [...cards].sort((a, b) => Number(a.dueAt) - Number(b.dueAt)).slice(0, 3);
  list.innerHTML = upcoming.length ? upcoming.map((card) => `
    <div class="up-next-item">
      <span class="word-avatar">${escapeHtml(card.word.charAt(0).toUpperCase())}</span>
      <div><strong>${escapeHtml(card.word)}</strong><small>${escapeHtml(card.meaning)}</small></div>
      <span class="due-tag">${escapeHtml(relativeDue(card))}</span>
    </div>`).join('') : '<p class="empty-inline">Thêm flashcard đầu tiên để bắt đầu học nhé.</p>';
}

function renderLibrary() {
  const query = document.getElementById('search-input').value.trim().toLocaleLowerCase('vi');
  const filtered = cards.filter((card) => `${card.word} ${card.meaning}`.toLocaleLowerCase('vi').includes(query));
  const grid = document.getElementById('flashcard-grid');
  if (!filtered.length) {
    grid.innerHTML = cards.length
      ? '<div class="empty-library"><strong>Chưa tìm thấy từ phù hợp</strong>Thử tìm bằng một từ khác nhé.</div>'
      : '<div class="empty-library"><strong>Thư viện của bạn đang chờ những từ đầu tiên</strong>Tạo một flashcard để bắt đầu hành trình học từ vựng.<br><button class="primary-button" data-open-create>＋ Tạo flashcard đầu tiên</button></div>';
    return;
  }
  grid.innerHTML = filtered.map((card) => `
    <article class="flashcard">
      <div class="flashcard-top"><span class="word-type">TỪ VỰNG</span><button class="delete-card" data-delete="${escapeHtml(card.id)}" aria-label="Xóa ${escapeHtml(card.word)}">×</button></div>
      <h3>${escapeHtml(card.word)}</h3>
      <span class="flashcard-meaning">${escapeHtml(card.meaning)}</span>
      ${card.example ? `<p class="flashcard-example">“${escapeHtml(card.example)}”</p>` : `<span class="flashcard-due">${escapeHtml(relativeDue(card))}</span>`}
    </article>`).join('');
}

function renderReview() {
  const stage = document.getElementById('review-stage');
  const card = reviewQueue[reviewIndex];
  if (!card) {
    stage.innerHTML = `<div class="empty-review"><span>✳</span><h2>${cards.length ? 'Thế là xong, giỏi lắm!' : 'Bắt đầu với một flashcard'}</h2><p>${cards.length ? 'Bạn đã hoàn thành các thẻ đến hạn. Hãy quay lại khi đến giờ ôn tiếp theo.' : 'Tạo thẻ từ vựng của riêng bạn để bắt đầu ôn tập.'}</p>${cards.length ? '' : '<button class="primary-button" data-open-create>＋ Tạo thẻ mới</button>'}</div>`;
    return;
  }
  stage.innerHTML = `
    <div class="review-meta"><span>THẺ ${reviewIndex + 1} / ${reviewQueue.length}</span><span>Lặp lại ngắt quãng · ${card.repetitions} lần đã nhớ</span></div>
    <div class="review-card" id="active-review-card" role="button" tabindex="0" aria-label="${answerVisible ? 'Từ tiếng Anh và nghĩa tiếng Việt' : 'Thẻ úp, chạm để xem nghĩa'}">
      <span class="review-card-label">${answerVisible ? 'NGHĨA TIẾNG VIỆT' : 'TỪ TIẾNG ANH'}</span>
      ${answerVisible
        ? `<strong class="review-word">${escapeHtml(card.word)}</strong><span class="review-answer">${escapeHtml(card.meaning)}</span>${card.example ? `<p class="review-example">“${escapeHtml(card.example)}”</p>` : ''}`
        : `<strong class="review-word">${escapeHtml(card.word)}</strong><span class="review-hint">Chạm vào thẻ để xem nghĩa</span>`}
    </div>
    ${answerVisible ? `<div class="review-actions">
      <button class="grade-button grade-again" data-grade="again"><strong>Chưa nhớ</strong><span>10 phút</span></button>
      <button class="grade-button" data-grade="hard"><strong>Khó</strong><span>${nextInterval(card, 'hard')}</span></button>
      <button class="grade-button grade-good" data-grade="good"><strong>Đã nhớ</strong><span>${nextInterval(card, 'good')}</span></button>
      <button class="grade-button" data-grade="easy"><strong>Dễ</strong><span>${nextInterval(card, 'easy')}</span></button>
    </div>` : ''}`;
}

function nextInterval(card, rating) {
  if (rating === 'again') return '10 phút';
  if (rating === 'hard') return `${Math.max(1, Math.round((card.interval || 1) * 1.2))} ngày`;
  if (rating === 'easy') return `${Math.max(4, Math.round((card.interval || 1) * card.ease * 1.5))} ngày`;
  return `${Math.max(1, Math.round((card.interval || 0) * card.ease) || 1)} ngày`;
}

function startReview() {
  reviewQueue = dueCards();
  reviewIndex = 0;
  answerVisible = false;
  showView('review');
  renderReview();
}

function gradeCard(rating) {
  const card = reviewQueue[reviewIndex];
  if (!card) return;
  const now = Date.now();
  if (rating === 'again') {
    card.dueAt = now + 10 * 60 * 1000;
    card.repetitions = 0;
    card.interval = 0;
  } else {
    const multiplier = rating === 'hard' ? 1.2 : rating === 'easy' ? card.ease * 1.5 : card.ease;
    const minimum = rating === 'easy' ? 4 : 1;
    card.interval = Math.max(minimum, Math.round((card.interval || (rating === 'hard' ? 1 : 1)) * multiplier));
    card.repetitions += 1;
    if (rating === 'easy') card.ease = Math.min(3, card.ease + 0.15);
    if (rating === 'hard') card.ease = Math.max(1.3, card.ease - 0.15);
    card.dueAt = now + card.interval * DAY;
  }
  recordStudyDay();
  saveCards();
  reviewIndex += 1;
  answerVisible = false;
  updateDashboard();
  renderReview();
}

function showView(name) {
  const viewNames = { home: 'Tổng quan', library: 'Bộ thẻ', review: 'Ôn tập' };
  document.querySelectorAll('.view').forEach((view) => view.classList.toggle('is-visible', view.id === `${name}-view`));
  document.querySelectorAll('[data-view]').forEach((button) => button.classList.toggle('is-active', button.dataset.view === name));
  document.getElementById('page-label').textContent = viewNames[name];
  if (name === 'library') renderLibrary();
  if (name === 'review') renderReview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

const dialog = document.getElementById('create-dialog');
document.addEventListener('click', (event) => {
  const openButton = event.target.closest('[data-open-create]');
  if (openButton) {
    dialog.showModal();
    document.getElementById('word-input').focus();
    return;
  }
  if (event.target.closest('[data-close-create]')) {
    dialog.close();
    return;
  }
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    showView(viewButton.dataset.view);
    return;
  }
  if (event.target.closest('[data-start-review]')) {
    startReview();
    return;
  }
  const deleteButton = event.target.closest('[data-delete]');
  if (deleteButton) {
    const card = cards.find((item) => item.id === deleteButton.dataset.delete);
    if (!card || !window.confirm(`Xóa flashcard "${card.word}"?`)) return;
    cards = cards.filter((item) => item.id !== card.id);
    saveCards();
    updateDashboard();
    renderLibrary();
    showToast('Đã xóa flashcard.');
    return;
  }
  if (event.target.closest('[data-grade]')) {
    gradeCard(event.target.closest('[data-grade]').dataset.grade);
    return;
  }
  if (event.target.closest('#active-review-card')) {
    answerVisible = !answerVisible;
    renderReview();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.target.id === 'active-review-card' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    answerVisible = !answerVisible;
    renderReview();
  }
  if (event.key === 'Escape' && dialog.open) dialog.close();
});

document.getElementById('create-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const word = String(formData.get('word') || '').trim();
  const meaning = String(formData.get('meaning') || '').trim();
  const example = String(formData.get('example') || '').trim();
  if (!word || !meaning) return;
  const card = createCard({ word, meaning, example });
  cards.unshift(card);
  if (!saveCards()) {
    cards.shift();
    return;
  }
  event.currentTarget.reset();
  dialog.close();
  updateDashboard();
  renderLibrary();
  showToast('Đã lưu flashcard mới. Cùng ôn từ này nhé!');
  showView('library');
});

document.getElementById('search-input').addEventListener('input', renderLibrary);

const today = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
document.getElementById('today-label').textContent = today.toLocaleUpperCase('vi-VN');
updateDashboard();
renderLibrary();
