/* ================== Статистика просмотров и заказов (анонимно) ==================
 * Что собирается: открытия каталога, вкладки, карточки товаров, поиск, калькулятор,
 * видео, добавления в корзину, кнопки «Менеджеру» и оформленные заказы (только номер,
 * число позиций, сумма и коды товаров).
 * Что НЕ собирается: имя, телефон, адрес, Telegram id/username, initData.
 * Посетитель — случайный id на телефоне (kc_vid), по нему считаются «уникальные».
 * Отправка пачками в отдельную Google Таблицу «Статистика каталога» (config.js: KC_STATS_URL),
 * не в таблицу клиентов и заказов. Пока адрес пустой, события копятся на телефоне (до 200).
 * Выключить совсем: в config.js window.KC_STATS = false.
 */
(function(){
'use strict';
const W = window;
if(W.KC_STATS === false) return;
const URL_ = () => (W.KC_STATS_URL || '').trim();
const TGA = (W.Telegram && Telegram.WebApp && Telegram.WebApp.initData) ? Telegram.WebApp : null;
const ls = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
let vid = ls.get('kc_vid'); if(!vid){ vid = rid(); ls.set('kc_vid', vid); }
const sid = rid();                                    // одно открытие каталога = одна сессия
const platform = TGA ? 'tg-' + (TGA.platform || 'unknown') : 'web';
const cut = (s, n) => String(s == null ? '' : s).slice(0, n || 60);

let buf = ls.get('kc_stats_q') || [];                 // неотправленное с прошлого раза
let timer = 0;
function track(ev, o){
  o = o || {};
  buf.push({t: Date.now(), ev: cut(ev, 20), p: cut(o.p, 60), c: cut(o.c, 12), v: cut(o.v, 60), n: +o.n || 0});
  if(buf.length > 200) buf = buf.slice(-200);
  ls.set('kc_stats_q', buf);
  clearTimeout(timer);
  timer = setTimeout(flush, buf.length >= 20 ? 0 : 15000);
}
function flush(){
  const url = URL_(); if(!url || !buf.length || !navigator.onLine) return;
  const ev = buf.slice(0, 50);
  const body = JSON.stringify({kind: 'stats', vid, sid, lang: W.KC_LANG || 'ru', platform, ver: 'v18', events: ev});
  let ok = false;
  try{ ok = navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], {type: 'text/plain;charset=utf-8'})); }catch(e){}
  if(!ok){ try{ fetch(url, {method: 'POST', mode: 'no-cors', keepalive: true, headers: {'Content-Type': 'text/plain;charset=utf-8'}, body}); ok = true; }catch(e){} }
  if(ok){ buf = buf.slice(ev.length); ls.set('kc_stats_q', buf); if(buf.length) timer = setTimeout(flush, 1000); }
}
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') flush(); });
W.addEventListener('pagehide', flush);

/* ---------- точки сбора ---------- */
const P = (typeof W.DATA === 'object' && W.DATA.products) || (typeof DATA !== 'undefined' ? DATA.products : []);
const prod = id => { const p = P[id]; return p ? {p: p.name, c: p.code || ''} : {p: '#' + id}; };
const wrap = (name, fn) => { const f = W[name]; if(typeof f !== 'function') return; W[name] = function(){ try{ fn.apply(null, arguments); }catch(e){} return f.apply(this, arguments); }; };

track('open', {v: (TGA && TGA.initDataUnsafe && TGA.initDataUnsafe.start_param) || ''});

// вкладки
let lastTab = '';
function tab(){ const v = location.hash.slice(1) || 'catalog'; if(v !== lastTab){ lastTab = v; track('tab', {v}); } }
W.addEventListener('hashchange', tab); tab();

// карточка товара, «Менеджеру»
wrap('openP', id => track('product', prod(id)));
wrap('order', id => track('manager', id !== undefined ? prod(id) : {}));

// калькулятор: выбор средства
wrap('drawCalc', () => { if(typeof calcId !== 'undefined' && calcId >= 0 && P[calcId]) track('calc', prod(calcId)); });

// поиск: что ищут и сколько нашлось (через 1,5 с после последней буквы)
const qEl = document.querySelector('#q'); let qT = 0;
if(qEl) qEl.addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => {
  const s = qEl.value.trim(); if(s.length < 2) return;
  track('search', {v: s.toLowerCase(), n: document.querySelectorAll('#list .item').length});
}, 1500); });

// видео в карточке
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('#sheet a[href]');
  if(a && /youtu|video|\.mp4/i.test(a.href)){ const b = document.querySelector('#buyBox'); track('video', b ? prod(+b.dataset.pid) : {}); }
}, true);

// из shop.js: корзина и заказ
W.KC_track = track;
W.KC_trackProd = prod;
})();
