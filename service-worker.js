/**
 * Mein Deutsch - Service Worker
 * 
 * 역할:
 * 1. 설치 시: 모든 정적 파일 + vocab.json을 캐시
 * 2. 요청 발생 시: 캐시 우선 (Cache First), 없으면 네트워크
 * 3. 결과적으로: 첫 방문 후엔 오프라인 완전 동작
 * 
 * 캐시 버전을 올리면 모든 사용자가 새 자료를 받음.
 */

const CACHE_VERSION = 'mein-deutsch-v6';

// 캐시할 파일 목록 (App Shell)
const APP_SHELL = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/srs.js',
  './js/settings.js',
  './js/vocab-store.js',
  './js/my-words.js',
  './js/stats.js',
  './js/grammar.js',
  './js/phrases.js',
  './js/reading.js',
  './manifest.json',
  './data/vocab.json',
  './data/grammar.json',
  './data/phrases.json',
  './data/readings.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  // 폰트
  'https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&family=Gowun+Dodum&display=swap',
];

// ============================================
// 설치: 캐시 채우기
// ============================================
self.addEventListener('install', event => {
  console.log('[SW] 설치 중...');
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => {
        console.log('[SW] App Shell 캐싱');
        // 일부 파일이 없어도(예: icon 아직 안 만듦) 실패하지 않도록
        return Promise.all(
          APP_SHELL.map(url =>
            cache.add(url).catch(err => 
              console.warn(`[SW] 캐시 실패 (무시): ${url}`, err)
            )
          )
        );
      })
      .then(() => self.skipWaiting())  // 즉시 활성화
  );
});

// ============================================
// 활성화: 오래된 캐시 정리
// ============================================
self.addEventListener('activate', event => {
  console.log('[SW] 활성화');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_VERSION)
          .map(key => {
            console.log('[SW] 오래된 캐시 삭제:', key);
            return caches.delete(key);
          })
      )
    ).then(() => self.clients.claim())
  );
});

// ============================================
// fetch: Cache First 전략
// ============================================
self.addEventListener('fetch', event => {
  // GET 요청만 캐싱
  if (event.request.method !== 'GET') return;
  
  // chrome-extension 등은 무시
  if (!event.request.url.startsWith('http')) return;
  
  event.respondWith(
    caches.match(event.request).then(cached => {
      // 1) 캐시에 있으면 즉시 반환
      if (cached) return cached;
      
      // 2) 없으면 네트워크 + 캐시에 추가
      return fetch(event.request)
        .then(response => {
          // 유효한 응답만 캐싱 (cors, basic만)
          if (!response || response.status !== 200) {
            return response;
          }
          
          const cloned = response.clone();
          caches.open(CACHE_VERSION).then(cache => {
            cache.put(event.request, cloned);
          });
          
          return response;
        })
        .catch(() => {
          // 오프라인이고 캐시도 없으면 index.html로 폴백 (SPA)
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
    })
  );
});
