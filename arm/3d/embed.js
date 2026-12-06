// ページに埋めた「3Dで見る」枠。押すまで何も読み込まない（GLB は1つ約9MB）。
// 書き方：<div class="v3d-box" data-src="3d/viewer.html?focus=hand"><div class="v3d-start">…<button type="button">3Dで見る</button></div></div>
document.addEventListener('click', e => {
  const b = e.target.closest('.v3d-box .v3d-start button');
  if (!b) return;
  const box = b.closest('.v3d-box');
  const f = document.createElement('iframe');
  f.src = box.dataset.src;
  f.title = '3Dの表示';
  f.allow = 'fullscreen';
  box.replaceChildren(f);
});
