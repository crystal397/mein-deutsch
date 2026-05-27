/**
 * Mein Deutsch - 메인 앱 로직
 * 
 * 책임:
 * 1. 화면 전환 (홈/단어/문법/회화/읽기)
 * 2. vocab.json 로드 (캐시)
 * 3. localStorage로 학습 진도 저장
 * 4. 시간대별 인사말, 오늘 복습할 단어 수 계산
 */

// ============================================
// 상태 (전역)
// ============================================
const state = {
  vocab: [],         // 단어 데이터
  progress: {},      // 학습 진도 (localStorage 동기화) { wordId: {interval, ease, nextReview, reps} }
  ready: false,
  // 현재 학습 세션
  session: {
    queue: [],        // 오늘 학습할 단어 ID 큐
    currentIndex: 0,  // 큐 안에서 몇 번째인지
    completed: 0,     // 이번 세션에서 끝낸 개수
  },
};

const STORAGE_KEY = 'mein_deutsch_progress_v1';

// ============================================
// 데이터 로드
// ============================================
// 데이터 로드 함수
async function loadVocab() {
  try {
    state.vocab = await VocabStore.loadAll();
    console.log(`✓ ${state.vocab.length}개 단어 로드됨`);
  } catch (err) {
    console.error('vocab 로드 실패:', err);
    state.vocab = [];
  }
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.progress = raw ? JSON.parse(raw) : {};
    console.log(`✓ 학습 진도 ${Object.keys(state.progress).length}개 단어 로드`);
  } catch (err) {
    console.error('진도 로드 실패:', err);
    state.progress = {};
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
  } catch (err) {
    console.error('진도 저장 실패:', err);
  }
}

// ============================================
// 학습 분석 헬퍼
// ============================================

/**
 * 오늘 복습해야 할 단어 목록 (ID 배열).
 * - 학습한 적 없는 단어: 신규 큐 (하루 N개 제한, 설정에서 변경 가능)
 * - nextReview <= 오늘: 복습 큐 (전부)
 */
function getDueWordIds() {
  const newQueue = [];
  const reviewQueue = [];
  const newLimit = Settings.get('newWordsPerDay');  // 0이면 무제한
  
  for (const word of state.vocab) {
    const prog = state.progress[word.id];
    if (!prog) {
      // 새 단어 - 제한 적용
      if (newLimit === 0 || newQueue.length < newLimit) {
        newQueue.push(word.id);
      }
    } else if (SRS.isDue(prog)) {
      reviewQueue.push(word.id);
    }
  }
  
  // 복습 먼저(기억 강화 우선), 신규 나중
  return [...reviewQueue, ...newQueue];
}

/** 오늘 복습할 단어 개수만 빠르게. */
function getDueCount() {
  return getDueWordIds().length;
}

/** 시간대별 독일어 인사말 - 친근한 톤 */
function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 5)  return 'Gute Nacht 🌙';
  if (hour < 11) return 'Guten Morgen ☀️';
  if (hour < 18) return 'Guten Tag 👋';
  if (hour < 22) return 'Guten Abend 🌸';
  return 'Gute Nacht 🌙';
}

// ============================================
// 학습 세션
// ============================================

/**
 * 새 단어만 가져오기 (제한 무시) - "더 학습하기" 용
 */
function getMoreNewWords(limit = 10) {
  const result = [];
  for (const word of state.vocab) {
    if (!state.progress[word.id]) {
      result.push(word.id);
      if (result.length >= limit) break;
    }
  }
  return result;
}

/**
 * 이미 학습한 단어 중 미래 복습 예정인 것들 - "미리 복습" 용
 * ease 낮은 (= 어려운) 것 우선
 */
function getReviewAhead(limit = 10) {
  const learned = [];
  for (const word of state.vocab) {
    const prog = state.progress[word.id];
    if (prog && !SRS.isDue(prog)) {
      learned.push({ id: word.id, ease: prog.ease });
    }
  }
  // 어려운 것 우선
  learned.sort((a, b) => a.ease - b.ease);
  return learned.slice(0, limit).map(w => w.id);
}

/** 임의의 큐로 새 학습 세션 시작 */
function startCustomSession(queue, label = '') {
  if (queue.length === 0) {
    alert('더 가져올 단어가 없어요 🥲');
    return;
  }
  state.session = {
    queue: [...queue],
    currentIndex: 0,
    completed: 0,
  };
  document.getElementById('progress-total').textContent = queue.length;
  renderProgressDots();
  showCurrentCard();
}
function startStudySession() {
  const queue = getDueWordIds();
  state.session = {
    queue,
    currentIndex: 0,
    completed: 0,
  };
  
  document.getElementById('progress-total').textContent = queue.length;
  
  if (queue.length === 0) {
    // 학습할 게 없음
    document.getElementById('study-active').hidden = true;
    document.getElementById('study-done').hidden = true;
    document.getElementById('study-empty').hidden = false;
    document.getElementById('progress-dots').innerHTML = '';
    document.getElementById('progress-current').textContent = '0';
    return;
  }
  
  renderProgressDots();
  showCurrentCard();
}

/** 진행 도트 그리기 (최대 10개까지만 표시) */
function renderProgressDots() {
  const dots = document.getElementById('progress-dots');
  const total = state.session.queue.length;
  const current = state.session.currentIndex;
  
  // 너무 많으면 10개로 압축
  const displayCount = Math.min(total, 10);
  
  dots.innerHTML = '';
  for (let i = 0; i < displayCount; i++) {
    const dot = document.createElement('div');
    dot.className = 'progress-dot';
    const ratio = i / displayCount;
    const currentRatio = current / total;
    if (ratio < currentRatio) dot.classList.add('done');
    else if (ratio === currentRatio) dot.classList.add('current');
    dots.appendChild(dot);
  }
}

/** 현재 카드 표시 (앞면 상태로) */
function showCurrentCard() {
  const wordId = state.session.queue[state.session.currentIndex];
  const word = state.vocab.find(w => w.id === wordId);
  if (!word) {
    console.error('단어 못 찾음:', wordId);
    return;
  }
  
  // 화면 토글
  document.getElementById('study-active').hidden = false;
  document.getElementById('study-empty').hidden = true;
  document.getElementById('study-done').hidden = true;
  
  // 진행 표시 업데이트
  document.getElementById('progress-current').textContent = state.session.currentIndex + 1;
  renderProgressDots();
  
  // 카드 앞면 채우기
  document.getElementById('card-level').textContent = word.level || 'A1';
  document.getElementById('card-level-back').textContent = word.level || 'A1';
  document.getElementById('card-article').textContent = (word.article || '').toUpperCase();
  document.getElementById('card-word').textContent = word.word;
  
  // 품사 표시 (Wokabulary 데이터에서 pos 필드 사용)
  const posLabels = { noun: '명사', verb: '동사', adjective: '형용사', other: '표현' };
  const posLabel = posLabels[word.pos] || '단어';
  document.getElementById('card-plural').textContent = word.plural 
    ? `${word.plural} · ${posLabel}` 
    : posLabel;
  
  // 뒷면 준비
  document.getElementById('card-meaning').textContent = word.meaning_ko || '[뜻 미입력]';
  document.getElementById('card-word-back').textContent = `${word.article || ''} ${word.word}`.trim();
  
  // 예문 처리
  const example = (word.examples && word.examples[0]) || null;
  if (example) {
    // 앞면: 빈칸 처리한 예문
    const front = document.getElementById('example-front-box');
    const frontText = document.getElementById('example-front-text');
    const blanked = example.de.replace(
      new RegExp(word.word, 'gi'),
      '<span class="blank">_____</span>'
    );
    frontText.innerHTML = blanked;
    front.hidden = false;
    
    // 뒷면: 전체 예문 + 번역
    document.getElementById('example-de').textContent = example.de;
    document.getElementById('example-ko').textContent = example.ko || '';
    document.getElementById('card-example').hidden = false;
  } else {
    document.getElementById('example-front-box').hidden = true;
    document.getElementById('card-example').hidden = true;
  }
  
  // 카드를 앞면 상태로 리셋
  const card = document.getElementById('flashcard');
  card.classList.remove('flipped');
  document.getElementById('rating-buttons').hidden = true;
  
  // 평가 버튼 미리보기 업데이트
  updateRatingPreviews(word);
}

/** 평가 버튼 아래 "다음 복습 X일 후" 미리 보여주기 */
function updateRatingPreviews(word) {
  const prog = state.progress[word.id] || null;
  document.getElementById('time-again').textContent = SRS.previewInterval(prog, 'again');
  document.getElementById('time-hard').textContent  = SRS.previewInterval(prog, 'hard');
  document.getElementById('time-good').textContent  = SRS.previewInterval(prog, 'good');
  document.getElementById('time-easy').textContent  = SRS.previewInterval(prog, 'easy');
}

/** 카드 뒤집기 (앞면 → 뒷면, 평가 버튼 등장) */
function flipCard() {
  const card = document.getElementById('flashcard');
  if (card.classList.contains('flipped')) return;  // 이미 뒤집힘
  
  card.classList.add('flipped');
  // 앞면 예문 박스 숨기고 평가 버튼 표시
  document.getElementById('example-front-box').hidden = true;
  document.getElementById('rating-buttons').hidden = false;
}

/** 평가 버튼 처리: SRS 업데이트 → 저장 → 다음 카드 */
function handleRating(rating) {
  const wordId = state.session.queue[state.session.currentIndex];
  const currentProgress = state.progress[wordId] || null;
  
  // SRS로 새 진도 계산
  const newProgress = SRS.update(currentProgress, rating);
  state.progress[wordId] = newProgress;
  
  // "다시"는 큐 끝에 다시 넣기 (오늘 안에 한 번 더)
  if (rating === 'again') {
    state.session.queue.push(wordId);
  } else {
    state.session.completed++;
  }
  
  saveProgress();
  
  // 다음 카드로
  state.session.currentIndex++;
  
  if (state.session.currentIndex >= state.session.queue.length) {
    // 모두 완료
    showStudyDone();
  } else {
    showCurrentCard();
  }
}

/** 학습 세션 완료 화면 */
function showStudyDone() {
  document.getElementById('study-active').hidden = true;
  document.getElementById('study-empty').hidden = true;
  document.getElementById('study-done').hidden = false;
  document.getElementById('done-count').textContent = state.session.completed;
  document.getElementById('progress-current').textContent = state.session.queue.length;
  
  // 모든 도트 done으로
  document.querySelectorAll('.progress-dot').forEach(d => {
    d.classList.remove('current');
    d.classList.add('done');
  });
}
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(`screen-${name}`);
  if (target) {
    target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  
  // 화면별 진입 처리
  if (name === 'vocab')    startStudySession();
  if (name === 'grammar')  Grammar.startSession();
  if (name === 'phrases')  Phrases.render();
  if (name === 'reading')  Reading.render();
  if (name === 'stats')    Stats.render('stats-content', state.vocab, state.progress);
  if (name === 'settings') Settings.render();
  if (name === 'mywords')  MyWords.render();
  if (name === 'home')     renderHome();
}

// ============================================
// UI 업데이트
// ============================================
async function renderHome() {
  document.getElementById('greeting').textContent = getGreeting();
  document.getElementById('due-count').textContent = getDueCount();
  document.getElementById('vocab-total').textContent = state.vocab.length;
  
  // 정확한 streak 계산 (Stats 모듈)
  const streak = (typeof Stats !== 'undefined') 
    ? Math.max(1, Stats.streak(state.progress))
    : 1;
  document.getElementById('streak-count').textContent = streak;
  
  // 다른 모듈 카운트도 채우기 (한 번 로드되면 캐싱됨)
  try {
    const [gr, ph, rd] = await Promise.all([
      Grammar.load(),
      Phrases.load(),
      Reading.load(),
    ]);
    document.getElementById('grammar-total').textContent = gr.gender_drills.questions.length;
    const phrasesTotal = ph.categories.reduce((sum, c) => sum + c.phrases.length, 0);
    document.getElementById('phrases-total').textContent = phrasesTotal;
    document.getElementById('reading-total').textContent = rd.readings.length;
  } catch (e) {
    console.warn('모듈 카운트 로드 실패:', e);
  }
}

// ============================================
// 이벤트 바인딩
// ============================================
function bindEvents() {
  // 모든 [data-screen] 요소를 화면 전환 트리거로
  document.querySelectorAll('[data-screen]').forEach(el => {
    el.addEventListener('click', () => {
      showScreen(el.dataset.screen);
    });
  });
  
  // "단어 학습 시작" CTA
  document.getElementById('start-vocab-btn').addEventListener('click', () => {
    showScreen('vocab');
  });
  
  // 플래시카드 클릭 → 뒤집기
  document.getElementById('flashcard').addEventListener('click', flipCard);
  
  // 평가 버튼들
  document.querySelectorAll('.rating-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      handleRating(btn.dataset.rating);
    });
  });
  
  // 문법 모듈 이벤트
  Grammar.bindEvents();
  
  // "더 학습하기" 버튼들
  document.getElementById('study-more-new').addEventListener('click', () => {
    startCustomSession(getMoreNewWords(10), 'new');
  });
  document.getElementById('study-more-new-done').addEventListener('click', () => {
    startCustomSession(getMoreNewWords(10), 'new');
  });
  document.getElementById('study-review-all').addEventListener('click', () => {
    startCustomSession(getReviewAhead(10), 'review');
  });
  
  // 오프라인 감지
  window.addEventListener('online',  () => updateOfflineUI(false));
  window.addEventListener('offline', () => updateOfflineUI(true));
  updateOfflineUI(!navigator.onLine);
}

function updateOfflineUI(isOffline) {
  const indicator = document.getElementById('offline-indicator');
  indicator.hidden = !isOffline;
}

// ============================================
// 초기화
// ============================================
async function init() {
  console.log('🇩🇪 Mein Deutsch 시작');
  
  loadProgress();
  await loadVocab();
  
  renderHome();
  bindEvents();
  
  // 설정 변경 시 홈 자동 갱신
  window.addEventListener('settings-changed', () => {
    renderHome();
  });
  
  // 단어 추가/삭제 시 vocab 다시 로드 + 홈 갱신
  window.addEventListener('vocab-changed', async () => {
    await loadVocab();
    renderHome();
  });
  
  state.ready = true;
  console.log('✓ 앱 준비 완료');
  
  // Service Worker 등록 (오프라인 지원)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js')
      .then(reg => console.log('✓ Service Worker 등록됨:', reg.scope))
      .catch(err => console.warn('Service Worker 등록 실패:', err));
  }
}

document.addEventListener('DOMContentLoaded', init);

// 개발자 도구에서 호출 가능하도록
window.__app = { state, saveProgress, loadProgress };
