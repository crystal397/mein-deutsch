/**
 * Mein Deutsch - 단어 저장소
 * 
 * 두 출처의 단어를 합쳐서 관리:
 * 1. vocab.json (정적, fetch_wokabulary.py로 생성)
 * 2. localStorage의 사용자 추가 단어 (앱에서 직접 입력)
 * 
 * 사용자 추가 단어는 ID가 'u_xxx' 형식으로 시작 (구분)
 */

const VocabStore = {
  USER_KEY: 'mein_deutsch_user_words_v1',
};

/** vocab.json 로드 */
VocabStore.loadStatic = async function () {
  try {
    const r = await fetch('data/vocab.json');
    if (!r.ok) throw new Error('vocab.json 로드 실패');
    return await r.json();
  } catch (e) {
    console.error('정적 vocab 로드 실패:', e);
    return [];
  }
};

/** 사용자 추가 단어 로드 */
VocabStore.loadUserWords = function () {
  try {
    const raw = localStorage.getItem(VocabStore.USER_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.warn('사용자 단어 로드 실패:', e);
    return [];
  }
};

/** 사용자 단어 저장 (전체 덮어쓰기) */
VocabStore.saveUserWords = function (words) {
  try {
    localStorage.setItem(VocabStore.USER_KEY, JSON.stringify(words));
    return true;
  } catch (e) {
    console.error('사용자 단어 저장 실패:', e);
    return false;
  }
};

/** 통합된 전체 단어 목록 (정적 + 사용자) */
VocabStore.loadAll = async function () {
  const staticWords = await VocabStore.loadStatic();
  const userWords = VocabStore.loadUserWords();
  return [...staticWords, ...userWords];
};

/** 새 단어 추가 */
VocabStore.add = function (entry) {
  const userWords = VocabStore.loadUserWords();
  
  // 중복 체크 (단어 + 한국어 뜻)
  const exists = userWords.find(w => 
    w.word.toLowerCase() === entry.word.toLowerCase()
  );
  if (exists) {
    return { ok: false, reason: '이미 추가된 단어예요' };
  }
  
  const today = new Date().toISOString().split('T')[0];
  const newId = `u_${Date.now()}`;
  const newWord = {
    id: newId,
    word: entry.word.trim(),
    article: entry.article || '',
    plural: entry.plural || '',
    meaning_ko: entry.meaning_ko.trim(),
    level: entry.level || 'A1',
    topic: entry.topic || '직접 추가',
    pos: entry.pos || 'other',
    examples: entry.examples || [],
    isUserAdded: true,
    addedAt: today,
    srs: {
      interval: 0,
      ease: 2.5,
      nextReview: today,
      reps: 0,
    },
  };
  
  userWords.push(newWord);
  VocabStore.saveUserWords(userWords);
  return { ok: true, word: newWord };
};

/** 사용자 단어 삭제 */
VocabStore.remove = function (id) {
  if (!id.startsWith('u_')) {
    return { ok: false, reason: '직접 추가한 단어만 삭제할 수 있어요' };
  }
  const userWords = VocabStore.loadUserWords();
  const filtered = userWords.filter(w => w.id !== id);
  VocabStore.saveUserWords(filtered);
  return { ok: true };
};

/** 사용자 단어 편집 */
VocabStore.update = function (id, updates) {
  if (!id.startsWith('u_')) {
    return { ok: false, reason: '직접 추가한 단어만 편집할 수 있어요' };
  }
  const userWords = VocabStore.loadUserWords();
  const idx = userWords.findIndex(w => w.id === id);
  if (idx < 0) return { ok: false, reason: '단어를 찾을 수 없어요' };
  
  userWords[idx] = { ...userWords[idx], ...updates };
  VocabStore.saveUserWords(userWords);
  return { ok: true, word: userWords[idx] };
};

if (typeof window !== 'undefined') {
  window.VocabStore = VocabStore;
}
