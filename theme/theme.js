/* ================== Тема оформления: тёмная / светлая ==================
   Выбор: 'auto' (как в Telegram / в системе), 'light', 'dark'.
   Хранится в localStorage и Telegram CloudStorage (ключ kc_theme).
   Подключается в <head> сразу после telegram-web-app.js, чтобы не было «вспышки». */
(function(){
'use strict';
var W = window, H = document.documentElement;
var TGA = (W.Telegram && Telegram.WebApp && Telegram.WebApp.initData) ? Telegram.WebApp : null;
var lsGet = function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } };
var lsSet = function(k, v){ try{ localStorage.setItem(k, v); }catch(e){} };
var ok = function(v){ return v === 'auto' || v === 'light' || v === 'dark'; };
var cloud = function(){ try{ return TGA && TGA.CloudStorage && TGA.isVersionAtLeast('6.9') ? TGA.CloudStorage : null; }catch(e){ return null; } };

// цвета шапки/фона Telegram и строки состояния для каждой темы
var COL = {
  dark:  {bg:'#0b0b0c', bar:'#111214'},
  light: {bg:'#f3f4f6', bar:'#ffffff'}
};

var mode = lsGet('kc_theme'); if(!ok(mode)) mode = 'auto';

function sys(){
  if(TGA && TGA.colorScheme) return TGA.colorScheme === 'light' ? 'light' : 'dark';
  try{ if(W.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) return 'light'; }catch(e){}
  return 'dark';
}
function cur(){ return mode === 'auto' ? sys() : mode; }

function apply(){
  var t = cur(), c = COL[t];
  H.classList.toggle('lt', t === 'light');
  H.setAttribute('data-theme', t);
  var m = document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute('content', c.bg);
  if(TGA){ try{ TGA.setHeaderColor(c.bg); TGA.setBackgroundColor(c.bg); TGA.setBottomBarColor && TGA.setBottomBarColor(c.bar); }catch(e){} }
  document.querySelectorAll && document.querySelectorAll('.thbtn').forEach(function(b){ b.innerHTML = t === 'light' ? ICON_MOON : ICON_SUN; });
  document.querySelectorAll && document.querySelectorAll('.tsw button[data-th]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-th') === mode); });
}
var ICON_SUN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
var ICON_MOON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>';

W.KC_theme = function(){ return cur(); };
W.KC_themeColors = function(){ return COL[cur()]; };
W.KC_setTheme = function(v){
  if(!ok(v)) return;
  mode = v; lsSet('kc_theme', v);
  var cs = cloud(); if(cs) try{ cs.setItem('kc_theme', v, function(){}); }catch(e){}
  try{ TGA && TGA.HapticFeedback && TGA.HapticFeedback.selectionChanged(); }catch(e){}
  apply();
};
/* блок выбора темы (в «Контактах») */
W.KC_themePicker = function(){
  var T = W.T || function(s){ return s; };
  return '<div class="lsw tsw">' + [['auto', T('Авто')], ['light', T('☀️ Светлая')], ['dark', T('🌙 Тёмная')]].map(function(o){
    return '<button type="button" data-th="' + o[0] + '" class="' + (o[0] === mode ? 'on' : '') + '">' + o[1] + '</button>';
  }).join('') + '</div><p class="thint">' + T('Авто — как в Telegram') + '</p>';
};

apply();
document.addEventListener('DOMContentLoaded', apply);
document.addEventListener('click', function(e){
  if(!e.target.closest) return;
  var b = e.target.closest('.tsw button[data-th]');
  if(b){ e.preventDefault(); W.KC_setTheme(b.getAttribute('data-th')); return; }
  if(e.target.closest('.thbtn')){ e.preventDefault(); W.KC_setTheme(cur() === 'light' ? 'dark' : 'light'); }
});
if(TGA){ try{ TGA.onEvent('themeChanged', function(){ if(mode === 'auto') apply(); }); }catch(e){} }
else { try{ matchMedia('(prefers-color-scheme: light)').addEventListener('change', function(){ if(mode === 'auto') apply(); }); }catch(e){} }

/* выбор, сделанный на другом устройстве */
if(!lsGet('kc_theme')){
  var cs = cloud();
  if(cs) try{ cs.getItem('kc_theme', function(err, v){ if(!err && ok(v) && v !== mode){ mode = v; lsSet('kc_theme', v); apply(); } }); }catch(e){}
}
})();
