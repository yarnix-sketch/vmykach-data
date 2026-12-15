# vmykach-data

Дані графіків відключень для додатку «Вмикач». Оновлюються автоматично кожні ~10 хвилин
(`.github/workflows/sync.yml`): скрипт у `sync/` звіряє джерела, оновлює файли в `data/`
і, якщо графік черги змінився, надсилає push через Firebase Cloud Messaging.

- `data/catalog.json` — регіони, черги та хеші графіків.
- `data/schedules/<регіон>/<черга>.json` — графік однієї черги.

Джерело даних: [Світлобот](https://svitlobot.in.ua), набір
[Svitlobot-official/timetables](https://github.com/Svitlobot-official/timetables), ліцензія CC BY 4.0.
Дані перетворено у формат додатку.

Секрет `FIREBASE_SERVICE_ACCOUNT` (JSON сервісного акаунта Firebase) потрібен лише для push;
без нього синхронізація працює, але сповіщення не надсилаються.

`sync/` генерується з основного репозиторію скриптом `tools/export_data_repo.sh`, руками не редагувати.
