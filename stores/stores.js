/* ================== Где купить: магазины и партнёры ==================
   Список точек — window.KC_STORES в config.js.
   Раздел открывается по адресу #stores (кнопка в «Контактах», в рекламе go: 'stores').
   Карта (Яндекс) показывается, если хотя бы у одной точки есть координаты ll. */
(function(){
'use strict';
var W = window, D = document;
var T = W.T || function(s){ return s; };
var LANG = W.KC_LANG || 'ru';
var TGA = (W.Telegram && Telegram.WebApp && Telegram.WebApp.initData) ? Telegram.WebApp : null;
var ALL = (W.KC_STORES || []).filter(function(s){ return s && s.on !== false && s.name; });
var root = D.getElementById('v-stores');
if(!root) return;

var TYPES = {
  office:  ['Офис и склад', '🏢'],
  shop:    ['Магазин', '🛒'],
  partner: ['Партнёр', '🤝'],
  studio:  ['Детейлинг-студия', '✨']
};

var css = `
#v-stores .sflt{margin:12px 16px 0}
#v-stores .sflt+.sflt{margin-top:8px}
#v-stores .smap{margin:12px 16px;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:var(--card);height:260px;position:relative}
#v-stores .smap iframe{width:100%;height:100%;border:0;display:block}
#v-stores .smap .ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--mut);font-size:13px}
#v-stores .snear{display:block;margin:12px 16px 0;width:calc(100% - 32px);border:1px solid var(--line);background:var(--card2);color:var(--tx);border-radius:12px;padding:12px;font:700 14px Inter}
#v-stores .st{margin:12px 16px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 16px}
#v-stores .st .tp{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:var(--y)}
#v-stores .st .tp i{font-style:normal;color:var(--mut);letter-spacing:0;text-transform:none;font-weight:600;font-size:12.5px}
#v-stores .st b.n{display:block;font-size:17px;margin:6px 0 4px}
#v-stores .st .pin{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;border-radius:11px;background:var(--y);color:#111;font:800 12px Inter;font-style:normal;margin-right:8px;vertical-align:2px;padding:0 5px;box-sizing:border-box}
#v-stores .st .a{font-size:14px;line-height:1.45;color:var(--tx2)}
#v-stores .st .h{font-size:12.5px;color:var(--mut);margin-top:4px}
#v-stores .st .nt{font-size:12.5px;color:var(--mut);margin-top:6px;font-style:italic}
#v-stores .st .mbtn{margin-top:12px;flex-wrap:wrap}
#v-stores .st .mbtn a{flex:1 1 40%}
#v-stores .st .mbtn a:first-child{flex-basis:100%}
#v-stores .sempty{margin:12px 16px;color:var(--mut);font-size:14px;line-height:1.5}
html.lt #v-stores .st .tp{color:var(--yt)}
`;
var st = D.createElement('style'); st.textContent = css; D.head.appendChild(st);

var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
/* текст из config: строка или {ru, uzc, uzl} */
var tx = function(v){ if(!v) return ''; if(typeof v === 'string') return v; return v[LANG] || v.ru || ''; };
var hasLL = function(s){ return s.ll && s.ll.length === 2 && isFinite(s.ll[0]) && isFinite(s.ll[1]); };
var haptic = function(){ try{ TGA && TGA.HapticFeedback && TGA.HapticFeedback.selectionChanged(); }catch(e){} };
var tel = function(p){ return 'tel:' + String(p).replace(/[^\d+]/g, ''); };

function routeUrl(s){
  if(hasLL(s)) return 'https://yandex.uz/maps/?rtext=~' + s.ll[0] + ',' + s.ll[1] + '&rtt=auto';
  return 'https://yandex.uz/maps/?text=' + encodeURIComponent(tx(s.addr));
}
function openUrl(u){
  try{ if(TGA){ if(/^https:\/\/t\.me\//.test(u)) TGA.openTelegramLink(u); else TGA.openLink(u); return false; } }catch(e){}
  return true;
}
W.KC_openUrl = openUrl;

function km(a, b){
  var r = Math.PI / 180, dLa = (b[0]-a[0])*r, dLo = (b[1]-a[1])*r;
  var h = Math.sin(dLa/2)*Math.sin(dLa/2) + Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 12742 * Math.asin(Math.sqrt(h));
}

var fCity = 'all', fType = 'all', me = null, mapOn = false;

function list(){
  var r = ALL.filter(function(s){ return (fCity === 'all' || tx(s.city) === fCity) && (fType === 'all' || s.type === fType); });
  if(me) r = r.slice().sort(function(a, b){ return (hasLL(a) ? km(me, a.ll) : 1e9) - (hasLL(b) ? km(me, b.ll) : 1e9); });
  return r;
}

var NUM = {};
function card(s){
  var t = TYPES[s.type] || TYPES.partner;
  var dist = me && hasLL(s) ? km(me, s.ll) : null;
  var dTxt = dist == null ? '' : dist < 1 ? T('{n} м', {n: Math.round(dist*1000/10)*10}) : T('{n} км', {n: (Math.round(dist*10)/10).toString().replace('.', ',')});
  var btns = '<a href="' + esc(routeUrl(s)) + '" target="_blank" rel="noopener">' + T('🗺 Маршрут') + '</a>';
  if(s.phone) btns += '<a class="d" href="' + esc(tel(s.phone)) + '">' + T('📞 Позвонить') + '</a>';
  if(s.tg) btns += '<a class="d" href="https://t.me/' + esc(s.tg.replace(/^@/, '')) + '" target="_blank" rel="noopener" onclick="event.stopPropagation();return KC_openUrl(this.href)">✈️ Telegram</a>';
  return '<div class="st">' +
    '<div class="tp"><span>' + t[1] + ' ' + esc(T(t[0])) + '</span><i>' + esc([tx(s.city), dTxt].filter(Boolean).join(' · ')) + '</i></div>' +
    '<b class="n">' + (NUM[s.id] ? '<em class="pin">' + NUM[s.id] + '</em>' : '') + esc(s.name) + '</b>' +
    '<div class="a">' + esc(tx(s.addr)) + '</div>' +
    (s.hours ? '<div class="h">🕘 ' + esc(tx(s.hours)) + '</div>' : '') +
    (s.phone ? '<div class="h">📞 ' + esc(s.phone) + '</div>' : '') +
    (s.note ? '<div class="nt">' + esc(tx(s.note)) + '</div>' : '') +
    '<div class="mbtn">' + btns + '</div></div>';
}

function mapUrl(r){
  var pts = r.filter(hasLL);
  if(!pts.length) return '';
  var lat = 0, lon = 0;
  pts.forEach(function(s){ lat += s.ll[0]; lon += s.ll[1]; });
  lat /= pts.length; lon /= pts.length;
  var span = 0;
  pts.forEach(function(s){ span = Math.max(span, Math.abs(s.ll[0]-lat), Math.abs(s.ll[1]-lon)); });
  var z = pts.length === 1 ? 15 : span > 2 ? 6 : span > 1 ? 7 : span > .5 ? 8 : span > .15 ? 10 : span > .05 ? 11 : 12;
  var lng = LANG === 'ru' ? 'ru_RU' : 'uz_UZ';
  return 'https://yandex.uz/map-widget/v1/?lang=' + lng + '&ll=' + lon.toFixed(6) + ',' + lat.toFixed(6) + '&z=' + z +
    '&pt=' + pts.map(function(s, i){ return s.ll[1] + ',' + s.ll[0] + ',pm2' + (s.type === 'office' ? 'rdm' : 'ywm') + (i < 99 ? i + 1 : ''); }).join('~');
}

function chips(id, items, cur){
  return '<div class="filters sflt" id="' + id + '">' + items.map(function(x){
    return '<button data-k="' + esc(x[0]) + '" class="' + (x[0] === cur ? 'on' : '') + '">' + esc(x[1]) + '</button>';
  }).join('') + '</div>';
}

function render(){
  var cities = [], types = [];
  ALL.forEach(function(s){ var c = tx(s.city); if(c && cities.indexOf(c) < 0) cities.push(c); if(types.indexOf(s.type) < 0) types.push(s.type); });
  var r = list();
  var h = '<div class="tag">' + esc(T('Где купить')) + '</div><h2>' + esc(T('Магазины и партнёры')) + '</h2>';
  if(!ALL.length){
    root.innerHTML = h + '<div class="sempty">' + esc(T('Список магазинов скоро появится. Пока уточняйте у менеджера, где купить продукцию рядом с вами.')) + '</div>';
    return;
  }
  if(cities.length > 1) h += chips('sCity', [['all', T('Все города')]].concat(cities.map(function(c){ return [c, c]; })), fCity);
  if(types.length > 1) h += chips('sType', [['all', T('Все')]].concat(Object.keys(TYPES).filter(function(k){ return types.indexOf(k) >= 0; }).map(function(k){ return [k, T(TYPES[k][0])]; })), fType);
  NUM = {}; r.filter(hasLL).forEach(function(s, i){ if(i < 99) NUM[s.id] = i + 1; });
  var mu = mapUrl(r);
  if(mu) h += '<div class="smap" id="sMap"><div class="ph">' + esc(T('Загружаем карту…')) + '</div></div>';
  if(ALL.some(hasLL) && 'geolocation' in navigator) h += '<button class="snear" id="sNear" type="button">' + esc(me ? T('✓ Отсортировано по расстоянию') : T('📍 Показать ближайшие')) + '</button>';
  h += r.length ? r.map(card).join('') : '<div class="sempty">' + esc(T('В этом городе пока нет точек. Уточните у менеджера.')) + '</div>';
  root.innerHTML = h;

  [['sCity', function(k){ fCity = k; }], ['sType', function(k){ fType = k; }]].forEach(function(x){
    var el = D.getElementById(x[0]); if(!el) return;
    el.querySelectorAll('button').forEach(function(b){ b.onclick = function(){ haptic(); x[1](b.getAttribute('data-k')); render(); }; });
  });
  var nb = D.getElementById('sNear');
  if(nb) nb.onclick = function(){
    haptic();
    nb.textContent = T('Определяем местоположение…');
    navigator.geolocation.getCurrentPosition(function(p){ me = [p.coords.latitude, p.coords.longitude]; render(); },
      function(){ nb.textContent = T('Не удалось определить местоположение'); }, {timeout: 10000, maximumAge: 600000});
  };
  if(mu && mapOn) setMap(mu);
}

function setMap(u){
  var m = D.getElementById('sMap'); if(!m) return;
  var f = D.createElement('iframe');
  f.src = u; f.loading = 'lazy'; f.title = T('Карта'); f.allowFullscreen = true;
  m.appendChild(f);
}

render();
/* карту грузим только когда раздел открыт: экономим трафик */
function check(){ if(location.hash === '#stores' && !mapOn){ mapOn = true; render(); } }
W.addEventListener('hashchange', check); check();
})();
