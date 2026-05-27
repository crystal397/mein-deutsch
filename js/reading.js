/**
 * Mein Deutsch - 읽기 모듈
 * 짧은 독일어 글 + 단어 클릭 시 뜻 표시
 */

const Reading = {
  data: null,
  current: null,
};

Reading.load = async function () {
  if (Reading.data) return Reading.data;
  const r = await fetch('data/readings.json');
  Reading.data = await r.json();
  return Reading.data;
};

Reading.render = async function () {
  await Reading.load();
  Reading.renderList();
};

Reading.renderList = function () {
  const container = document.getElementById('reading-content');
  container.innerHTML = `
    <div class="reading-list">
      ${Reading.data.readings.map(r => `
        <button class="reading-item" data-id="${r.id}">
          <div class="reading-item-header">
            <span class="reading-level">${r.level}</span>
            <span class="reading-time">⏱ ${r.minutes}분</span>
          </div>
          <div class="reading-item-title">${r.title}</div>
          <div class="reading-item-title-ko">${r.title_ko}</div>
        </button>
      `).join('')}
    </div>
  `;
  
  container.querySelectorAll('.reading-item').forEach(btn => {
    btn.addEventListener('click', () => Reading.renderArticle(btn.dataset.id));
  });
};

Reading.renderArticle = function (id) {
  const article = Reading.data.readings.find(r => r.id === id);
  if (!article) return;
  Reading.current = article;
  
  // 단어를 클릭 가능한 토큰으로 변환
  const vocabMap = {};
  for (const v of article.vocab) {
    const key = v.de.split(' ')[0].toLowerCase();  // "stehe ... auf" → "stehe"
    vocabMap[key] = v;
    // 동사 분리형도 매핑
    const parts = v.de.split(/\s+/);
    if (parts.length > 1) {
      for (const p of parts) {
        const cleanP = p.replace(/[^a-zäöüß]/gi, '').toLowerCase();
        if (cleanP.length > 1) vocabMap[cleanP] = v;
      }
    }
  }
  
  // 텍스트에서 단어 토큰화 + 클릭 핸들러 부착
  const tokenized = article.text.split(/(\s+|[.,!?])/).map(token => {
    const cleanToken = token.replace(/[^a-zäöüßA-ZÄÖÜß]/g, '').toLowerCase();
    if (vocabMap[cleanToken]) {
      return `<span class="word-clickable" data-key="${cleanToken}">${token}</span>`;
    }
    return token;
  }).join('');
  
  const container = document.getElementById('reading-content');
  container.innerHTML = `
    <button class="phrase-back" id="reading-back">← 목록</button>
    <div class="reading-article-header">
      <span class="reading-level">${article.level}</span>
      <span class="reading-time">⏱ ${article.minutes}분</span>
    </div>
    <h3 class="reading-article-title">${article.title}</h3>
    <p class="reading-article-title-ko">${article.title_ko}</p>
    
    <div class="reading-hint">💡 파란 단어를 탭하면 뜻이 나와요</div>
    
    <div class="reading-body" id="reading-body">${tokenized}</div>
    
    <button class="reading-toggle-translation" id="reading-toggle">
      🇰🇷 전체 번역 보기
    </button>
    <div class="reading-translation" id="reading-translation" hidden>
      ${article.translation}
    </div>
    
    <div id="word-popup" class="word-popup" hidden>
      <div class="word-popup-de" id="popup-de"></div>
      <div class="word-popup-ko" id="popup-ko"></div>
      <button class="word-popup-close" id="popup-close">✕</button>
    </div>
  `;
  
  // 이벤트 바인딩
  document.getElementById('reading-back').addEventListener('click', () => {
    Reading.renderList();
  });
  
  document.querySelectorAll('.word-clickable').forEach(span => {
    span.addEventListener('click', (e) => {
      const key = span.dataset.key;
      const vocab = vocabMap[key];
      if (vocab) Reading.showPopup(vocab, e.clientY);
    });
  });
  
  const toggle = document.getElementById('reading-toggle');
  toggle.addEventListener('click', () => {
    const tr = document.getElementById('reading-translation');
    tr.hidden = !tr.hidden;
    toggle.textContent = tr.hidden 
      ? '🇰🇷 전체 번역 보기' 
      : '🇰🇷 번역 숨기기';
  });
  
  document.getElementById('popup-close').addEventListener('click', () => {
    document.getElementById('word-popup').hidden = true;
  });
};

Reading.showPopup = function (vocab, clickY) {
  const popup = document.getElementById('word-popup');
  document.getElementById('popup-de').textContent = vocab.de;
  document.getElementById('popup-ko').textContent = vocab.ko;
  popup.hidden = false;
};

if (typeof window !== 'undefined') {
  window.Reading = Reading;
}
