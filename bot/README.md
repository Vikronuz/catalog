# Бот @vikron_koch_bot: ответы на команды

Почему бот молчал на /start: программы бота нигде не было запущено. Каталог — это сайт на GitHub Pages,
а Google Apps Script только *отправляет* уведомления о клиентах и заказах. Входящие сообщения
(/start и любые другие) никто не читал, поэтому ответа не было.

`bot.py` — небольшая программа без сторонних библиотек (нужен только Python 3.8+). Она:

- на **/start** (каждый раз, сколько бы раз ни нажали) отвечает приветствием на русском и узбекском,
  кнопкой **«📖 Каталог / Katalog»** (открывает мини-приложение) и телефоном +998 78 555 88 00;
- на **/catalog** присылает кнопку каталога, на **/contact** — телефон;
- на любой другой текст в личном чате показывает то же приветствие;
- при запуске задаёт меню команд (`setMyCommands`): /start, /catalog, /contact — на русском и на узбекском;
- в группах (например, «Заявки Koch-Chemie») молчит, отвечает только на команды вида `/catalog@vikron_koch_bot`.

## Запуск

Боту нужен компьютер или сервер, который работает постоянно (любой VPS с Linux подойдёт).

```bash
sudo mkdir -p /opt/koch-bot && sudo cp bot.py .env.example koch-bot.service /opt/koch-bot/
cd /opt/koch-bot
sudo cp .env.example .env && sudo nano .env      # вставить BOT_TOKEN от @BotFather
sudo chmod 600 .env
python3 bot.py --check                            # проверка: токен, webhook, меню команд
sudo cp koch-bot.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now koch-bot
journalctl -u koch-bot -f                         # журнал: «@vikron_koch_bot запущен, жду сообщения.»
```

Перезапуск после обновления: `sudo systemctl restart koch-bot`.

Токен хранится только в `.env` на сервере. Файл `.env` исключён из git.

## Проверка

1. Открыть @vikron_koch_bot, отправить /start — пришло приветствие с кнопкой и телефоном.
2. Отправить /start ещё 2–3 раза — каждый раз приходит ответ.
3. Нажать «📖 Каталог / Katalog» — открывается каталог.
4. Нажать кнопку меню «/» рядом с полем ввода — видны /start, /catalog, /contact.

Тесты: `python3 -m unittest test_bot`.
