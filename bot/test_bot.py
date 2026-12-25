import unittest

import bot


class FakeApi:
    def __init__(self):
        self.calls = []

    def __call__(self, method, **params):
        self.calls.append((method, params))
        return True


def msg(text, chat_type="private", chat_id=42):
    return {"chat": {"id": chat_id, "type": chat_type}, "text": text}


class ReplyTests(unittest.TestCase):
    def setUp(self):
        bot.BOT_USERNAME["name"] = "vikron_koch_bot"

    def test_start_has_greeting_phone_and_web_app_button(self):
        r = bot.reply_for(msg("/start"))
        self.assertEqual(r["chat_id"], 42)
        self.assertIn("Здравствуйте", r["text"])
        self.assertIn("Assalomu alaykum", r["text"])
        self.assertIn("+998 78 555 88 00", r["text"])
        button = r["reply_markup"]["inline_keyboard"][0][0]
        self.assertEqual(button["text"], "📖 Каталог / Katalog")
        self.assertEqual(button["web_app"]["url"], bot.CATALOG_URL)

    def test_start_answers_every_time(self):
        self.assertEqual(bot.reply_for(msg("/start")), bot.reply_for(msg("/start")))

    def test_start_with_payload_and_mention(self):
        self.assertIsNotNone(bot.reply_for(msg("/start promo")))
        self.assertIsNotNone(bot.reply_for(msg("/start@vikron_koch_bot")))
        self.assertIsNotNone(bot.reply_for(msg("/START")))

    def test_catalog_and_contact(self):
        self.assertIn("web_app", bot.reply_for(msg("/catalog"))["reply_markup"]["inline_keyboard"][0][0])
        c = bot.reply_for(msg("/contact"))
        self.assertIn("+998 78 555 88 00", c["text"])
        self.assertNotIn("reply_markup", c)

    def test_plain_text_in_private_gets_greeting(self):
        self.assertEqual(bot.reply_for(msg("привет"))["text"], bot.START_TEXT)

    def test_non_text_ignored(self):
        self.assertIsNone(bot.reply_for({"chat": {"id": 1, "type": "private"}, "web_app_data": {"data": "x"}}))

    def test_group_only_addressed_commands(self):
        self.assertIsNone(bot.reply_for(msg("заказ принят", "group")))
        self.assertIsNone(bot.reply_for(msg("/start", "supergroup")))
        self.assertIsNone(bot.reply_for(msg("/start@other_bot", "group")))
        r = bot.reply_for(msg("/catalog@vikron_koch_bot", "group"))
        button = r["reply_markup"]["inline_keyboard"][0][0]
        self.assertNotIn("web_app", button)
        self.assertEqual(button["url"], "https://t.me/vikron_koch_bot")

    def test_setup_sets_commands(self):
        api = FakeApi()
        bot.setup(api)
        default = [p for m, p in api.calls if m == "setMyCommands" and "language_code" not in p][0]
        self.assertEqual([c["command"] for c in default["commands"]], ["start", "catalog", "contact"])
        self.assertTrue(any(p.get("language_code") == "uz" for m, p in api.calls))


class EnvTests(unittest.TestCase):
    def test_load_env(self):
        import os, tempfile
        with tempfile.NamedTemporaryFile("w", suffix=".env", delete=False) as f:
            f.write("# comment\nKC_TEST_TOKEN='abc:123'\n")
        os.environ.pop("KC_TEST_TOKEN", None)
        bot.load_env(f.name)
        self.assertEqual(os.environ["KC_TEST_TOKEN"], "abc:123")
        os.unlink(f.name)


if __name__ == "__main__":
    unittest.main()
