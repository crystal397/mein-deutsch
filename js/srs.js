/**
 * SM-2 SRS (Spaced Repetition System) 알고리즘
 * 
 * Anki, SuperMemo 등이 사용하는 검증된 학습 알고리즘.
 * 사용자가 단어를 얼마나 잘 기억하는지에 따라 다음 복습 간격을 자동 계산.
 * 
 * 핵심 아이디어:
 * - 잘 외운 단어는 점점 덜 자주 보여줌 (1일 → 6일 → 15일 → 35일...)
 * - 틀린 단어는 즉시 다시 (오늘 안에 또 봄)
 * - "Ease factor"가 단어별 난이도를 기억 (어려운 단어는 간격이 천천히 늘어남)
 * 
 * 사용 예:
 *   const newProgress = updateSRS(card.progress, 'good');
 *   // newProgress = { interval: 6, ease: 2.5, nextReview: '2026-05-28', reps: 2 }
 */

const SRS = {
  RATINGS: {
    again: 0,
    hard:  1,
    good:  2,
    easy:  3,
  },
  
  RATING_LABELS: {
    again: { ko: '다시',   emoji: '😵', desc: '< 1분' },
    hard:  { ko: '어려워', emoji: '😅', desc: '~ 6분' },
    good:  { ko: '좋아',   emoji: '😊', desc: '~ 1일' },
    easy:  { ko: '쉬워',   emoji: '😎', desc: '~ 4일' },
  },
};

/**
 * 진도 초기값 - 한 번도 학습 안 한 단어의 SRS 상태.
 */
SRS.initialProgress = function () {
  return {
    interval: 0,        // 다음 복습까지 며칠
    ease: 2.5,          // 난이도 계수 (1.3 ~ 3.0+, 클수록 쉬운 단어)
    nextReview: todayISO(),
    reps: 0,            // 누적 복습 횟수
    lapses: 0,          // 누적 잊은 횟수
  };
};

/**
 * 평가에 따라 새 SRS 상태 계산.
 * 기존 progress는 변경하지 않고 새 객체를 반환 (불변성).
 * 
 * @param {Object} progress - 현재 진도 (없으면 초기값 사용)
 * @param {'again'|'hard'|'good'|'easy'} rating - 평가
 * @returns {Object} 새 진도
 */
SRS.update = function (progress, rating) {
  const p = progress ? { ...progress } : SRS.initialProgress();
  const now = new Date();
  
  if (rating === 'again') {
    // 잊었음 - 처음부터 다시
    p.interval = 0;
    p.lapses = (p.lapses || 0) + 1;
    p.ease = Math.max(1.3, p.ease - 0.2);  // 어려운 단어로 표시
    // "다시"는 1분 뒤 다시 봄 (오늘 안에 또 등장)
    p.nextReview = todayISO();
    p.dueMinutes = 1;
  } else {
    // 정답 처리
    if (p.reps === 0) {
      p.interval = rating === 'easy' ? 4 : 1;
    } else if (p.reps === 1) {
      p.interval = rating === 'hard' ? 3 : (rating === 'easy' ? 7 : 6);
    } else {
      // 본격적인 간격 확장
      const multiplier = rating === 'hard' ? 1.2 : (rating === 'easy' ? p.ease * 1.3 : p.ease);
      p.interval = Math.round(p.interval * multiplier);
    }
    
    // ease 조정
    if (rating === 'hard') {
      p.ease = Math.max(1.3, p.ease - 0.15);
    } else if (rating === 'easy') {
      p.ease = p.ease + 0.15;
    }
    // 'good'은 ease 변화 없음
    
    p.reps = (p.reps || 0) + 1;
    
    // 다음 복습 날짜 = 오늘 + interval일
    const next = new Date(now);
    next.setDate(next.getDate() + p.interval);
    p.nextReview = next.toISOString().split('T')[0];
    p.dueMinutes = null;
  }
  
  p.lastReview = todayISO();
  return p;
};

/**
 * 단어가 지금 복습 대상인지 확인.
 * - 진도 없음 → 새 단어 (true)
 * - nextReview <= 오늘 → 복습 시간 (true)
 */
SRS.isDue = function (progress) {
  if (!progress) return true;  // 새 단어
  return progress.nextReview <= todayISO();
};

/**
 * 사람이 읽을 수 있는 간격 텍스트.
 * 학습 평가 버튼 아래 "다음 복습까지 X" 라고 보여줄 때 사용.
 */
SRS.previewInterval = function (progress, rating) {
  const next = SRS.update(progress, rating);
  if (rating === 'again') return '< 1분';
  if (next.interval < 1) return '< 1일';
  if (next.interval === 1) return '1일';
  if (next.interval < 30) return `${next.interval}일`;
  if (next.interval < 365) return `${Math.round(next.interval / 30)}달`;
  return `${(next.interval / 365).toFixed(1)}년`;
};

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

// 모듈 노출 (script 태그로 로드되면 전역, ES module로 import 하면 export)
if (typeof window !== 'undefined') {
  window.SRS = SRS;
}
