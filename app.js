// WORDS: [day, 영어, 한글 뜻] 목록 (words.js)
const $ = (id) => document.getElementById(id);
const DAYS = [...new Set(WORDS.map((w) => w[0]))].sort((a, b) => a - b);
const dayLabel = (d) => 'Day ' + String(d).padStart(2, '0');

/* 🔊 발음 듣기: 휴대폰에 들어 있는 읽어주기 기능(무료)을 쓴다 */
const CAN_SPEAK = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
if (!CAN_SPEAK) document.documentElement.classList.add('no-speak'); // 지원 안 하면 🔊 버튼을 숨긴다
// 읽기 좋게 다듬기: ⓝ·ⓥ-ing·~ 같은 기호와 [ ] 안 대체어는 빼고, ( )는 괄호만 뺀다
function sayText(t) {
  return String(t).split('=')[0]
    .replace(/\[[^\]]*\]/g, ' ').replace(/[ⓐ-ⓩ](-ing)?/g, ' ').replace(/[~…]|\.\.\./g, ' ')
    .replace(/[()]/g, ' ').replace(/\//g, ', ').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
}
function speak(text) {
  if (!CAN_SPEAK) return;
  const u = new SpeechSynthesisUtterance(sayText(text));
  u.lang = 'en-US';
  u.rate = 0.9;
  const v = speechSynthesis.getVoices().find((x) => /^en(-|_)US/i.test(x.lang)) ||
            speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function show(id) {
  // 프로필 필수: 프로필 없이 첫 화면으로 가려 하면 프로필 만들기 화면으로 (profile.js)
  if (id === 'home' && typeof me === 'function' && !me()) { renderProfilePage(); return; }
  ['home', 'quiz', 'result', 'sheet', 'profilePage', 'notePage', 'quick'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
  window.scrollTo(0, 0);
}

/* ---------- 시작 화면 ---------- */
function fillDays() {
  for (const sel of [$('dayFrom'), $('dayTo')]) {
    sel.innerHTML = DAYS.map((d) => `<option value="${d}">${dayLabel(d)}</option>`).join('');
  }
  $('dayFrom').value = DAYS[0];
  $('dayTo').value = DAYS[0];
}

function range() {
  let a = +$('dayFrom').value, b = +$('dayTo').value;
  if (a > b) [a, b] = [b, a];
  return [a, b];
}
// 숙어: 각 Day 맨 앞에 모여 있는 두 단어 이상의 표현 (구동사 포함)
// Day 중간의 side effect 같은 명사는 앞쪽 묶음이 아니라서 빠진다
const IDIOMS = new Set();
(function markIdioms() {
  let day = null, front = false;
  for (const w of WORDS) {
    if (w[0] !== day) { day = w[0]; front = true; }
    if (front && /\s/.test(w[1].replace(/ⓝ|ⓥ/g, '').trim())) IDIOMS.add(w);
    else front = false;
  }
})();
let wordType = 'all'; // 'idiom' 숙어만 / 'word' 단어만 (숙어 빼고) / 'all' 전체

// Day별 암기율에서 여러 Day를 골랐을 때 (예: 19, 29, 30). 비어 있으면 시작~끝 범위를 쓴다
let pickDays = new Set();
// 고른 Day 목록을 짧게: [19, 29, 30] → "19, 29~30"
function dayListText(days) {
  const runs = [];
  for (const d of [...days].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1];
    if (last && d === last[1] + 1) last[1] = d; else runs.push([d, d]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : `${a}~${b}`)).join(', ');
}
// 범위 고르는 방법: 'pick' 직접 고르기(암기율 표에서 Day 누르기) / 'range' 연속 범위(시작~끝)
let rangeMode = 'pick'; // 기본값: 직접 고르기
function setRangeMode(m) {
  rangeMode = m;
  document.querySelectorAll('#rangeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  $('pickBox').classList.toggle('hidden', m !== 'pick');
  $('rangeRow').classList.toggle('hidden', m !== 'range');
  if (typeof syncDayPicks === 'function') syncDayPicks(); // 암기율 칸 체크 표시 맞추기 (profile.js)
  updateCount();
}
function setPickDays(days) {
  pickDays = new Set(days);
  $('pickText').textContent = pickDays.size ? dayListText(pickDays) : '아직 없어요';
  $('pickClear').classList.toggle('hidden', !pickDays.size);
  $('pickInfo').classList.toggle('hidden', !pickDays.size);
  if (typeof syncDayPicks === 'function') syncDayPicks();
  updateCount();
}

function pool() {
  const [a, b] = range();
  const inRange = rangeMode === 'pick' ? (w) => pickDays.has(w[0]) : (w) => w[0] >= a && w[0] <= b;
  return WORDS.filter((w) => inRange(w) &&
    (wordType === 'all' || (wordType === 'idiom') === IDIOMS.has(w)));
}
function rangeText() {
  const [a, b] = range();
  const days = rangeMode === 'pick' ? `Day ${dayListText(pickDays)}`
    : a === b ? dayLabel(a) : `${dayLabel(a)} ~ ${dayLabel(b)}`;
  return wordType === 'idiom' ? `${days} · 숙어` : wordType === 'word' ? `${days} · 단어` : days;
}
function setWordType(t) {
  wordType = t;
  document.querySelectorAll('#typeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.type === t));
  updateCount();
}
// 출제 단어 설명(?) 열고 닫기
$('typeHelpBtn').addEventListener('click', () => {
  const open = $('typeHelp').classList.toggle('hidden') === false;
  $('typeHelpBtn').classList.toggle('on', open);
});
$('typeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) setWordType(b.dataset.type);
});

function updateCount() {
  const n = pool().length;
  $('poolCount').textContent = n;
  $('count').max = n;
  const c = +$('count').value;
  $('useCount').textContent = Math.min(Math.max(0, Math.floor(c) || 0), n); // 실제로 나올 문제 수 / 선택된 범위의 단어 수
  $('pickWarn').classList.toggle('hidden', !(rangeMode === 'pick' && pickDays.size === 0));
  $('countWarn').innerHTML = ''; // 앞 숫자(나올 문제 수)/뒤 숫자(범위 단어 수)로 보여 주므로 따로 안내하지 않음
}

function wantedCount() {
  const n = pool().length;
  const c = Math.floor(+$('count').value) || 0;
  return Math.max(1, Math.min(c, n));
}

$('dayFrom').addEventListener('change', () => {
  if (+$('dayTo').value < +$('dayFrom').value) $('dayTo').value = $('dayFrom').value;
  setRangeMode('range');
});
$('dayTo').addEventListener('change', () => {
  if (+$('dayFrom').value > +$('dayTo').value) $('dayFrom').value = $('dayTo').value;
  setRangeMode('range');
});
$('pickClear').addEventListener('click', () => setPickDays([]));
$('rangeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) setRangeMode(b.dataset.mode);
});
$('count').addEventListener('input', updateCount);
document.querySelectorAll('.chip[data-n]').forEach((b) =>
  b.addEventListener('click', () => { $('count').value = b.dataset.n; updateCount(); })
);
document.querySelectorAll('.step-btn').forEach((b) =>
  b.addEventListener('click', () => {
    const n = pool().length;
    const c = (Math.floor(+$('count').value) || 0) + +b.dataset.d;
    $('count').value = n ? Math.max(1, Math.min(c, n)) : Math.max(1, c); // 아직 범위를 안 골랐으면 그대로 더하기만
    updateCount();
  })
);
$('allBtn').addEventListener('click', () => { $('count').value = pool().length; updateCount(); });

/* ---------- 카드 테스트 ---------- */
// 단어를 보고 뜻을 떠올린 뒤, 정답을 확인하고 스스로 맞음 / 헷갈림 / 틀림을 고른다
let quiz = null;

// from: 테스트를 시작한 화면 ('home' 첫 화면 / 'note' 오답 노트) — 그만하기·결과 화면에서 그 화면으로 돌아간다
function startQuiz(words, from) {
  if (!words.length) return;
  if (!pfBeforeStart()) return; // 이어 풀던 테스트가 있으면 확인 (profile.js)
  quiz = { words, i: 0, marks: [], revealed: false, from: from || 'home' };
  pfStart(quiz);
  show('quiz');
  renderCard();
}

function renderCard() {
  const total = quiz.words.length;
  $('undoBtn').classList.toggle('hidden', quiz.i === 0);
  const w = quiz.words[quiz.i];
  quiz.revealed = false;
  $('progressText').textContent = `${quiz.i + 1} / ${total}`;
  $('progressBar').style.width = (quiz.i / total) * 100 + '%';
  $('qWord').textContent = w[1];
  $('qMeaning').textContent = w[2];
  $('qMeaning').classList.add('hidden');
  $('tapHint').classList.remove('hidden');
  $('flashcard').classList.remove('revealed');
  $('markBtns').classList.add('hidden');
}

function reveal() {
  if (quiz.revealed) return;
  quiz.revealed = true;
  quiz.revealedAt = Date.now(); // 뜻이 나온 직후 같은 자리를 한 번 더 눌러 실수로 표시되지 않게
  $('qMeaning').classList.remove('hidden');
  $('tapHint').classList.add('hidden');
  $('flashcard').classList.add('revealed');
  $('markBtns').classList.remove('hidden');
}

// ↶ 이전 카드: 방금 누른 ✅⭐❌를 취소하고 그 카드로 돌아간다 (뜻이 보이는 상태로)
function undoMark() {
  if (!quiz || !quiz.marks.length) return;
  const m = quiz.marks.pop();
  pfUnmark(m.word, m.kind, m.prevOk);
  quiz.i--;
  renderCard();
  reveal();
  quiz.revealedAt = 0; // 되돌린 카드는 바로 다시 고를 수 있게
}

function mark(kind) {
  if (!quiz.revealed) return;
  if (Date.now() - (quiz.revealedAt || 0) < 350) return; // 카드를 누르자마자(0.35초 안) 버튼이 눌린 건 무시
  const prevOk = pfMark(quiz.words[quiz.i], kind); // 프로필 기록: 오답 노트, Day별 진도, 이어서 풀기
  quiz.marks.push({ word: quiz.words[quiz.i], kind, prevOk });
  quiz.i++;
  if (quiz.i >= quiz.words.length) showResult();
  else renderCard();
}

$('flashcard').addEventListener('click', reveal);
$('speakBtn').addEventListener('click', (e) => { e.stopPropagation(); speak(quiz.words[quiz.i][1]); });
$('undoBtn').addEventListener('click', (e) => { e.stopPropagation(); undoMark(); });
document.querySelectorAll('.mark').forEach((b) =>
  b.addEventListener('click', (e) => { e.stopPropagation(); mark(b.dataset.mark); })
);

document.addEventListener('keydown', (e) => {
  if ($('quiz').classList.contains('hidden')) return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); reveal(); }
  else if (e.key === '1') mark('good');
  else if (e.key === '2') mark('save');
  else if (e.key === '3') mark('bad');
  else if (e.key === 'Backspace') { e.preventDefault(); undoMark(); }
});

$('quitQuiz').addEventListener('click', () => {
  if (!quiz.marks.length) { pfFinish(); quizBack(); return; }
  if (confirm('테스트를 그만하고 지금까지 결과를 볼까요?')) showResult();
});

const TAG = { bad: '❌', save: '⭐' };

function showResult() {
  $('goHome').textContent = quiz.from === 'note' ? '오답 노트로' : '처음으로';
  pfFinish(); // 다 풀었으니 이어서 풀기 기록은 지운다
  if (quiz.marks.length === quiz.words.length) pfCompleted(); // 끝까지 다 풀었을 때만 오늘 공부한 날로 기록
  const total = quiz.marks.length;
  const n = (k) => quiz.marks.filter((m) => m.kind === k).length;
  const good = n('good'), save = n('save'), bad = n('bad');
  $('totalText').textContent = `총 ${total}문제`;
  $('cntGood').textContent = good;
  $('cntSave').textContent = save;
  $('cntBad').textContent = bad;
  $('perfectMsg').classList.toggle('hidden', save + bad > 0);

  // 틀린 단어 먼저, 그다음 헷갈린 단어
  const review = [...quiz.marks.filter((m) => m.kind === 'bad'), ...quiz.marks.filter((m) => m.kind === 'save')];
  quiz.review = review.map((m) => m.word);
  quiz.reviewMarks = review;
  quiz.counts = { good, save, bad };
  $('reviewWrap').classList.toggle('hidden', review.length === 0);
  $('retryReview').classList.toggle('hidden', review.length === 0);
  $('reviewCount').textContent = `${review.length}개`;
  $('reviewList').innerHTML = '';
  for (const m of review) {
    const tr = document.createElement('tr');
    [[TAG[m.kind], 'tag'], [m.word[1], 'en'], [m.word[2], 'ko']].forEach(([t, cls]) => {
      const td = document.createElement('td');
      td.className = cls;
      td.textContent = t;
      tr.append(td);
    });
    $('reviewList').append(tr);
  }
  show('result');
  showReviewImage(review, quiz.counts);
}

// 범위에 단어가 없으면(Day를 안 골랐으면) 안내하고 범위 선택 칸으로 보낸다
function needWords() {
  if (pool().length) return true;
  alert(rangeMode === 'pick' ? '먼저 Day별 암기율 표에서 Day를 선택해 주세요.' : '선택한 범위에 단어가 없어요.');
  $('rangeCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  return false;
}
$('startTest').addEventListener('click', () => { if (needWords()) startQuiz(shuffle(pool()).slice(0, wantedCount())); });
$('retryReview').addEventListener('click', () => startQuiz(shuffle(quiz.review), quiz.from));
function quizBack() { if (quiz && quiz.from === 'note' && me()) renderNotePage(false); else show('home'); }
$('goHome').addEventListener('click', quizBack);
// 결과를 이미지로 그려서 결과 화면에 바로 보여준다 (꾹 눌러 저장)
let imgJob = 0;
async function showReviewImage(review, counts) {
  const job = ++imgJob;
  $('resultSummary').classList.remove('hidden');
  $('reviewWrap').classList.toggle('hidden', review.length === 0);
  $('reviewImgWrap').classList.add('hidden');
  if (!review.length) return;
  const hasCat = typeof CATS !== 'undefined' && typeof catOf === 'function';
  const rows = review.map((m) => ({
    kind: m.kind, en: m.word[1], ko: m.word[2], cat: hasCat ? CATS[catOf(m.word[0])] : '',
  }));
  try {
    const cv = await drawReviewImage(rows, counts);
    if (job !== imgJob) return; // 그사이 다른 결과로 바뀌었으면 버린다
    $('reviewImg').src = cv.toDataURL('image/png');
    $('resultSummary').classList.add('hidden');
    $('reviewWrap').classList.add('hidden');
    $('reviewImgWrap').classList.remove('hidden');
  } catch (e) {
    // 이미지를 못 만들면 원래 목록을 그대로 보여준다
  }
}

/* ---------- 시험지 만들기 ---------- */
const TEST_PER_PAGE = 50;   // 2단 x 25줄
const ANSWER_PER_PAGE = 50; // 2단 x 25줄 (시험지와 같게)

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

function pageHead(kind, total) {
  const info = kind === 'test'
    ? `<span>이름 <span class="blank"></span></span><span>점수 <span class="blank"></span> / ${total}</span>`
    : '';
  return `
    <div class="page-head">
      <div class="title-row">
        <h3>Self-Check <span class="range">${esc(noteSheet ? noteSheet.label : rangeText())}</span></h3>
        <span class="tag">${kind === 'test' ? '시험지' : '답안지'}</span>
      </div>
      <div class="info-row">
        <span>${total}문항</span>
        ${info}
      </div>
    </div>`;
}

function buildPages(words, kind) {
  const per = kind === 'test' ? TEST_PER_PAGE : ANSWER_PER_PAGE;
  const pages = chunk(words.map((w, i) => [i + 1, w]), per);
  return pages.map((items, p) => {
    const half = Math.ceil(per / 2);
    const cols = [items.slice(0, half), items.slice(half)];
    const colHtml = cols.map((c) => `<div class="col">${c.map(([n, w]) =>
      kind === 'test'
        ? `<div class="item"><span class="n">${n}.</span><span class="en">${esc(w[1])}</span></div>`
        : `<div class="ans-item"><span class="n">${n}.</span><span class="en">${esc(w[1])}</span><span class="ko">${esc(w[2])}</span></div>`
    ).join('')}</div>`).join('');
    return `<div class="page">
      ${pageHead(kind, words.length)}
      <div class="page-cols">${colHtml}</div>
      <div class="page-foot">${kind === 'test' ? '시험지' : '답안지'} ${p + 1} / ${pages.length}</div>
    </div>`;
  }).join('');
}

// 오답 노트로 만든 시험지: 정해진 단어 목록과 머리글 (null이면 보통 시험지)
let noteSheet = null; // { words, label }
function makeSheet() {
  const words = noteSheet ? shuffle(noteSheet.words) : shuffle(pool()).slice(0, wantedCount());
  // 시험지 쪽수가 홀수면 빈 페이지를 한 장 넣어서, 양면 인쇄 때 답안지가 새 종이에서 시작하게 한다
  const testPages = Math.ceil(words.length / TEST_PER_PAGE);
  const blank = testPages % 2 ? '<div class="page blank-page"><p>양면 인쇄용 빈 페이지</p></div>' : '';
  $('pages').innerHTML = buildPages(words, 'test') + blank + buildPages(words, 'answer');
  show('sheet');
}
function makeNoteSheet(words, label) {
  noteSheet = { words, label };
  makeSheet();
}

$('makeSheet').addEventListener('click', () => { if (!needWords()) return; noteSheet = null; makeSheet(); });
$('reshuffle').addEventListener('click', makeSheet);
$('sheetBack').addEventListener('click', () => { if (noteSheet && me()) renderNotePage(false); else show('home'); });

/* ---------- 인쇄 / PDF 저장 ----------
   카카오톡, 네이버 앱 등 앱 안의 브라우저는 인쇄 기능이 없어서
   크롬이나 사파리 같은 일반 브라우저로 열어 준다. */
const UA = navigator.userAgent;
const IN_APP = {
  kakao: /KAKAOTALK/i.test(UA),
  line: /\bLine\//i.test(UA),
  other: /NAVER\(inapp|DaumApps|Instagram|FBAN|FBAV|everytimeApp|BAND\//i.test(UA),
};

// 지금 고른 범위와 개수를 주소에 담아서, 새 브라우저에서 바로 시험지가 열리게 한다
function sheetUrl() {
  const [a, b] = range();
  const u = new URL(location.href);
  u.hash = '';
  if (noteSheet) {
    const idx = noteSheet.words.map((w) => WORDS.indexOf(w)).filter((i) => i >= 0);
    u.search = `?sheet=1&w=${idx.join(',')}&label=${encodeURIComponent(noteSheet.label)}`;
    return u.toString();
  }
  u.search = `?sheet=1&from=${a}&to=${b}&n=${wantedCount()}&type=${wordType}` +
    (rangeMode === 'pick' ? `&days=${[...pickDays].join(',')}` : '');
  return u.toString();
}

$('printBtn').addEventListener('click', () => {
  if (IN_APP.kakao) {
    alert('카카오톡 안에서는 인쇄가 안 돼서 다른 브라우저로 열게요.\n열린 화면에서 다시 “인쇄 / PDF 저장”을 눌러 주세요.');
    location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(sheetUrl());
    return;
  }
  if (IN_APP.line) {
    location.href = sheetUrl() + '&openExternalBrowser=1';
    return;
  }
  if (IN_APP.other || typeof window.print !== 'function') {
    alert('이 앱 안에서는 인쇄가 안 돼요.\n화면 오른쪽 위(또는 아래)의 ⋮ / ··· 메뉴에서 “다른 브라우저로 열기”를 누른 뒤 다시 시도해 주세요.');
    return;
  }
  window.print();
});

fillDays();
updateCount();

// 공지의 '이 범위로 선택': 공지에 적힌 Day 범위를 바로 고른다
$('notices').addEventListener('click', (e) => {
  if (!e.target.closest('.notice-btn')) return;
  const n = e.target.closest('.notice').dataset;
  $('dayFrom').value = n.from;
  $('dayTo').value = n.to;
  if (n.type) setWordType(n.type); // 공지에 적힌 출제 단어(단어만 등)도 함께 고른다
  setRangeMode('range');
  $('rangeCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// 주소에 시험지 정보가 있으면 (다른 브라우저로 넘어온 경우) 바로 시험지를 연다
(function openSheetFromUrl() {
  const q = new URLSearchParams(location.search);
  if (!q.get('sheet')) return;
  if (q.get('w')) { // 오답 노트 시험지
    const ws = q.get('w').split(',').map(Number).map((i) => WORDS[i]).filter(Boolean);
    makeNoteSheet(ws, q.get('label') || '오답 노트');
    history.replaceState(null, '', location.pathname);
    return;
  }
  const a = +q.get('from'), b = +q.get('to'), n = +q.get('n');
  if (DAYS.includes(a)) $('dayFrom').value = a;
  if (DAYS.includes(b)) $('dayTo').value = b;
  if (n > 0) $('count').value = n;
  const days = (q.get('days') || '').split(',').map(Number).filter((d) => DAYS.includes(d));
  if (days.length) { setPickDays(days); setRangeMode('pick'); } else setRangeMode('range'); // 연속 범위로 만든 시험지
  if (['idiom', 'word'].includes(q.get('type'))) setWordType(q.get('type'));
  updateCount();
  makeSheet();
  history.replaceState(null, '', location.pathname);
})();

// 첫 화면 제목: 화면 폭에 꽉 차게 글씨 크기를 맞춘다 (글꼴이 늦게 와도 다시 맞춤)
function fitHeroTitle() {
  const h = $('heroTitle');
  if (!h || !h.offsetParent) return;
  const W = h.parentElement.clientWidth;
  h.style.fontSize = '40px';
  h.style.display = 'inline-block';
  const k = W / h.scrollWidth;
  h.style.display = '';
  h.style.fontSize = Math.min(64, 40 * k * 0.985) + 'px';
}
fitHeroTitle();
window.addEventListener('resize', fitHeroTitle);
// 첫 화면이 처음 보일 때(프로필 만든 뒤 등)도 다시 맞춘다
if (window.ResizeObserver) { const heroRO = new ResizeObserver(() => fitHeroTitle()); heroRO.observe($('heroTitle').parentElement); }
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHeroTitle);
if (document.fonts && document.fonts.load) document.fonts.load('40px "Archivo Black"').then(fitHeroTitle).catch(() => {});

// D-day: 시험 날짜까지 남은 날 (당일 D-DAY, 지나면 숨김)
(function showDday() {
  const box = $('ddayLine');
  if (!box) return;
  const [y, m, d] = (box.dataset.date || '').split('-').map(Number);
  if (!y) { box.classList.add('hidden'); return; }
  const now = new Date();
  const days = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  if (days < 0) { box.classList.add('hidden'); return; }
  // '3차 누적 · 27~40' → 조각마다 나누고 D-day 앞에도 점을 넣어, 점 양옆 간격을 모두 같게
  const lab = $('ddayLabel');
  lab.textContent = '';
  (box.dataset.label || '').split('·').map((t) => t.trim()).filter(Boolean).forEach((t) => {
    const sp = document.createElement('span'); sp.textContent = t; lab.appendChild(sp);
    const dot = document.createElement('i'); dot.textContent = '·'; lab.appendChild(dot);
  });
  $('ddayBadge').textContent = days === 0 ? 'D-DAY' : 'D-' + days;
})();

// 공지: data-date 날짜와 다음 날까지 보이고, 그다음 날부터 숨김 (공지가 하나도 안 남으면 공지 칸도 숨김)
function showNotices() {
  const box = $('notices');
  if (!box) return;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let left = 0;
  box.querySelectorAll('.notice').forEach((n) => {
    // data-until(보이는 마지막 날)이 있으면 그날까지, 없으면 data-date 다음 날까지
    const until = (n.dataset.until || '').split('-').map(Number);
    const [y, m, d] = (n.dataset.date || '').split('-').map(Number);
    const old = until[0] ? today > new Date(until[0], until[1] - 1, until[2])
      : y && Math.round((today - new Date(y, m - 1, d)) / 86400000) >= 2;
    // data-show(처음 보이는 날)가 있으면 그 전에는 숨김
    const sh = (n.dataset.show || '').split('-').map(Number);
    const early = sh[0] && today < new Date(sh[0], sh[1] - 1, sh[2]);
    n.classList.toggle('expired', !!(old || early));
    if (!old && !early && !n.classList.contains('hidden')) left++;
  });
  box.classList.toggle('hidden', left === 0);
}
showNotices();
// 사이트를 켜 둔 채 날짜가 바뀌어도 다시 열면 맞게
document.addEventListener('visibilitychange', () => { if (!document.hidden) showNotices(); });
