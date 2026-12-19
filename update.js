/* 🔄 자동 새로고침: 사이트가 업데이트되면, 학생이 이 화면으로 돌아왔을 때 첫 화면에 있으면 조용히 새 버전으로 바꾼다.
   - 확인은 index.html(약 3KB)만 받아서 버전 번호(?v=...)를 비교한다. 1분에 한 번까지만.
   - 테스트·체크·시험지·프로필 화면에서는 새로고침하지 않는다 → 첫 화면으로 돌아오는 순간 바꾼다.
   - 기록(오답 노트 등)은 폰에 저장돼 있어서 그대로. 고른 Day·문제 개수는 처음 상태로 돌아간다. */
(function () {
  const mine = (document.querySelector('script[src*="app.js"]').getAttribute('src').match(/v=([0-9a-z]+)/) || [])[1];
  if (!mine) return;
  let newer = false, lastCheck = 0;
  const onHome = () => !$('home').classList.contains('hidden');
  function reloadNow() {
    // 같은 새 버전으로 이미 한 번 새로고침했는데도 그대로면(폰이 예전 파일을 줌) 다시 시도하지 않는다
    try { if (sessionStorage.getItem('bloom-reload-to') === newer) return; sessionStorage.setItem('bloom-reload-to', newer); } catch (e) { /* 무시 */ }
    location.reload();
  }
  async function check() {
    if (Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    try {
      const r = await fetch('index.html?check=' + Date.now(), { cache: 'no-store' });
      const v = ((await r.text()).match(/app\.js\?v=([0-9a-z]+)/) || [])[1];
      if (v && v !== mine) newer = v;
    } catch (e) { /* 인터넷이 없으면 다음에 */ }
    if (newer && onHome()) reloadNow();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  // 테스트 중에 새 버전을 알게 됐으면, 첫 화면으로 돌아오는 순간 바꾼다
  const origShow = window.show;
  window.show = function (id) { origShow(id); if (newer && onHome()) reloadNow(); };
})();
