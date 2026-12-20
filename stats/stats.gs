/**
 * Статистика каталога Koch-Chemie — Google Apps Script при отдельной Google Таблице «Статистика каталога».
 * Принимает анонимные события из каталога (stats.js) и строит лист «Сводка».
 * Личных данных нет: ни имени, ни телефона, ни Telegram id — только случайный id телефона.
 *
 * Установка — stats/README.md. Коротко:
 *   1. Новая Google Таблица → Расширения → Apps Script → вставить этот файл.
 *   2. Запустить setupStats() один раз (создаёт листы и триггеры).
 *   3. Развернуть → Новое развёртывание → Веб-приложение, «Выполнять от моего имени», доступ «Все».
 *   4. Адрес …/exec вписать в config.js каталога: window.KC_STATS_URL.
 *   Необязательно: отчёт в Telegram по понедельникам — свойства скрипта BOT_TOKEN и STATS_CHAT_ID.
 */
var TZ = 'Asia/Tashkent';
var EVENTS_SHEET = 'События';
var REPORT_SHEET = 'Сводка';
var KEEP_DAYS = 400;              // старше — удаляются раз в сутки
var HEAD = ['Время', 'День', 'Посетитель', 'Сессия', 'Событие', 'Товар', 'Код', 'Значение', 'Число', 'Язык', 'Платформа', 'Версия'];
var EVENTS = {open: 1, tab: 1, product: 1, search: 1, calc: 1, video: 1, manager: 1, cart_add: 1, order: 1, order_item: 1};
var TAB_NAMES = {catalog: 'Каталог', products: 'Продукты', pick: 'Подбор', calc: 'Пропорции', guide: 'Инструкции', contacts: 'Контакты'};

function ss_(){ return SpreadsheetApp.getActive(); }
function sheet_(name, head){
  var sh = ss_().getSheetByName(name);
  if(!sh){
    sh = ss_().insertSheet(name);
    if(head){ sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); }
  }
  return sh;
}
var str_ = function(v, n){ return String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, n || 60); };

// ---------- приём событий ----------
function doPost(e){
  try{
    var d = JSON.parse(e.postData.contents);
    if(d && d.kind === 'stats' && d.events && d.events.length) save_(d);
  }catch(err){ console.error(err); }
  return HtmlService.createHtmlOutput('ok');
}
function doGet(){ return HtmlService.createHtmlOutput('Статистика каталога Koch-Chemie: работает.'); }

function save_(d){
  var now = Date.now(), rows = [];
  d.events.slice(0, 50).forEach(function(x){
    if(!x || !EVENTS[x.ev]) return;
    var t = +x.t;
    if(!(t > now - 30 * 864e5 && t < now + 6e5)) t = now;           // время с телефона, но в разумных пределах
    var dt = new Date(t);
    rows.push([dt, Utilities.formatDate(dt, TZ, 'yyyy-MM-dd'), str_(d.vid, 20), str_(d.sid, 20), x.ev,
      str_(x.p), str_(x.c, 12), str_(x.v), Math.max(0, Math.min(+x.n || 0, 1e10)), str_(d.lang, 5), str_(d.platform, 20), str_(d.ver, 8)]);
  });
  if(!rows.length) return;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = sheet_(EVENTS_SHEET, HEAD);
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEAD.length).setValues(rows);
  }finally{ lock.releaseLock(); }
}

// ---------- подсчёт ----------
function load_(days){
  var sh = sheet_(EVENTS_SHEET, HEAD), n = sh.getLastRow() - 1;
  if(n < 1) return [];
  var from = Utilities.formatDate(new Date(Date.now() - (days - 1) * 864e5), TZ, 'yyyy-MM-dd');
  return sh.getRange(2, 1, n, HEAD.length).getValues().filter(function(r){
    var day = r[1] instanceof Date ? Utilities.formatDate(r[1], TZ, 'yyyy-MM-dd') : String(r[1]);
    r[1] = day; return day >= from;
  }).map(function(r){ return {day: r[1], vid: r[2], sid: r[3], ev: r[4], p: r[5], c: r[6], v: r[7], n: +r[8] || 0, lang: r[9], pf: r[10]}; });
}
function kpi_(rows){
  var vis = {}, k = {open: 0, product: 0, cart_add: 0, order: 0, sum: 0, manager: 0, buyers: {}};
  rows.forEach(function(r){
    vis[r.vid] = 1;
    if(r.ev === 'open') k.open++;
    else if(r.ev === 'product') k.product++;
    else if(r.ev === 'cart_add') k.cart_add += r.n || 1;
    else if(r.ev === 'manager') k.manager++;
    else if(r.ev === 'order'){ k.order++; k.sum += r.n; k.buyers[r.vid] = 1; }
  });
  k.visitors = Object.keys(vis).length;
  k.conv = k.visitors ? Object.keys(k.buyers).length / k.visitors : 0;
  return k;
}
function count_(rows, keyFn, filter){
  var m = {};
  rows.forEach(function(r){ if(filter && !filter(r)) return; var k = keyFn(r); if(k === '' || k == null) return; m[k] = (m[k] || 0) + 1; });
  return m;
}
function top_(m, n){ return Object.keys(m).map(function(k){ return [k, m[k]]; }).sort(function(a, b){ return b[1] - a[1]; }).slice(0, n); }
function day_(offset){ return Utilities.formatDate(new Date(Date.now() - offset * 864e5), TZ, 'yyyy-MM-dd'); }

// ---------- лист «Сводка» ----------
function statsReport(){
  var all = load_(30), today = day_(0), d7 = day_(6);
  var r1 = all.filter(function(r){ return r.day === today; }), r7 = all.filter(function(r){ return r.day >= d7; });
  var k1 = kpi_(r1), k7 = kpi_(r7), k30 = kpi_(all);
  var out = [], fmt = [];   // fmt: [строка, вид] для оформления
  var push = function(row, kind){ out.push(row); if(kind) fmt.push([out.length, kind, row.length]); };
  var W = 7, pad = function(a){ while(a.length < W) a.push(''); return a; };

  push(pad(['Статистика каталога Koch-Chemie', '', '', 'Обновлено: ' + Utilities.formatDate(new Date(), TZ, 'dd.MM.yyyy HH:mm')]), 'title');
  push(pad([]));
  push(pad(['', 'Сегодня', '7 дней', '30 дней']), 'head');
  [['Посетители', 'visitors'], ['Открытия каталога', 'open'], ['Просмотры карточек', 'product'], ['Добавлено в корзину, шт', 'cart_add'],
   ['Написали менеджеру', 'manager'], ['Заказы', 'order'], ['Сумма заказов, сум', 'sum']].forEach(function(x){
    push(pad([x[0], k1[x[1]], k7[x[1]], k30[x[1]]]), x[1] === 'sum' ? 'money' : null);
  });
  push(pad(['Посетитель → заказ', k1.conv, k7.conv, k30.conv]), 'pct');
  push(pad([]));

  // по дням
  push(pad(['По дням (30 дней)']), 'section');
  var dayHeadRow = out.length + 1;
  push(pad(['Дата', 'Посетители', 'Открытия', 'Карточки', 'В корзину', 'Заказы', 'Сумма, сум']), 'head');
  var byDay = {};
  all.forEach(function(r){ (byDay[r.day] = byDay[r.day] || []).push(r); });
  for(var i = 29; i >= 0; i--){
    var d = day_(i), k = kpi_(byDay[d] || []);
    push([Utilities.formatDate(new Date(Date.now() - i * 864e5), TZ, 'dd.MM'), k.visitors, k.open, k.product, k.cart_add, k.order, k.sum], 'moneyLast');
  }
  var dayLastRow = out.length;
  push(pad([]));

  // товары
  push(pad(['Товары за 30 дней']), 'section');
  push(pad(['Товар', 'Код', 'Просмотры', 'В корзину, шт', 'В заказах, шт', 'Видео', 'Калькулятор']), 'head');
  var pr = {};
  all.forEach(function(r){
    if(!r.p || ['product', 'cart_add', 'order_item', 'video', 'calc'].indexOf(r.ev) < 0) return;
    var x = pr[r.p] = pr[r.p] || {c: r.c, product: 0, cart_add: 0, order_item: 0, video: 0, calc: 0};
    x[r.ev] += (r.ev === 'cart_add' || r.ev === 'order_item') ? (r.n || 1) : 1;
  });
  Object.keys(pr).sort(function(a, b){ return (pr[b].product - pr[a].product) || (pr[b].order_item - pr[a].order_item); }).slice(0, 25)
    .forEach(function(name){ var x = pr[name]; push(pad([name, x.c, x.product, x.cart_add, x.order_item, x.video, x.calc])); });
  push(pad([]));

  // поиск
  push(pad(['Что ищут (30 дней)']), 'section');
  push(pad(['Запрос', 'Раз', 'Нашлось']), 'head');
  var sq = {}, found = {};
  all.forEach(function(r){ if(r.ev !== 'search') return; sq[r.v] = (sq[r.v] || 0) + 1; found[r.v] = r.n; });
  var tq = top_(sq, 20);
  if(!tq.length) push(pad(['— пока нет —']));
  tq.forEach(function(x){ push(pad([x[0], x[1], found[x[0]] ? found[x[0]] : 'ничего'])); });
  push(pad([]));

  // вкладки, язык, платформа
  push(pad(['Вкладки', '', '', 'Язык', '', '', 'Платформа']), 'section');
  var tabs = top_(count_(all, function(r){ return TAB_NAMES[r.v] || r.v; }, function(r){ return r.ev === 'tab'; }), 8);
  var langs = top_(count_(uniq_(all), function(r){ return ({ru: 'Русский', uzl: 'O‘zbekcha (lotin)', uzc: 'Ўзбекча (кирилл)'})[r.lang] || r.lang; }), 8);
  var pfs = top_(count_(uniq_(all), function(r){ return ({'tg-ios': 'Telegram · iPhone', 'tg-android': 'Telegram · Android', 'tg-tdesktop': 'Telegram · ПК', 'tg-macos': 'Telegram · Mac', 'tg-weba': 'Telegram · веб', 'tg-webk': 'Telegram · веб', web: 'Браузер'})[r.pf] || r.pf; }), 8);
  for(var j = 0; j < Math.max(tabs.length, langs.length, pfs.length, 1); j++){
    var a = tabs[j] || ['', ''], b = langs[j] || ['', ''], c = pfs[j] || ['', ''];
    push([a[0], a[1], '', b[0], b[1], '', c[0] + (c[1] ? ' — ' + c[1] : '')]);
  }

  // запись
  var sh = sheet_(REPORT_SHEET);
  sh.getCharts().forEach(function(ch){ sh.removeChart(ch); });
  sh.clear();
  out = out.map(pad);
  sh.getRange(1, 1, out.length, W).setValues(out);
  sh.setColumnWidth(1, 230); for(var cI = 2; cI <= W; cI++) sh.setColumnWidth(cI, 110);
  sh.getRange(1, 1, out.length, W).setFontFamily('Roboto').setFontSize(10).setVerticalAlignment('middle');
  fmt.forEach(function(f){
    var rg = sh.getRange(f[0], 1, 1, W);
    if(f[1] === 'title') sh.getRange(f[0], 1).setFontSize(16).setFontWeight('bold');
    else if(f[1] === 'section') rg.setFontSize(12).setFontWeight('bold').setFontColor('#b8860b');
    else if(f[1] === 'head') rg.setFontWeight('bold').setBackground('#1f1f1f').setFontColor('#ffd400');
    else if(f[1] === 'money') sh.getRange(f[0], 2, 1, 3).setNumberFormat('#,##0');
    else if(f[1] === 'pct') sh.getRange(f[0], 2, 1, 3).setNumberFormat('0.0%');
    else if(f[1] === 'moneyLast') sh.getRange(f[0], 7).setNumberFormat('#,##0');
  });
  sh.setFrozenRows(1);
  // график по дням справа
  var chart = sh.newChart().setChartType(Charts.ChartType.LINE)
    .addRange(sh.getRange(dayHeadRow, 1, dayLastRow - dayHeadRow + 1, 2))
    .addRange(sh.getRange(dayHeadRow, 6, dayLastRow - dayHeadRow + 1, 1))
    .setOption('title', 'Посетители и заказы по дням').setOption('legend', {position: 'bottom'})
    .setOption('colors', ['#1a73e8', '#e8a400']).setPosition(3, 9, 0, 0).setOption('width', 620).setOption('height', 300).build();
  sh.insertChart(chart);
  return {k1: k1, k7: k7, k30: k30, products: pr, searches: tq};
}
// одна строка на посетителя — для долей языков и платформ
function uniq_(rows){ var s = {}; return rows.filter(function(r){ if(s[r.vid]) return false; s[r.vid] = 1; return true; }); }

// ---------- отчёт в Telegram (необязательно) ----------
function statsWeekly(){
  var pr = PropertiesService.getScriptProperties(), token = pr.getProperty('BOT_TOKEN'), chat = pr.getProperty('STATS_CHAT_ID');
  if(!token || !chat) return;
  var rows = load_(7), k = kpi_(rows), num = function(x){ return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  var prods = top_(count_(rows, function(r){ return r.p; }, function(r){ return r.ev === 'product'; }), 5);
  var srch = top_(count_(rows, function(r){ return r.v; }, function(r){ return r.ev === 'search'; }), 5);
  var text = '📊 Каталог Koch-Chemie за 7 дней\n\n' +
    '👥 Посетители: ' + k.visitors + '\n📖 Открытия: ' + k.open + '\n👀 Карточки: ' + k.product + '\n🛒 В корзину: ' + k.cart_add + ' шт\n' +
    '✅ Заказы: ' + k.order + ' на ' + num(k.sum) + ' сум\n📈 Посетитель → заказ: ' + (k.conv * 100).toFixed(1) + '%\n' +
    (prods.length ? '\n🔥 Чаще смотрят:\n' + prods.map(function(x, i){ return (i + 1) + '. ' + x[0] + ' — ' + x[1]; }).join('\n') + '\n' : '') +
    (srch.length ? '\n🔎 Ищут: ' + srch.map(function(x){ return x[0] + ' (' + x[1] + ')'; }).join(', ') + '\n' : '') +
    '\nПодробно — в таблице «Статистика каталога», лист «Сводка».';
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({chat_id: chat, text: text})});
}

// ---------- очистка старого ----------
function statsCleanup(){
  var sh = sheet_(EVENTS_SHEET, HEAD), n = sh.getLastRow() - 1; if(n < 1) return;
  var from = day_(KEEP_DAYS), days = sh.getRange(2, 2, n, 1).getValues(), k = 0;
  while(k < n && (days[k][0] instanceof Date ? Utilities.formatDate(days[k][0], TZ, 'yyyy-MM-dd') : String(days[k][0])) < from) k++;
  if(k) sh.deleteRows(2, k);
}

// ---------- установка: запустить один раз ----------
function setupStats(){
  ss_().setSpreadsheetTimeZone(TZ);
  sheet_(EVENTS_SHEET, HEAD); sheet_(REPORT_SHEET);
  ScriptApp.getProjectTriggers().forEach(function(t){
    if(['statsReport', 'statsWeekly', 'statsCleanup'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('statsReport').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('statsCleanup').timeBased().everyDays(1).atHour(4).create();
  ScriptApp.newTrigger('statsWeekly').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(9).create();
  statsReport();
}
