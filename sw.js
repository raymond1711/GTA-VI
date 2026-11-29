const CACHE="leonida-v3.11.0";
const FILES={"index.html": "e2f578a575ba5e5669125b7c34b0522b6e0dc73bcca45884c42298d8e8c6daca", "styles.css": "430d771a56eb1749acb881599cbc9a69cf5700432f5ac5da190dde3f69307b8f", "data.js": "b469233bc9736f30ce07467d88bf5adad02be1975e6d75cb5db98ef772cc009e", "app.js": "a61d7b4350205ff49f03dbe2e795eaee5ff92855e5522c4385ed32667dfc9cc2", "journal.js": "e9f47a46c79d2ea1b94433cd7f909ab8a76fec66799d86a27f815ec8433b336d", "journal.css": "252e57b65759291fd3d0a31897d3f1b912f9d251c0e9094723e549c6abed788e", "explorer-core.js": "556b4555afd714def40681304db88e32829f8dc46ec96d79a63a4a998015253b", "explorer-data.js": "55b2b058a1012c4bcc35240bcb25d12b1dc4a622d6e841ce1dd81c30a21b8c7c", "explorer.js": "147e7531ced89e8ac8cce8e6595386e1e45de682fe10630255c2e7d947bebbdf", "explorer.css": "6ab38ed194921a015b1957296bebcf965acc5b90929f742a1772a2817a73cf85", "manifest.webmanifest": "8d8c34a8ade5b00282c16263d0b13aa237d9ea0cfd6f4144d4b6a855058cbfa4", "assets/sunset.svg": "17f40e476a46fa23c7e6efed65cd375b68a04f0de8ebd032c3503cc9b5604bf3", "assets/favicon-skyline.png": "c504e64124199eb46a557eea2648023bd53b5dc8b5c6327f005e9bd926f44fe4", "assets/icon.svg": "b87ec203c8dc438843bd24130008f08f51f1fe16fc262b243d5d0dea947cae2a", "assets/icon-192.png": "cb688cdbab46942137a32f272db1420cc33e89d966349ea659faf5b3777dd948", "assets/icon-512.png": "80571f56569662bf354325bf47be04f3a36e99c4ca18ed46edf03d9c6323f446", "assets/apple-touch-icon.png": "87fbca9857746c61078bfdd9b861d4f80f431f361a930c4f6e698a9827be7002"};
const scope=new URL(self.registration.scope);
const urlFor=p=>new URL(p,scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 for(const [path,hash] of Object.entries(FILES)){
  const response=await fetch(urlFor(path)+'?v=311',{cache:'reload'});
  if(!response.ok)throw Error('Missing '+path);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==hash)throw Error('Version mismatch '+path);
  await cache.put(urlFor(path),response);
 }
 await self.skipWaiting();
})().catch(async err=>{await caches.delete(CACHE);throw err;})));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 const clients=await self.clients.matchAll({type:'window'});
 await Promise.allSettled(clients.map(c=>c.navigate(c.url)));
 for(const key of await caches.keys())if(key.startsWith('leonida-')&&key!==CACHE)await caches.delete(key);
})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 const path=u.pathname.slice(scope.pathname.length);
 if(e.request.mode==='navigate'||Object.hasOwn(FILES,path))e.respondWith((async()=>{
 const cache=await caches.open(CACHE);return (await cache.match(urlFor(e.request.mode==='navigate'?'index.html':path)))||Response.error();
 })());
});
