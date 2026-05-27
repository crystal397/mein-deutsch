/**
 * Mein Deutsch - 내 단어 관리
 * 단어 직접 추가, 내가 추가한 단어 목록, 편집/삭제
 */

const MyWords = {};

MyWords.render = function () {
  const container = document.getElementById('mywords-content');
  if (!container) return;
  
  const userWords = VocabStore.loadUserWords();
  
  container.innerHTML = `
    <button class="cta-primary mywords-add-btn" id="mywords-show-form">
      ➕ 새 단어 추가하기
    </button>
    
    <div class="mywords-form" id="mywords-form" hidden>
      <h3 class="mywords-form-title">새 단어 추가 ✏️</h3>
      
      <div class="form-row">
        <label class="form-label">독일어 *</label>
        <input type="text" id="mw-word" placeholder="Haus" class="form-input" autocomplete="off" />
      </div>
      
      <div class="form-row">
        <label class="form-label">관사 (명사일 때)</label>
        <div class="article-buttons">
          <button type="button" class="art-btn" data-art="">없음</button>
          <button type="button" class="art-btn" data-art="der">der</button>
          <button type="button" class="art-btn" data-art="die">die</button>
          <button type="button" class="art-btn" data-art="das">das</button>
        </div>
        <input type="hidden" id="mw-article" value="" />
      </div>
      
      <div class="form-row">
        <label class="form-label">복수형 (선택)</label>
        <input type="text" id="mw-plural" placeholder="Häuser" class="form-input" autocomplete="off" />
      </div>
      
      <div class="form-row">
        <label class="form-label">한국어 뜻 *</label>
        <input type="text" id="mw-meaning" placeholder="집" class="form-input" autocomplete="off" />
      </div>
      
      <div class="form-row">
        <label class="form-label">레벨</label>
        <div class="level-buttons">
          <button type="button" class="lvl-btn active" data-lvl="A1">A1</button>
          <button type="button" class="lvl-btn" data-lvl="A2">A2</button>
          <button type="button" class="lvl-btn" data-lvl="B1">B1</button>
          <button type="button" class="lvl-btn" data-lvl="B2">B2</button>
        </div>
        <input type="hidden" id="mw-level" value="A1" />
      </div>
      
      <div class="form-row">
        <label class="form-label">예문 (선택)</label>
        <input type="text" id="mw-example-de" placeholder="Das Haus ist groß." class="form-input" autocomplete="off" />
        <input type="text" id="mw-example-ko" placeholder="그 집은 크다." class="form-input" autocomplete="off" style="margin-top: 8px;" />
      </div>
      
      <div class="form-actions">
        <button class="cta-secondary" id="mw-cancel">취소</button>
        <button class="cta-primary" id="mw-save">추가하기 ✨</button>
      </div>
      
      <div id="mw-error" class="form-error" hidden></div>
    </div>
    
    <h3 class="mywords-list-title">
      내가 추가한 단어 (${userWords.length}개)
    </h3>
    
    <div class="mywords-list" id="mywords-list">
      ${userWords.length === 0 ? `
        <div class="empty-state" style="margin-top: 0;">
          <span class="empty-icon">📝</span>
          <p>아직 추가한 단어가 없어요</p>
          <span class="empty-meta">위의 버튼으로 단어를 추가해보세요!</span>
        </div>
      ` : userWords.slice().reverse().map(w => `
        <div class="mw-item" data-id="${w.id}">
          <div class="mw-item-info">
            <div class="mw-item-de">
              ${w.article ? `<span class="mw-article">${w.article}</span>` : ''}
              ${w.word}
              ${w.plural ? `<span class="mw-plural">· ${w.plural}</span>` : ''}
            </div>
            <div class="mw-item-ko">${w.meaning_ko}</div>
            <div class="mw-item-meta">
              <span class="mw-level-badge">${w.level}</span>
              <span class="mw-added-date">${w.addedAt}</span>
            </div>
          </div>
          <button class="mw-delete-btn" data-id="${w.id}" title="삭제">🗑️</button>
        </div>
      `).join('')}
    </div>
  `;
  
  MyWords.bindEvents();
};

MyWords.bindEvents = function () {
  // 추가 폼 토글
  const form = document.getElementById('mywords-form');
  document.getElementById('mywords-show-form').addEventListener('click', () => {
    form.hidden = false;
    document.getElementById('mywords-show-form').hidden = true;
    document.getElementById('mw-word').focus();
  });
  
  document.getElementById('mw-cancel').addEventListener('click', () => {
    MyWords.resetForm();
    form.hidden = true;
    document.getElementById('mywords-show-form').hidden = false;
  });
  
  // 관사 선택
  document.querySelectorAll('.art-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.art-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('mw-article').value = btn.dataset.art;
    });
  });
  
  // 레벨 선택
  document.querySelectorAll('.lvl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.lvl-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('mw-level').value = btn.dataset.lvl;
    });
  });
  
  // 저장
  document.getElementById('mw-save').addEventListener('click', MyWords.save);
  
  // Enter로 저장
  ['mw-word', 'mw-meaning', 'mw-example-ko'].forEach(id => {
    document.getElementById(id).addEventListener('keypress', (e) => {
      if (e.key === 'Enter') MyWords.save();
    });
  });
  
  // 삭제 버튼
  document.querySelectorAll('.mw-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => MyWords.handleDelete(btn.dataset.id));
  });
};

MyWords.resetForm = function () {
  document.getElementById('mw-word').value = '';
  document.getElementById('mw-article').value = '';
  document.getElementById('mw-plural').value = '';
  document.getElementById('mw-meaning').value = '';
  document.getElementById('mw-level').value = 'A1';
  document.getElementById('mw-example-de').value = '';
  document.getElementById('mw-example-ko').value = '';
  document.getElementById('mw-error').hidden = true;
  
  document.querySelectorAll('.art-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.art-btn[data-art=""]').classList.add('active');
  document.querySelectorAll('.lvl-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.lvl-btn[data-lvl="A1"]').classList.add('active');
};

MyWords.showError = function (msg) {
  const err = document.getElementById('mw-error');
  err.textContent = msg;
  err.hidden = false;
};

MyWords.save = function () {
  const word = document.getElementById('mw-word').value.trim();
  const meaning = document.getElementById('mw-meaning').value.trim();
  const article = document.getElementById('mw-article').value;
  const plural = document.getElementById('mw-plural').value.trim();
  const level = document.getElementById('mw-level').value;
  const exDe = document.getElementById('mw-example-de').value.trim();
  const exKo = document.getElementById('mw-example-ko').value.trim();
  
  if (!word) {
    MyWords.showError('독일어를 입력해주세요');
    return;
  }
  if (!meaning) {
    MyWords.showError('한국어 뜻을 입력해주세요');
    return;
  }
  
  // 품사 자동 판단
  let pos = 'other';
  if (article) pos = 'noun';
  else if (/^[a-zäöüß]+(en|eln|ern)$/.test(word.toLowerCase())) pos = 'verb';
  
  const entry = {
    word, meaning_ko: meaning, article, plural, level, pos,
    examples: (exDe && exKo) ? [{ de: exDe, ko: exKo }] : [],
  };
  
  const result = VocabStore.add(entry);
  if (!result.ok) {
    MyWords.showError(result.reason);
    return;
  }
  
  // 성공 → 메인 앱에 알림 (vocab 다시 로드)
  window.dispatchEvent(new Event('vocab-changed'));
  
  // 화면 갱신
  MyWords.render();
};

MyWords.handleDelete = function (id) {
  if (!confirm('이 단어를 삭제할까요?\n학습 진도도 함께 사라져요.')) return;
  
  const result = VocabStore.remove(id);
  if (!result.ok) {
    alert(result.reason);
    return;
  }
  
  // 진도도 삭제
  if (window.__app && window.__app.state.progress[id]) {
    delete window.__app.state.progress[id];
    window.__app.saveProgress();
  }
  
  window.dispatchEvent(new Event('vocab-changed'));
  MyWords.render();
};

if (typeof window !== 'undefined') {
  window.MyWords = MyWords;
}
