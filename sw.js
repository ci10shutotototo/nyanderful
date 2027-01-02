// service worker（G27・2026-11-29・企画者の決定 #247「更新がすぐ届く形にする（古い版にとどまらない）」）
// ・ページ（HTML）・manifest・アイコン・sw.js 自身は、いつも先にネットワークへ取りにいく（network-first）。つながらないときだけ控えを使う。
//   → 新しい版を配ったら、次に開いたときに必ず新しい版になる（古い版を控えから出し続けない）
// ・/assets/ の中は、ファイルの名前に中身の印（hash）が付いているので、控えがあればそれを使う（同じ名前なら同じ中身）
// ・新しい service worker は待たずにすぐ入れかわる（skipWaiting・clients.claim）。古い控えの入れものは捨てる
// 村のセーブ（IndexedDB・localStorage）には触らない。
const CACHE = 'nyanderful-shell-v1';

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (u.pathname.includes('/assets/')) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE), hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok) c.put(r, res.clone()).catch(() => {});
      return res;
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(r, { cache: 'no-cache' });   // ブラウザの控えも通さず、サーバーに確かめる
      if (res.ok) c.put(r, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await c.match(r, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});

// 【閉じているあいだも村に呼び戻す・2026-12-13】端末の通知を押したとき（app/os_notify.ts・画面設計 通知とウィジェットとチュートリアル v0.6 §1-5）。
//   Phase 1 の通知は村を開いているあいだに出したものだけ（§3-6-4 v8.8）なので、開いている画面を前に出し、行き先（危機 → 村のデータ／予兆・完了 → 出来事／
//   係の工事 → 現場）を画面に渡す。画面が無ければ（閉じられていれば）ゲームを開く（村は開いたときに取り戻す）。
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || null;
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) {
      if (!c.url.startsWith(self.registration.scope)) continue;
      try { await c.focus(); } catch (err) { /* 前に出せなくても行き先は渡す */ }
      c.postMessage({ t: 'nyan-nclick', data });
      return;
    }
    if (self.clients.openWindow) await self.clients.openWindow(self.registration.scope);
  })());
});
