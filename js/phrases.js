/**
 * Mein Deutsch - 회화 표현 모듈
 * 상황별 카테고리로 분류된 실용 표현
 */

const Phrases = {
  data: null,
  selectedCategory: null,
};

Phrases.load = async function () {
  if (Phrases.data) return Phrases.data;
  const r = await fetch('data/phrases.json');
  Phrases.data = await r.json();
  return Phrases.data;
};

Phrases.render = async function () {
  await Phrases.load();
  Phrases.renderCategoryList();
};

Phrases.renderCategoryList = function () {
  const container = document.getElementById('phrases-content');
  const cats = Phrases.data.categories;
  
  container.innerHTML = `
    <div class="phrases-cats">
      ${cats.map(c => `
        <button class="phrase-cat-btn" data-cat="${c.id}">
          <div class="cat-emoji">${c.emoji}</div>
          <div class="cat-info">
            <div class="cat-name">${c.name}</div>
            <div class="cat-count">${c.phrases.length}개 표현</div>
          </div>
          <div class="cat-arrow">→</div>
        </button>
      `).join('')}
    </div>
  `;
  
  container.querySelectorAll('.phrase-cat-btn').forEach(btn => {
    btn.addEventListener('click', () => Phrases.renderCategory(btn.dataset.cat));
  });
};

Phrases.renderCategory = function (catId) {
  const cat = Phrases.data.categories.find(c => c.id === catId);
  if (!cat) return;
  
  const container = document.getElementById('phrases-content');
  container.innerHTML = `
    <button class="phrase-back" id="phrase-back-to-cats">← 카테고리</button>
    <div class="phrase-cat-header">
      <div class="phrase-cat-emoji">${cat.emoji}</div>
      <h3>${cat.name}</h3>
    </div>
    <div class="phrase-list">
      ${cat.phrases.map((p, i) => `
        <div class="phrase-row" data-idx="${i}">
          <div class="phrase-de">${p.de}</div>
          <div class="phrase-ko-line">
            <span class="phrase-ko">${p.ko}</span>
            ${p.note ? `<span class="phrase-note">${p.note}</span>` : ''}
          </div>
        </div>
      `).join('')}
    </div>
  `;
  
  document.getElementById('phrase-back-to-cats').addEventListener('click', () => {
    Phrases.renderCategoryList();
  });
};

if (typeof window !== 'undefined') {
  window.Phrases = Phrases;
}
