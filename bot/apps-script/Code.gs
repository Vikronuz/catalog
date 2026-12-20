/**
 * Koch-Chemie Каталог (@vikron_koch_bot) на Google Apps Script — вариант без своего сервера.
 * Отвечает на /start, /catalog, /contact и задаёт меню команд. Тексты те же, что в bot.py.
 *
 * Установка — см. bot/README.md, раздел «Без сервера: Google Apps Script».
 * Свойства скрипта (Настройки проекта → Свойства скрипта):
 *   BOT_TOKEN   — токен от @BotFather (только здесь, не в коде);
 *   WEBHOOK_KEY — любая длинная случайная строка, чтобы чужие не могли слать запросы от имени Telegram;
 *   WEBAPP_URL  — (необязательно) адрес развёртывания …/exec, если setup() не определил его сам.
 */
var CATALOG_URL = 'https://vikronuz.github.io/catalog/';
var PHONE = '+998 78 555 88 00';
var CATALOG_BUTTON = '📖 Каталог / Katalog';

var START_TEXT =
  '👋 Здравствуйте! Это каталог Koch-Chemie от Vikron Group — официального партнёра Koch-Chemie в Узбекистане.\n' +
  'Нажмите «' + CATALOG_BUTTON + '», чтобы открыть продукцию, видео и калькулятор разведения. ' +
  'При первом входе каталог попросит короткую регистрацию: имя и телефон в одно касание.\n' +
  '\n' +
  '👋 Assalomu alaykum! Bu Vikron Group — Koch-Chemie kompaniyasining O‘zbekistondagi rasmiy hamkori katalogi.\n' +
  'Mahsulotlar, videolar va suyultirish kalkulyatorini ko‘rish uchun «' + CATALOG_BUTTON + '» tugmasini bosing. ' +
  'Birinchi kirishda katalog qisqa ro‘yxatdan o‘tishni taklif qiladi: ism va telefon bir bosishda.\n' +
  '\n' +
  '📞 Заказ и вопросы / Buyurtma va savollar: ' + PHONE;
var CATALOG_TEXT = 'Откройте каталог Koch-Chemie 👇\nKoch-Chemie katalogini oching 👇';
var CONTACT_TEXT = '📞 Заказ и вопросы: ' + PHONE + '\n📞 Buyurtma va savollar: ' + PHONE;

var COMMANDS = [
  {lang: null, list: [['start', 'Начать / Boshlash'], ['catalog', 'Открыть каталог'], ['contact', 'Связаться с нами']]},
  {lang: 'uz', list: [['start', 'Boshlash'], ['catalog', 'Katalogni ochish'], ['contact', 'Biz bilan bog‘lanish']]}
];

function props_(){ return PropertiesService.getScriptProperties(); }

function tg_(method, params){
  var token = props_().getProperty('BOT_TOKEN');
  if(!token) throw new Error('Нет свойства BOT_TOKEN');
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(params || {})});
  var body = JSON.parse(res.getContentText());
  if(!body.ok) throw new Error('Telegram ' + method + ': ' + body.error_code + ' ' + body.description);
  return body.result;
}

function botName_(){
  var c = CacheService.getScriptCache(), n = c.get('bot_username');
  if(!n){ n = tg_('getMe').username; c.put('bot_username', n, 21600); }
  return n;
}

function parseCommand_(text){
  if(!text || text.charAt(0) !== '/') return null;
  var word = text.split(/\s+/)[0].slice(1), at = word.indexOf('@');
  return {name: (at < 0 ? word : word.slice(0, at)).toLowerCase(), mention: at < 0 ? '' : word.slice(at + 1).toLowerCase()};
}

function catalogMarkup_(isPrivate){
  // Кнопка web_app работает только в личном чате; в группе — ссылка на бота.
  var b = isPrivate ? {text: CATALOG_BUTTON, web_app: {url: CATALOG_URL}}
                    : {text: CATALOG_BUTTON, url: 'https://t.me/' + botName_()};
  return {inline_keyboard: [[b]]};
}

function replyFor_(m){
  var chat = m.chat || {}, isPrivate = chat.type === 'private';
  if(!m.text) return null;                       // фото, данные мини-приложения, служебные — не трогаем
  var cmd = parseCommand_(m.text);
  if(!cmd){ if(!isPrivate) return null; cmd = {name: 'start'}; }
  else if(!isPrivate && cmd.mention !== botName_().toLowerCase()) return null;
  var p = {chat_id: chat.id};
  if(cmd.name === 'contact'){ p.text = CONTACT_TEXT; }
  else if(cmd.name === 'catalog'){ p.text = CATALOG_TEXT; p.reply_markup = catalogMarkup_(isPrivate); }
  else { p.text = START_TEXT; p.reply_markup = catalogMarkup_(isPrivate); }
  return p;
}

// Telegram присылает сюда каждое сообщение боту.
function doPost(e){
  try{
    if(!e || !e.parameter || e.parameter.k !== props_().getProperty('WEBHOOK_KEY')) return ok_();
    var u = JSON.parse(e.postData.contents);
    // Защита от повторной доставки одного и того же сообщения.
    var cache = CacheService.getScriptCache(), key = 'u' + u.update_id;
    if(cache.get(key)) return ok_();
    cache.put(key, '1', 21600);
    var p = u.message && replyFor_(u.message);
    if(p) tg_('sendMessage', p);
  }catch(err){ console.error(err); }
  return ok_();
}
// HtmlService, а не ContentService: ответ ContentService Telegram видит как «302» и копит сообщения.
function ok_(){ return HtmlService.createHtmlOutput('ok'); }

// Запустить один раз вручную после «Развернуть → Новое развёртывание → Веб-приложение».
function setup(){
  var pr = props_(), key = pr.getProperty('WEBHOOK_KEY');
  if(!key){ key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); pr.setProperty('WEBHOOK_KEY', key); }
  var url = pr.getProperty('WEBAPP_URL') || ScriptApp.getService().getUrl();
  if(!url || !/\/exec$/.test(url)) throw new Error('Не найден адрес …/exec. Сделайте развёртывание «Веб-приложение» или впишите его в свойство WEBAPP_URL.');
  tg_('setWebhook', {url: url + '?k=' + key, allowed_updates: ['message'], drop_pending_updates: true});
  COMMANDS.forEach(function(c){
    var p = {commands: c.list.map(function(x){ return {command: x[0], description: x[1]}; })};
    if(c.lang) p.language_code = c.lang;
    tg_('setMyCommands', p);
  });
  check();
}

// Проверка: токен, webhook, меню команд. Результат — в «Журнале выполнения».
function check(){
  var me = tg_('getMe'), info = tg_('getWebhookInfo'), cmds = tg_('getMyCommands');
  console.log('Бот: @' + me.username);
  console.log('Webhook: ' + (info.url ? info.url.split('?')[0] : 'не установлен'));
  console.log('В очереди: ' + (info.pending_update_count || 0) + (info.last_error_message ? '; последняя ошибка: ' + info.last_error_message : ''));
  console.log('Меню: ' + cmds.map(function(c){ return '/' + c.command; }).join(', '));
}
