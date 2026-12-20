/* ================== Зимнее предупреждение: «Берегите химию от мороза» ==================
   1) Небольшая плашка на главном экране (под строкой «Каталог продукции 2026»).
      Кнопка «Подробнее» раскрывает памятку, ✕ скрывает плашку на hideDays дней.
   2) Строка-напоминание в корзине над кнопкой «Оформить заказ».
   Включение и даты — window.KC_FROST в config.js.
   Основание: в технических листах Koch-Chemie — «Vor Frost und übermäßiger Hitze schützen»
   («Беречь от мороза и чрезмерного нагрева»). */
(function(){
'use strict';
var W = window, D = document;
var C = W.KC_FROST;
if(C === false || !C || C.on === false) return;

var today = new Date().toISOString().slice(0, 10);
if((C.from && today < C.from) || (C.until && today > C.until)) return;

var L = W.KC_LANG === 'uzc' || W.KC_LANG === 'uzl' ? W.KC_LANG : 'ru';
var TX = {
  ru: {
    title: 'Берегите химию от мороза',
    text: 'Не храните средства на холоде и на открытых прилавках. Замёрзший товар не покупайте.',
    why: 'В технических листах Koch-Chemie: «Беречь от мороза и чрезмерного нагрева». Замёрзший товар может потерять свойства.',
    more: 'Подробнее', less: 'Скрыть', close: 'Закрыть',
    check: 'Перед покупкой проверьте:',
    list: ['товар хранился в тёплом помещении, а не на улице', 'жидкость однородная, без льда, хлопьев и расслоения', 'паста обычной густоты, без комков', 'флакон целый, не вздут и не треснул'],
    pro: 'Мастерам: не оставляйте пасты и концентраты на ночь в машине или холодном гараже.',
    bad: 'Товар замерзал — не берите его и сообщите менеджеру.',
    cart: '<b>Зима:</b> проверьте товар при получении. Средства Koch-Chemie нельзя хранить на морозе — замёрзший товар не берите и сообщите менеджеру.'
  },
  uzc: {
    title: 'Кимёни совуқдан асранг',
    text: 'Воситаларни совуқда ва очиқ расталарда сақламанг. Музлаган маҳсулотни сотиб олманг.',
    why: 'Koch-Chemie техник ҳужжатларида: «Совуқдан ва ҳаддан ташқари иссиқдан асранг». Музлаган маҳсулот хусусиятларини йўқотиши мумкин.',
    more: 'Батафсил', less: 'Яшириш', close: 'Ёпиш',
    check: 'Харид қилишдан олдин текширинг:',
    list: ['маҳсулот кўчада эмас, иссиқ хонада сақланган', 'суюқлик бир хил, муз, парча ва қатламларсиз', 'паста одатдаги қуюқликда, бўлакларсиз', 'идиш бутун, шишмаган ва ёрилмаган'],
    pro: 'Усталарга: паста ва концентратларни тунда машинада ёки совуқ гаражда қолдирманг.',
    bad: 'Маҳсулот музлаган бўлса — олманг ва менежерга хабар беринг.',
    cart: '<b>Қиш:</b> маҳсулотни қабул қилишда текширинг. Koch-Chemie воситаларини совуқда сақлаб бўлмайди — музлаган маҳсулотни олманг ва менежерга хабар беринг.'
  },
  uzl: {
    title: 'Kimyoni sovuqdan asrang',
    text: 'Vositalarni sovuqda va ochiq rastalarda saqlamang. Muzlagan mahsulotni sotib olmang.',
    why: 'Koch-Chemie texnik hujjatlarida: «Sovuqdan va haddan tashqari issiqdan asrang». Muzlagan mahsulot xususiyatlarini yoʻqotishi mumkin.',
    more: 'Batafsil', less: 'Yashirish', close: 'Yopish',
    check: 'Xarid qilishdan oldin tekshiring:',
    list: ['mahsulot koʻchada emas, issiq xonada saqlangan', 'suyuqlik bir xil, muz, parcha va qatlamlarsiz', 'pasta odatdagi quyuqlikda, boʻlaklarsiz', 'idish butun, shishmagan va yorilmagan'],
    pro: 'Ustalarga: pasta va konsentratlarni tunda mashinada yoki sovuq garajda qoldirmang.',
    bad: 'Mahsulot muzlagan boʻlsa — olmang va menejerga xabar bering.',
    cart: '<b>Qish:</b> mahsulotni qabul qilishda tekshiring. Koch-Chemie vositalarini sovuqda saqlab boʻlmaydi — muzlagan mahsulotni olmang va menejerga xabar bering.'
  }
};
var t = TX[L];
var KEY = 'kc_frost_hidden';
var lsGet = function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } };
var lsSet = function(k, v){ try{ localStorage.setItem(k, v); }catch(e){} };
var tap = function(){ try{ W.Telegram && Telegram.WebApp && Telegram.WebApp.HapticFeedback && Telegram.WebApp.HapticFeedback.selectionChanged(); }catch(e){} };

var css = D.createElement('style');
css.textContent =
  '.frost{position:relative;margin:12px 16px 0;padding:11px 38px 11px 12px;border-radius:14px;display:flex;gap:10px;align-items:flex-start;' +
    'background:linear-gradient(135deg,rgba(80,160,255,.16),rgba(80,160,255,.06));border:1px solid rgba(110,180,255,.35);color:var(--tx)}' +
  '.frost .fi{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:17px;background:rgba(110,180,255,.2)}' +
  '.frost .fb{min-width:0;font-size:13px;line-height:1.4}' +
  '.frost .fb b{display:block;font-size:14px;margin-bottom:2px;color:#9fd0ff}' +
  'html.lt .frost .fb b{color:#1f63b4}' +
  '.frost .fb p{margin:0;color:var(--tx2)}' +
  '.frost .fm{margin-top:4px;background:none;border:0;padding:0;font:inherit;font-weight:700;color:#7dbcff;cursor:pointer}' +
  'html.lt .frost .fm{color:#1f63b4}' +
  '.frost .fx{position:absolute;top:6px;right:6px;width:28px;height:28px;border:0;border-radius:50%;background:none;color:var(--mut);font-size:15px;cursor:pointer}' +
  '.frost .fd{display:none;margin-top:8px;color:var(--tx2)}' +
  '.frost.open .fd{display:block}' +
  '.frost .fd ul{margin:4px 0 6px;padding-left:18px}' +
  '.frost .fd li{margin:2px 0}' +
  '.frost .fd p{margin:6px 0 0}' +
  '.frost .fd .bad{font-weight:700;color:var(--tx)}' +
  '.frostc{margin:12px 0 4px;padding:10px 12px;border-radius:12px;font-size:13px;line-height:1.4;color:var(--tx2);' +
    'background:rgba(80,160,255,.1);border:1px solid rgba(110,180,255,.3)}' +
  '.frostc b{color:var(--tx)}';
D.head.appendChild(css);

/* ---------- плашка на главном экране ---------- */
function banner(){
  var hid = +lsGet(KEY) || 0, days = C.hideDays != null ? +C.hideDays : 3;
  if(hid && Date.now() - hid < days * 864e5) return;
  var row = D.querySelector('#v-catalog .ctrow');
  if(!row || D.querySelector('.frost')) return;
  var esc = function(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var el = D.createElement('div');
  el.className = 'frost'; el.setAttribute('role', 'note');
  el.innerHTML = '<div class="fi">❄️</div><div class="fb"><b>' + esc(t.title) + '</b><p>' + esc(t.text) + '</p>' +
    '<div class="fd"><p>' + esc(t.why) + '</p><p>' + esc(t.check) + '</p><ul>' + t.list.map(function(s){ return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
    '<p>' + esc(t.pro) + '</p><p class="bad">' + esc(t.bad) + '</p></div>' +
    '<button type="button" class="fm">' + esc(t.more) + ' ›</button></div>' +
    '<button type="button" class="fx" aria-label="' + esc(t.close) + '">✕</button>';
  row.parentNode.insertBefore(el, row.nextSibling);
  el.querySelector('.fm').onclick = function(){
    var o = el.classList.toggle('open');
    this.textContent = o ? t.less + ' ‹' : t.more + ' ›';
    tap();
  };
  el.querySelector('.fx').onclick = function(){ lsSet(KEY, String(Date.now())); el.remove(); tap(); };
}

/* ---------- напоминание в корзине ---------- */
function cartNote(){
  if(C.cart === false) return;
  var put = function(){
    var b = D.querySelector('#cartV #cNext');
    if(b && !D.querySelector('#cartV .frostc')){
      var n = D.createElement('div'); n.className = 'frostc'; n.innerHTML = '❄️ ' + t.cart;
      b.parentNode.insertBefore(n, b);
    }
  };
  var tries = 0, hook = function(){
    var cv = D.getElementById('cartV');
    if(!cv){ if(++tries < 40) setTimeout(hook, 250); return; }
    new MutationObserver(put).observe(cv, {childList: true});
    put();
  };
  hook();
}

if(D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function(){ banner(); cartNote(); });
else { banner(); cartNote(); }
})();
