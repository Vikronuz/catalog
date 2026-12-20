#!/usr/bin/env python3
"""Koch-Chemie Каталог (@vikron_koch_bot): ответы на /start, /catalog, /contact.

Работает через long polling, без сторонних библиотек (нужен только Python 3.8+).
Токен берётся из переменной окружения BOT_TOKEN или из файла .env рядом со скриптом.

    python3 bot.py           запустить бота
    python3 bot.py --check   проверить токен и webhook, ничего не меняя
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))

CATALOG_URL = "https://vikronuz.github.io/catalog/"
PHONE = "+998 78 555 88 00"
CATALOG_BUTTON = "📖 Каталог / Katalog"

START_TEXT = (
    "👋 Здравствуйте! Это каталог Koch-Chemie от Vikron Group — официального "
    "партнёра Koch-Chemie в Узбекистане.\n"
    "Нажмите «" + CATALOG_BUTTON + "», чтобы открыть продукцию, видео и калькулятор разведения. "
    "При первом входе каталог попросит короткую регистрацию: имя и телефон в одно касание.\n"
    "\n"
    "👋 Assalomu alaykum! Bu Vikron Group — Koch-Chemie kompaniyasining "
    "O‘zbekistondagi rasmiy hamkori katalogi.\n"
    "Mahsulotlar, videolar va suyultirish kalkulyatorini ko‘rish uchun "
    "«" + CATALOG_BUTTON + "» tugmasini bosing. "
    "Birinchi kirishda katalog qisqa ro‘yxatdan o‘tishni taklif qiladi: ism va telefon bir bosishda.\n"
    "\n"
    "📞 Заказ и вопросы / Buyurtma va savollar: " + PHONE
)

CATALOG_TEXT = "Откройте каталог Koch-Chemie 👇\nKoch-Chemie katalogini oching 👇"

CONTACT_TEXT = (
    "📞 Заказ и вопросы: " + PHONE + "\n"
    "📞 Buyurtma va savollar: " + PHONE
)

# Меню команд (setMyCommands): по умолчанию на русском, для узбекского интерфейса Telegram — на узбекском.
COMMANDS = {
    None: [
        ("start", "Начать / Boshlash"),
        ("catalog", "Открыть каталог"),
        ("contact", "Связаться с нами"),
    ],
    "uz": [
        ("start", "Boshlash"),
        ("catalog", "Katalogni ochish"),
        ("contact", "Biz bilan bog‘lanish"),
    ],
}


def load_env(path):
    """Читает KEY=VALUE из .env, не перезаписывая уже заданные переменные окружения."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("'\""))


class TelegramError(Exception):
    def __init__(self, code, description):
        super().__init__("Telegram API %s: %s" % (code, description))
        self.code = code


class Api:
    def __init__(self, token, timeout=70):
        self._base = "https://api.telegram.org/bot%s/" % token
        self._timeout = timeout

    def __call__(self, method, **params):
        data = json.dumps(params).encode("utf-8")
        req = urllib.request.Request(
            self._base + method, data=data, headers={"Content-Type": "application/json"}
        )
        try:
            with urllib.request.urlopen(req, timeout=self._timeout) as resp:
                body = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            try:
                body = json.loads(e.read().decode("utf-8"))
            except ValueError:
                raise TelegramError(e.code, e.reason) from None
        if not body.get("ok"):
            raise TelegramError(body.get("error_code"), body.get("description"))
        return body.get("result")


def catalog_markup(private):
    # Кнопка web_app работает только в личном чате с ботом; в группе даём ссылку на бота.
    if private:
        button = {"text": CATALOG_BUTTON, "web_app": {"url": CATALOG_URL}}
    else:
        button = {"text": CATALOG_BUTTON, "url": "https://t.me/" + BOT_USERNAME.get("name", "")}
    return {"inline_keyboard": [[button]]}


BOT_USERNAME = {}


def parse_command(text):
    """'/start@vikron_koch_bot payload' -> ('start', 'vikron_koch_bot'). Не команда -> (None, None)."""
    if not text or not text.startswith("/"):
        return None, None
    word = text.split()[0][1:]
    name, _, mention = word.partition("@")
    return name.lower(), (mention.lower() or None)


def reply_for(message):
    """Возвращает параметры sendMessage для входящего сообщения или None, если отвечать не нужно."""
    chat = message.get("chat") or {}
    private = chat.get("type") == "private"
    if not message.get("text"):
        return None  # фото, данные из мини-приложения и служебные сообщения не трогаем
    command, mention = parse_command(message.get("text"))
    if command is None:
        if not private:
            return None  # в группах молчим на обычные сообщения
        command = "start"  # в личке на любой текст показываем приветствие с кнопкой
    elif not private and mention != BOT_USERNAME.get("name", "").lower():
        return None  # в группе отвечаем только на команды, адресованные этому боту

    if command == "start":
        text, markup = START_TEXT, catalog_markup(private)
    elif command == "catalog":
        text, markup = CATALOG_TEXT, catalog_markup(private)
    elif command == "contact":
        text, markup = CONTACT_TEXT, None
    else:
        text, markup = START_TEXT, catalog_markup(private)

    params = {"chat_id": chat["id"], "text": text}
    if markup:
        params["reply_markup"] = markup
    return params


def setup(api):
    """Меню команд. Безопасно вызывать при каждом запуске."""
    for lang, commands in COMMANDS.items():
        params = {"commands": [{"command": c, "description": d} for c, d in commands]}
        if lang:
            params["language_code"] = lang
        api("setMyCommands", **params)


def check(api):
    me = api("getMe")
    print("Токен верный: @%s (id %s)" % (me["username"], me["id"]))
    info = api("getWebhookInfo")
    if info.get("url"):
        host = urllib.parse.urlsplit(info["url"]).netloc
        print("Webhook установлен на %s — long polling не получит сообщений, пока он не снят." % host)
        if info.get("last_error_message"):
            print("Последняя ошибка webhook: %s" % info["last_error_message"])
    else:
        print("Webhook не установлен.")
    print("Необработанных сообщений в очереди: %s" % info.get("pending_update_count", 0))
    commands = api("getMyCommands")
    print("Меню команд: %s" % (", ".join("/" + c["command"] for c in commands) or "не задано"))


def run(api):
    me = api("getMe")
    BOT_USERNAME["name"] = me["username"]
    info = api("getWebhookInfo")
    if info.get("url"):
        # При установленном webhook getUpdates возвращает ошибку 409, поэтому снимаем его.
        print("Снимаю webhook (%s), чтобы бот получал сообщения сам." % urllib.parse.urlsplit(info["url"]).netloc)
        api("deleteWebhook", drop_pending_updates=False)
    setup(api)
    print("@%s запущен, жду сообщения." % me["username"], flush=True)

    offset = None
    delay = 1
    while True:
        try:
            params = {"timeout": 50, "allowed_updates": ["message"]}
            if offset is not None:
                params["offset"] = offset
            updates = api("getUpdates", **params)
            delay = 1
        except (TelegramError, OSError) as e:
            print("Ошибка getUpdates: %s; повтор через %s с" % (e, delay), file=sys.stderr, flush=True)
            time.sleep(delay)
            delay = min(delay * 2, 60)
            continue
        for update in updates:
            offset = update["update_id"] + 1
            message = update.get("message")
            if not message:
                continue
            params = reply_for(message)
            if not params:
                continue
            try:
                api("sendMessage", **params)
            except (TelegramError, OSError) as e:
                print("Не удалось ответить в чат %s: %s" % (params["chat_id"], e), file=sys.stderr, flush=True)


def main(argv):
    load_env(os.path.join(HERE, ".env"))
    token = os.environ.get("BOT_TOKEN", "").strip()
    if not token:
        print("Нет BOT_TOKEN: скопируйте .env.example в .env и вставьте токен от @BotFather.", file=sys.stderr)
        return 2
    api = Api(token)
    try:
        if "--check" in argv:
            check(api)
        else:
            run(api)
    except TelegramError as e:
        if e.code == 401:
            print("Токен неверный (401 Unauthorized). Проверьте BOT_TOKEN в .env.", file=sys.stderr)
        else:
            print(e, file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
