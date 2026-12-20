/* ================== Поиск по каталогу (v18) ==================
   Ищет товар по названию, коду с этикетки (Pw, Gs, Af…), артикулу (291001)
   и описанию — на русском, узбекском (кириллица и латиница).
   Понимает:
   • русские буквы вместо латинских: «грин стар», «пв», «протектор вакс»;
   • неправильную раскладку: «зц» → pw, «пы» → gs;
   • опечатки в названии: «protektor», «gren star»;
   • слитное и раздельное написание: «protector wax» = ProtectorWax.
   Подключение: <script src="search.js"> после i18n.js; index.html вызывает
   KC_SEARCH.find(list, q) в renderList(). Кнопка 🔍 над книгой добавляется сама. */
(function(){
'use strict';
var W = window;

/* ---------- тексты (ru / uzc / uzl) ---------- */
var TX = {
  found:  {ru: 'Найдено: {n}', uzc: 'Топилди: {n}', uzl: 'Topildi: {n}'},
  other:  {ru: 'В других разделах ещё {n} — показать все', uzc: 'Бошқа бўлимларда яна {n} та — барчасини кўрсатиш', uzl: 'Boshqa boʻlimlarda yana {n} ta — barchasini koʻrsatish'},
  none:   {ru: 'Ничего не найдено', uzc: 'Ҳеч нарса топилмади', uzl: 'Hech narsa topilmadi'},
  hint:   {ru: 'Введите код с этикетки (Pw, Gs, Af), артикул (291001) или название', uzc: 'Ёрлиқдаги кодни (Pw, Gs, Af), артикулни (291001) ёки номини киритинг', uzl: 'Yorliqdagi kodni (Pw, Gs, Af), artikulni (291001) yoki nomini kiriting'},
  btn:    {ru: 'Поиск', uzc: 'Қидирув', uzl: 'Qidiruv'},
  code:   {ru: 'код', uzc: 'код', uzl: 'kod'},
  art:    {ru: 'арт.', uzc: 'арт.', uzl: 'art.'}
};
function L(k, vars){
  var t = TX[k], r = (t && (t[W.KC_LANG] || t.ru)) || k;
  if(vars) r = r.replace(/\{(\w+)\}/g, function(m, x){ return vars[x] != null ? vars[x] : m; });
  return r;
}

/* ---------- нормализация ---------- */
var CYR = {'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'e','ж':'j','з':'z','и':'i','й':'i','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'h','ц':'ts','ч':'ch','ш':'sh','щ':'sh','ъ':'','ы':'i','ь':'','э':'e','ю':'yu','я':'ya','ў':'o','қ':'k','ғ':'g','ҳ':'h','і':'i'};
var RU_KB = 'йцукенгшщзхъфывапролджэячсмитьбю', EN_KB = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";

// нижний регистр, без диакритики и апострофов, разделители → пробел, CamelCase → два слова
function norm(s, keepCase){
  s = String(s || '');
  if(!keepCase) s = s.replace(/([a-zäöü])([A-Z])/g, '$1 $2');
  s = s.toLowerCase().replace(/ё/g, 'е').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
    .replace(/[ʻʼ’‘`']/g, '').replace(/[^0-9a-zа-яўқғҳі]+/g, ' ');
  return s.trim();
}
function translit(s){ return s.replace(/[а-яўқғҳі]/g, function(c){ return CYR[c] != null ? CYR[c] : c; }); }
function layout(s){ return s.replace(/[а-яё]/g, function(c){ var i = RU_KB.indexOf(c); return i < 0 ? c : EN_KB[i]; }).replace(/[\[\];',.]/g, ' ').trim(); }
// фонетический ключ латиницы: green = грин, wax = вакс, protector = протектор
function phon(s){
  return translit(s).replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/sch/g, 'sh').replace(/x/g, 'ks')
    .replace(/[cq]/g, 'k').replace(/w/g, 'v').replace(/z/g, 's').replace(/y/g, 'i').replace(/j/g, 'i')
    .replace(/ee|ea|ie/g, 'i').replace(/oo|ou/g, 'u').replace(/ei/g, 'ai').replace(/kh/g, 'h')
    .replace(/([a-z])\1+/g, '$1');
}
function words(s){ return s ? s.split(' ').filter(Boolean) : []; }

// расстояние Дамерау–Левенштейна с ограничением
function dist(a, b, max){
  if(Math.abs(a.length - b.length) > max) return max + 1;
  var d = [], i, j;
  for(i = 0; i <= a.length; i++){ d[i] = [i]; }
  for(j = 0; j <= b.length; j++) d[0][j] = j;
  for(i = 1; i <= a.length; i++){
    var rowMin = 1e9;
    for(j = 1; j <= b.length; j++){
      var c = a[i-1] === b[j-1] ? 0 : 1;
      d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + c);
      if(i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
      if(d[i][j] < rowMin) rowMin = d[i][j];
    }
    if(rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}
// слово запроса q похоже на начало слова w (для набора «на ходу»)
function fuzzyPrefix(q, w){
  if(q.length < 4) return 99;
  var max = q.length >= 7 ? 2 : 1, best = 99;
  for(var n = Math.max(1, q.length - max); n <= Math.min(w.length, q.length + max); n++){
    var dd = dist(q, w.slice(0, n), max); if(dd <= max && dd < best) best = dd;
  }
  return best;
}

/* ---------- индекс товара (строится один раз) ---------- */
var IDX = typeof WeakMap === 'function' ? new WeakMap() : null;
function index(p){
  var x = IDX && IDX.get(p); if(x) return x;
  var t = W.TP ? W.TP(p) : null;
  var name = norm(p.name);
  x = {
    code: phon(norm(p.code || '')),
    arts: (p.chips || []).map(function(c){ return String(c[0] || '').replace(/\D/g, ''); }).filter(Boolean),
    name: name, nameJ: name.replace(/ /g, ''), nameP: phon(name), nameW: words(phon(name)),
    sub: ' ' + norm(p.sub) + ' ' + norm(t && t.sub) + ' ',
    subP: ' ' + phon(norm(p.sub) + ' ' + norm(t && t.sub)) + ' ',
    desc: ' ' + norm(p.desc) + ' ' + norm(t && t.sents && t.sents.join(' ')) + ' '
  };
  if(IDX) IDX.set(p, x);
  return x;
}
function allWordStarts(hay, qw){ return qw.every(function(w){ return hay.indexOf(' ' + w) >= 0; }); }

/* ---------- оценка одного варианта запроса ---------- */
function scoreOne(x, q){
  var qp = phon(q), qJ = q.replace(/ /g, ''), qpJ = qp.replace(/ /g, ''), qw = words(q), qpw = words(qp);
  if(!qpJ) return 0;
  if(x.code && x.code === qpJ) return 1000;                                   // Pw, Gs
  if(/^\d{3,}$/.test(qJ)){                                                    // артикул 291001
    for(var a = 0; a < x.arts.length; a++){ if(x.arts[a] === qJ) return 950; if(x.arts[a].indexOf(qJ) === 0) return 900; }
  }
  if(x.nameJ.indexOf(qJ) === 0 || x.nameP.replace(/ /g, '').indexOf(qpJ) === 0) return 800;
  if(qpw.every(function(w){ return x.nameW.some(function(n){ return n.indexOf(w) === 0; }); })) return 700;
  if(!/[a-zа-я]/.test(qJ)) return 0;                                         // одни цифры и знаки — не ищем дальше
  if(qJ.length >= 3 && x.nameJ.indexOf(qJ) >= 0) return 600;
  if(x.code && x.code.indexOf(qpJ) === 0) return 500;
  // опечатки: каждое слово запроса похоже на начало какого-то слова названия
  var tot = 0, ok = qpw.length > 0 && qpw.every(function(w){
    var best = 99; x.nameW.forEach(function(n){ var d = fuzzyPrefix(w, n); if(d < best) best = d; });
    tot += best; return best <= 2;
  });
  if(ok) return 450 - tot * 40;
  if(qJ.length >= 2 && allWordStarts(x.sub, qw)) return 300;
  if(qJ.length >= 3 && allWordStarts(x.subP, qpw)) return 280;
  if(qJ.length >= 3 && allWordStarts(x.desc, qw)) return 150;
  return 0;
}
function score(p, q){
  var x = index(p), n = norm(q, true), best = 0;
  if(!n) return 0;
  var vars = [[n, 0]];
  if(/[а-яё]/.test(n)){ vars.push([layout(n), 30]); }
  vars.forEach(function(v){ var s = scoreOne(x, v[0]); if(s && s - v[1] > best) best = s - v[1]; });
  return best;
}

/* найти и упорядочить: самые точные совпадения — первыми */
function find(list, q){
  var r = [];
  list.forEach(function(p, i){ var s = score(p, q); if(s > 0) r.push([s, i, p]); });
  r.sort(function(a, b){ return b[0] - a[0] || a[1] - b[1]; });
  // если название совпало точно, отбрасываем «шум» из подзаголовков и описаний
  if(r.length && r[0][0] >= 700) r = r.filter(function(e){ return e[0] >= 400; });
  else if(r.length && r[0][0] >= 400) r = r.filter(function(e){ return e[0] >= 280; });
  return r.map(function(e){ return e[2]; });
}

/* подсветка совпадения в названии */
function mark(name, q, esc){
  var s = String(name || ''), n = String(q || '').trim();
  var i = n.length >= 2 ? s.toLowerCase().indexOf(n.toLowerCase()) : -1;
  if(i < 0) return esc(s);
  return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + n.length)) + '</mark>' + esc(s.slice(i + n.length));
}
/* какой артикул совпал — показать его плашкой */
function artHit(p, q){
  var d = String(q || '').replace(/\D/g, ''); if(d.length < 3) return '';
  var c = (p.chips || []).find(function(c){ return String(c[0]).indexOf(d) === 0; });
  return c ? c[0] : '';
}

/* ---------- кнопка 🔍 на главном экране: сразу к поиску ---------- */
var ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
function openSearch(){
  if(location.hash !== '#products') location.hash = 'products';
  setTimeout(function(){
    var q = document.getElementById('q'); if(!q) return;
    window.scrollTo(0, 0); q.focus(); try{ q.select(); }catch(e){}
  }, 60);
}
function addButtons(){
  var css = document.createElement('style');
  css.textContent = '.srbtn{flex:0 0 auto;display:flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;background:var(--card2);color:var(--tx,#fff);border:1px solid var(--line);border-radius:10px;cursor:pointer}'
    + '#list mark{background:rgba(255,224,0,.28);color:inherit;border-radius:3px;padding:0 1px}'
    + 'html.lt #list mark{background:#fff1a0}'
    + '.srinfo{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;color:var(--mut);padding:10px 16px 2px}'
    + '.srinfo button{background:none;border:0;color:var(--y);font:600 12px Inter,system-ui;padding:0;text-align:right}'
    + 'html.lt .srinfo button{color:var(--yt)}'
    + '.srhint{font-size:12.5px;color:var(--mut);padding:2px 2px 0;line-height:1.4}'
    + '.bd.k{background:var(--y);color:#111}';
  document.head.appendChild(css);
  // в строке «Каталог продукции 2026» (в Telegram шапка сайта скрыта, кнопки живут здесь)
  document.querySelectorAll('.ctrow .cr').forEach(function(host){
    if(host.querySelector('.srbtn')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'srbtn'; b.setAttribute('aria-label', L('btn')); b.innerHTML = ICON;
    b.onclick = openSearch;
    host.insertBefore(b, host.firstChild);
  });
}
function init(){
  addButtons();
  // новый запрос — показываем результаты с самого верха
  var q = document.getElementById('q');
  if(q) q.addEventListener('input', function(){ if(window.scrollY > 0) window.scrollTo(0, 0); });
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

W.KC_SEARCH = {find: find, score: score, mark: mark, artHit: artHit, L: L, open: openSearch, norm: norm, phon: phon};
})();
