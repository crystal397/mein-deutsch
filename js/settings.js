/**
 * Mein Deutsch - 설정 관리
 * 사용자 설정값을 localStorage에 저장/로드
 */

const Settings = {
  STORAGE_KEY: 'mein_deutsch_settings_v1',
  
  // 기본값
  DEFAULTS: {
    newWordsPerDay: 5,       // 하루 새 단어 제한 (0=무제한)
  },
};

/** 현재 설정 로드 (기본값과 병합) */
Settings.load = function () {
  try {
    const raw = localStorage.getItem(Settings.STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    return { ...Settings.DEFAULTS, ...saved };
  } catch (e) {
    console.warn('설정 로드 실패:', e);
    return { ...Settings.DEFAULTS };
  }
};

/** 설정 저장 */
Settings.save = function (newSettings) {
  try {
    const current = Settings.load();
    const merged = { ...current, ...newSettings };
    localStorage.setItem(Settings.STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch (e) {
    console.error('설정 저장 실패:', e);
    return Settings.load();
  }
};

/** 특정 키만 빠르게 읽기 */
Settings.get = function (key) {
  return Settings.load()[key];
};

/** 설정 화면 렌더링 */
Settings.render = function () {
  const container = document.getElementById('settings-content');
  if (!container) return;
  
  const cur = Settings.load();
  
  container.innerHTML = `
    <div class="settings-section">
      <h3 class="settings-section-title">📚 학습</h3>
      
      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-label">하루 새 단어 수</div>
          <div class="setting-desc">한 번도 학습한 적 없는 단어를 매일 몇 개씩 학습할지</div>
        </div>
      </div>
      
      <div class="setting-slider-row">
        <input 
          type="range" 
          id="setting-new-words" 
          min="0" 
          max="50" 
          step="1" 
          value="${cur.newWordsPerDay}"
          class="setting-slider"
        />
        <div class="setting-value-box">
          <span id="setting-new-words-value">${cur.newWordsPerDay}</span>
          <span class="setting-unit">개</span>
        </div>
      </div>
      
      <div class="setting-presets">
        <button class="preset-btn" data-value="0">제한 없음</button>
        <button class="preset-btn" data-value="3">3개</button>
        <button class="preset-btn" data-value="5">5개</button>
        <button class="preset-btn" data-value="10">10개</button>
        <button class="preset-btn" data-value="20">20개</button>
      </div>
      
      <p class="setting-hint" id="setting-hint">
        ${Settings.hintText(cur.newWordsPerDay)}
      </p>
    </div>
    
    <div class="settings-section">
      <h3 class="settings-section-title">💾 데이터</h3>
      <button class="settings-danger-btn" id="settings-reset-progress">
        🗑️ 학습 진도 초기화
      </button>
      <p class="setting-desc" style="margin-top: 8px;">
        모든 SRS 진도, 연속 학습일이 사라져요. 설정값은 유지됩니다.
      </p>
    </div>
  `;
  
  Settings.bindRenderEvents();
};

Settings.hintText = function (n) {
  if (n === 0) return '⚠️ 제한 없음 - 모든 새 단어가 한꺼번에 등장해요';
  if (n <= 3) return '🌱 천천히 - 부담 없는 페이스';
  if (n <= 10) return '🚶 적당한 페이스 - 가장 추천';
  if (n <= 20) return '🏃 빠른 페이스 - 집중 학습';
  return '🔥 매우 빠름 - 단기 집중에 적합';
};

/** 설정 화면 내부 이벤트 */
Settings.bindRenderEvents = function () {
  const slider = document.getElementById('setting-new-words');
  const valueLabel = document.getElementById('setting-new-words-value');
  const hint = document.getElementById('setting-hint');
  
  // 슬라이더 드래그
  slider.addEventListener('input', () => {
    const v = parseInt(slider.value, 10);
    valueLabel.textContent = v;
    hint.textContent = Settings.hintText(v);
  });
  
  // 손 뗄 때 저장
  slider.addEventListener('change', () => {
    const v = parseInt(slider.value, 10);
    Settings.save({ newWordsPerDay: v });
    // 홈 화면 due count 갱신을 위해 알림
    window.dispatchEvent(new Event('settings-changed'));
  });
  
  // 프리셋 버튼
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = parseInt(btn.dataset.value, 10);
      slider.value = v;
      valueLabel.textContent = v;
      hint.textContent = Settings.hintText(v);
      Settings.save({ newWordsPerDay: v });
      window.dispatchEvent(new Event('settings-changed'));
    });
  });
  
  // 진도 초기화
  document.getElementById('settings-reset-progress').addEventListener('click', () => {
    if (!confirm('정말 모든 학습 진도를 초기화할까요?\n\n이 작업은 되돌릴 수 없어요.')) return;
    localStorage.removeItem('mein_deutsch_progress_v1');
    alert('진도 초기화 완료. 페이지를 새로고침합니다.');
    location.reload();
  });
};

if (typeof window !== 'undefined') {
  window.Settings = Settings;
}
