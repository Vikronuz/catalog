/* ================== Реклама и новогоднее оформление ==================
   Настройки — в config.js: KC_PROMOS (слайды и окно при открытии) и KC_XMAS (снег, шапка, гирлянда).
   Здесь только код: слайдер в начале каталога, окно акции при открытии, снег, шапка на логотипе. */
(function(){
'use strict';
var W = window, D = document;
var TGA = (W.Telegram && Telegram.WebApp && Telegram.WebApp.initData) ? Telegram.WebApp : null;
var LANG = W.KC_LANG || 'ru';
var lsGet = function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } };
var lsSet = function(k, v){ try{ localStorage.setItem(k, v); }catch(e){} };
var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
var tx = function(o){ if(!o) return ''; if(typeof o === 'string') return o; return o[LANG] || o.ru || ''; };
var tr = function(ru, uzc, uzl){ return tx({ru: ru, uzc: uzc, uzl: uzl}); };
var pad = function(n){ return (n < 10 ? '0' : '') + n; };
var now = new Date();
var TODAY = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
var inDates = function(o){ return (!o.from || TODAY >= o.from) && (!o.until || TODAY <= o.until); };
var haptic = function(){ try{ TGA && TGA.HapticFeedback && TGA.HapticFeedback.impactOccurred('light'); }catch(e){} };

var X = W.KC_XMAS;
if(X === true) X = {snow: true, hat: true};
var XON = !!X && inDates(X);
var PROMOS = (W.KC_PROMOS || []).filter(function(p){ return p && p.on !== false && inDates(p); });

/* ---------- стили ---------- */
var css = `
.prw{margin:14px 16px 0;position:relative}
.prv{overflow:hidden;border-radius:18px;touch-action:pan-y;-webkit-user-select:none;user-select:none}
.prt{display:flex;transition:transform .55s cubic-bezier(.2,.8,.2,1);will-change:transform}
.ps{flex:0 0 100%;height:176px;position:relative;overflow:hidden;border-radius:18px;cursor:pointer;color:#fff;isolation:isolate}
.ps .in{position:absolute;left:16px;top:14px;bottom:14px;width:57%;display:flex;flex-direction:column;align-items:flex-start;z-index:3}
.ps .k{display:inline-flex;align-items:center;gap:5px;font:800 10px Inter,system-ui;letter-spacing:1.3px;text-transform:uppercase;padding:5px 9px;border-radius:20px;background:#ffe000;color:#111}
.ps .t{font:800 18px/1.13 Inter,system-ui;letter-spacing:-.3px;margin-top:9px;text-shadow:0 2px 12px rgba(0,0,0,.35)}
.ps .d{font:500 11.5px/1.35 Inter,system-ui;color:rgba(255,255,255,.82);margin-top:5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ps .c{margin-top:auto;display:inline-flex;align-items:center;gap:6px;background:#fff;color:#111;font:800 12.5px Inter,system-ui;padding:8px 13px;border-radius:11px;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.ps .c i{font-style:normal;display:inline-block;animation:prArr 1.4s ease-in-out infinite}
.ps:after{content:"";position:absolute;inset:0;z-index:4;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.28) 50%,transparent 65%);transform:translateX(-120%);animation:prShine 5s ease-in-out infinite 1.2s}
.ps .bdg{position:absolute;z-index:5;right:12px;top:10px;background:#ffe000;color:#111;font:900 20px Inter,system-ui;letter-spacing:-.5px;padding:6px 10px;border-radius:12px;transform:rotate(8deg);box-shadow:0 6px 18px rgba(0,0,0,.35);animation:prPulse 1.8s ease-in-out infinite}
/* sale: красный, бутылки */
.ps-sale{background:radial-gradient(120% 140% at 85% 30%,#ff2a3d 0%,#c5001a 38%,#6d000c 75%,#2a0005 100%)}
.ps-sale .in{width:55%}
.ps-sale .bt{position:absolute;right:6px;bottom:-6px;width:38%;height:100%;z-index:2}
.ps-sale .bt span{position:absolute;bottom:14px;width:42px;height:134px;background:center bottom/contain no-repeat;filter:drop-shadow(0 12px 10px rgba(0,0,0,.45)) drop-shadow(0 0 1px rgba(0,0,0,.4));animation:prFloat 3.2s ease-in-out infinite}
.ps-sale .bt span:nth-child(1){left:2%;transform:rotate(-12deg);animation-delay:-.6s;bottom:8px}
.ps-sale .bt span:nth-child(2){left:33%;height:150px;width:47px;z-index:2;animation-delay:-1.4s;bottom:18px}
.ps-sale .bt span:nth-child(3){left:66%;transform:rotate(12deg);animation-delay:-2.2s;bottom:8px}
.ps-sale .glow{position:absolute;right:6%;bottom:-40px;width:58%;height:90px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,224,0,.55),transparent);z-index:1;animation:prGlow 3s ease-in-out infinite}
/* gold: тёмный с золотом и шарами */
.ps-gold{background:radial-gradient(100% 120% at 80% 0%,#2b2410 0%,#121110 55%,#070707 100%)}
.ps-gold .t{background:linear-gradient(90deg,#fff3b0,#ffd24a,#fff3b0,#e8b400);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:prGold 4s linear infinite}
.ps-gold .yr{position:absolute;right:-4px;bottom:-18px;font:900 78px/1 Inter,system-ui;letter-spacing:-5px;color:rgba(255,210,74,.09);z-index:1}
.ps-gold .orn{position:absolute;top:-2px;width:2px;background:linear-gradient(#ffd24a88,#ffd24a);transform-origin:top center;animation:prSwing 3.4s ease-in-out infinite;z-index:2}
.ps-gold .orn:after{content:"";position:absolute;left:50%;bottom:-24px;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0,var(--oc,#ffd24a) 22%,#0006 100%);box-shadow:0 0 16px var(--oc,#ffd24a)}
.ps-gold .orn:before{content:"";position:absolute;left:50%;bottom:-2px;width:8px;height:5px;margin-left:-4px;background:#d9b24a;border-radius:2px}
/* photo: фото на фоне */
.ps-photo .bg{position:absolute;inset:-6%;background:#222 center/cover no-repeat;animation:prKb 14s ease-in-out infinite alternate;z-index:0}
.ps-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(8,8,9,.88) 0%,rgba(8,8,9,.5) 55%,rgba(8,8,9,0) 100%)}
.ps .spk{position:absolute;z-index:2;width:10px;height:10px;pointer-events:none;animation:prTw 2.4s ease-in-out infinite}
.ps .spk:before,.ps .spk:after{content:"";position:absolute;left:50%;top:50%;background:#fff;border-radius:2px;transform:translate(-50%,-50%);box-shadow:0 0 6px #fff}
.ps .spk:before{width:1.5px;height:100%}.ps .spk:after{width:100%;height:1.5px}
.prd{display:flex;justify-content:center;gap:6px;margin-top:9px}
.prd b{width:6px;height:6px;border-radius:3px;background:#3a3d44;transition:all .3s}
.prd b.on{width:20px;background:#ffe000}
@keyframes prShine{0%,55%{transform:translateX(-120%)}80%,100%{transform:translateX(120%)}}
@keyframes prFloat{0%,100%{translate:0 0}50%{translate:0 -7px}}
@keyframes prGlow{0%,100%{opacity:.6}50%{opacity:1}}
@keyframes prPulse{0%,100%{scale:1}50%{scale:1.08}}
@keyframes prArr{0%,100%{transform:translateX(0)}50%{transform:translateX(4px)}}
@keyframes prGold{to{background-position:-200% 0}}
@keyframes prSwing{0%,100%{transform:rotate(7deg)}50%{transform:rotate(-7deg)}}
@keyframes prKb{from{transform:scale(1) translate(0,0)}to{transform:scale(1.12) translate(-3%,2%)}}
@keyframes prTw{0%,100%{opacity:0;transform:scale(.3)}50%{opacity:1;transform:scale(1)}}
/* окно акции при открытии */
#promoPop{position:fixed;inset:0;z-index:75;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#promoPop.on{display:flex;animation:prFade .3s ease-out}
#promoPop .box{width:100%;max-width:380px;background:#16171a;border:1px solid #2a2c31;border-radius:22px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.6);animation:prPop .5s cubic-bezier(.2,1.3,.4,1)}
#promoPop .ps{height:270px;border-radius:0;cursor:default}
#promoPop .ps .in{width:auto;right:16px;bottom:auto}
#promoPop .ps .t{font-size:21px}
#promoPop .ps-sale .bt{left:0;right:0;width:auto;height:130px;bottom:0}
#promoPop .ps-sale .bt span{width:46px;height:140px;bottom:-8px}
#promoPop .ps-sale .bt span:nth-child(1){left:calc(50% - 104px)}
#promoPop .ps-sale .bt span:nth-child(2){left:calc(50% - 26px);width:52px;height:158px;bottom:-4px}
#promoPop .ps-sale .bt span:nth-child(3){left:calc(50% + 50px)}
#promoPop .ps-sale .glow{left:15%;right:15%;width:auto}
#promoPop .bd{padding:14px 16px 16px}
#promoPop .bd p{margin:0 0 14px;color:#c9cdd3;font:500 13.5px/1.45 Inter,system-ui}
#promoPop .bd button{width:100%;height:46px;border:0;border-radius:13px;font:800 15px Inter,system-ui}
#promoPop .go{background:#ffe000;color:#111}
#promoPop .no{background:transparent;color:#9aa0a8;margin-top:4px;height:40px!important;font-weight:600!important}
#promoPop .x{position:absolute;right:10px;top:10px;z-index:6;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font:600 18px/1 Inter,system-ui}
@keyframes prFade{from{opacity:0}to{opacity:1}}
@keyframes prPop{from{opacity:0;transform:scale(.85) translateY(20px)}to{opacity:1;transform:none}}
.kcx.chr{width:40px;height:40px;flex:0 0 40px;position:relative;padding:0;border:0!important;border-image:none!important;background:none;color:transparent;overflow:visible}
.kcx.chr svg.lg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 3px 5px rgba(0,0,0,.45))}
.kcx.chr .hat{transform-box:view-box;transform-origin:68px 12px;animation:prHat 3.6s ease-in-out infinite}
.kcx.chr .tip{transform-box:view-box;transform-origin:104px -6px;animation:prTip 3.6s ease-in-out infinite}
.kcx.chr .sp{transform-box:fill-box;transform-origin:center;animation:prTw 3.4s ease-in-out infinite}
@keyframes prHat{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(2deg)}}
@keyframes prTip{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(8deg)}}
header.xmas{padding-top:20px;overflow-x:clip}
.xlights{position:absolute;left:0;right:0;bottom:-9px;height:14px;pointer-events:none;overflow:visible}
.xbody .view{overflow-x:clip}
.xlrow{display:none;position:relative;height:14px;margin:-4px 0 -6px}
.xlrow .xlights{position:static}
html.tg .xlrow{display:block}
.ctrow .kcx{display:none;color:#fff;margin-left:2px}
html.tg .ctrow .kcx{display:flex}
.kcx sub{font-size:8px;vertical-align:baseline;position:relative;top:3px}
.xlights svg{display:block;width:100%;height:14px;overflow:visible}
.xlights .b{animation:prLight 4s ease-in-out infinite}
@keyframes prLight{0%,100%{opacity:1}50%{opacity:.35}}
#xsnow{position:fixed;inset:0;width:100%;height:100%;z-index:95;pointer-events:none;transition:opacity 2.5s}
`;
var st = D.createElement('style'); st.textContent = css; D.head.appendChild(st);

/* ---------- куда ведёт кнопка ---------- */
function go(where){
  if(!where) return;
  haptic();
  var m;
  if(/^https?:/.test(where)){
    try{ if(TGA && /^https:\/\/t\.me\//.test(where)) return TGA.openTelegramLink(where); if(TGA) return TGA.openLink(where); }catch(e){}
    return W.open(where, '_blank');
  }
  if((m = /^sec:(\w+)/.exec(where))){
    if(location.hash !== '#products') location.hash = 'products';
    setTimeout(function(){ var b = D.querySelector('#filters button[data-k="' + m[1] + '"]'); if(b) b.click(); W.scrollTo(0, 0); }, 60);
    return;
  }
  if((m = /^p:(\d+)/.exec(where))){ if(typeof W.openP === 'function') W.openP(+m[1]); return; }
  if((m = /^page:(\d+)/.exec(where))){
    if(location.hash && location.hash !== '#catalog') location.hash = 'catalog';
    setTimeout(function(){ if(typeof W.goPage === 'function') W.goPage(+m[1] - 1); var b = D.getElementById('bookWrap'); if(b) b.scrollIntoView({behavior: 'smooth'}); }, 120);
    return;
  }
  location.hash = where;
}

/* ---------- один слайд ---------- */
var SPK = [[8,12,0],[52,8,.8],[90,30,1.6],[70,70,.4],[30,85,1.2],[96,82,2]];
function slide(p, big){
  var s = p.style || 'sale', h = '';
  if(s === 'sale'){
    var im = (p.img || []).slice(0, 3);
    h += '<div class="glow"></div><div class="bt">' + im.map(function(u){ return '<span style="background-image:url(\'' + esc(u) + '\')"></span>'; }).join('') + '</div>';
  } else if(s === 'gold'){
    h += '<div class="yr">' + esc(p.year || '2027') + '</div>';
    [[74,40,'#ffd24a',0],[83,66,'#e8343f',-1.1],[91,34,'#ffffff',-2.2],[97,58,'#3fb46a',-.5]].forEach(function(o){
      h += '<div class="orn" style="left:' + o[0] + '%;height:' + o[1] + 'px;--oc:' + o[2] + ';animation-delay:' + o[3] + 's"></div>';
    });
  } else if(s === 'photo'){
    h += '<div class="bg" style="background-image:url(\'' + esc(p.photo || '') + '\')"></div>';
  }
  h += SPK.map(function(k){ return '<i class="spk" style="left:' + k[0] + '%;top:' + k[1] + '%;animation-delay:' + k[2] + 's"></i>'; }).join('');
  if(p.badge) h += '<div class="bdg">' + esc(tx(p.badge)) + '</div>';
  h += '<div class="in"><div class="k">' + (s === 'sale' ? '🎄 ' : s === 'gold' ? '✨ ' : '') + esc(tx(p.kicker)) + '</div>' +
       '<div class="t">' + esc(tx(p.title)) + '</div>' +
       (big ? '' : '<div class="d">' + esc(tx(p.text)) + '</div><div class="c">' + esc(tx(p.cta)) + ' <i>→</i></div>') + '</div>';
  return '<div class="ps ps-' + esc(s) + '" data-i="' + esc(p.id) + '">' + h + '</div>';
}

/* ---------- слайдер в начале каталога ---------- */
function slider(){
  if(!PROMOS.length) return;
  var host = D.querySelector('#v-catalog .ctrow');
  if(!host) return;
  var wrap = D.createElement('div'); wrap.className = 'prw'; wrap.id = 'promo';
  wrap.innerHTML = '<div class="prv"><div class="prt">' + PROMOS.map(function(p){ return slide(p); }).join('') + '</div></div>' +
    (PROMOS.length > 1 ? '<div class="prd">' + PROMOS.map(function(_, i){ return '<b class="' + (i ? '' : 'on') + '"></b>'; }).join('') + '</div>' : '');
  host.parentNode.insertBefore(wrap, host.nextSibling);
  var view = wrap.querySelector('.prv'), track = wrap.querySelector('.prt'), dots = wrap.querySelectorAll('.prd b');
  var n = PROMOS.length, i = 0, timer = 0, sx = 0, sy = 0, dx = 0, drag = false, moved = false;
  function set(k, anim){
    i = (k + n) % n;
    track.style.transition = anim === false ? 'none' : '';
    track.style.transform = 'translateX(' + (-i * 100) + '%)';
    for(var d = 0; d < dots.length; d++) dots[d].classList.toggle('on', d === i);
  }
  function auto(){ clearInterval(timer); if(n > 1) timer = setInterval(function(){ if(!D.hidden) set(i + 1); }, 5000); }
  view.addEventListener('pointerdown', function(e){ drag = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0; clearInterval(timer); });
  view.addEventListener('pointermove', function(e){
    if(!drag) return;
    dx = e.clientX - sx;
    if(Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - sy)) moved = true;
    if(moved){ track.style.transition = 'none'; track.style.transform = 'translateX(calc(' + (-i * 100) + '% + ' + dx + 'px))'; }
  });
  function end(){
    if(!drag) return; drag = false;
    if(moved && Math.abs(dx) > 40) set(i + (dx < 0 ? 1 : -1)); else set(i);
    auto();
  }
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end); view.addEventListener('pointerleave', end);
  view.addEventListener('click', function(e){
    if(moved){ e.preventDefault(); return; }
    var p = PROMOS[i]; if(p) go(p.go);
  });
  for(var d = 0; d < dots.length; d++) (function(k){ dots[k].onclick = function(){ set(k); auto(); }; })(d);
  set(0, false); auto();
}

/* ---------- окно акции при открытии ---------- */
var pop = null;
function busy(){ return ['#reg', '#cartV', '#doneV', '#sheet', '#ordBox', '#zv', '#zoomV', '#langBox', '#nudge'].some(function(s){ var e = D.querySelector(s); return e && e.classList.contains('on'); }); }
function closePop(){
  if(!pop || !pop.classList.contains('on')) return false;
  pop.classList.remove('on');
  try{ if(TGA && !busy()) TGA.BackButton.hide(); }catch(e){}
  return true;
}
W.KC_promoBack = closePop;
function popup(){
  var p = PROMOS.filter(function(x){ return x.popup; })[0];
  if(!p) return;
  var key = 'kc_pop_' + p.id, last = +lsGet(key) || 0, every = (p.popupHours || 24) * 36e5;
  if(Date.now() - last < every) return;
  var tries = 40;
  (function wait(){
    if(busy()){ if(tries-- > 0) setTimeout(wait, 2500); return; }
    lsSet(key, Date.now());
    pop = D.createElement('div'); pop.id = 'promoPop';
    pop.innerHTML = '<div class="box"><div style="position:relative">' + slide(p, true) + '<button class="x" aria-label="×">✕</button></div>' +
      '<div class="bd"><p>' + esc(tx(p.text)) + '</p><button class="go">' + esc(tx(p.cta)) + ' →</button>' +
      '<button class="no">' + esc(tr('Закрыть', 'Ёпиш', 'Yopish')) + '</button></div></div>';
    D.body.appendChild(pop);
    pop.querySelector('.go').onclick = function(){ closePop(); go(p.go); };
    pop.querySelector('.no').onclick = pop.querySelector('.x').onclick = closePop;
    pop.addEventListener('click', function(e){ if(e.target === pop) closePop(); });
    pop.classList.add('on'); haptic();
    try{ if(TGA){ TGA.BackButton.show(); TGA.BackButton.onClick(closePop); } }catch(e){}
  })();
}

/* ---------- шапка на KCx и гирлянда ---------- */
// логотип KCx: хромированная рамка, объёмные буквы; шапка Деда Мороза надета наискось на правый верхний угол
function LOGO(n, withHat){
  var id = function(s){ return s + n; };
  var chrome = '<stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#b9bec3"/><stop offset=".38" stop-color="#f7f9fa"/><stop offset=".55" stop-color="#5c6167"/><stop offset=".72" stop-color="#eef1f3"/><stop offset="1" stop-color="#8b9096"/>';
  var s = '<svg class="lg" viewBox="0 0 100 100" aria-hidden="true"><defs>' +
    '<linearGradient id="' + id('kF') + '" x1="0" y1="0" x2="1" y2="1">' + chrome + '</linearGradient>' +
    '<linearGradient id="' + id('kT') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".42" stop-color="#e4e7ea"/><stop offset=".52" stop-color="#6f757c"/><stop offset=".7" stop-color="#f1f3f5"/><stop offset="1" stop-color="#9da2a8"/></linearGradient>' +
    '<radialGradient id="' + id('kB') + '" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#34363a"/><stop offset=".6" stop-color="#1a1b1e"/><stop offset="1" stop-color="#0c0d0f"/></radialGradient>' +
    '<radialGradient id="' + id('hR') + '" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#e8242b"/><stop offset=".45" stop-color="#bb0f1b"/><stop offset=".8" stop-color="#820812"/><stop offset="1" stop-color="#4a030a"/></radialGradient>' +
    '<linearGradient id="' + id('hW') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#efefed"/><stop offset="1" stop-color="#b4b6b9"/></linearGradient>' +
    '<radialGradient id="' + id('hP') + '" cx=".38" cy=".32" r=".72"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#ebebe9"/><stop offset="1" stop-color="#a3a6aa"/></radialGradient>' +
    '<filter id="' + id('hU') + '" x="-20%" y="-30%" width="140%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="8" result="n2"/><feColorMatrix in="n2" type="matrix" values="0 0 0 0 .78 0 0 0 0 .78 0 0 0 0 .8 0 0 0 .5 0" result="g"/><feComposite in="g" in2="d" operator="in" result="gt"/><feBlend in="gt" in2="d" mode="multiply"/></filter>' +
    '<filter id="' + id('hV') + '" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .35 0" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gt"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gt"/></feMerge></filter>' +
    '<filter id="' + id('hS') + '" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>' +
    // рамка и поле
    '<rect x="1" y="1" width="98" height="98" fill="url(#' + id('kF') + ')"/>' +
    '<rect x="1.5" y="1.5" width="97" height="97" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1"/>' +
    '<rect x="9" y="9" width="82" height="82" fill="url(#' + id('kB') + ')"/>' +
    '<rect x="9" y="9" width="82" height="82" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="1.4"/>' +
    // буквы
    '<g font-family="Inter,Arial,sans-serif" font-weight="900">' +
      '<text x="19.5" y="63.5" font-size="30" letter-spacing="-2" fill="#000" opacity=".7">KC</text>' +
      '<text x="18" y="62" font-size="30" letter-spacing="-2" fill="url(#' + id('kT') + ')">KC</text>' +
      '<text x="58.5" y="70.5" font-size="21" fill="#000" opacity=".7">x</text>' +
      '<text x="57" y="69" font-size="21" fill="url(#' + id('kT') + ')">x</text></g>' +
    // полоски справа
    '<rect x="66" y="19" width="15" height="4.5" fill="url(#' + id('kT') + ')"/><rect x="66" y="77" width="15" height="4.5" fill="url(#' + id('kT') + ')"/>' +
    // искры
    '<path class="sp" d="M3 -6 L4.6 1.4 L12 3 L4.6 4.6 L3 12 L1.4 4.6 L-6 3 L1.4 1.4 Z" fill="#fff"/>' +
    '<path class="sp" style="animation-delay:-1.7s" d="M20 32 L21 37 L26 38 L21 39 L20 44 L19 39 L14 38 L19 37 Z" fill="#fff"/>';
  if(withHat) s +=
    '<g class="hat">' +
    // купол
    '<path d="M28 4 C25 -24 44 -43 68 -44 C88 -45 102 -31 107 -12 C110 -1 111 8 110 15 L98 18 C97 7 92 0 84 -2 Z" fill="url(#' + id('hR') + ')" filter="url(#' + id('hV') + ')"/>' +
    '<g fill="none" stroke-linecap="round" filter="url(#' + id('hS') + ')">' +
      '<path d="M50 -37 C60 -24 68 -10 72 4" stroke="#3d0206" stroke-opacity=".6" stroke-width="4"/>' +
      '<path d="M76 -42 C88 -28 95 -12 97 6" stroke="#3d0206" stroke-opacity=".65" stroke-width="4.5"/>' +
      '<path d="M62 -33 C70 -24 76 -14 80 -2" stroke="#ff6b6b" stroke-opacity=".35" stroke-width="3"/>' +
      '<path d="M36 -12 C40 -24 50 -32 62 -34" stroke="#ff8080" stroke-opacity=".45" stroke-width="3.5"/></g>' +
    // кончик и помпон
    '<g class="tip"><path d="M104 -8 C111 0 116 12 116 24" stroke="#7a0710" stroke-width="10" stroke-linecap="round" fill="none"/>' +
      '<path d="M106 -6 C111 1 114 10 114 20" stroke="#b3121d" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>' +
      '<circle cx="116" cy="33" r="13" fill="url(#' + id('hP') + ')" filter="url(#' + id('hU') + ')"/></g>' +
    // меховая оторочка через угол
    '<g transform="rotate(22 68 9)"><rect x="26" y="2" width="86" height="22" rx="11" fill="#000" opacity=".35" filter="url(#' + id('hS') + ')" transform="translate(0 4)"/>' +
      '<rect x="26" y="-1" width="86" height="22" rx="11" fill="url(#' + id('hW') + ')" filter="url(#' + id('hU') + ')"/>' +
      '<path d="M34 4 C54 1 84 1 104 4" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".85" filter="url(#' + id('hS') + ')"/></g>' +
    '</g>';
  return s + '</svg>';
}
function hat(){
  var hd = D.querySelector('header'), cr = D.querySelector('#v-catalog .ctrow .cr'), row = D.querySelector('#v-catalog .ctrow');
  // в Telegram шапка сайта скрыта — квадрат KCx с шапкой и гирлянда показываются в строке «Каталог продукции»
  if(cr && X.hat !== false) cr.insertAdjacentHTML('beforeend', '<div class="kcx xk">KC<sub>x</sub></div>');
  D.querySelectorAll('.kcx').forEach(function(b, n){ b.classList.add('chr'); b.innerHTML = LOGO(n, X.hat !== false); });
  if(hd && X.hat !== false) hd.classList.add('xmas');
  D.body.classList.add('xbody');
  var fix = function(){ var sr = D.querySelector('.search'); if(hd && sr && hd.offsetHeight) sr.style.top = hd.offsetHeight + 'px'; };
  fix(); W.addEventListener('load', fix); W.addEventListener('resize', fix);
  if(X.lights === false) return;
  // тонкий провод с тёплыми огоньками — провисает дугами
  function garland(host, cls){
    if(!host) return;
    var l = D.createElement('div'); l.className = 'xlights ' + cls; host.appendChild(l);
    function draw(){
      var w = host.clientWidth; if(!w) return;
      var n = Math.max(4, Math.round(w / 70)), step = w / n, p = 'M0 1', b = '';
      for(var k = 0; k < n; k++){
        var x0 = k * step, x1 = x0 + step, xm = x0 + step / 2;
        p += ' Q' + xm.toFixed(1) + ' 13 ' + x1.toFixed(1) + ' 1';
        [.28, .5, .72].forEach(function(t, m){
          var x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * xm + t * t * x1, y = 2 * (1 - t) * t * 12 + 1;
          var d = ((k * 3 + m) * 0.73 % 4).toFixed(2);
          b += '<g class="b" style="animation-delay:-' + d + 's"><circle cx="' + x.toFixed(1) + '" cy="' + (y + 1.2).toFixed(1) + '" r="4" fill="#ffd89a" opacity=".22"/>' +
               '<circle cx="' + x.toFixed(1) + '" cy="' + (y + 1.2).toFixed(1) + '" r="1.6" fill="#fff4dc"/></g>';
        });
      }
      l.innerHTML = '<svg viewBox="0 0 ' + w + ' 14" preserveAspectRatio="none"><path d="' + p + '" fill="none" stroke="rgba(255,255,255,.22)" stroke-width=".8"/>' + b + '</svg>';
    }
    draw(); W.addEventListener('resize', draw); W.addEventListener('load', draw);
  }
  garland(hd, 'xh');
  if(row && row.parentNode){ var g = D.createElement('div'); g.className = 'xlrow'; row.parentNode.insertBefore(g, row); garland(g, 'xr'); }
}

/* ---------- снег при открытии ---------- */
function snow(){
  var cv = D.createElement('canvas'); cv.id = 'xsnow'; D.body.appendChild(cv);
  var cx = cv.getContext('2d'); if(!cx) return;
  var dpr = Math.min(W.devicePixelRatio || 1, 2), w = 0, h = 0, flakes = [], t0 = performance.now();
  var RUN = (X.seconds || 10) * 1000, FADE = 2500;
  // мягкая снежинка: светлый центр, размытый край
  var sp = D.createElement('canvas'); sp.width = sp.height = 64;
  var sx = sp.getContext('2d'), g = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
  // в светлой теме белый снег не виден — делаем его голубовато-серым
  if(D.documentElement.classList.contains('lt')){ g.addColorStop(0, 'rgba(150,178,212,1)'); g.addColorStop(.35, 'rgba(160,186,218,.85)'); g.addColorStop(.7, 'rgba(175,198,226,.3)'); g.addColorStop(1, 'rgba(190,210,232,0)'); }
  else { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.85)'); g.addColorStop(.7, 'rgba(240,246,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
  sx.fillStyle = g; sx.fillRect(0, 0, 64, 64);
  function size(){ w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  size(); W.addEventListener('resize', size);
  var N = Math.round(Math.min(170, Math.max(80, w * h / 4500)));
  // три слоя глубины: дальние мелкие и медленные, ближние крупные, размытые и быстрые
  function flake(top){
    var z = Math.random(), layer = z < .6 ? 0 : z < .92 ? 1 : 2;
    var r = layer === 0 ? 1 + Math.random() * 1.3 : layer === 1 ? 2.2 + Math.random() * 1.8 : 5 + Math.random() * 4;
    return {x: Math.random() * w, y: top ? -20 - Math.random() * h * .7 : Math.random() * h, r: r,
      vy: (layer === 0 ? 28 : layer === 1 ? 48 : 85) + Math.random() * 18,
      ph: Math.random() * 6.28, fr: .6 + Math.random() * 1.2, sw: 6 + r * 3 + Math.random() * 10,
      a: layer === 0 ? .35 + Math.random() * .3 : layer === 1 ? .7 + Math.random() * .3 : .28 + Math.random() * .2, dx: 0};
  }
  for(var k = 0; k < N; k++) flakes.push(flake(true));
  var last = t0;
  function frame(t){
    var dt = Math.min((t - last) / 1000, .05); last = t;
    var age = t - t0, wind = 14 * Math.sin(age / 2300) + 8 * Math.sin(age / 900 + 1);
    cx.clearRect(0, 0, w, h);
    for(var k = 0; k < flakes.length; k++){
      var f = flakes[k];
      f.y += f.vy * dt; f.ph += dt * f.fr; f.dx += wind * (f.r / 4) * dt;
      var x = f.x + f.dx + Math.sin(f.ph) * f.sw * .5;
      if(f.y > h + 20 || x < -30 || x > w + 30){ if(age < RUN){ flakes[k] = flake(true); flakes[k].y = -20; } else { f.y = h + 99; } continue; }
      cx.globalAlpha = f.a; cx.drawImage(sp, x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
    }
    cx.globalAlpha = 1;
    if(age > RUN && !cv.style.opacity){ cv.style.opacity = '0'; }
    if(age > RUN + FADE + 200){ cv.remove(); W.removeEventListener('resize', size); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function start(){
  try{ slider(); }catch(e){}
  if(XON){
    try{ hat(); }catch(e){}
    try{ if(X.snow !== false) snow(); }catch(e){}
  }
  setTimeout(function(){ try{ popup(); }catch(e){} }, 1500);
}
if(D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
