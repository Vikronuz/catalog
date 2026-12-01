# Koch-Chemie Каталог — мобильное приложение

Приложение для Android (и в дальнейшем iOS) на Capacitor. Внутри открывается каталог
https://vikronuz.github.io/catalog/ — тот же, что в Telegram-боте. Цены, товары и фото
обновляются на сайте и сразу появляются в приложении без новой публикации в магазине.

- `capacitor.config.json` — идентификатор приложения `uz.vikron.kochcatalog`, название, адрес каталога.
- `resources/` — иконка и заставка (из них генерируются все размеры).
- `www/offline.html` — экран «нет интернета».
- Сборка: GitHub Actions → workflow «Android app». Готовый APK появляется в разделе Releases.
- Для Google Play нужен подписанный AAB: добавить в Secrets ключ подписи (KEYSTORE_*), см. инструкцию.
