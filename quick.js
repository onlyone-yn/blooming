/* ⚡ 빠른 선별: Day별 단어 목록에서 모르는 단어만 눌러 오답 노트에 바로 담는다.
   - 고른 범위·출제 단어(숙어만/단어만/전체)를 그대로 따른다.
   - 누르면 바로 오답 노트에 담기고(⭐), 다시 누르면 빠진다. 중간에 그만둬도 고른 단어는 남는다.
   - 이미 오답 노트에 있는 단어는 처음부터 골라진 상태로 보인다.
   - 오답 노트가 필요해서 프로필이 있어야 쓸 수 있다. */

let qs = null; // { days: [Day 번호...], i: 지금 보는 Day 순서, picked: 이번에 본 단어 중 골라진 key 집합 }

function quickStart() {
  if (!me()) {
    if (confirm('모르는 단어를 오답 노트에 담으려면 프로필이 필요해요.\n프로필을 만들까요?')) renderProfilePage();
    return;
  }
  const words = pool();
  const days = [...new Set(words.map((w) => w[0]))].sort((a, b) => a - b);
  if (!days.length) return;
  qs = { days, i: 0, words, picked: new Set() };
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
  // 이미 오답 노트에 있는 단어는 골라진 상태로 시작
  ws.forEach((w) => { if (p.note[wkey(w)]) qs.picked.add(wkey(w)); });
  // 이 Day를 한 번 본 것으로 기록 → Day별 암기율이 표시된다
  const st = p.days[d] || (p.days[d] = { n: 0, good: 0 });
  st.seen = true;
  pfSave();

  const last = qs.i === qs.days.length - 1;
  const dayPicked = ws.filter((w) => qs.picked.has(wkey(w))).length;
  $('quickTitle').textContent = dayLabel(d);
  $('quickProgress').textContent = `${qs.i + 1} / ${qs.days.length} Day`;
  $('quickBar').style.width = ((qs.i + 1) / qs.days.length) * 100 + '%';
  $('quickGrid').innerHTML = ws.map((w) => {
    const k = wkey(w), on = qs.picked.has(k);
    return `<button type="button" class="qw ${on ? 'on' : ''}" data-k="${escH(k)}">
      <span class="qw-en">${escH(w[1])}</span>
      ${on ? `<span class="qw-ko">${escH(w[2])}</span>` : ''}</button>`;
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
  const b = e.target.closest('.qw');
  if (!b) return;
  const p = me();
  const k = b.dataset.k;
  if (qs.picked.has(k)) {
    qs.picked.delete(k);
    delete p.note[k];
  } else {
    qs.picked.add(k);
    const x = p.note[k] || (p.note[k] = { bad: 0, save: 0 });
    x.save++;
  }
  pfSave();
  const y = window.scrollY; renderQuick(); window.scrollTo(0, y);
});

$('quickNext').addEventListener('click', () => {
  if (qs.i < qs.days.length - 1) { qs.i++; renderQuick(); window.scrollTo(0, 0); return; }
  // 선별 끝: 오답 노트로
  renderProfileCard();
  alert(`선별 끝! 오답 노트에 ${qs.picked.size}개가 담겨 있어요.`);
  renderNotePage(true);
});
$('quickPrev').addEventListener('click', () => {
  if (qs.i > 0) { qs.i--; renderQuick(); window.scrollTo(0, 0); }
});
$('quitQuick').addEventListener('click', () => {
  renderProfileCard(); // 고른 단어는 이미 오답 노트에 저장돼 있다
  show('home');
});
$('quickStart').addEventListener('click', quickStart);
