/* 학생별 프로필 (필수: 프로필이 없으면 첫 화면 대신 프로필 만들기 화면이 나온다)
   - 프로필과 기록은 이 휴대폰 브라우저에만 저장된다 (localStorage). 서버도 비용도 없음.
   - 오답 노트: 틀리거나 헷갈린 단어를 모아 두고, 학생이 스스로 '빼기'로 정리한다.
   - 이어서 풀기: 카드 테스트 도중 창을 닫아도 다음에 이어서 푼다.
   - Day별 암기율: Day 단어 중 오답 노트에 없는 단어의 비율을 색으로 보여준다. */

const PF_KEY = 'blooming-profiles-v1';
// Day마다 전체 단어 수 (암기율 계산용)
const DAY_TOTAL = {};
WORDS.forEach((w) => { DAY_TOTAL[w[0]] = (DAY_TOTAL[w[0]] || 0) + 1; });
// 단어마다 'Day 안에서 몇 번째'인지 (본 단어 기록용)
const DAY_IDX = new Map();
{ const c = {}; WORDS.forEach((w) => { DAY_IDX.set(w, c[w[0]] = (c[w[0]] ?? -1) + 1); }); }

// 본 단어 기록: 카드 테스트에서 표시한 단어, 빠른 선별에서 끝까지 본 Day의 단어
// p.seen = { Day: [Day 안 순서...] }
function markSeen(p, words) {
  p.seen = p.seen || {};
  for (const w of words) {
    const arr = p.seen[w[0]] || (p.seen[w[0]] = []);
    const i = DAY_IDX.get(w);
    if (!arr.includes(i)) arr.push(i);
  }
}
const seenCount = (p, d) => (p.seen && p.seen[d] ? p.seen[d].length : 0);
const wkey = (w) => w[0] + '|' + w[1];
const WORD_BY_KEY = new Map(WORDS.map((w) => [wkey(w), w]));

let pfdb = { active: null, profiles: [] };
let pfOK = true;

function pfLoad() {
  try {
    const v = JSON.parse(localStorage.getItem(PF_KEY) || 'null');
    if (v && Array.isArray(v.profiles)) pfdb = v;
  } catch (e) { pfOK = false; }
}
function pfSave() {
  try { localStorage.setItem(PF_KEY, JSON.stringify(pfdb)); pfOK = true; }
  catch (e) { pfOK = false; }
}
const me = () => pfdb.profiles.find((p) => p.id === pfdb.active) || null;
const noteWords = (p) => Object.keys(p.note).map((k) => WORD_BY_KEY.get(k)).filter(Boolean);

function escH(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* ---------- 카드 테스트와 연결 (app.js 에서 부름) ---------- */
// 새 테스트를 시작해도 되는지: 이어 풀던 테스트가 있으면 물어본다
function pfBeforeStart() {
  const p = me();
  if (!p || !p.session || !p.session.marks.length) return true;
  return confirm('이어서 풀던 테스트가 있어요.\n새 테스트를 시작하면 이어 풀기는 사라져요. 시작할까요?');
}
function pfStart(q) {
  const p = me();
  if (!p) return;
  p.session = { keys: q.words.map(wkey), marks: [] };
  pfSave();
}
// 🔥 연속 학습일: 카드 테스트를 끝까지 풀었거나, 빠른 선별을 끝내고 오답 노트에 추가한 날을 기록한다.
// 중간에 그만둔 경우는 세지 않는다. 오늘(또는 어제)까지 며칠 연속인지 센다.
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function pfStudied(p) {
  const today = dayKey(Date.now());
  p.studyDays = p.studyDays || [];
  if (p.studyDays[p.studyDays.length - 1] !== today) p.studyDays.push(today);
  if (p.studyDays.length > 400) p.studyDays = p.studyDays.slice(-400);
}
// 공부를 끝까지 마쳤을 때 부른다 (카드 테스트 완료, 빠른 선별 완료)
function pfCompleted() {
  const p = me();
  if (!p) return;
  pfStudied(p);
  pfSave();
  renderProfileCard();
}
function streak(p) {
  const set = new Set(p.studyDays || []);
  let t = Date.now(), n = 0;
  if (!set.has(dayKey(t))) t -= 864e5; // 오늘 아직 안 했으면 어제부터 센다
  while (set.has(dayKey(t))) { n++; t -= 864e5; }
  return n;
}

// 오답 노트에 틀림·헷갈림 기록: 하루에 한 번만 센다
//  - 같은 날 ❌ ❌ → ❌1, ⭐ ⭐ → ⭐1
//  - 같은 날 ⭐ 다음 ❌ → ⭐를 ❌로 바꿈, ❌ 다음 ⭐ → ❌ 그대로 (더 모르는 쪽으로)
//  - 다른 날이면 각각 +1. 그리고 연속 맞힘(✔)은 0부터
function noteMiss(p, k, kind) {
  const today = dayKey(Date.now());
  const x = p.note[k] || (p.note[k] = { bad: 0, save: 0 });
  if (x.missDay !== today) {
    x[kind]++;
    x.missDay = today;
    x.missKind = kind;
  } else if (x.missKind === 'save' && kind === 'bad') {
    x.save = Math.max(0, x.save - 1);
    x.bad++;
    x.missKind = 'bad';
  }
  x.ok = 0;
  x.okDay = null;
}
const noteSnap = (p, k) => (p.note[k] ? { ...p.note[k] } : null); // 되돌리기용

function pfMark(word, kind) {
  const p = me();
  if (!p) return;
  const k = wkey(word);
  // 그 Day를 풀어 본 적이 있는지
  const d = p.days[word[0]] || (p.days[word[0]] = { n: 0, good: 0 });
  d.n++;
  if (kind === 'good') d.good++;
  markSeen(p, [word]);
  // 오답 노트 (맞혀도 자동으로 빠지지 않음, 학생이 '빼기'로 정리)
  // ok: 연속 맞힘 횟수 — 테스트에 나와서 맞히면 +1, 같은 날은 한 번만, 안 나온 날은 상관없음
  const prev = noteSnap(p, k);
  if (kind !== 'good') {
    noteMiss(p, k, kind);
  } else if (p.note[k] && p.note[k].okDay !== dayKey(Date.now()) && p.note[k].missDay !== dayKey(Date.now())) {
    // 그날 ❌·⭐가 한 번이라도 있었으면 그날의 ✅는 세지 않는다 (그날 결과 = 가장 나빴던 것: ❌ > ⭐ > ✅)
    p.note[k].ok = (p.note[k].ok || 0) + 1;
    p.note[k].okDay = dayKey(Date.now());
  }
  // 이어서 풀기
  if (p.session) p.session.marks.push([k, kind]);
  pfSave();
  return prev;
}
// 카드 테스트에서 방금 누른 표시를 되돌린다: 암기율 기록, 오답 노트, 이어서 풀기 기록을 원래대로
function pfUnmark(word, kind, prev) {
  const p = me();
  if (!p) return;
  const k = wkey(word);
  const d = p.days[word[0]];
  if (d) { d.n = Math.max(0, d.n - 1); if (kind === 'good') d.good = Math.max(0, d.good - 1); }
  if (prev === null) delete p.note[k];            // 이번 표시로 처음 들어온 단어
  else if (prev && typeof prev === 'object') p.note[k] = prev; // 표시 전 상태로
  else if (kind !== 'good' && p.note[k]) {        // (예전 방식 기록) 횟수만 1 빼기
    const x = p.note[k];
    x[kind] = Math.max(0, x[kind] - 1);
    if (!x.bad && !x.save) delete p.note[k];
  }
  if (p.session && p.session.marks.length) p.session.marks.pop();
  pfSave();
}
function pfFinish() {
  const p = me();
  if (!p) return;
  p.session = null;
  pfSave();
  renderProfileCard();
}
function pfResume() {
  const p = me();
  if (!p || !p.session) return;
  const words = p.session.keys.map((k) => WORD_BY_KEY.get(k));
  if (words.some((w) => !w)) { // 단어장이 바뀌어 이어 풀 수 없으면 버린다
    alert('단어장이 바뀌어서 이어서 풀 수 없어요.');
    pfFinish();
    return;
  }
  const marks = p.session.marks.map(([k, kind]) => ({ word: WORD_BY_KEY.get(k), kind }));
  quiz = { words, i: marks.length, marks, revealed: false };
  show('quiz');
  if (quiz.i >= words.length) showResult();
  else renderCard();
}

/* ---------- 시작 화면: 프로필 칸 ---------- */
// Day 암기율: (Day 단어 수 - 오답 노트에 있는 그 Day 단어 수) / Day 단어 수
// 예) Day 03 단어 70개 중 오답 노트에 7개 → 90%. 한 번도 안 푼 Day는 빈칸.
function dayProgress(p, d) {
  if (seenCount(p, d) < DAY_TOTAL[d]) return null; // Day 단어를 다 보기 전에는 % 대신 '본 개수/전체'
  const inNote = Object.keys(p.note).filter((k) => WORD_BY_KEY.has(k) && WORD_BY_KEY.get(k)[0] === d).length;
  return Math.round(((DAY_TOTAL[d] - inNote) / DAY_TOTAL[d]) * 100);
}
function dayLevel(pct) {
  if (pct === null) return '';
  return pct >= 90 ? 'lv3' : pct >= 80 ? 'lv2' : 'lv1';
}

let dayHelp = false; // Day별 암기율 설명(?) 펼침
function renderProfileCard() {
  const p = me();
  const box = $('profileCard');
  if (!p) {
    box.innerHTML = `
      <div class="pf-head"><h2>🖤 나의 프로필</h2></div>
      <p class="hint pf-intro">프로필을 만들면 <b>오답 노트</b>와 <b>Day별 암기율</b>이<br>이 휴대폰에 저장돼요. (선택 사항)</p>
      <p class="pf-warn">⚠️ 기록이 이어지려면 <b>항상 같은 방법</b>으로<br>들어오세요. (예: 늘 카톡 링크로)</p>
      <button type="button" class="btn secondary wide" data-pf="manage">프로필 만들기</button>`;
    return;
  }
  const s = p.session;
  const noteN = noteWords(p).length;
  box.innerHTML = `
    <div class="pf-head">
      <h2>🖤 ${escH(p.name)}${streak(p) ? ` <span class="streak">🔥 ${streak(p)}일 연속</span>` : ''}</h2>
      <button type="button" class="chip" data-pf="manage">프로필 변경</button>
    </div>
    ${s && s.marks.length ? `<button type="button" class="btn primary wide" data-pf="resume">▶ 이어서 풀기 · ${s.marks.length} / ${s.keys.length}</button>` : ''}
    <button type="button" class="note-card" data-pf="note">
      <span class="ic">📒</span>
      <span class="tx"><b>내 오답 노트</b><small>${noteN ? `틀리거나 헷갈린 단어 ${noteN}개` : '아직 비어 있어요'}</small></span>
      <span class="go">펼치기</span>
    </button>
    <div class="pf-days">
      <h3 class="pf-days-title">📊 Day별 암기율<button type="button" class="help-btn ${dayHelp ? 'on' : ''}" data-pf="dayhelp" aria-label="설명 보기">?</button></h3>
      <div class="day-grid">
        ${DAYS.map((d) => {
          const v = dayProgress(p, d);
          const seen = seenCount(p, d);
          const pct = v !== null ? v + '%' : seen ? `${seen}/${DAY_TOTAL[d]}` : '';
          return `<button type="button" class="day-cell ${v !== null ? dayLevel(v) : seen ? 'part' : ''}" data-day="${d}" title="${dayLabel(d)} ${pct}">
            <b>${d}</b><small>${pct}</small></button>`;
        }).join('')}
      </div>
      ${dayHelp ? `<div class="day-help">
        <p class="hint day-legend">% = 오답 노트에 없는 단어 ÷ 70 (70개를 다 본 Day만 표시)</p>
        <div class="lg-row">
          <span class="lgp lv3">90% 이상</span><span class="lgp lv2">80~89%</span><span class="lgp lv1">80% 미만</span><span class="lgp part">보는 중</span>
        </div>
      </div>` : ''}
    </div>
    ${pfOK ? '' : '<p class="hint warn">이 앱에서는 기록을 저장할 수 없어요. 사파리·크롬 등 인터넷 앱으로 열어 주세요.</p>'}`;
  syncDayPicks();
}

// 암기율 칸에서 고른 Day 표시와 안내 줄 맞추기
function syncDayPicks() {
  // '직접 고르기'일 때만 체크 표시
  document.querySelectorAll('.day-cell').forEach((c) =>
    c.classList.toggle('picked', rangeMode === 'pick' && pickDays.has(+c.dataset.day)));
}

$('profileCard').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pf], .day-cell');
  if (!b) return;
  if (b.classList.contains('day-cell')) {
    // 누를 때마다 고르기 / 빼기 (여러 Day를 골라 범위로 쓴다)
    // 표에서 Day를 누르면 '직접 고르기'로 바뀌고, 누를 때마다 고르기 / 빼기
    const d = +b.dataset.day;
    const next = new Set(rangeMode === 'pick' ? pickDays : []);
    next.has(d) ? next.delete(d) : next.add(d);
    if (rangeMode !== 'pick') setRangeMode('pick');
    setPickDays(next);
    return;
  }
  const act = b.dataset.pf;
  if (act === 'manage') renderProfilePage();
  else if (act === 'note') renderNotePage(true);
  else if (act === 'resume') pfResume();
  else if (act === 'dayhelp') { dayHelp = !dayHelp; renderProfileCard(); }
});

/* ---------- 프로필 관리 화면 ---------- */
function renderProfilePage() {
  $('profilePage').innerHTML = `
    <div class="card">
      ${pfdb.active ? '<h2>🖤 프로필</h2>' : `
      <div class="pf-welcome">
        <img src="flower.svg" alt="">
        <h2>프로필을 만들어 주세요</h2>
        <p class="hint">오답 노트와 Day별 암기율이 저장돼요.</p>
      </div>`}
      <p class="pf-warn">⚠️ 항상 <b>같은 방법</b>으로 들어오세요.<br>카톡 ↔ 인터넷 앱은 기록이 따로 저장돼요.</p>
      <div class="pf-info">
        <p>• 기록은 <b>지금 접속한 앱에만</b> 저장돼요.</p>
        <p>• 다른 폰·앱으로 옮길 땐 <b>💾 기록 백업</b>을 쓰세요.<br>&nbsp;&nbsp;&nbsp;백업은 <b>그때까지의 기록을 한 번 옮기는 것</b>이라<br>&nbsp;&nbsp;&nbsp;<b class="warn-b">실시간으로 연동되지 않아요.</b><br>&nbsp;&nbsp;&nbsp;공부는 <b>한 기기에서만</b> 하세요.</p>
        <p>• 🔊 <b>발음 듣기</b>는 카톡에서 안 될 수 있어요.<br>&nbsp;&nbsp;&nbsp;발음을 들으려면 <b>처음부터 사파리·크롬 등</b><br>&nbsp;&nbsp;&nbsp;<b>인터넷 앱</b>으로 링크를 열고 프로필을 만드세요.</p>
      </div>
      <h3 class="pf-sub">이 휴대폰의 프로필</h3>
      ${pfdb.profiles.length ? pfdb.profiles.map((p) => `
        <div class="pf-line">
          <button type="button" class="pf-choice ${p.id === pfdb.active ? 'on' : ''}" data-use="${p.id}">
            ${escH(p.name)}${p.id === pfdb.active ? ' · 사용 중' : ''}
          </button>
          <button type="button" class="pf-del" data-del="${p.id}">삭제</button>
        </div>`).join('') : '<p class="hint">아직 프로필이 없어요.</p>'}
      <form id="pfForm" class="pf-form">
        <input id="pfName" maxlength="20" required placeholder="이름 또는 닉네임" autocomplete="off">
        <button class="btn primary">새 프로필 만들기</button>
      </form>
      <h3 class="pf-sub">💾 기록 백업</h3>
      <p class="hint bk-hint">휴대폰을 바꾸거나 다른 앱으로 옮길 때 써요.<br>실시간 연동이 아니라서, 불러오면<br><b>백업한 때의 기록</b>으로 바뀌어요.</p>
      <div class="bk-btns">
        ${me() ? '<button type="button" class="btn secondary" data-bk="make">백업 코드 만들기</button>' : ''}
        <button type="button" class="btn secondary" data-bk="load">코드로 불러오기</button>
      </div>
      <div id="bkBox"></div>
      ${pfdb.active ? '<button type="button" class="btn secondary wide" data-back="1">돌아가기</button>' : ''}
    </div>`;
  show('profilePage');
}

$('profilePage').addEventListener('click', (e) => {
  const use = e.target.closest('[data-use]');
  const del = e.target.closest('[data-del]');
  if (use) { pfdb.active = use.dataset.use; pfSave(); renderProfileCard(); show('home'); }
  else if (del) {
    const p = pfdb.profiles.find((x) => x.id === del.dataset.del);
    if (!p || !confirm(`"${p.name}" 프로필을 삭제할까요?\n오답 노트와 암기율 기록이 모두 지워지고 되돌릴 수 없어요.`)) return;
    pfdb.profiles = pfdb.profiles.filter((x) => x.id !== p.id);
    if (pfdb.active === p.id) pfdb.active = null;
    pfSave(); renderProfileCard(); renderProfilePage();
  } else if (e.target.closest('[data-back]')) show('home');
  else if (e.target.closest('[data-bk]')) bkClick(e.target.closest('[data-bk]').dataset.bk);
});

/* ---------- 기록 백업: 프로필 기록을 글자 코드로 만들어 카톡 등에 보관 → 다른 폰/앱에서 불러오기 ---------- */
// 코드 모양: BLOOM1.xxxx (압축) 또는 BLOOM0.xxxx (압축 없이). 서버 없이 이 화면에서만 처리.
const b64u = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
async function zipBytes(bytes, way) {
  const cs = way === 'c' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(cs)).arrayBuffer());
}
async function makeBackup(p) {
  const { session, ...keep } = p;
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, at: Date.now(), p: keep }));
  if (typeof CompressionStream === 'function') {
    try { return 'BLOOM1.' + b64u(await zipBytes(bytes, 'c')); } catch (e) { /* 압축 실패 → 그냥 */ }
  }
  return 'BLOOM0.' + b64u(bytes);
}
async function readBackup(text) {
  const m = String(text).replace(/\s+/g, '').match(/BLOOM([01])\.([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('코드를 찾을 수 없어요.');
  let bytes = unb64u(m[2]);
  if (m[1] === '1') {
    if (typeof DecompressionStream !== 'function') throw new Error('이 앱에서는 코드를 열 수 없어요. 사파리·크롬으로 열어 주세요.');
    bytes = await zipBytes(bytes, 'd');
  }
  const d = JSON.parse(new TextDecoder().decode(bytes));
  if (!d || !d.p || typeof d.p.name !== 'string' || typeof d.p.note !== 'object') throw new Error('코드가 올바르지 않아요.');
  return d;
}
const fmtDate = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function copyText(t, ta) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* 아래 방법으로 */ }
  try { ta.focus(); ta.select(); ta.setSelectionRange(0, t.length); if (document.execCommand('copy')) return true; } catch (e) { /* 실패 */ }
  return false;
}
async function bkClick(act) {
  const box = $('bkBox');
  if (act === 'make') {
    const p = me(); if (!p) return;
    const code = await makeBackup(p);
    const text = `BLOOMing 기록 백업 (${p.name}, ${fmtDate(Date.now())})\n${code}`;
    box.innerHTML = `
      <div class="bk-box">
        <p class="bk-step">① 아래 버튼으로 코드를 복사해서<br>② 카톡 <b>나와의 채팅</b>에 붙여 넣어 보관하세요.</p>
        <textarea id="bkCode" class="bk-code" readonly></textarea>
        <div class="bk-btns">
          <button type="button" class="btn primary" data-bk="copy">복사하기</button>
          ${navigator.share ? '<button type="button" class="btn secondary" data-bk="share">보내기</button>' : ''}
        </div>
        <p class="hint bk-msg" id="bkMsg"></p>
      </div>`;
    $('bkCode').value = text;
  } else if (act === 'copy') {
    const ok = await copyText($('bkCode').value, $('bkCode'));
    $('bkMsg').textContent = ok ? '✅ 복사 완료! 나와의 채팅에 붙여 넣으세요.' : '코드 칸을 길게 눌러 전체 선택 → 복사해 주세요.';
  } else if (act === 'share') {
    try { await navigator.share({ text: $('bkCode').value }); } catch (e) { /* 취소 */ }
  } else if (act === 'load') {
    box.innerHTML = `
      <div class="bk-box">
        <p class="bk-step">보관해 둔 백업 코드를 길게 눌러 복사한 뒤<br>아래 칸에 붙여 넣으세요.</p>
        <textarea id="bkIn" class="bk-code" placeholder="여기에 붙여 넣기"></textarea>
        <div class="bk-btns"><button type="button" class="btn primary" data-bk="apply">불러오기</button></div>
        <p class="hint warn bk-msg" id="bkMsg"></p>
      </div>`;
  } else if (act === 'apply') {
    let d;
    try { d = await readBackup($('bkIn').value); }
    catch (e) { $('bkMsg').textContent = e.message && /[가-힣]/.test(e.message) ? e.message : '코드가 올바르지 않아요. 처음부터 끝까지 모두 복사했는지 확인해 주세요.'; return; }
    const src = d.p;
    const same = pfdb.profiles.find((x) => x.name === src.name);
    const when = d.at ? fmtDate(d.at) : '';
    if (same) {
      if (!confirm(`"${src.name}" 프로필이 이미 있어요.\n백업(${when}) 기록으로 바꿀까요?\n지금 이 앱의 "${src.name}" 기록은 지워져요.`)) return;
      Object.keys(same).forEach((k) => { if (k !== 'id') delete same[k]; });
      Object.assign(same, src, { id: same.id, session: null });
      pfdb.active = same.id;
    } else {
      const p = { ...src, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), session: null };
      pfdb.profiles.push(p);
      pfdb.active = p.id;
    }
    pfSave();
    alert(`"${src.name}" 기록을 불러왔어요! (${when} 백업)`);
    renderProfileCard(); show('home');
  }
}
$('profilePage').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('pfName').value.trim();
  if (!name) return;
  if (pfdb.profiles.some((p) => p.name === name)) { alert('같은 이름의 프로필이 이미 있어요. 목록에서 골라 주세요.'); return; }
  const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, note: {}, days: {}, session: null };
  pfdb.profiles.push(p);
  pfdb.active = p.id;
  pfSave(); renderProfileCard(); show('home');
});

/* ---------- 오답 노트 화면 ---------- */
// Day별로 묶어서 보여주고, 테스트할 Day를 골라 그 Day의 오답만 테스트 (🃏 카드 / ⚡ 체크 / 📄 시험지)
let noteSel = new Set();

function noteByDay(p) {
  const by = new Map();
  for (const [k, x] of Object.entries(p.note)) {
    const w = WORD_BY_KEY.get(k);
    if (!w) continue;
    if (!by.has(w[0])) by.set(w[0], []);
    by.get(w[0]).push({ w, ...x });
  }
  // 많이 틀린 순서: 총 횟수(❌+⭐)가 많은 단어가 위, 같으면 ❌가 많은 단어가 위
  for (const rows of by.values()) rows.sort((a, b) => (b.bad + b.save) - (a.bad + a.save) || b.bad - a.bad);
  return new Map([...by.entries()].sort((a, b) => a[0] - b[0]));
}

let noteOpen = new Set(); // 단어 목록에서 펼쳐 둔 Day
let noteHelp = false;      // 오답 노트 설명(?) 펼침
let noteCount = 100;       // 오답 노트 문제 개수 (첫 화면처럼 고른 Day의 오답 중 이만큼 랜덤)
const notePickedWords = (p) => noteWords(p).filter((w) => noteSel.has(w[0]));
const noteUse = (n) => Math.max(1, Math.min(Math.floor(noteCount) || 0, n));
// 고른 Day의 오답에서 고른 개수만큼 랜덤으로
const notePick = (p) => { const ws = notePickedWords(p); return shuffle(ws).slice(0, noteUse(ws.length)); };

function renderNotePage(fresh) {
  const p = me();
  if (!p) return;
  const by = noteByDay(p);
  const days = [...by.keys()];
  if (fresh) { noteSel = new Set(days); noteOpen = new Set(); } // 처음 열면 모든 Day 선택, 목록은 모두 접기
  noteSel = new Set([...noteSel].filter((d) => by.has(d)));    // 비워진 Day는 선택에서 뺀다
  const total = [...by.values()].reduce((s, r) => s + r.length, 0);
  const picked = days.filter((d) => noteSel.has(d)).reduce((s, d) => s + by.get(d).length, 0);
  const allPicked = days.length && days.every((d) => noteSel.has(d));
  $('notePage').innerHTML = `
    <div class="quiz-top"><button class="link" data-back="1">← 돌아가기</button></div>
    <div class="card">
      <h2 class="note-title">📕 오답 노트 <span class="muted">${total}개</span><button type="button" class="help-btn ${noteHelp ? 'on' : ''}" data-note-help="1" aria-label="설명 보기">?</button></h2>
      ${noteHelp ? `<p class="hint note-help">❌ 틀리거나 ⭐ 헷갈린 단어가 Day별로 모여요.<br>하루 결과는 <b>가장 나빴던 것 하나</b>만 기록돼요.<br>기록 우선순위: ❌ > ⭐ > ✅<br><span class="okb strong">✔3</span> = 서로 다른 날 3번 연속 맞힘<br>이제 외웠다 싶은 단어는 <b>빼기</b>를 눌러 정리하세요.</p>` : ''}
      ${total ? `
        <div class="pg-head note-pick-head"><b>테스트할 Day</b>
          <button type="button" class="chip" data-note-all="1">${allPicked ? '모두 해제' : '모두 선택'}</button></div>
        <div class="day-grid note-grid">
          ${DAYS.map((d) => {
            const n = by.has(d) ? by.get(d).length : 0;
            return n
              ? `<button type="button" class="day-cell nd ${noteSel.has(d) ? 'sel' : ''}" data-note-day="${d}"><b>${d}</b><small>${n}</small></button>`
              : `<span class="day-cell nd empty"><b>${d}</b><small></small></span>`;
          }).join('')}
        </div>
        <p class="hint note-legend">칸 아래 숫자는 오답 개수 · 누르면 고르기/빼기</p>
        <h3 class="note-count-h"><b>문제 개수</b><span class="pool-inline">선택된 단어: <b id="noteUseN">${picked ? noteUse(picked) : 0}</b>/${picked}개</span></h3>
        <div class="row count-row note-count-row">
          <div class="stepper">
            <button type="button" class="step-btn" data-nc="-10">−10</button>
            <input id="noteCount" type="number" min="1" value="${noteCount}" inputmode="numeric">
            <button type="button" class="step-btn" data-nc="10">+10</button>
          </div>
          <div class="presets">
            <button type="button" class="chip" data-ncs="20">20</button>
            <button type="button" class="chip" data-ncs="50">50</button>
            <button type="button" class="chip" data-ncs="100">100</button>
            <button type="button" class="chip" data-ncs="all">전체</button>
          </div>
        </div>
      ` : '<p class="hint">아직 모인 단어가 없어요. 카드 테스트나 빠른 선별을 하면 채워져요.</p>'}
    </div>
    ${total ? `
    <div class="card">
      <div class="pg-head"><h2 class="note-list-title">단어 목록</h2>
        <button type="button" class="chip" data-note-openall="1">${noteOpen.size === days.length ? '모두 접기' : '모두 펼치기'}</button></div>
      ${days.map((d) => {
        const open = noteOpen.has(d);
        return `
        <button type="button" class="note-day-row ${open ? 'open' : ''}" data-note-open="${d}">
          <span><b>${dayLabel(d)}</b> <span class="muted">${by.get(d).length}개</span></span>
          <span class="chev">${open ? '▲' : '▼'}</span>
        </button>
        ${open ? `<div class="nlist">
          ${by.get(d).map((r) => `<div class="nrow">
            <div class="nmain">
              <div class="nw">${escH(r.w[1])}<button type="button" class="say say-inline" data-say="${escH(r.w[1])}" aria-label="발음 듣기">🔊</button></div>
              <div class="nk">${escH(r.w[2])}</div>
            </div>
            <div class="nside">
              <span class="ncnt">${r.bad ? `❌${r.bad}` : ''}${r.save ? ` ⭐${r.save}` : ''}</span>
              <span class="nact">${r.ok ? `<span class="okb ${r.ok >= 3 ? 'strong' : ''}">✔${r.ok}</span>` : ''}<button type="button" class="note-del" data-remove="${escH(wkey(r.w))}">빼기</button></span>
            </div></div>`).join('')}
        </div>` : ''}`;
      }).join('')}
    </div>
    <div class="quick-nav note-nav">
      <p class="note-nav-info" id="noteNavInfo">${picked ? `선택한 Day의 오답 ${picked}개 중 <b>${noteUse(picked)}</b>개로 테스트` : '테스트할 Day를 골라 주세요'}</p>
      <button type="button" class="btn primary" data-note-test="1" ${picked ? '' : 'disabled'}><span class="bi">🃏</span> 카드</button>
      <button type="button" class="btn primary" data-note-check="1" ${picked ? '' : 'disabled'}><span class="bi">⚡</span> 체크</button>
      <button type="button" class="btn secondary" data-note-sheet="1" ${picked ? '' : 'disabled'}><span class="bi">📄</span> 시험지</button>
    </div>` : ''}`;
  show('notePage');
}

function rerenderNote() {
  const y = window.scrollY; renderNotePage(false); window.scrollTo(0, y); // 보던 위치 유지
}

// 문제 개수를 직접 입력: 화면을 다시 그리지 않고 숫자만 바꾼다 (입력 중 키보드가 닫히지 않게)
$('notePage').addEventListener('input', (e) => {
  if (e.target.id !== 'noteCount') return;
  noteCount = +e.target.value;
  const n = me() ? notePickedWords(me()).length : 0;
  if ($('noteUseN')) $('noteUseN').textContent = n ? noteUse(n) : 0;
  if (n && $('noteNavInfo')) $('noteNavInfo').innerHTML = `선택한 Day의 오답 ${n}개 중 <b>${noteUse(n)}</b>개로 테스트`;
});
$('notePage').addEventListener('click', (e) => {
  const s = e.target.closest('[data-say]');
  if (s) { speak(s.dataset.say); return; }
  const p = me();
  if (!p) return;
  const rm = e.target.closest('[data-remove]');
  const day = e.target.closest('[data-note-day]');
  if (rm) {
    delete p.note[rm.dataset.remove];
    pfSave(); renderProfileCard(); rerenderNote();
  } else if (day) {
    const d = +day.dataset.noteDay;
    noteSel.has(d) ? noteSel.delete(d) : noteSel.add(d);
    rerenderNote();
  } else if (e.target.closest('[data-note-help]')) {
    noteHelp = !noteHelp;
    rerenderNote();
  } else if (e.target.closest('[data-note-open]')) {
    const d = +e.target.closest('[data-note-open]').dataset.noteOpen;
    noteOpen.has(d) ? noteOpen.delete(d) : noteOpen.add(d);
    rerenderNote();
  } else if (e.target.closest('[data-note-openall]')) {
    const days = [...noteByDay(p).keys()];
    noteOpen = noteOpen.size === days.length ? new Set() : new Set(days);
    rerenderNote();
  } else if (e.target.closest('[data-note-all]')) {
    const days = [...noteByDay(p).keys()];
    noteSel = noteSel.size === days.length ? new Set() : new Set(days);
    rerenderNote();
  } else if (e.target.closest('[data-nc]')) {          // 문제 개수 −10 / +10
    const n = notePickedWords(p).length;
    noteCount = (Math.floor(noteCount) || 0) + +e.target.closest('[data-nc]').dataset.nc;
    noteCount = n ? Math.max(1, Math.min(noteCount, n)) : Math.max(1, noteCount);
    rerenderNote();
  } else if (e.target.closest('[data-ncs]')) {         // 20 / 50 / 100 / 전체
    const v = e.target.closest('[data-ncs]').dataset.ncs;
    noteCount = v === 'all' ? Math.max(1, notePickedWords(p).length) : +v;
    rerenderNote();
  } else if (e.target.closest('[data-note-sheet]')) {
    const days = [...noteSel].sort((a, b) => a - b);
    const words = notePick(p);
    if (words.length) makeNoteSheet(words, `오답 노트 Day ${dayListText(days)}`);
  } else if (e.target.closest('[data-note-check]')) {
    const words = notePick(p);
    if (words.length) checkStart(words);
  } else if (e.target.closest('[data-note-test]')) {
    const words = notePick(p);
    if (words.length) startQuiz(words, 'note');
  } else if (e.target.closest('[data-back]')) show('home');
});

pfLoad();
/* 같은 폰에서 사이트를 두 탭(창)으로 열었을 때: 다른 탭이 기록을 저장하면 이 탭도 최신 기록으로 바꾼다.
   (안 그러면 뒤에 있던 탭이 예전 기록으로 덮어써서 오답 노트가 사라질 수 있다) */
window.addEventListener('storage', (e) => {
  if (e.key !== PF_KEY) return;
  pfLoad();
  const home = document.getElementById('home');
  if (home && !home.classList.contains('hidden')) renderProfileCard();
});
// 브라우저가 공간 정리할 때 기록을 지우지 않게 요청 (지원하는 브라우저만)
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* 무시 */ }
renderProfileCard();
// 프로필 필수: 프로필이 없으면 프로필 만들기 화면부터 (카톡에서 인쇄하려고 넘어온 시험지 주소는 예외)
if (!me() && $('sheet').classList.contains('hidden')) renderProfilePage();
