/* ================== Язык каталога ==================
   ru  — русский (тексты прямо в index.html / shop.js)
   uzc — узбекский, кириллица (lang-uzc.js)
   uzl — узбекский, латиница  (lang-uzl.js)
   Пакеты собираются скриптом i18n/build_i18n.py в репозитории.
   T('русский текст') возвращает перевод или сам текст, если перевода нет. */
(function(){
'use strict';
var W = window;
var LANGS = [['ru','Русский','RU','ru'], ['uzc','Ўзбекча','ЎЗ','uz-Cyrl'], ['uzl','Oʻzbekcha','UZ','uz-Latn']];
var ok = function(c){ return LANGS.some(function(l){ return l[0] === c; }); };
var lsGet = function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } };
var lsSet = function(k, v){ try{ localStorage.setItem(k, v); }catch(e){} };
var TGA = (W.Telegram && Telegram.WebApp && Telegram.WebApp.initData) ? Telegram.WebApp : null;

var saved = lsGet('kc_lang');
var lang = ok(saved) ? saved : 'ru';
if(!ok(saved)){
  // первый запуск: узбекский интерфейс Telegram — показываем латиницу
  try{ var u = TGA && TGA.initDataUnsafe && TGA.initDataUnsafe.user; if(u && /^uz/i.test(u.language_code || '')) lang = 'uzl'; }catch(e){}
}
var D = null, PT = null;
var RU = {
  '@cart_empty': 'Корзина пуста.<br>Откройте товар и нажмите «В корзину».'
};
var missing = W.KC_I18N_MISSING = {};

W.KC_LANG = lang;
W.KC_LANGPACK = function(code, ui, pt){ if(code === lang){ D = ui; PT = pt; } };

/* перевод строки; {n}, {x}… подставляются из vars */
W.T = function(s, vars){
  s = s == null ? '' : String(s);
  var r;
  if(D && D[s] != null) r = D[s];
  else { r = s.charAt(0) === '@' ? (RU[s] || '') : s; if(lang !== 'ru' && s) missing[s] = 1; }
  if(vars) r = r.replace(/\{(\w+)\}/g, function(m, k){ return vars[k] != null ? vars[k] : m; });
  return r;
};
/* перевод фасовки: «1 л», «2 шт.», «для канистр 5 л», «Ø 150 мм» */
W.TV = function(s){
  if(lang === 'ru' || !s) return s || '';
  if(D && D[s] != null) return D[s];
  if(lang === 'uzc') return s.replace(/для канистр (.+)/, '$1 канистралар учун').replace(/шт\./g, 'дона');
  return s.replace(/для канистр (.+)/, '$1 kanistralar uchun').replace(/шт\./g, 'dona').replace(/мл/g, 'ml')
    .replace(/кг/g, 'kg').replace(/мм/g, 'mm').replace(/л(?![а-яё])/g, 'l').replace(/(\d\s*)г(?![а-яё])/g, '$1g');
};
/* перевод товара: {sub, dil, sents} или null */
W.TP = function(p){
  if(!PT || !p) return null;
  var t = PT[p.id]; if(!t) return null;
  return {sub: t[0], dil: t[1], sents: t[2]};
};
/* перевод статичной разметки: data-t (текст/HTML), data-tp (placeholder), data-ta (aria-label) */
W.KC_applyT = function(root){
  root = root || document;
  var cur = LANGS.filter(function(l){ return l[0] === lang; })[0];
  document.documentElement.lang = cur[3];
  document.querySelectorAll('.lbtn b').forEach(function(b){ b.textContent = cur[2]; });
  if(lang === 'ru' || !D) return;
  root.querySelectorAll('[data-t]').forEach(function(e){ var k = e.getAttribute('data-t') || e.innerHTML.trim(); e.innerHTML = W.T(k); });
  root.querySelectorAll('[data-tp]').forEach(function(e){ e.placeholder = W.T(e.placeholder); });
  root.querySelectorAll('[data-ta]').forEach(function(e){ e.setAttribute('aria-label', W.T(e.getAttribute('aria-label'))); });
  document.title = W.T(document.title);
};

/* переключатель */
W.KC_langPicker = function(){
  return '<div class="lsw">' + LANGS.map(function(l){
    return '<button type="button" data-lang="' + l[0] + '" class="' + (l[0] === lang ? 'on' : '') + '">' + l[1] + '</button>';
  }).join('') + '</div>';
};
W.KC_setLang = function(code){
  if(!ok(code)) return;
  lsSet('kc_lang', code);
  try{ if(TGA && TGA.CloudStorage && TGA.isVersionAtLeast('6.9')) TGA.CloudStorage.setItem('kc_lang', code, function(){}); }catch(e){}
  if(code === lang) return;
  try{ TGA && TGA.HapticFeedback && TGA.HapticFeedback.selectionChanged(); }catch(e){}
  location.reload();
};
document.addEventListener('click', function(e){
  var b = e.target.closest && e.target.closest('.lsw button[data-lang]');
  if(b){ e.preventDefault(); W.KC_setLang(b.getAttribute('data-lang')); return; }
  if(e.target.closest && e.target.closest('.lbtn')){ var box = document.getElementById('langBox'); if(box) box.classList.add('on'); return; }
  var lb = document.getElementById('langBox');
  if(lb && lb.classList.contains('on') && (e.target === lb || (e.target.closest && e.target.closest('#langX')))) lb.classList.remove('on');
});

/* язык, выбранный на другом устройстве (Telegram CloudStorage) */
if(!ok(saved) && TGA){
  try{ if(TGA.CloudStorage && TGA.isVersionAtLeast('6.9')) TGA.CloudStorage.getItem('kc_lang', function(err, v){
    if(!err && ok(v)){ lsSet('kc_lang', v); if(v !== lang) location.reload(); }
  }); }catch(e){}
}

if(lang !== 'ru') document.write('<script src="lang-' + lang + '.js"><\/script>');
})();
