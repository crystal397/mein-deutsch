/**
 * Mein Deutsch - 문법 모듈
 * 명사의 성(der/die/das) 드릴
 */

const Grammar = {
  data: null,
  session: { queue: [], idx: 0, correct: 0, wrong: 0, mistakes: [] },
};

Grammar.load = async function () {
  if (Grammar.data) return Grammar.data;
  const r = await fetch('data/grammar.json');
  Grammar.data = await r.json();
  return Grammar.data;
};

/** 배열 셔플 (Fisher-Yates) */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 새 세션 시작 */
Grammar.startSession = async function () {
  await Grammar.load();
  const questions = shuffle(Grammar.data.gender_drills.questions).slice(0, 10);
  Grammar.session = {
    queue: questions,
    idx: 0,
    correct: 0,
    wrong: 0,
    mistakes: [],
  };
  Grammar.renderCurrent();
};

/** 현재 문제 렌더 */
Grammar.renderCurrent = function () {
  const s = Grammar.session;
  const active = document.getElementById('grammar-active');
  const done = document.getElementById('grammar-done');
  
  if (s.idx >= s.queue.length) {
    active.hidden = true;
    done.hidden = false;
    Grammar.renderDone();
    return;
  }
  
  active.hidden = false;
  done.hidden = true;
  
  const q = s.queue[s.idx];
  document.getElementById('grammar-progress').textContent = `${s.idx + 1}/${s.queue.length}`;
  document.getElementById('grammar-word').textContent = q.word;
  document.getElementById('grammar-hint').textContent = q.hint;
  document.getElementById('grammar-ko').textContent = q.ko;
  
  // 피드백 숨김, 버튼 활성화
  document.getElementById('grammar-feedback').hidden = true;
  document.querySelectorAll('.gender-btn').forEach(btn => {
    btn.disabled = false;
    btn.classList.remove('correct', 'wrong');
  });
};

/** 답 선택 처리 */
Grammar.answer = function (selected) {
  const s = Grammar.session;
  const q = s.queue[s.idx];
  const isCorrect = selected === q.answer;
  
  if (isCorrect) {
    s.correct++;
  } else {
    s.wrong++;
    s.mistakes.push({ ...q, selected });
  }
  
  // 시각 피드백
  document.querySelectorAll('.gender-btn').forEach(btn => {
    btn.disabled = true;
    if (btn.dataset.gender === q.answer) btn.classList.add('correct');
    if (btn.dataset.gender === selected && !isCorrect) btn.classList.add('wrong');
  });
  
  // 피드백 메시지
  const fb = document.getElementById('grammar-feedback');
  const fbIcon = document.getElementById('grammar-feedback-icon');
  const fbText = document.getElementById('grammar-feedback-text');
  fb.hidden = false;
  if (isCorrect) {
    fb.className = 'grammar-feedback correct';
    fbIcon.textContent = '✨';
    fbText.textContent = `정답! ${q.answer} ${q.word}`;
  } else {
    fb.className = 'grammar-feedback wrong';
    fbIcon.textContent = '😅';
    fbText.textContent = `정답은 ${q.answer} ${q.word}`;
  }
  
  // 다음 문제 (1.2초 후)
  setTimeout(() => {
    s.idx++;
    Grammar.renderCurrent();
  }, 1200);
};

/** 완료 화면 */
Grammar.renderDone = function () {
  const s = Grammar.session;
  const total = s.correct + s.wrong;
  const rate = total > 0 ? Math.round((s.correct / total) * 100) : 0;
  
  document.getElementById('grammar-done-rate').textContent = `${rate}%`;
  document.getElementById('grammar-done-correct').textContent = s.correct;
  document.getElementById('grammar-done-wrong').textContent = s.wrong;
  
  // 틀린 단어 리스트
  const mistakesBox = document.getElementById('grammar-mistakes');
  if (s.mistakes.length === 0) {
    mistakesBox.innerHTML = '<p style="text-align:center; color: var(--ink-soft);">완벽해요! 🎉</p>';
  } else {
    mistakesBox.innerHTML = `
      <p style="font-size: 0.85rem; color: var(--ink-soft); margin-bottom: 12px;">틀린 단어들:</p>
      ${s.mistakes.map(m => `
        <div class="mistake-row">
          <div>
            <div class="mistake-de"><strong>${m.answer}</strong> ${m.word}</div>
            <div class="mistake-ko">${m.ko}</div>
          </div>
          <div class="mistake-selected">눌렀던 답: ${m.selected}</div>
        </div>
      `).join('')}
    `;
  }
};

Grammar.bindEvents = function () {
  document.querySelectorAll('.gender-btn').forEach(btn => {
    btn.addEventListener('click', () => Grammar.answer(btn.dataset.gender));
  });
  document.getElementById('grammar-restart').addEventListener('click', () => {
    Grammar.startSession();
  });
};

if (typeof window !== 'undefined') {
  window.Grammar = Grammar;
}
