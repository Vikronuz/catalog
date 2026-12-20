/**
 * Koch-Chemie каталог: подтверждение заказа, статус и уведомления клиенту в бот.
 * Добавляется в тот же проект Google Apps Script, что принимает заказы (адрес KC_SHEET_URL).
 * Установка — orders/README.md.
 *
 * Свойство скрипта BOT_TOKEN — токен @vikron_koch_bot (только в «Свойствах скрипта», не в коде).
 */
var ORD_SHEET = 'Статусы заказов';
var ORD_CATALOG_URL = 'https://vikronuz.github.io/catalog/';
var ORD_HEAD = ['Заказ', 'Статус', 'Комментарий для клиента', 'Клиент', 'Телефон', 'Состав', 'Сумма', 'Получение',
                'tg_id', 'Язык', 'Создан', 'Изменён', 'Сообщение клиенту'];
var C_ID = 1, C_ST = 2, C_NOTE = 3, C_TG = 9, C_LANG = 10, C_UPD = 12, C_MSG = 13;

// Статусы: код для каталога, подпись в таблице, тексты для клиента (ru, узб. кириллица, узб. латиница)
var ORD_STATUS = [
  ['new',       'Принят',         ['✅ Принят', '✅ Қабул қилинди', '✅ Qabul qilindi']],
  ['confirmed', 'Подтверждён',    ['👍 Подтверждён менеджером', '👍 Менежер тасдиқлади', '👍 Menejer tasdiqladi']],
  ['packing',   'Собирается',     ['📦 Собирается на складе', '📦 Омборда йиғилмоқда', '📦 Omborda yigʻilmoqda']],
  ['shipped',   'Отправлен',      ['🚚 Отправлен', '🚚 Жўнатилди', '🚚 Joʻnatildi']],
  ['ready',     'Готов к выдаче', ['🏬 Готов к выдаче — можно забирать', '🏬 Олиб кетишга тайёр', '🏬 Olib ketishga tayyor']],
  ['done',      'Получен',        ['🎉 Получен. Спасибо за заказ!', '🎉 Топширилди. Буюртма учун раҳмат!', '🎉 Topshirildi. Buyurtma uchun rahmat!']],
  ['cancelled', 'Отменён',        ['❌ Отменён', '❌ Бекор қилинди', '❌ Bekor qilindi']]
];
var ORD_TXT = {
  received: ['✅ Заказ {id} принят!', '✅ {id} буюртма қабул қилинди!', '✅ {id} buyurtma qabul qilindi!'],
  total:    ['Итого', 'Жами', 'Jami'],
  delivery: ['Получение', 'Олиш усули', 'Olish usuli'],
  after:    ['Менеджер Vikron Group свяжется с вами, чтобы подтвердить наличие и доставку. Статус заказа будет приходить в этот чат.',
             'Vikron Group менежери мавжудлик ва етказиб беришни тасдиқлаш учун сиз билан боғланади. Буюртма ҳолати шу чатга келади.',
             'Vikron Group menejeri mavjudlik va yetkazib berishni tasdiqlash uchun siz bilan bogʻlanadi. Buyurtma holati shu chatga keladi.'],
  status:   ['Заказ {id}: {s}', '{id} буюртма: {s}', '{id} buyurtma: {s}'],
  note:     ['Комментарий менеджера', 'Менежер изоҳи', 'Menejer izohi'],
  btn:      ['📦 Мои заказы', '📦 Буюртмаларим', '📦 Buyurtmalarim'],
  cur:      ['сум', 'сўм', 'soʻm'],
  pcs:      ['шт.', 'дона', 'dona'],
  dlv:      {'Самовывоз': ['Самовывоз', 'Олиб кетиш', 'Olib ketish'], 'Курьер': ['Курьер', 'Курьер', 'Kuryer'], 'BTS-почта': ['BTS-почта', 'BTS-почта', 'BTS-pochta']}
};
function ordLi_(lang){ return {uzc: 1, uzl: 2}[lang] || 0; }
function ordFmt_(s, v){ return String(s).replace(/\{(\w+)\}/g, function(m, k){ return v[k] != null ? v[k] : m; }); }
function ordMoney_(v, li){ return String(Math.round(+v || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + ORD_TXT.cur[li]; }
function ordByCode_(c){ for(var i = 0; i < ORD_STATUS.length; i++) if(ORD_STATUS[i][0] === c) return ORD_STATUS[i]; return null; }
function ordByLabel_(l){ l = String(l || '').trim(); for(var i = 0; i < ORD_STATUS.length; i++) if(ORD_STATUS[i][1] === l) return ORD_STATUS[i]; return null; }

function ordSheet_(){
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(ORD_SHEET);
  if(!sh){
    sh = ss.insertSheet(ORD_SHEET);
    sh.appendRow(ORD_HEAD); sh.setFrozenRows(1); sh.getRange(1, 1, 1, ORD_HEAD.length).setFontWeight('bold');
    sh.setColumnWidth(C_ST, 140); sh.setColumnWidth(C_NOTE, 260); sh.setColumnWidth(6, 320);
  }
  return sh;
}
function ordStatusRule_(){
  return SpreadsheetApp.newDataValidation().requireValueInList(ORD_STATUS.map(function(s){ return s[1]; }), true).setAllowInvalid(false).build();
}

// Проверка подписи Telegram (initData мини-приложения). Возвращает пользователя или null.
function ordTgUser_(initData, maxAgeSec){
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN');
  if(!token || !initData) return null;
  var p = {};
  String(initData).split('&').forEach(function(kv){ var i = kv.indexOf('='); if(i > 0) p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
  var hash = p.hash; delete p.hash; if(!hash) return null;
  var check = Object.keys(p).sort().map(function(k){ return k + '=' + p[k]; }).join('\n');
  var hex = function(b){ return b.map(function(x){ return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); };
  var secret = Utilities.computeHmacSha256Signature(Utilities.newBlob(token).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  if(hex(Utilities.computeHmacSha256Signature(Utilities.newBlob(check).getBytes(), secret)) !== hash) return null;
  if(maxAgeSec && (Date.now() / 1000 - (+p.auth_date || 0)) > maxAgeSec) return null;
  try{ return JSON.parse(p.user || 'null'); }catch(e){ return null; }
}

function ordSend_(chatId, text, li){
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN');
  if(!token || !chatId) return 'нет BOT_TOKEN или tg_id';
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({chat_id: chatId, text: text,
      reply_markup: {inline_keyboard: [[{text: ORD_TXT.btn[li], web_app: {url: ORD_CATALOG_URL + '?open=orders'}}]]}})});
  return res.getResponseCode() === 200 ? 'отправлено ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM HH:mm')
                                       : 'ошибка ' + res.getResponseCode();
}

/** Вызывать из doPost для kind == 'order': строка в листе «Статусы заказов» + подтверждение клиенту в бот. */
function orderReceived_(d){
  if(!d || !d.id) return;
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try{
    var sh = ordSheet_();
    if(ordRow_(sh, d.id)) return;                       // повторная доставка того же заказа
    var u = ordTgUser_(d.initData, 0), li = ordLi_(d.lang), pr = d.profile || {};
    var items = (d.items || []).map(function(x){ return x.name + ' ' + x.vol + ' × ' + x.qty; });
    var dl = d.delivery + (d.region ? ', ' + d.region : '') + (d.city ? ', ' + d.city : '') + (d.address && d.delivery !== 'Самовывоз' ? ', ' + d.address : '');
    sh.appendRow([d.id, 'Принят', '', ((pr.last || '') + ' ' + (pr.first || '')).trim(), pr.phone || '', items.join('\n'), d.total || '',
                  dl, u ? u.id : '', d.lang || 'ru', new Date(), new Date(), '']);
    var r = sh.getLastRow();
    sh.getRange(r, C_ST).setDataValidation(ordStatusRule_());
    if(u){
      var lines = (d.items || []).map(function(x, i){ return (i + 1) + '. ' + x.name + ' ' + x.vol + ' × ' + x.qty; });
      var dn = (ORD_TXT.dlv[d.delivery] || [d.delivery, d.delivery, d.delivery])[li];
      var txt = ordFmt_(ORD_TXT.received[li], {id: d.id}) + '\n\n' + lines.join('\n') +
        (d.total ? '\n' + ORD_TXT.total[li] + ': ' + ordMoney_(d.total, li) : '') +
        '\n' + ORD_TXT.delivery[li] + ': ' + dn + '\n\n' + ORD_TXT.after[li];
      sh.getRange(r, C_MSG).setValue(ordSend_(u.id, txt, li));
    }
  } finally { lock.releaseLock(); }
}
function ordRow_(sh, id){
  var n = sh.getLastRow() - 1; if(n < 1) return 0;
  var ids = sh.getRange(2, C_ID, n, 1).getValues();
  for(var i = 0; i < n; i++) if(String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

/** Триггер «При изменении» (устанавливается setupOrderStatus): менеджер меняет статус → клиенту сообщение в бот. */
function onOrderStatusEdit(e){
  var rg = e && e.range; if(!rg) return;
  var sh = rg.getSheet(); if(sh.getName() !== ORD_SHEET) return;
  var c0 = rg.getColumn(), c1 = c0 + rg.getNumColumns() - 1;
  if(c1 < C_ST || c0 > C_NOTE) return;                  // только «Статус» и «Комментарий»
  for(var r = Math.max(rg.getRow(), 2); r <= rg.getRow() + rg.getNumRows() - 1; r++){
    var row = sh.getRange(r, 1, 1, ORD_HEAD.length).getValues()[0];
    var s = ordByLabel_(row[C_ST - 1]); if(!s || !row[C_ID - 1]) continue;
    sh.getRange(r, C_UPD).setValue(new Date());
    // комментарий без смены статуса — сообщаем только если он не пустой
    if(c0 > C_ST && !String(row[C_NOTE - 1]).trim()) continue;
    var li = ordLi_(row[C_LANG - 1]);
    var txt = ordFmt_(ORD_TXT.status[li], {id: row[C_ID - 1], s: s[2][li]}) +
      (String(row[C_NOTE - 1]).trim() ? '\n\n' + ORD_TXT.note[li] + ': ' + row[C_NOTE - 1] : '');
    sh.getRange(r, C_MSG).setValue(ordSend_(row[C_TG - 1], txt, li));
  }
}

/** Вызывать из doGet для kind == 'orders': каталог спрашивает статусы заказов клиента. */
function ordersStatusOutput_(e){
  var out = {ok: false};
  var u = ordTgUser_(e.parameter.initData, 7 * 86400);
  if(u){
    var sh = ordSheet_(), n = sh.getLastRow() - 1, list = [];
    if(n > 0) sh.getRange(2, 1, n, ORD_HEAD.length).getValues().forEach(function(r){
      if(String(r[C_TG - 1]) !== String(u.id)) return;
      var s = ordByLabel_(r[C_ST - 1]);
      list.push({id: r[C_ID - 1], status: s ? s[0] : 'new', note: String(r[C_NOTE - 1] || ''),
                 updated: r[C_UPD - 1] ? new Date(r[C_UPD - 1]).toISOString() : ''});
    });
    out = {ok: true, orders: list.slice(-30)};
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Запустить один раз вручную: создаёт лист «Статусы заказов» и триггер уведомлений. */
function setupOrderStatus(){
  var sh = ordSheet_();
  if(sh.getLastRow() > 1) sh.getRange(2, C_ST, sh.getLastRow() - 1, 1).setDataValidation(ordStatusRule_());
  var has = ScriptApp.getProjectTriggers().some(function(t){ return t.getHandlerFunction() === 'onOrderStatusEdit'; });
  if(!has) ScriptApp.newTrigger('onOrderStatusEdit').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onEdit().create();
  console.log('Лист «' + ORD_SHEET + '» готов, триггер ' + (has ? 'уже был' : 'создан') +
              '. BOT_TOKEN: ' + (PropertiesService.getScriptProperties().getProperty('BOT_TOKEN') ? 'есть' : 'НЕТ — добавьте в свойства скрипта'));
}
