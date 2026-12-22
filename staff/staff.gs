/* ================== Панель Vikron: роли сотрудников (каталог v20) ==================
 * Лист «Сотрудники»: tg_id, Имя, Телефон, Роль (Руководитель / Менеджер).
 * Роль проверяется здесь, по подписи Telegram (verify_ из Код.gs). Клиент без роли получает {ok:false}.
 * Руководитель видит все точки и встречи, управляет командой. Менеджер — только свои.
 * Использует листы и функции из meetings.gs (Приглашения, Встречи, meetSend_, meetRows_ …).
 * В Код.gs: doGet → if(kind === 'staff') return staffOutput_(e); doPost уже передаёт данные в meetOnPost_.
 */
var STAFF_SHEET = 'Сотрудники';
var STAFF_COLS = ['tg_id', 'Имя', 'Телефон', 'Роль', 'Добавил', 'Дата'];
var STAFF_ROLE = {'Руководитель': 'lead', 'Менеджер': 'manager'};
var STAFF_FIRST_LEAD_PHONE = '957090700';   // первый руководитель: ищется в листе «Клиенты» по номеру

/* ---------- один раз: лист «Сотрудники», новые столбцы ---------- */
function setupStaff(){
  var sh = meetSheet_(STAFF_SHEET, STAFF_COLS);
  var rv = SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(STAFF_ROLE), true).build();
  sh.getRange(2, 4, 999, 1).setDataValidation(rv);
  [[INV_SHEET, INV_COLS], [MEET_SHEET, MEET_COLS]].forEach(function(x){
    var s2 = meetSheet_(x[0], x[1]), hdr = s2.getRange(1, 1, 1, x[1].length).getValues()[0];
    x[1].forEach(function(name, i){ if(hdr[i] !== name) s2.getRange(1, i + 1).setValue(name).setFontWeight('bold'); });
  });
  var c = staffClients_().filter(function(x){ return x.phone.replace(/\D/g, '').slice(-9) === STAFF_FIRST_LEAD_PHONE; })[0];
  if(c && !staffFind_(c.tg)) sh.appendRow([c.tg, c.name, "'" + c.phone, 'Руководитель', 'setupStaff', new Date()]);
  Logger.log('Готово: лист «Сотрудники».');
}

function staffRows_(){ return meetRows_(STAFF_SHEET, STAFF_COLS); }
function staffFind_(tg){
  var r = staffRows_();
  for(var i = 0; i < r.vals.length; i++) if(String(r.vals[i][0]).trim() === String(tg)) return {row: i + 2, tg: String(tg), name: String(r.vals[i][1] || ''),
    phone: String(r.vals[i][2] || ''), role: STAFF_ROLE[String(r.vals[i][3]).trim()] || ''};
  return null;
}
function staffAll_(){
  return staffRows_().vals.filter(function(v){ return v[0] && STAFF_ROLE[String(v[3]).trim()]; }).map(function(v){
    return {tg: String(v[0]).trim(), name: String(v[1] || ''), phone: String(v[2] || ''), role: STAFF_ROLE[String(v[3]).trim()]};
  });
}
function staffClients_(){
  var sh = sheet_('clients'), n = sh.getLastRow() - 1; if(n < 1) return [];
  return sh.getRange(2, 1, n, 10).getValues().filter(function(v){ return v[2]; }).map(function(v){
    return {tg: String(v[2]), name: (String(v[4] || '') + ' ' + String(v[5] || '')).trim(), phone: String(v[7] || ''), company: String(v[9] || '')};
  });
}
function staffClient_(tg){ var a = staffClients_().filter(function(c){ return c.tg === String(tg); }); return a[0] || null; }
function staffMe_(initData){
  var u = meetTgUser_(initData); if(!u) return null;
  var s = staffFind_(u.id); if(!s || !s.role) return null;
  return s;
}

/* ---------- GET kind=staff ---------- */
function staffOutput_(e){
  var me = staffMe_(e.parameter.initData); if(!me) return meetJson_({ok: false});
  var lead = me.role === 'lead';
  var inv = meetRows_(INV_SHEET, INV_COLS), mt = meetRows_(MEET_SHEET, MEET_COLS);
  var points = inv.vals.filter(function(v){ return v[inv.c('Код')] && (lead || String(v[inv.c('tg менеджера')]) === me.tg); }).map(function(v){
    return {code: String(v[inv.c('Код')]).trim(), company: String(v[inv.c('Точка')] || ''), type: String(v[inv.c('Тип')] || ''), region: String(v[inv.c('Регион')] || ''),
      city: String(v[inv.c('Город')] || ''), manager: String(v[inv.c('Менеджер')] || ''), managerTg: String(v[inv.c('tg менеджера')] || ''),
      registered: !!v[inv.c('tg_id')]};
  });
  var codes = {}; points.forEach(function(p){ codes[p.code] = 1; });
  var meetings = mt.vals.filter(function(v){ return v[mt.c('ID')] && (lead || String(v[mt.c('tg менеджера')]) === me.tg || codes[String(v[mt.c('Код точки')]).trim()]); }).map(function(v){
    return {id: String(v[mt.c('ID')]), code: String(v[mt.c('Код точки')] || '').trim(), point: String(v[mt.c('Точка')] || ''), manager: String(v[mt.c('Менеджер')] || ''),
      managerTg: String(v[mt.c('tg менеджера')] || ''), date: meetDay_(v[mt.c('Дата')]), time: meetTime_(v[mt.c('Время')]),
      discuss: String(v[mt.c('Обсудим')] || ''), bring: String(v[mt.c('Привезём')] || ''), summary: String(v[mt.c('Итог встречи')] || ''),
      status: MEET_STATUS[String(v[mt.c('Статус')]).trim()] || 'planned', comment: String(v[mt.c('Комментарий клиента')] || '')};
  });
  return meetJson_({ok: true, role: me.role, me: {tg: me.tg, name: me.name, phone: me.phone},
    staff: lead ? staffAll_() : [], points: points, meetings: meetings, clients: staffClients_()});
}

/* ---------- POST kind=staff ---------- */
function staffAction_(d){
  var me = staffMe_(d.initData); if(!me) return;
  var lead = me.role === 'lead';
  var mgr = function(){ var m = lead && d.managerTg ? staffFind_(d.managerTg) : null; return m && m.role ? m : me; };
  var clip = function(x, n){ return String(x == null ? '' : x).slice(0, n || 300); };
  if(d.action === 'add_point'){
    var m = mgr(), code = clip(d.code, 40).replace(/[^A-Za-z0-9_-]/g, ''); if(!code || !clip(d.company)) return;
    var tg = d.tg ? String(d.tg).replace(/\D/g, '') : '';
    var phone = tg ? ((staffClient_(tg) || {}).phone || '') : '';
    meetSheet_(INV_SHEET, INV_COLS).appendRow([code, clip(d.company, 120), clip(d.type, 20), clip(d.region, 60), clip(d.city, 80), m.name, "'" + m.phone,
      tg, phone ? "'" + phone : '', tg ? new Date() : '', 'https://t.me/' + MEET_BOT + '?startapp=i_' + code, m.tg]);
    notify_('📍 ' + meetEsc_(me.name) + ' добавил точку <b>' + meetEsc_(clip(d.company, 120)) + '</b>' + (m.tg !== me.tg ? ' (менеджер: ' + meetEsc_(m.name) + ')' : ''));
    return;
  }
  if(d.action === 'add_meeting'){
    var inv = meetRows_(INV_SHEET, INV_COLS), p = null;
    inv.vals.forEach(function(v){ if(String(v[inv.c('Код')]).trim() === String(d.code)) p = v; });
    if(!p || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.date || ''))) return;
    if(!lead && String(p[inv.c('tg менеджера')]) !== me.tg) return;
    var m2 = mgr(), id = clip(d.id, 20).replace(/[^A-Za-z0-9]/g, '') || ('M' + Utilities.getUuid().slice(0, 8));
    var tg2 = String(p[inv.c('tg_id')] || '');
    meetSheet_(MEET_SHEET, MEET_COLS).appendRow([id, String(d.code), p[inv.c('Точка')], m2.name, "'" + m2.phone, d.date, d.time ? "'" + clip(d.time, 5) : '',
      clip(d.discuss), clip(d.bring), '', 'Назначена', '', tg2, '', '', '', new Date(), m2.tg]);
    var when = meetWhen_(d.date) + (d.time ? ' в ' + clip(d.time, 5) : '');
    if(tg2) meetSend_(tg2, '🗓 <b>Назначена встреча</b>\n' + meetEsc_(when) + '\nК вам приедет ' + meetEsc_(m2.name) + ' (Vikron Group).' +
      (d.discuss ? '\nОбсудим: ' + meetEsc_(clip(d.discuss)) + '.' : '') + (d.bring ? '\nПривезём: ' + meetEsc_(clip(d.bring)) + '.' : '') +
      '\n\nПодтвердите, пожалуйста, или выберите другое время.');
    notify_('🗓 ' + meetEsc_(me.name) + ' назначил встречу: <b>' + meetEsc_(p[inv.c('Точка')]) + '</b>, ' + meetEsc_(when) + (m2.tg !== me.tg ? ' (менеджер: ' + meetEsc_(m2.name) + ')' : ''));
    return;
  }
  if(d.action === 'update_meeting'){
    var r = meetRows_(MEET_SHEET, MEET_COLS), set = d.set || {};
    for(var i = 0; i < r.vals.length; i++){ var v = r.vals[i];
      if(String(v[r.c('ID')]) !== String(d.id)) continue;
      if(!lead && String(v[r.c('tg менеджера')]) !== me.tg) return;
      var row = i + 2, put = function(k, x){ r.sh.getRange(row, r.c(k) + 1).setValue(x); };
      var tg3 = String(v[r.c('tg_id')] || '');
      if(!tg3){ var inv2 = meetRows_(INV_SHEET, INV_COLS); inv2.vals.forEach(function(w){ if(String(w[inv2.c('Код')]).trim() === String(v[r.c('Код точки')]).trim() && w[inv2.c('tg_id')]) tg3 = String(w[inv2.c('tg_id')]); }); }
      if(set.date && /^\d{4}-\d{2}-\d{2}$/.test(set.date)){
        put('Дата', set.date); put('Время', set.time ? "'" + clip(set.time, 5) : ''); put('Статус', 'Назначена');
        put('Накануне отправлено', ''); put('Утром отправлено', '');
        if(tg3) meetSend_(tg3, '↻ Встреча перенесена: <b>' + meetEsc_(meetWhen_(set.date) + (set.time ? ' в ' + clip(set.time, 5) : '')) + '</b>.\nМенеджер: ' + meetEsc_(v[r.c('Менеджер')]) + ' (Vikron Group).');
      }
      if(set.summary){
        put('Итог встречи', clip(set.summary, 3000)); put('Статус', 'Прошла');
        if(tg3 && meetSend_(tg3, '📨 <b>Итог нашей встречи</b>\n\n' + meetEsc_(clip(set.summary, 3000)), null)) put('Итог отправлен', new Date());
      } else if(set.status === 'cancelled'){
        put('Статус', 'Отменена');
        if(tg3) meetSend_(tg3, 'Встреча ' + meetEsc_(meetWhen_(meetDay_(v[r.c('Дата')]))) + ' отменена. Менеджер свяжется с вами, чтобы договориться о новой дате.', null);
      }
      put('Обновлено', new Date());
      return;
    }
    return;
  }
  if(!lead) return;
  if(d.action === 'set_role'){
    var tg4 = String(d.tg || '').replace(/\D/g, ''); if(!tg4) return;
    var c = staffClient_(tg4); if(!c) return;
    var label = d.role === 'lead' ? 'Руководитель' : 'Менеджер', ex = staffFind_(tg4), sh = meetSheet_(STAFF_SHEET, STAFF_COLS);
    if(ex) sh.getRange(ex.row, 4).setValue(label);
    else sh.appendRow([tg4, c.name, "'" + c.phone, label, me.name, new Date()]);
    meetSend_(tg4, '👋 Вас добавили в команду Vikron Group (' + label.toLowerCase() + ').\nОткройте каталог: в «Контактах» появилась «Панель Vikron» — точки, встречи и итоги.', {text: '🧭 Открыть панель', url: MEET_CATALOG + '?open=staff'});
    return;
  }
  if(d.action === 'remove_role'){
    var ex2 = staffFind_(String(d.tg || '')); if(!ex2 || ex2.tg === me.tg) return;
    meetSheet_(STAFF_SHEET, STAFF_COLS).getRange(ex2.row, 4).setValue('');
    return;
  }
}
