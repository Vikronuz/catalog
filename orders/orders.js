/* ================== Мои заказы: подтверждение, статус, «Повторить заказ» ==================
   История заказов хранится на телефоне (kc_orders, последние 20, вместе с составом).
   Статус приходит из Google Таблицы: GET KC_SHEET_URL?kind=orders&initData=…
   (код Apps Script — orders/orders.gs в репозитории). Пока Apps Script не обновлён,
   показывается статус «Принят» (или «Ждёт отправки», если заказ ещё в очереди). */
(function(){
'use strict';
const W = window;
const TGA = (W.Telegram && Telegram.WebApp && Telegram.WebApp.initData) ? Telegram.WebApp : null;
const q = s => document.querySelector(s);
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const T = W.T || (x => x), TV = W.TV || (x => x);
const store = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
const tap = () => { try{ TGA && TGA.HapticFeedback && TGA.HapticFeedback.impactOccurred('light'); }catch(e){} };

/* ---------- тексты: ru, узбекский кириллица (uzc), латиница (uzl) ---------- */
const L = {
  my:        ['Мои заказы', 'Буюртмаларим', 'Buyurtmalarim'],
  repeat:    ['🔁 Повторить заказ', '🔁 Буюртмани такрорлаш', '🔁 Buyurtmani takrorlash'],
  repeatLast:['🔁 Повторить последний заказ', '🔁 Охирги буюртмани такрорлаш', '🔁 Oxirgi buyurtmani takrorlash'],
  none:      ['Заказов пока нет.<br>Оформленные заказы появятся здесь.', 'Ҳозирча буюртмалар йўқ.<br>Расмийлаштирилган буюртмалар шу ерда кўринади.', 'Hozircha buyurtmalar yoʻq.<br>Rasmiylashtirilgan buyurtmalar shu yerda koʻrinadi.'],
  hint:      ['Статус меняется, когда менеджер обрабатывает заказ. Об изменениях бот напишет вам в Telegram.', 'Менежер буюртмани кўриб чиққанда ҳолат ўзгаради. Ўзгаришлар ҳақида бот Telegram’да ёзади.', 'Menejer buyurtmani koʻrib chiqqanda holat oʻzgaradi. Oʻzgarishlar haqida bot Telegram’da yozadi.'],
  hintOff:   ['Менеджер свяжется с вами, чтобы подтвердить заказ.', 'Менежер буюртмани тасдиқлаш учун сиз билан боғланади.', 'Menejer buyurtmani tasdiqlash uchun siz bilan bogʻlanadi.'],
  items:     ['Состав', 'Таркиби', 'Tarkibi'],
  more:      ['Подробнее', 'Батафсил', 'Batafsil'],
  less:      ['Свернуть', 'Йиғиш', 'Yigʻish'],
  note:      ['Комментарий менеджера', 'Менежер изоҳи', 'Menejer izohi'],
  added:     ['Добавлено в корзину: {n} шт.', 'Саватга қўшилди: {n} дона', 'Savatga qoʻshildi: {n} dona'],
  missing:   ['Уже нет в каталоге: {x}', 'Каталогда энди йўқ: {x}', 'Katalogda endi yoʻq: {x}'],
  noItems:   ['Состав этого заказа не сохранён — повторить можно заказы с версии 18.', 'Бу буюртма таркиби сақланмаган.', 'Bu buyurtma tarkibi saqlanmagan.'],
  updated:   ['обновлено', 'янгиланди', 'yangilandi'],
  status:    ['Статус заказа', 'Буюртма ҳолати', 'Buyurtma holati'],
  pcs:       ['{n} шт.', '{n} дона', '{n} dona'],
  back:      ['‹ Назад', '‹ Орқага', '‹ Orqaga'],
  refresh:   ['Обновить', 'Янгилаш', 'Yangilash']
};
const S = {   // статусы
  queued:    ['Ждёт отправки', 'Юборилишини кутмоқда', 'Yuborilishini kutmoqda'],
  new:       ['Принят', 'Қабул қилинди', 'Qabul qilindi'],
  confirmed: ['Подтверждён', 'Тасдиқланди', 'Tasdiqlandi'],
  packing:   ['Собирается', 'Йиғилмоқда', 'Yigʻilmoqda'],
  shipped:   ['Отправлен', 'Жўнатилди', 'Joʻnatildi'],
  ready:     ['Готов к выдаче', 'Олиб кетишга тайёр', 'Olib ketishga tayyor'],
  done:      ['Получен', 'Топширилди', 'Topshirildi'],
  cancelled: ['Отменён', 'Бекор қилинди', 'Bekor qilindi']
};
const LI = () => ({ru: 0, uzc: 1, uzl: 2}[W.KC_LANG] || 0);
const t = (k, vars) => { let s = (L[k] || [k])[LI()] || L[k][0]; if(vars) s = s.replace(/\{(\w+)\}/g, (m, x) => vars[x] != null ? vars[x] : m); return s; };
const st = k => (S[k] || S.new)[LI()];

/* ---------- стили ---------- */
const css = `
#ordV{position:fixed;inset:0;z-index:81;background:var(--bg);overflow-y:auto;display:none;padding-bottom:calc(30px + env(safe-area-inset-bottom))}
#ordV.on{display:block}
#ordV .in{max-width:560px;margin:0 auto;padding:calc(14px + env(safe-area-inset-top)) 16px 20px}
.oc{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin-bottom:10px}
.oc .oh{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.oc .oh b{display:block;font-size:16px;font-weight:800;color:var(--tx)}
.oc .oh span{display:block;font-size:12.5px;color:var(--mut);margin-top:2px}
.osb{flex:0 0 auto;border-radius:20px;padding:6px 11px;font:800 12px Inter,system-ui;white-space:nowrap;background:var(--card2);color:var(--tx);border:1px solid var(--line)}
.osb.s-new,.osb.s-queued{background:#2a2c31;color:#e6e7e9;border-color:#3a3d44}
.osb.s-confirmed,.osb.s-packing{background:#ffe000;color:#111;border-color:#ffe000}
.osb.s-shipped,.osb.s-ready{background:#1f6feb;color:#fff;border-color:#1f6feb}
.osb.s-done{background:#1f9d55;color:#fff;border-color:#1f9d55}
.osb.s-cancelled{background:#4a1c1c;color:#ff8a8a;border-color:#6b2626}
.otl{display:flex;align-items:flex-start;margin:14px -6px 4px}
.otl .s{flex:1 1 0;min-width:0;text-align:center;font-size:10px;line-height:1.25;letter-spacing:-.1px;padding:20px 1px 0;color:var(--mut);position:relative}
.otl .s:before{content:'';position:absolute;top:5px;left:50%;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--card2);border:2px solid var(--line);box-sizing:border-box;z-index:1}
.otl .s:after{content:'';position:absolute;top:10px;left:-50%;width:100%;height:2px;background:var(--line)}
.otl .s:first-child:after{display:none}
.otl .s.on{color:var(--tx);font-weight:700}
.otl .s.on:before{background:#ffe000;border-color:#ffe000}
.otl .s.on:after{background:#ffe000}
.otl .s.cur:before{box-shadow:0 0 0 4px rgba(255,224,0,.25)}
.oit{margin-top:10px;border-top:1px solid var(--line);padding-top:8px;font-size:13px;color:var(--tx2);line-height:1.55}
.oit div{display:flex;justify-content:space-between;gap:10px}.oit div span:last-child{white-space:nowrap;color:var(--mut)}
.onote{margin-top:10px;background:var(--card2);border-radius:10px;padding:9px 11px;font-size:13px;line-height:1.45;color:var(--tx2)}
.onote b{display:block;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--mut);margin-bottom:2px}
.oa{display:flex;gap:8px;margin-top:12px}
.oa button{flex:1;margin:0;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--card2);color:var(--tx);font:700 13.5px Inter,system-ui}
.oa button.go{background:var(--y);border-color:var(--y);color:#111}
.ohint{font-size:13px;color:var(--mut);line-height:1.5;margin:0 0 14px}
.odone{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin:4px 0 6px;text-align:left}
.odone h4{margin:0;font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:var(--y);font-weight:800}
html.lt .odone h4{color:var(--yt)}
html.lt .otl .s.on:before,html.lt .otl .s.on:after{background:#e0c400;border-color:#e0c400}
html.lt .osb.s-new,html.lt .osb.s-queued{background:#eceef1;color:#33373d;border-color:#dcdfe4}
html.lt .osb.s-cancelled{background:#fde8e8;color:#b42323;border-color:#f5c2c2}
#ordToast{position:fixed;left:14px;right:14px;bottom:calc(80px + env(safe-area-inset-bottom));z-index:95;max-width:520px;margin:0 auto;background:#1e2024;color:#fff;border:1px solid #3a3d44;border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.4;box-shadow:0 10px 30px rgba(0,0,0,.5);opacity:0;transform:translateY(12px);transition:.25s;pointer-events:none}
#ordToast.on{opacity:1;transform:none}
`;
const sEl = document.createElement('style'); sEl.textContent = css; document.head.appendChild(sEl);

/* ---------- данные ---------- */
const hist = () => store.get('kc_orders') || [];
const STK = 'kc_ord_status';
const stMap = () => store.get(STK) || {};
const FINAL = ['done', 'cancelled'];
function statusOf(o){ const s = stMap()[o.id]; if(s && S[s.s]) return s; return {s: o.sent === false ? 'queued' : 'new'}; }
const sheet = () => (W.KC_SHEET_URL || '').trim();
const remoteOn = () => !!(sheet() && TGA && TGA.initData);

let loading = null;
function refresh(){
  if(!remoteOn()) return Promise.resolve(false);
  if(loading) return loading;
  const ac = W.AbortController ? new AbortController() : null;
  const tm = setTimeout(() => ac && ac.abort(), 9000);
  loading = fetch(sheet() + '?kind=orders&initData=' + encodeURIComponent(TGA.initData), {signal: ac ? ac.signal : undefined})
    .then(r => r.json())
    .then(d => {
      if(!d || !d.ok || !Array.isArray(d.orders)) return false;
      const m = stMap();
      d.orders.forEach(o => { if(o && o.id && S[o.status]) m[o.id] = {s: o.status, note: o.note || '', upd: o.updated || ''}; });
      store.set(STK, m);
      // заказ ушёл из очереди — значит, отправлен
      const hh = hist(); let ch = false;
      hh.forEach(o => { if(o.sent === false && m[o.id]){ o.sent = true; ch = true; } });
      if(ch) store.set('kc_orders', hh);
      return true;
    })
    .catch(() => false)
    .then(r => { clearTimeout(tm); loading = null; return r; });
  return loading;
}

/* ---------- элементы ---------- */
const fmtDate = s => { const d = new Date(s); if(isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const money = v => (W.Shop && W.Shop.money) ? W.Shop.money(v) : String(v);
function steps(o){ return ['new', 'confirmed', 'packing', o.delivery === 'pickup' ? 'ready' : 'shipped', 'done']; }
function timeline(o, s){
  if(s === 'cancelled' || s === 'queued') return '';
  const ss = steps(o); let i = ss.indexOf(s);
  if(i < 0 && (s === 'ready' || s === 'shipped')) i = 3;
  if(i < 0) i = 0;
  return `<div class="otl">${ss.map((k, j) => `<div class="s ${j <= i ? 'on' : ''} ${j === i ? 'cur' : ''}">${h(st(k))}</div>`).join('')}</div>`;
}
const pName = x => { const p = (typeof P !== 'undefined') && P[x.id]; return (p && p.name) || x.name || x.code; };
function itemsList(o){
  if(!o.items || !o.items.length) return `<div class="oit">${h(t('noItems'))}</div>`;
  return `<div class="oit">${o.items.map(x => `<div><span>${h(pName(x))} ${h(TV(x.vol))}</span><span>× ${x.qty}</span></div>`).join('')}</div>`;
}
function card(o, open){
  const s = statusOf(o);
  return `<div class="oc" data-id="${h(o.id)}"><div class="oh"><div><b>${h(o.id)}</b><span>${fmtDate(o.at)} · ${h(t('pcs', {n: o.n || 0}))}${o.total ? ' · ' + money(o.total) : ''}</span></div><div class="osb s-${s.s}">${h(st(s.s))}</div></div>
    ${timeline(o, s.s)}
    ${s.note ? `<div class="onote"><b>${h(t('note'))}</b>${h(s.note)}</div>` : ''}
    ${open ? itemsList(o) : ''}
    <div class="oa"><button class="mo">${h(open ? t('less') : t('more'))}</button>${o.items && o.items.length ? `<button class="go rp">${h(t('repeat'))}</button>` : ''}</div></div>`;
}

/* ---------- экран «Мои заказы» ---------- */
const ordV = document.createElement('div'); ordV.id = 'ordV'; document.body.appendChild(ordV);
const opened = {};
function draw(){
  const hh = hist();
  ordV.innerHTML = `<div class="in"><div class="ctop"><button id="oBack">${h(t('back'))}</button>${remoteOn() && hh.length ? `<button id="oRef">${h(t('refresh'))}</button>` : ''}</div>
    <div class="rh">${h(t('my'))}</div>
    ${hh.length ? `<p class="ohint">${h(remoteOn() ? t('hint') : t('hintOff'))}</p>` + hh.map(o => card(o, !!opened[o.id])).join('') : `<div class="empty2">${t('none')}</div>`}</div>`;
  q('#oBack').onclick = close;
  const rf = q('#oRef'); if(rf) rf.onclick = () => { rf.disabled = true; refresh().then(draw); };
  ordV.querySelectorAll('.oc').forEach(c => {
    const o = hh.find(x => x.id === c.dataset.id);
    c.querySelector('.mo').onclick = () => { opened[o.id] = !opened[o.id]; tap(); draw(); };
    const rp = c.querySelector('.rp'); if(rp) rp.onclick = () => repeat(o);
  });
}
function open(){
  opened[(hist()[0] || {}).id] = true;
  draw(); ordV.classList.add('on'); ordV.scrollTop = 0;
  try{ TGA && TGA.BackButton.show(); }catch(e){}
  refresh().then(ok => { if(ok && ordV.classList.contains('on')) draw(); });
}
function close(){
  ordV.classList.remove('on');
  try{ if(TGA && !['#sheet', '#cartV', '#doneV'].some(s => { const e = q(s); return e && e.classList.contains('on'); })) TGA.BackButton.hide(); }catch(e){}
}

/* ---------- «Повторить заказ» ---------- */
const toastEl = document.createElement('div'); toastEl.id = 'ordToast'; document.body.appendChild(toastEl);
let toastT = 0;
function toast(s){ toastEl.innerHTML = s; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 3800); }
function repeat(o){
  if(!W.Shop || !W.Shop.addItems || !o || !o.items) return;
  const r = W.Shop.addItems(o.items);
  tap();
  ordV.classList.remove('on');
  const dv = q('#doneV'); if(dv) dv.classList.remove('on');
  W.Shop.openCart();
  toast(h(t('added', {n: r.added})) + (r.miss.length ? '<br><span style="color:#ff9b9b">' + h(t('missing', {x: r.miss.join(', ')})) + '</span>' : ''));
}

/* ---------- блок на экране «Заказ оформлен» ---------- */
function doneBox(el, id){
  if(!el) return;
  const o = hist().find(x => x.id === id); if(!o) return;
  const s = statusOf(o);
  el.innerHTML = `<div class="odone"><div class="oh" style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h4>${h(t('status'))}</h4><div class="osb s-${s.s}">${h(st(s.s))}</div></div>
    ${timeline(o, s.s)}${itemsList(o)}</div>
    <button class="fbtn d" id="dMy">📦 ${h(t('my'))}</button>`;
  q('#dMy').onclick = () => { q('#doneV').classList.remove('on'); open(); };
}

/* ---------- «Назад» в Telegram ---------- */
function back(){ if(ordV.classList.contains('on')){ close(); return true; } return false; }

W.KC_Orders = {open, close, back, repeat, doneBox, refresh, t, list: hist};

/* открыть «Мои заказы» по ссылке из бота: …/catalog/?open=orders */
try{
  if(/[?&]open=orders\b/.test(location.search)){
    const go = (n) => { if(q('#reg.on')){ if(n > 0) setTimeout(() => go(n - 1), 1500); return; } open(); };
    setTimeout(() => go(40), 600);
  }
}catch(e){}
})();
