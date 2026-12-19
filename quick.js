/* ⚡ 빠른 선별: 카드 테스트의 간단 버전. Day별 단어 목록에서 모르는 단어만 ⭐로 고른다.
   - 고른 범위·출제 단어(숙어만/단어만/전체)를 그대로 따른다.
   - 매번 새로 시작한다 (오답 노트에 있는 단어도 미리 골라져 있지 않음).
   - ⭐로 고르면 오답 노트에 ⭐ 횟수 +1 (없던 단어는 새로 담김). 다시 누르면 이번에 더한 +1만 되돌린다.
   - 중간에 그만둬도 이미 고른 ⭐는 오답 노트에 남는다. */

let qs = null; // { days, i: 지금 보는 Day 순서, picked: 이번에 ⭐로 고른 key, snap: 고르기 전 오답 노트 상태 (취소용) }

function quickStart() {
  if (!me()) {
    if (confirm('모르는 단어를 오답 노트에 추가하려면 프로필이 필요해요.\n프로필을 만들까요?')) renderProfilePage();
    return;
  }
  if (!needWords()) return;
  const words = pool();
  const days = [...new Set(words.map((w) => w[0]))].sort((a, b) => a - b);
  qs = { mode: 'quick', days, i: 0, words, picked: new Set(), snap: new Map() };
  setQuickTexts();
  show('quick'); // 화면에 먼저 보여야 글씨 크기를 잴 수 있다
  renderQuick();
}

function quickDayWords() {
  const d = qs.days[qs.i];
  return qs.words.filter((w) => w[0] === d);
}

function setQuickTexts() {
  const check = qs.mode === 'check';
  $('quickHint').innerHTML = check
    ? '① 뜻 떠올리기 → ② 눌러서 확인<br>③ 맞으면 되돌리기 ✅ · 틀리면 그대로 ❌<br>④ 헷갈리면 ☆을 눌러 ⭐'
    : '3초 안에 뜻이 안 떠오르는 단어만 눌러요.<br>누르면 뜻이 보이고, 다시 누르면 취소돼요.';
  $('quick').classList.toggle('check-mode', check);
}

function renderQuick() {
  if (qs.mode === 'check') { renderCheck(); return; }
  const p = me();
  const d = qs.days[qs.i];
  const ws = quickDayWords();

  const last = qs.i === qs.days.length - 1;
  const dayPicked = ws.filter((w) => qs.picked.has(wkey(w))).length;
  $('quickTitle').textContent = dayLabel(d);
  $('quickProgress').textContent = `${qs.i + 1} / ${qs.days.length} Day`;
  $('quickBar').style.width = ((qs.i + 1) / qs.days.length) * 100 + '%';
  $('quickGrid').innerHTML = ws.map((w) => {
    const k = wkey(w), on = qs.picked.has(k);
    return `<button type="button" class="qw ${on ? 'on' : ''}" data-k="${escH(k)}">
      <span class="qw-en">${escH(w[1])}</span>
      ${on ? `<span class="qw-ko">${escH(w[2])} <span class="qw-say say" data-say="${escH(w[1])}">🔊</span></span>` : ''}</button>`;
  }).join('');
  fitWords();
  $('quickCount').innerHTML = `이 Day에서 고른 단어 <b>${dayPicked}</b>개 · 지금까지 <b>${qs.picked.size}</b>개`;
  $('quickPrev').classList.toggle('hidden', qs.i === 0);
  $('quickPrev').textContent = '← 이전 Day';
  $('quickNext').textContent = last ? '🏁 선별 끝' : '다음 Day →';
}

// 긴 단어는 칸 너비에 맞을 때까지 글씨를 조금씩 줄인다 (단어 중간에서 끊기지 않게)
function fitWords() {
  document.querySelectorAll('#quickGrid .qw-en').forEach((el) => {
    let fs = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && fs > 8.5) {
      fs -= 0.5;
      el.style.fontSize = fs + 'px';
    }
  });
}

// 단어 누르기: 오답 노트에 담기 / 빼기
$('quickGrid').addEventListener('click', (e) => {
  const s = e.target.closest('[data-say]');
  if (s) { speak(s.dataset.say); return; } // 🔊는 소리만 (선택은 그대로)
  const b = e.target.closest('.qw');
  if (!b) return;
  const p = me();
  const k = b.dataset.k;
  if (qs.mode === 'check') { // 체크: 고르기/취소만 (기록은 페이지를 넘길 때)
    if (e.target.closest('[data-star]')) { qs.star.has(k) ? qs.star.delete(k) : qs.star.add(k); } // ☆ ↔ ⭐
    else if (qs.picked.has(k)) { qs.picked.delete(k); qs.star.delete(k); } // 되돌리기 = 맞음
    else qs.picked.add(k);
    const y = window.scrollY; renderQuick(); window.scrollTo(0, y);
    return;
  }
  if (qs.picked.has(k)) {
    // 취소: 고르기 전 상태로 되돌린다 (이번에 새로 담긴 단어였으면 다시 빠짐)
    qs.picked.delete(k);
    const prev = qs.snap.get(k);
    if (prev === null) delete p.note[k]; else if (prev) p.note[k] = prev;
    qs.snap.delete(k);
  } else {
    // ⭐로 고르기: 오답 노트에 ⭐ (하루 한 번만 세고, 연속 맞힘은 0부터)
    qs.picked.add(k);
    qs.snap.set(k, noteSnap(p, k));
    noteMiss(p, k, 'save');
  }
  pfSave();
  const y = window.scrollY; renderQuick(); window.scrollTo(0, y);
});

// 지금 보는 Day를 끝까지 본 것으로 기록 → Day별 암기율이 표시된다 ('다음 Day'나 '선별 끝'을 눌렀을 때만)
function markQuickDaySeen() {
  const p = me();
  markSeen(p, quickDayWords()); // 이 Day에서 화면에 나온 단어를 모두 '본 단어'로 (단어만이면 숙어는 빠짐)
  pfSave();
}
$('quickNext').addEventListener('click', () => {
  if (qs.mode === 'check') { checkNext(); return; }
  markQuickDaySeen();
  if (qs.i < qs.days.length - 1) { qs.i++; renderQuick(); window.scrollTo(0, 0); return; }
  // 선별 끝: 고른 단어로 바로 카드 테스트 할지, 첫 화면으로 갈지 고르기
  renderProfileCard();
  const picked = qs.words.filter((w) => qs.picked.has(wkey(w)));
  if (!picked.length) { alert('선별 끝! 이번에 고른 단어가 없어요.'); show('home'); return; }
  pfCompleted(); // 빠른 선별을 끝내고 오답 노트에 추가했으니 오늘 공부한 날로 기록
  // 끝 창: [카드 테스트하기] [처음으로]
  $('quickDoneTitle').textContent = '🎉 선별 끝!';
  $('quickDoneText').innerHTML = `⭐ <b>${picked.length}개</b>를 오답 노트에 추가했어요.<br>방금 고른 단어로 바로 테스트해 볼까요?`;
  $('quickDoneTest').textContent = '🃏 카드 테스트하기';
  $('quickDoneTest').classList.remove('hidden');
  $('quickDoneHome').textContent = '처음으로';
  $('quickDone').classList.remove('hidden');
  $('quickDoneTest').onclick = () => { $('quickDone').classList.add('hidden'); startQuiz(shuffle(picked)); };
  $('quickDoneHome').onclick = () => { $('quickDone').classList.add('hidden'); show('home'); };
});
$('quickPrev').addEventListener('click', () => {
  if (qs.mode === 'check') { checkPrev(); return; }
  if (qs.i > 0) { qs.i--; renderQuick(); window.scrollTo(0, 0); }
});
$('quitQuick').addEventListener('click', () => {
  if (qs && qs.mode === 'check') { // 이미 넘긴 페이지는 기록됨, 지금 페이지는 기록 안 됨
    renderProfileCard(); renderNotePage(false); return;
  }
  renderProfileCard(); // 고른 단어는 이미 오답 노트에 저장돼 있다
  show('home');
});
$('quickStart').addEventListener('click', quickStart);

/* ⚡ 오답 체크: 오답 노트 단어를 섞어서 한 화면에 30개씩. 영어만 보고, 모르는 단어만 눌러 ❌
   - 안 누른 단어 = ✅ (✔ 연속 맞힘 +1, 하루 한 번만), 누른 단어 = ❌, 누르고 ☆까지 누르면 ⭐ (✔ 0부터)
   - 기록은 '다음'·'체크 끝'을 누를 때 그 페이지만. 하루 결과는 가장 나빴던 것 (❌ > ⭐ > ✅) */
const CHECK_PAGE = 30;
function checkStart(words) {
  const list = shuffle([...words]);
  const pages = [];
  for (let i = 0; i < list.length; i += CHECK_PAGE) pages.push(list.slice(i, i + CHECK_PAGE));
  qs = { mode: 'check', pages, i: 0, picked: new Set(), star: new Set(), snaps: [] }; // snaps[페이지] = 기록 전 오답 노트 상태 (이전 페이지로 갈 때 되돌리기용)
  setQuickTexts();
  show('quick');
  renderQuick();
  window.scrollTo(0, 0);
}
function renderCheck() {
  const ws = qs.pages[qs.i];
  const n = qs.pages.length, last = qs.i === n - 1;
  $('quickTitle').textContent = n > 1 ? `⚡ 오답 체크 ${qs.i + 1}/${n}` : '⚡ 오답 체크';
  $('quickProgress').textContent = `${qs.i + 1} / ${n}`;
  $('quickBar').style.width = ((qs.i + 1) / n) * 100 + '%';
  $('quickGrid').innerHTML = ws.map((w) => {
    const k = wkey(w), on = qs.picked.has(k), st = on && qs.star.has(k);
    return `<button type="button" class="qw ${on ? 'on' : ''} ${st ? 'star' : ''}" data-k="${escH(k)}">
      <span class="qw-en">${escH(w[1])}</span>
      ${on ? `<span class="qw-ko">${escH(w[2])} <span class="qw-say say" data-say="${escH(w[1])}">🔊</span></span>
      <span class="qw-star ${st ? 'on' : ''}" data-star="1" aria-label="헷갈려요">${st ? '⭐' : '☆'}</span>` : ''}</button>`;
  }).join('');
  fitWords();
  const sv = ws.filter((w) => qs.star.has(wkey(w))).length;
  const bad = ws.filter((w) => qs.picked.has(wkey(w))).length - sv;
  $('quickCount').innerHTML = `✅ 맞음 <b>${ws.length - bad - sv}</b> · ⭐ 헷갈림 <b>${sv}</b> · ❌ 틀림 <b>${bad}</b>`;
  $('quickPrev').classList.toggle('hidden', qs.i === 0);
  $('quickPrev').textContent = '← 이전';
  $('quickNext').textContent = last ? '🏁 체크 끝' : '다음 →';
}
function checkRecordPage() {
  const p = me();
  if (!p) return;
  const today = dayKey(Date.now());
  const snap = new Map();
  for (const w of qs.pages[qs.i]) {
    const k = wkey(w);
    snap.set(k, noteSnap(p, k));
    if (qs.picked.has(k)) noteMiss(p, k, qs.star.has(k) ? 'save' : 'bad');
    else {
      const x = p.note[k];
      if (x && x.okDay !== today && x.missDay !== today) { x.ok = (x.ok || 0) + 1; x.okDay = today; }
    }
  }
  qs.snaps[qs.i] = snap;
  pfSave();
}
// ← 이전: 앞 페이지에 기록했던 것을 되돌리고 그 페이지로 (다시 '다음'을 누르면 새로 기록)
function checkPrev() {
  if (qs.i === 0) return;
  qs.i--;
  const p = me(), snap = qs.snaps[qs.i];
  if (p && snap) {
    for (const [k, prev] of snap) { if (prev === null) delete p.note[k]; else p.note[k] = prev; }
    qs.snaps[qs.i] = null;
    pfSave();
  }
  renderQuick(); window.scrollTo(0, 0);
}
function checkNext() {
  checkRecordPage();
  if (qs.i < qs.pages.length - 1) { qs.i++; renderQuick(); window.scrollTo(0, 0); return; }
  pfCompleted(); // 오늘 공부한 날로 기록
  renderProfileCard();
  const all = qs.pages.flat();
  const bads = all.filter((w) => qs.picked.has(wkey(w))); // 틀림 + 헷갈림
  const sv = bads.filter((w) => qs.star.has(wkey(w))).length;
  const cnt = { good: all.length - bads.length, save: sv, bad: bads.length - sv };
  $('quickDoneTitle').textContent = '🎉 체크 끝!';
  $('quickDoneText').innerHTML = `✅ 맞음 <b>${cnt.good}</b> · ⭐ 헷갈림 <b>${cnt.save}</b> · ❌ 틀림 <b>${cnt.bad}</b>` +
    (bads.length ? '<br>헷갈리거나 틀린 단어를 카드로 다시 볼까요?' : '<br>모두 알고 있어요! 👏');
  $('quickDoneTest').textContent = '🃏 다시 볼 단어 카드로 보기';
  $('quickDoneTest').classList.toggle('hidden', !bads.length);
  $('quickDoneHome').textContent = '오답 노트로';
  $('quickDone').classList.remove('hidden');
  $('quickDoneTest').onclick = () => { $('quickDone').classList.add('hidden'); startQuiz(shuffle([...bads]), 'note'); };
  $('quickDoneHome').onclick = () => { $('quickDone').classList.add('hidden'); $('quickDoneTest').classList.remove('hidden'); renderNotePage(false); };
}
