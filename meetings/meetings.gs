/* ================== Встречи и приглашения (каталог v19) ==================
 * Google Apps Script той же Google Таблицы «Клиенты и заказы Koch-Chemie».
 * Нужно: свойство скрипта BOT_TOKEN (токен @vikron_koch_bot) — уже используется для статусов заказов.
 * Необязательно: свойство MANAGERS_CHAT — chat_id группы/менеджера, куда бот пишет «клиент подтвердил / перенёс».
 *
 * Лист «Приглашения»: одна строка = одна точка, которую пригласили в бот.
 *   Код заполняется сам, «Ссылка» — тоже. Эту ссылку (или QR-код с ней) сотрудник даёт клиенту.
 * Лист «Встречи»: одна строка = одна встреча. Заполняются: Код точки, Дата, Время, Обсудим, Привезём,
 *   Менеджер, Телефон менеджера. После визита — «Итог встречи» (текст из CRM): бот сам отправит его клиенту.
 * Бот пишет клиенту: итог встречи, напоминание накануне (с 18:00) и утром (с 09:00) — с кнопкой
 *   «Подтвердить или перенести», которая открывает в каталоге экран «Мои встречи».
 * Ничего в существующих листах (регистрации, заказы) этот код не меняет.
 */
var MEET_SHEET = 'Встречи';
var INV_SHEET = 'Приглашения';
var MEET_CATALOG = 'https://vikronuz.github.io/catalog/';
var MEET_BOT = 'vikron_koch_bot';
var MEET_COLS = ['ID', 'Код точки', 'Точка', 'Менеджер', 'Телефон менеджера', 'Дата', 'Время', 'Обсудим', 'Привезём',
  'Итог встречи', 'Статус', 'Комментарий клиента', 'tg_id', 'Итог отправлен', 'Накануне отправлено', 'Утром отправлено', 'Обновлено'];
var INV_COLS = ['Код', 'Точка', 'Тип', 'Регион', 'Город', 'Менеджер', 'Телефон менеджера', 'tg_id', 'Телефон клиента', 'Зарегистрирован', 'Ссылка'];
var MEET_STATUS = {'Назначена': 'planned', 'Подтверждена': 'confirmed', 'Перенесена': 'moved', 'Прошла': 'done', 'Отменена': 'cancelled'};
// тип точки — как в регистрации каталога
var MEET_TYPES = ['wash', 'studio', 'shop', 'opt', 'company', 'private'];

/* ---------- один раз: создать листы и триггер ---------- */
function setupMeetings(){
  var m = meetSheet_(MEET_SHEET, MEET_COLS), i = meetSheet_(INV_SHEET, INV_COLS);
  var st = SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(MEET_STATUS), true).build();
  m.getRange(2, MEET_COLS.indexOf('Статус') + 1, 999, 1).setDataValidation(st);
  var tp = SpreadsheetApp.newDataValidation().requireValueInList(MEET_TYPES, true).build();
  i.getRange(2, INV_COLS.indexOf('Тип') + 1, 999, 1).setDataValidation(tp);
  ScriptApp.getProjectTriggers().forEach(function(t){ if(t.getHandlerFunction() === 'meetingsTick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('meetingsTick').timeBased().everyMinutes(15).create();
  Logger.log('Готово. Часовой пояс скрипта: ' + Session.getScriptTimeZone() + ' (нужен Asia/Tashkent). BOT_TOKEN: ' +
    (PropertiesService.getScriptProperties().getProperty('BOT_TOKEN') ? 'есть' : 'НЕТ — добавьте в свойства скрипта'));
}
function meetSheet_(name, cols){
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(name);
  if(!sh){ sh = ss.insertSheet(name); sh.appendRow(cols); sh.setFrozenRows(1); sh.getRange(1, 1, 1, cols.length).setFontWeight('bold'); }
  return sh;
}
function meetRows_(name, cols){
  var sh = meetSheet_(name, cols), n = sh.getLastRow() - 1;
  var vals = n > 0 ? sh.getRange(2, 1, n, cols.length).getValues() : [];
  return {sh: sh, vals: vals, c: function(k){ return cols.indexOf(k); }};
}
function meetJson_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function meetDay_(v){ var tz = Session.getScriptTimeZone(); if(v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd'); var s = String(v || '').trim(); var m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/); if(m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); return s; }
function meetTime_(v){ if(v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'HH:mm'); return String(v || '').trim(); }
function meetEsc_(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/* ---------- проверка подписи Telegram (initData) ---------- */
function meetTgUser_(initData){
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN');
  if(!token || !initData) return null;
  var p = {}; String(initData).split('&').forEach(function(kv){ var i = kv.indexOf('='); if(i > 0) p[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
  var hash = p.hash; delete p.hash;
  var check = Object.keys(p).sort().map(function(k){ return k + '=' + p[k]; }).join('\n');
  var hex = function(b){ return b.map(function(x){ return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); };
  var secret = Utilities.computeHmacSha256Signature(Utilities.newBlob(token).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  var sig = hex(Utilities.computeHmacSha256Signature(Utilities.newBlob(check).getBytes(), secret));
  if(sig !== hash) return null;
  var authAge = (Date.now() / 1000) - (+p.auth_date || 0);
  if(authAge > 7 * 86400) return null;
  try{ return JSON.parse(p.user || 'null'); }catch(e){ return null; }
}

/* ---------- doGet: kind=invite и kind=meetings ---------- */
function inviteOutput_(e){
  var code = String(e.parameter.code || '').trim(); if(!code) return meetJson_({ok: false});
  var r = meetRows_(INV_SHEET, INV_COLS);
  for(var i = 0; i < r.vals.length; i++){ var v = r.vals[i];
    if(String(v[r.c('Код')]).trim() === code) return meetJson_({ok: true, invite: {company: v[r.c('Точка')], type: v[r.c('Тип')], region: v[r.c('Регион')],
      city: v[r.c('Город')], manager: v[r.c('Менеджер')], managerPhone: String(v[r.c('Телефон менеджера')] || '')}});
  }
  return meetJson_({ok: false});
}
function meetCodesOf_(tgId){
  var r = meetRows_(INV_SHEET, INV_COLS), codes = {};
  r.vals.forEach(function(v){ if(String(v[r.c('tg_id')]) === String(tgId)) codes[String(v[r.c('Код')]).trim()] = 1; });
  return codes;
}
function meetingsOutput_(e){
  var u = meetTgUser_(e.parameter.initData); if(!u) return meetJson_({ok: false, error: 'auth'});
  var codes = meetCodesOf_(u.id), r = meetRows_(MEET_SHEET, MEET_COLS), out = [];
  r.vals.forEach(function(v){
    var mine = String(v[r.c('tg_id')]) === String(u.id) || codes[String(v[r.c('Код точки')]).trim()];
    if(!mine || !v[r.c('ID')]) return;
    out.push({id: String(v[r.c('ID')]), date: meetDay_(v[r.c('Дата')]), time: meetTime_(v[r.c('Время')]), manager: String(v[r.c('Менеджер')] || ''),
      managerPhone: String(v[r.c('Телефон менеджера')] || ''), discuss: String(v[r.c('Обсудим')] || ''), bring: String(v[r.c('Привезём')] || ''),
      summary: String(v[r.c('Итог встречи')] || ''), status: MEET_STATUS[String(v[r.c('Статус')]).trim()] || 'planned', comment: String(v[r.c('Комментарий клиента')] || '')});
  });
  return meetJson_({ok: true, meetings: out});
}

/* ---------- doPost: привязка приглашения и ответы клиента ---------- */
function meetOnPost_(data){
  try{
    if(!data) return;
    if(data.invite && (data.kind === 'register' || data.kind === 'update' || data.kind === 'invite_link')) meetLink_(data);
    if(data.kind === 'meeting') meetAction_(data);
  }catch(err){ Logger.log('meetOnPost_: ' + err); }
}
function meetLink_(data){
  var u = meetTgUser_(data.initData); if(!u) return;
  var r = meetRows_(INV_SHEET, INV_COLS);
  for(var i = 0; i < r.vals.length; i++){
    if(String(r.vals[i][r.c('Код')]).trim() !== String(data.invite).trim()) continue;
    var row = i + 2;
    r.sh.getRange(row, r.c('tg_id') + 1).setValue(String(u.id));
    if(data.profile && data.profile.phone) r.sh.getRange(row, r.c('Телефон клиента') + 1).setValue(data.profile.phone);
    r.sh.getRange(row, r.c('Зарегистрирован') + 1).setValue(new Date());
    meetNotify_('✅ ' + (r.vals[i][r.c('Точка')] || 'Точка') + ' зарегистрировалась в боте по приглашению');
    return;
  }
}
function meetAction_(data){
  var u = meetTgUser_(data.initData); if(!u) return;
  var codes = meetCodesOf_(u.id), r = meetRows_(MEET_SHEET, MEET_COLS);
  for(var i = 0; i < r.vals.length; i++){ var v = r.vals[i];
    if(String(v[r.c('ID')]) !== String(data.id)) continue;
    if(!(String(v[r.c('tg_id')]) === String(u.id) || codes[String(v[r.c('Код точки')]).trim()])) return;
    var row = i + 2, set = function(k, x){ r.sh.getRange(row, r.c(k) + 1).setValue(x); };
    var note = String(v[r.c('Комментарий клиента')] || ''), stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM HH:mm');
    var com = String(data.comment || '').trim().slice(0, 500);
    if(data.action === 'confirm'){
      set('Статус', 'Подтверждена');
      set('Комментарий клиента', (note ? note + '\n' : '') + stamp + ' ✓ подтвердил' + (com ? ': ' + com : ''));
      meetNotify_('✓ ' + (v[r.c('Точка')] || 'Клиент') + ' подтвердил встречу ' + meetDay_(v[r.c('Дата')]) + ' ' + meetTime_(v[r.c('Время')]) + (com ? '\n' + com : ''));
    } else if(data.action === 'move' && /^\d{4}-\d{2}-\d{2}$/.test(String(data.date || ''))){
      var old = meetDay_(v[r.c('Дата')]) + ' ' + meetTime_(v[r.c('Время')]);
      set('Дата', data.date); if(data.time) set('Время', "'" + data.time);
      set('Статус', 'Перенесена'); set('Накануне отправлено', ''); set('Утром отправлено', '');
      set('Комментарий клиента', (note ? note + '\n' : '') + stamp + ' ↻ перенёс с ' + old + ' на ' + data.date + ' ' + (data.time || '') + (com ? ': ' + com : ''));
      meetNotify_('↻ ' + (v[r.c('Точка')] || 'Клиент') + ' перенёс встречу на ' + data.date + ' ' + (data.time || '') + (com ? '\n' + com : ''));
    }
    set('Обновлено', new Date());
    return;
  }
}

/* ---------- раз в 15 минут: ID, ссылки, итоги и напоминания ---------- */
function meetingsTick(){
  var tz = Session.getScriptTimeZone(), now = new Date();
  var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd'), hour = +Utilities.formatDate(now, tz, 'H');
  var tmr = Utilities.formatDate(new Date(now.getTime() + 864e5), tz, 'yyyy-MM-dd');
  // приглашения: код и ссылка
  var inv = meetRows_(INV_SHEET, INV_COLS), tgByCode = {};
  inv.vals.forEach(function(v, i){
    var row = i + 2, code = String(v[inv.c('Код')]).trim();
    if(!code && v[inv.c('Точка')]){ code = Utilities.getUuid().replace(/-/g, '').slice(0, 10); inv.sh.getRange(row, inv.c('Код') + 1).setValue(code); }
    if(code && !v[inv.c('Ссылка')]) inv.sh.getRange(row, inv.c('Ссылка') + 1).setValue('https://t.me/' + MEET_BOT + '?startapp=i_' + code);
    if(code && v[inv.c('tg_id')]) tgByCode[code] = String(v[inv.c('tg_id')]);
  });
  var r = meetRows_(MEET_SHEET, MEET_COLS);
  r.vals.forEach(function(v, i){
    var row = i + 2, set = function(k, x){ r.sh.getRange(row, r.c(k) + 1).setValue(x); };
    if(!v[r.c('Код точки')] && !v[r.c('tg_id')]) return;
    if(!v[r.c('ID')]){ v[r.c('ID')] = 'M' + Utilities.getUuid().replace(/-/g, '').slice(0, 8); set('ID', v[r.c('ID')]); }
    if(!v[r.c('Статус')]) set('Статус', 'Назначена');
    var tg = String(v[r.c('tg_id')] || '') || tgByCode[String(v[r.c('Код точки')]).trim()] || '';
    if(!tg) return;
    var st = String(v[r.c('Статус')]).trim(), day = meetDay_(v[r.c('Дата')]), tm = meetTime_(v[r.c('Время')]);
    var who = String(v[r.c('Менеджер')] || 'менеджер'), dis = String(v[r.c('Обсудим')] || ''), br = String(v[r.c('Привезём')] || '');
    var when = meetWhen_(day) + (tm ? ' в ' + tm : '');
    if(v[r.c('Итог встречи')] && !v[r.c('Итог отправлен')]){
      if(meetSend_(tg, '📨 <b>Итог нашей встречи</b>\n\n' + meetEsc_(v[r.c('Итог встречи')]))) set('Итог отправлен', new Date());
    }
    if(st === 'Отменена' || st === 'Прошла' || !day) return;
    var body = (dis ? '\nОбсудим: ' + meetEsc_(dis) + '.' : '') + (br ? '\nПривезём: ' + meetEsc_(br) + '.' : '');
    if(day === tmr && hour >= 18 && !v[r.c('Накануне отправлено')]){
      if(meetSend_(tg, '🔔 Напоминаем: <b>завтра, ' + meetEsc_(when) + '</b> к вам приедет ' + meetEsc_(who) + ' из Vikron Group.' + body)) set('Накануне отправлено', new Date());
    }
    if(day === today && hour >= 9 && hour < 14 && !v[r.c('Утром отправлено')]){
      if(meetSend_(tg, '☀️ Доброе утро! Сегодня' + (tm ? ' в ' + meetEsc_(tm) : '') + ' встреча с ' + meetEsc_(who) + ' (Vikron Group).' + body)) set('Утром отправлено', new Date());
    }
  });
}
function meetWhen_(day){
  var d = new Date(day + 'T12:00:00'); if(isNaN(d)) return day;
  var w = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'][d.getDay()];
  return w + ' ' + day.slice(8, 10) + '.' + day.slice(5, 7);
}
function meetSend_(chatId, html){
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN'); if(!token || !chatId) return false;
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true,
      reply_markup: {inline_keyboard: [[{text: '🗓 Подтвердить или перенести', web_app: {url: MEET_CATALOG + '?open=meetings'}}]]}})});
  return res.getResponseCode() === 200;
}
function meetNotify_(text){
  var chat = PropertiesService.getScriptProperties().getProperty('MANAGERS_CHAT'); if(!chat) return;
  var token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN'); if(!token) return;
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({chat_id: chat, text: text})});
}
