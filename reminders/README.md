# Напоминания клиентам

## Что уже работает в каталоге (v14)

При каждом открытии каталога показывается **не больше одного** ненавязчивого окна внизу экрана:

1. **«Вы не завершили заказ»** — если в корзине остались товары, корзина не менялась 30 минут и
   напоминания не было последние 12 часов. Кнопка «Оформить» открывает корзину.
2. **«Добавьте каталог на главный экран»** — только в Telegram с поддержкой Bot API 8.0
   (`checkHomeScreenStatus` / `addToHomeScreen`). Если каталог уже добавлен — не показывается.
   После «Позже» (или если клиент закрыл системное окно) — снова через 1, 2, 4 дня, дальше раз в 7 дней,
   пока иконка не появится на экране. Окно не всплывает поверх регистрации, корзины и карточки товара — ждёт, пока они закроются.

Тексты — на русском, узбекском (кириллица и латиница), в `i18n/ui_uz_cyrl.py`.

## Напоминание сообщением в чат бота (нужно включить)

Каталог — это сайт, сам писать в Telegram он не может. Сообщение должен отправить бот, то есть
программа на сервере с токеном бота. Отдельного сервера нет, но подойдёт Google Apps Script, куда уже
уходят регистрации и заказы. Что нужно:

1. В Apps Script → «Настройки проекта» → «Свойства скрипта» добавить `BOT_TOKEN` (токен @vikron_koch_bot от @BotFather).
2. Добавить в скрипт код ниже: в `doPost` вызвать `saveCart_(data)` для `kind == 'cart'` и `markOrdered_(data)` для `kind == 'order'`.
3. Создать триггер по времени: функция `remindCarts`, раз в час.
4. В `config.js` каталога поставить `window.KC_CART_SYNC = true` и выпустить новую версию.

Каталог тогда через 4 секунды после каждого изменения корзины отправляет снимок
`{kind:'cart', initData, tg:{id,…}, profile:{phone,last,first}, items:[…], n, total}`.
Бот пишет клиенту, если корзина не пуста, заказа нет 3 часа и напоминания ещё не было (одно напоминание на корзину).
Писать бот может только тем, кто уже запускал бота (у кого есть чат с ним) — это клиенты, открывшие каталог из бота.

```js
// ===== Брошенные корзины: лист «Корзины» =====
var CART_SHEET = 'Корзины';
var REMIND_AFTER_H = 3;
var CATALOG_URL = 'https://vikronuz.github.io/catalog/';

function cartSheet_(){
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(CART_SHEET);
  if(!sh){ sh = ss.insertSheet(CART_SHEET); sh.appendRow(['tg_id','Имя','Телефон','Язык','Товаров','Сумма','Состав','Обновлено','Напомнили','Заказ']); }
  return sh;
}
// Проверка подписи Telegram: без неё кто угодно мог бы заставить бота писать чужим людям
function tgUser_(initData){
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN');
  if(!token || !initData) return null;
  var p = {}; initData.split('&').forEach(function(kv){ var i = kv.indexOf('='); p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
  var hash = p.hash; delete p.hash;
  var check = Object.keys(p).sort().map(function(k){ return k + '=' + p[k]; }).join('\n');
  var hex = function(b){ return b.map(function(x){ return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); };
  var secret = Utilities.computeHmacSha256Signature(Utilities.newBlob(token).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  var sig = hex(Utilities.computeHmacSha256Signature(Utilities.newBlob(check).getBytes(), secret));
  if(sig !== hash) return null;
  return JSON.parse(p.user || 'null');
}
function rowOf_(sh, id){
  var ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  for(var i = 0; i < ids.length; i++) if(String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}
function saveCart_(d){
  var u = tgUser_(d.initData); if(!u) return;
  var sh = cartSheet_(), r = rowOf_(sh, u.id) || sh.getLastRow() + 1;
  var list = (d.items || []).map(function(x){ return x.name + ' ' + x.vol + ' × ' + x.qty; }).join('\n');
  sh.getRange(r, 1, 1, 10).setValues([[u.id, (d.profile && d.profile.first) || u.first_name || '', (d.profile && d.profile.phone) || '',
    d.lang || 'ru', d.n || 0, d.total || '', list, new Date(), '', '']]);
}
function markOrdered_(d){
  var u = tgUser_(d.initData); if(!u) return;
  var sh = cartSheet_(), r = rowOf_(sh, u.id); if(r) sh.getRange(r, 10).setValue(new Date());
}
function remindCarts(){
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN'); if(!token) return;
  var sh = cartSheet_(), n = sh.getLastRow() - 1; if(n < 1) return;
  var rows = sh.getRange(2, 1, n, 10).getValues(), now = Date.now();
  var TXT = {
    ru:  ['{name}, вы не завершили заказ Koch-Chemie: в корзине {n} шт. Оформите — менеджер подтвердит наличие и доставку.', '🛒 Открыть корзину'],
    uzc: ['{name}, Koch-Chemie буюртмангиз якунланмаган: саватда {n} дона. Расмийлаштиринг — менежер мавжудлик ва етказиб беришни тасдиқлайди.', '🛒 Саватни очиш'],
    uzl: ['{name}, Koch-Chemie buyurtmangiz yakunlanmagan: savatda {n} dona. Rasmiylashtiring — menejer mavjudlik va yetkazib berishni tasdiqlaydi.', '🛒 Savatni ochish']
  };
  rows.forEach(function(r, i){
    var upd = r[7] && new Date(r[7]).getTime();
    if(!r[0] || !(r[4] > 0) || r[8] || (r[9] && new Date(r[9]) >= new Date(r[7])) || !upd || now - upd < REMIND_AFTER_H * 36e5) return;
    var t = TXT[r[3]] || TXT.ru;
    var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({chat_id: r[0], text: t[0].replace('{name}', r[1] || '').replace('{n}', r[4]),
        reply_markup: {inline_keyboard: [[{text: t[1], web_app: {url: CATALOG_URL}}]]}})});
    sh.getRange(i + 2, 9).setValue(res.getResponseCode() === 200 ? new Date() : 'ошибка ' + res.getResponseCode());
  });
}
```

Пример вызова в существующем `doPost(e)`:

```js
var data = JSON.parse(e.postData.contents);
if(data.kind === 'cart'){ saveCart_(data); return ContentService.createTextOutput('ok'); }
if(data.kind === 'order') markOrdered_(data);   // и дальше — как сейчас
```

Не забыть: после изменения кода Apps Script — «Развернуть» → «Управление развёртываниями» → новая версия
того же развёртывания, чтобы адрес в `config.js` не поменялся.
