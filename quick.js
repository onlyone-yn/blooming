/* ⚡ 빠른 선별: 카드 테스트의 간단 버전. Day별 단어 목록에서 모르는 단어만 ⭐로 고른다.
   - 고른 범위·출제 단어(숙어만/단어만/전체)를 그대로 따른다.
   - 매번 새로 시작한다 (오답 노트에 있는 단어도 미리 골라져 있지 않음).
   - ⭐로 고르면 오답 노트에 ⭐ 횟수 +1 (없던 단어는 새로 담김). 다시 누르면 이번에 더한 +1만 되돌린다.
   - 중간에 그만둬도 이미 고른 ⭐는 오답 노트에 남는다. */

let qs = null; // { days, i: 지금 보는 Day 순서, picked: 이번에 ⭐로 고른 key, created: 이번에 새로 오답 노트에 담긴 key }

function quickStart() {
  if (!me()) {
    if (confirm('모르는 단어를 오답 노트에 담으려면 프로필이 필요해요.\n프로필을 만들까요?')) renderProfilePage();
    return;
  }
  if (!needWords()) return;
  const words = pool();
  const days = [...new Set(words.map((w) => w[0]))].sort((a, b) => a - b);
  qs = { days, i: 0, words, picked: new Set(), created: new Set() };
  show('quick'); // 화면에 먼저 보여야 글씨 크기를 잴 수 있다
  renderQuick();
}

function quickDayWords() {
  const d = qs.days[qs.i];
  return qs.words.filter((w) => w[0] === d);
}

function renderQuick() {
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
  $('quickNext').textContent = last ? '✅ 선별 끝' : '다음 Day →';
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
  if (qs.picked.has(k)) {
    // 취소: 이번에 더한 ⭐ +1만 되돌린다. 이번에 새로 담긴 단어였으면 다시 뺀다
    qs.picked.delete(k);
    const x = p.note[k];
    if (x) {
      x.save = Math.max(0, x.save - 1);
      if (qs.created.has(k) && !x.bad && !x.save) delete p.note[k];
    }
    qs.created.delete(k);
  } else {
    qs.picked.add(k);
    if (!p.note[k]) { p.note[k] = { bad: 0, save: 0 }; qs.created.add(k); }
    p.note[k].save++;
    p.note[k].ok = 0; p.note[k].okDay = null; // 다시 모른다고 골랐으니 연속 맞힘은 0부터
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
  markQuickDaySeen();
  if (qs.i < qs.days.length - 1) { qs.i++; renderQuick(); window.scrollTo(0, 0); return; }
  // 선별 끝: 고른 단어로 바로 카드 테스트 할지, 첫 화면으로 갈지 고르기
  renderProfileCard();
  const picked = qs.words.filter((w) => qs.picked.has(wkey(w)));
  if (!picked.length) { alert('선별 끝! 이번에 고른 단어가 없어요.'); show('home'); return; }
  pfCompleted(); // 빠른 선별을 끝내고 오답 노트에 추가했으니 오늘 공부한 날로 기록
  // 끝 창: [카드 테스트하기] [처음으로]
  $('quickDoneText').innerHTML = `⭐ <b>${picked.length}개</b>를 오답 노트에 추가했어요.<br>방금 고른 단어로 바로 테스트해 볼까요?`;
  $('quickDone').classList.remove('hidden');
  $('quickDoneTest').onclick = () => { $('quickDone').classList.add('hidden'); startQuiz(shuffle(picked)); };
  $('quickDoneHome').onclick = () => { $('quickDone').classList.add('hidden'); show('home'); };
});
$('quickPrev').addEventListener('click', () => {
  if (qs.i > 0) { qs.i--; renderQuick(); window.scrollTo(0, 0); }
});
$('quitQuick').addEventListener('click', () => {
  renderProfileCard(); // 고른 단어는 이미 오답 노트에 저장돼 있다
  show('home');
});
$('quickStart').addEventListener('click', quickStart);
