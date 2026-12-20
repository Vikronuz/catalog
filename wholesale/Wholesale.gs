// ===== Оптовые цены после проверки менеджером (каталог v18) =====
// Добавить в Apps Script Google Таблицы «Клиенты и заказы Koch-Chemie» (тот, чей адрес в KC_SHEET_URL).
// Нужно свойство скрипта BOT_TOKEN (токен @vikron_koch_bot) — им проверяется подпись Telegram.
//
// Лист «Оптовые клиенты»: заявки студий, автомоек, магазинов и оптовиков. Менеджер пишет в колонке
//   «Статус»: одобрено / отказ. Пока там «ожидает» — клиент видит рекомендованные цены.
// Лист «Оптовые цены»: строка «*» — скидка в % для всех товаров; ниже — особые цены в сумах по артикулам.
//   Колонки: Артикул | Название | Студии | Магазины | Оптовики. Пустая ячейка — берётся скидка из строки «*».

var OPT_CLIENTS = 'Оптовые клиенты';
var OPT_PRICES = 'Оптовые цены';
var OPT_TIER = {studio: 'studio', wash: 'studio', company: 'studio', shop: 'shop', opt: 'opt'};
var OPT_COL = {studio: 3, shop: 4, opt: 5};        // колонка в листе «Оптовые цены»
var OPT_HEAD = ['tg_id', 'Тип', 'Название', 'ФИО', 'Телефон', 'Регион', 'Заявка', 'Статус', 'Изменено', 'Сообщили клиенту'];
var OPT_TYPE_RU = {studio: 'Детейлинг-студия', wash: 'Автомойка', company: 'Компания / автопарк', shop: 'Магазин / продавец', opt: 'Оптовик / дистрибьютор'};

function setupWholesale(){
  var ss = SpreadsheetApp.getActive();
  if(!ss.getSheetByName(OPT_CLIENTS)){
    var a = ss.insertSheet(OPT_CLIENTS); a.appendRow(OPT_HEAD); a.setFrozenRows(1);
    a.getRange('H2:H1000').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['ожидает', 'одобрено', 'отказ'], true).build());
  }
  if(!ss.getSheetByName(OPT_PRICES)){
    var b = ss.insertSheet(OPT_PRICES);
    b.appendRow(['Артикул', 'Название', 'Студии', 'Магазины', 'Оптовики']);
    b.appendRow(['*', 'Скидка в % на все товары', '', '', '']);
    b.setFrozenRows(2);
  }
}

function optRow_(sh, id){
  var n = sh.getLastRow() - 1; if(n < 1) return 0;
  var ids = sh.getRange(2, 1, n, 1).getValues();
  for(var i = 0; i < ids.length; i++) if(String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

// Вызывать из doPost для kind 'register' и 'update'
function saveWholesaleReg_(d){
  var p = d.profile || {}, tier = OPT_TIER[p.type]; if(!tier) return;
  var u = optTgUser_(d.initData); if(!u) return;
  setupWholesale();
  var sh = SpreadsheetApp.getActive().getSheetByName(OPT_CLIENTS), r = optRow_(sh, u.id);
  var row = [u.id, OPT_TYPE_RU[p.type] || p.type, p.company || '', [p.last, p.first, p.middle].join(' ').trim(), p.phone || '', [p.region, p.city].filter(String).join(', ')];
  if(!r){ sh.appendRow(row.concat([new Date(), 'ожидает', '', ''])); return; }
  var old = sh.getRange(r, 2).getValue();
  sh.getRange(r, 1, 1, 6).setValues([row]);
  // сменили тип бизнеса на другой уровень цен — нужна новая проверка
  var oldKey = Object.keys(OPT_TYPE_RU).filter(function(k){ return OPT_TYPE_RU[k] === old; })[0];
  if(OPT_TIER[oldKey] !== tier) sh.getRange(r, 7, 1, 4).setValues([[new Date(), 'ожидает', '', '']]);
}

function optPrices_(tier){
  var sh = SpreadsheetApp.getActive().getSheetByName(OPT_PRICES), out = {discount: null, prices: {}};
  if(!sh || sh.getLastRow() < 2) return out;
  var col = OPT_COL[tier] - 1, rows = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
  rows.forEach(function(r){
    var code = String(r[0]).trim(), v = r[col];
    if(!code || v === '' || v == null) return;
    if(code === '*') out.discount = parseFloat(String(v).replace('%', '').replace(',', '.')) || 0;
    else out.prices[code] = Math.round(+String(v).replace(/[^\d.,]/g, '').replace(',', '.'));
  });
  return out;
}

// Каталог спрашивает статус: GET KC_SHEET_URL?kind=opt&initData=…
// Если у скрипта уже есть doGet, перенесите туда ветку kind == 'opt'.
function doGet(e){
  var prm = (e && e.parameter) || {};
  if(prm.kind === 'opt') return json_(wholesaleStatus_(prm.initData));
  return ContentService.createTextOutput('ok');
}
function json_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function wholesaleStatus_(initData){
  var u = optTgUser_(initData); if(!u) return {status: 'none'};
  var sh = SpreadsheetApp.getActive().getSheetByName(OPT_CLIENTS); if(!sh) return {status: 'none'};
  var r = optRow_(sh, u.id); if(!r) return {status: 'none'};
  var v = sh.getRange(r, 1, 1, 8).getValues()[0], st = String(v[7]).trim().toLowerCase();
  if(st === 'отказ') return {status: 'rejected'};
  if(st !== 'одобрено') return {status: 'pending'};
  var key = Object.keys(OPT_TYPE_RU).filter(function(k){ return OPT_TYPE_RU[k] === v[1]; })[0];
  var tier = OPT_TIER[key] || 'studio', pr = optPrices_(tier);
  return {status: 'approved', tier: tier, discount: pr.discount, prices: pr.prices};
}

// Триггер по времени (раз в 10 минут): сообщает клиенту в бот, что оптовые цены открыты.
function notifyWholesale(){
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN'); if(!token) return;
  var sh = SpreadsheetApp.getActive().getSheetByName(OPT_CLIENTS); if(!sh || sh.getLastRow() < 2) return;
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues();
  var TXT = 'Ваши оптовые цены Koch-Chemie открыты. Откройте каталог — цены уже обновлены.\n\n' +
            'Koch-Chemie ulgurji narxlaringiz ochildi. Katalogni oching — narxlar yangilangan.';
  rows.forEach(function(r, i){
    if(String(r[7]).trim().toLowerCase() !== 'одобрено' || r[9]) return;
    var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({chat_id: r[0], text: TXT, reply_markup: {inline_keyboard: [[{text: '🏷️ Каталог / Katalog', web_app: {url: 'https://vikronuz.github.io/catalog/'}}]]}})});
    sh.getRange(i + 2, 9, 1, 2).setValues([[new Date(), res.getResponseCode() === 200 ? new Date() : 'ошибка ' + res.getResponseCode()]]);
  });
}

// Проверка подписи Telegram (initData): без неё любой мог бы спросить статус чужого клиента
function optTgUser_(initData){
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
