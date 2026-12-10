# -*- coding: utf-8 -*-
"""Собирает языковые пакеты каталога из исходников в этой папке.

  python3 build_i18n.py <папка_сайта>

Читает ui_uz_cyrl.py и products_uz_cyrl.py, сверяет их с DATA.products в
<папка_сайта>/index.html и пишет <папка_сайта>/lang-uzc.js (кириллица) и
lang-uzl.js (латиница, транслитерация по правилам 1995 г. + LATIN_FIX),
а также копирует ядро переключателя i18n.js.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ui_uz_cyrl import UI, LATIN_FIX  # noqa: E402
from products_uz_cyrl import P  # noqa: E402

VOW = set('аеёиоуэюяўАЕЁИОУЭЮЯЎ')
MAP = {
  'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y',
  'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
  'ф': 'f', 'х': 'x', 'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': 'ʼ', 'ы': 'i', 'ь': '', 'э': 'e', 'ю': 'yu',
  'я': 'ya', 'ў': 'oʻ', 'қ': 'q', 'ғ': 'gʻ', 'ҳ': 'h',
}


def translit(s):
  out = []
  for i, ch in enumerate(s):
    lo = ch.lower()
    prev = s[i - 1] if i else ''
    nxt = s[i + 1] if i + 1 < len(s) else ''
    if lo == 'е':
      r = 'ye' if (not prev or not prev.isalpha() or prev in VOW or prev.lower() in 'ъь') else 'e'
    elif lo == 'ц':
      r = 'ts' if prev and prev in VOW else 's'
    elif lo in MAP:
      r = MAP[lo]
    else:
      out.append(ch)
      continue
    if ch != lo and r:
      caps = (nxt.isalpha() and nxt.isupper()) or (prev.isalpha() and prev.isupper() and not nxt.isalpha())
      r = r.upper() if caps else r[0].upper() + r[1:]
    out.append(r)
  return ''.join(out)


def main(site):
  html = open(os.path.join(site, 'index.html'), encoding='utf-8').read()
  i = html.index('const DATA = ') + len('const DATA = ')
  data, _ = json.JSONDecoder().raw_decode(html[i:])
  prods = data['products']
  split = lambda d: [x for x in re.split(r'(?<=[.!])\s+', d) if len(x) > 3]
  errs = []
  for p in prods:
    t = P.get(p['id'])
    if not t:
      errs.append('нет перевода для #%d %s' % (p['id'], p['name']))
      continue
    if len(t[2]) != len(split(p['desc'])):
      errs.append('#%d %s: предложений %d, в русском %d' % (p['id'], p['name'], len(t[2]), len(split(p['desc']))))
    if bool(t[1]) != bool(p['dil']):
      errs.append('#%d %s: пропорции не совпадают' % (p['id'], p['name']))
  if errs:
    print('\n'.join(errs))
    sys.exit(1)
  for code, conv in (('uzc', lambda s: s), ('uzl', translit)):
    ui = {k: (LATIN_FIX[k] if code == 'uzl' and k in LATIN_FIX else conv(v)) for k, v in UI.items()}
    pt = [[conv(P[p['id']][0]), conv(P[p['id']][1]), [conv(x) for x in P[p['id']][2]]] for p in prods]
    js = ('/* Сгенерировано i18n/build_i18n.py — правьте исходники в репозитории, а не этот файл */\n'
          'KC_LANGPACK(%s,%s,%s);\n' % (json.dumps(code), json.dumps(ui, ensure_ascii=False, indent=0),
                                       json.dumps(pt, ensure_ascii=False, separators=(',', ':'))))
    js = js.replace('],[', '],\n[')
    open(os.path.join(site, 'lang-%s.js' % code), 'w', encoding='utf-8').write(js)
    print('lang-%s.js: %d строк интерфейса, %d товаров' % (code, len(ui), len(pt)))


if __name__ == '__main__':
  main(sys.argv[1])
  import shutil
  shutil.copy(os.path.join(HERE, 'i18n.js'), os.path.join(sys.argv[1], 'i18n.js'))
  print('i18n.js скопирован')
