/**
 * Mein Deutsch - 학습 통계 모듈
 * 
 * 단어 학습 진도(state.progress)를 분석해서 다양한 통계를 제공.
 * - 연속 학습 일수 (streak)
 * - 레벨별 진도
 * - 어려운 단어 Top
 * - 최근 7일 학습량 그래프
 */

const Stats = {};

/**
 * 전체 통계 한 번에 계산
 */
Stats.computeAll = function (vocab, progress) {
  return {
    totalWords: vocab.length,
    learnedCount: Stats.learnedCount(progress),
    masteredCount: Stats.masteredCount(progress),
    dueToday: Stats.dueToday(vocab, progress),
    streak: Stats.streak(progress),
    byLevel: Stats.byLevel(vocab, progress),
    hardestWords: Stats.hardestWords(vocab, progress, 5),
    last7Days: Stats.last7Days(progress),
  };
};

/** 한 번이라도 학습한 단어 수 */
Stats.learnedCount = function (progress) {
  return Object.keys(progress).filter(k => !k.startsWith('_')).length;
};

/** 마스터한 단어 수 (interval >= 21일) */
Stats.masteredCount = function (progress) {
  return Object.entries(progress)
    .filter(([k, p]) => !k.startsWith('_') && p.interval >= 21)
    .length;
};

/** 오늘 복습할 단어 수 */
Stats.dueToday = function (vocab, progress) {
  const today = new Date().toISOString().split('T')[0];
  const newLimit = (typeof Settings !== 'undefined') ? Settings.get('newWordsPerDay') : 5;
  let count = 0;
  let newCount = 0;
  for (const word of vocab) {
    const p = progress[word.id];
    if (!p) {
      if (newLimit === 0 || newCount < newLimit) {
        count++;
        newCount++;
      }
    } else if (p.nextReview <= today) {
      count++;
    }
  }
  return count;
};

/** 연속 학습 일수 */
Stats.streak = function (progress) {
  const dates = new Set();
  for (const [k, p] of Object.entries(progress)) {
    if (k.startsWith('_')) continue;
    if (p.lastReview) dates.add(p.lastReview);
  }
  
  if (dates.size === 0) return 0;
  
  let streak = 0;
  const today = new Date();
  
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().split('T')[0];
    if (dates.has(iso)) {
      streak++;
    } else if (i === 0) {
      continue;  // 오늘 아직 학습 안 했어도 어제부터 카운트
    } else {
      break;
    }
  }
  return streak;
};

/** 레벨별 진도 (학습/총개수) */
Stats.byLevel = function (vocab, progress) {
  const stats = {};
  for (const word of vocab) {
    const lvl = word.level || 'A1';
    if (!stats[lvl]) stats[lvl] = { total: 0, learned: 0, mastered: 0 };
    stats[lvl].total++;
    const p = progress[word.id];
    if (p) {
      stats[lvl].learned++;
      if (p.interval >= 21) stats[lvl].mastered++;
    }
  }
  return stats;
};

/** 어려운 단어 Top N (lapses 많은 순) */
Stats.hardestWords = function (vocab, progress, n = 5) {
  const result = [];
  for (const word of vocab) {
    const p = progress[word.id];
    if (!p || (p.lapses || 0) === 0) continue;
    result.push({
      word: word.word,
      article: word.article,
      meaning_ko: word.meaning_ko,
      lapses: p.lapses,
      ease: p.ease,
    });
  }
  return result
    .sort((a, b) => b.lapses - a.lapses || a.ease - b.ease)
    .slice(0, n);
};

/** 최근 7일 학습량 (lastReview 기반) */
Stats.last7Days = function (progress) {
  const counts = {};
  const today = new Date();
  
  // 7일 키 초기화
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    counts[d.toISOString().split('T')[0]] = 0;
  }
  
  for (const [k, p] of Object.entries(progress)) {
    if (k.startsWith('_')) continue;
    if (p.lastReview && counts[p.lastReview] !== undefined) {
      counts[p.lastReview]++;
    }
  }
  
  return Object.entries(counts).map(([date, count]) => ({
    date,
    count,
    label: new Date(date).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }),
  }));
};

/**
 * 통계 화면 렌더링
 */
Stats.render = function (containerId, vocab, progress) {
  const data = Stats.computeAll(vocab, progress);
  const container = document.getElementById(containerId);
  if (!container) return;
  
  const maxBar = Math.max(1, ...data.last7Days.map(d => d.count));
  
  container.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card stat-streak">
        <div class="stat-emoji">🔥</div>
        <div class="stat-value">${data.streak}</div>
        <div class="stat-label">연속 학습</div>
      </div>
      <div class="stat-card stat-learned">
        <div class="stat-emoji">📚</div>
        <div class="stat-value">${data.learnedCount}</div>
        <div class="stat-label">학습한 단어</div>
      </div>
      <div class="stat-card stat-mastered">
        <div class="stat-emoji">🏆</div>
        <div class="stat-value">${data.masteredCount}</div>
        <div class="stat-label">마스터한 단어</div>
      </div>
      <div class="stat-card stat-due">
        <div class="stat-emoji">⏰</div>
        <div class="stat-value">${data.dueToday}</div>
        <div class="stat-label">오늘 복습할</div>
      </div>
    </div>

    <h3 class="stats-subtitle">최근 7일 📅</h3>
    <div class="bar-chart">
      ${data.last7Days.map(d => `
        <div class="bar-col">
          <div class="bar-value">${d.count || ''}</div>
          <div class="bar" style="height: ${(d.count / maxBar) * 100}%"></div>
          <div class="bar-label">${d.label}</div>
        </div>
      `).join('')}
    </div>

    <h3 class="stats-subtitle">레벨별 진도 🎯</h3>
    <div class="level-bars">
      ${Object.entries(data.byLevel).sort().map(([lvl, s]) => {
        const pct = s.total > 0 ? Math.round((s.learned / s.total) * 100) : 0;
        const masterPct = s.total > 0 ? Math.round((s.mastered / s.total) * 100) : 0;
        return `
          <div class="level-row">
            <div class="level-row-header">
              <span class="level-name">${lvl}</span>
              <span class="level-count">${s.learned}/${s.total} (${pct}%)</span>
            </div>
            <div class="level-bar-bg">
              <div class="level-bar-mastered" style="width: ${masterPct}%"></div>
              <div class="level-bar-learned" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    ${data.hardestWords.length > 0 ? `
      <h3 class="stats-subtitle">어려운 단어 😅</h3>
      <div class="hard-words">
        ${data.hardestWords.map(w => `
          <div class="hard-word-row">
            <div class="hard-word-info">
              <div class="hard-word-de">${w.article} ${w.word}</div>
              <div class="hard-word-ko">${w.meaning_ko}</div>
            </div>
            <div class="hard-word-meta">
              <span class="hard-word-lapses">잊은 횟수 ${w.lapses}</span>
            </div>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;
};

if (typeof window !== 'undefined') {
  window.Stats = Stats;
}
