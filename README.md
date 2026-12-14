# MiMi brows — сайт студии бровей

Статический многостраничный сайт без сборки: HTML + CSS + ванильный JS.
Услуги и цены на странице `pages/uslugi.html` синхронизируются с публичной
онлайн-записью YClients, работы — из папки с фото (лента Instagram на паузе,
но подготовлена: когда вернёмся, фото начнут приходить из кэша `data/feed/`,
который доступен посетителям без VPN). Запись идёт через виджет YClients.

```
index.html              главная: один экран без скролла
pages/uslugi.html       услуги и цены (синхронизация из YClients)
pages/raboty.html       работы (data/gallery.json + кэш ленты)
pages/o-studii.html     о студии, мастера, вопросы
pages/kontakty.html     контакты, адрес и часы работы
pages/zapis.html        редирект в онлайн-запись YClients
pages/privacy.html      политика конфиденциальности
pages/usloviya.html     условия использования сайта
pages/oferta.html       «не является публичной офертой»
css/style.css           стили
js/config.js            все настройки (контакты, галерея, лента, Метрика)
js/main.js              меню, подстановка данных, форма мессенджера
js/consent.js           баннер cookies и Метрика (виджет YClients грузится всегда)
js/unused_prices.js     (unused) ?????? ?????? Google Sheets, ?? ????????? ?? ?????????
js/feed.js              сетка работ: ручная галерея + кэш Instagram
assets/img/logo.png     прозрачный PNG-логотип для тёмной шапки
assets/img/hero-bg.jpg  фон главного экрана (размывается на странице)
assets/img/gallery/     фото работ
data/gallery.json       список этих фото и подписи к ним
data/yclients-services.json  снимок услуг YClients
data/feed/              feed.json + media/ (заполняется скриптом, пока пусто)
data/unused_prices-example.csv (unused) ?????? ??????? ?????-?????
scripts/sync_yclients.py     парсит YClients и обновляет uslugi.html
scripts/                остальные python-скрипты синхронизации
sitemap.xml, robots.txt техническое SEO
```

Главная занимает ровно один экран: прозрачная шапка с PNG-логотипом слева
и меню справа, размытый фон, по центру — минималистичная подпись и кнопки
«Работы» и «Позвонить», внизу — компактный футер со ссылками, соцсетями,
документами (конфиденциальность, условия, оферта) и блоком SEO-ключевых слов.
Тексты блоков и H1 по страницам задаются в `js/config.js` (`seo.*` и `h1.*`).
Иконки — `ion-icon` из набора Ionicons, без картинок-иконок. Прокрутка на главной отключена; на
остальных страницах сайт обычный, со скроллом. На мобильных меню раскрывается
крупной iOS-панелью. Онлайн-запись открывается в YClients (кнопки на страницах
услуг и контактов), а `pages/zapis.html` — короткий редирект на неё.

Виджет онлайн-записи YClients подключён на основных страницах сайта и работает независимо
от баннера cookies: он нужен, чтобы клиент мог записаться. Яндекс Метрика
подключается только после согласия (`js/consent.js`), отказ сохраняется в
`localStorage` и отключает статистику, не влияя на запись.

## 1. Услуги и цены из YClients

Источник правды — публичная онлайн-запись студии:
`https://n232011.yclients.ru/company/228821/personal/menu?o=m-1`.
Workflow `.github/workflows/sync-yclients.yml` раз в сутки запускает
`scripts/sync_yclients.py`, который собирает названия, описания и цены и
переписывает блок между `<!-- YCLIENTS_SERVICES_START -->` и
`<!-- YCLIENTS_SERVICES_END -->` в `pages/uslugi.html` плюс снимок
`data/yclients-services.json`. Всё, что вне маркеров, скрипт не трогает:
лид, CTA и `page-seo` можно править руками.

### Старый механизм Google Таблицы

`js/unused_prices.js`, `scripts/unused_sync_prices.py`, `config/unused_prices.json`,
`data/unused_prices-*.{csv,json}` ? workflow `.github/workflows/sync-prices.yml.unused`
???????? ??? unused (?????? ???? Google Sheets, ?? ????? ?? ????????????).
???? ??????????? ??????? ???????, ??????? ??????? ????? ?????? ? ????? ??????????
??????/???????? `data-price-for`.

## 2. Фото работ: статичная галерея (задача Instagram на паузе)

Работы показывает страница `pages/raboty.html`. Сейчас источник — обычная папка с файлами:

1. Кладёте фото в `assets/img/gallery/` (лучше квадратные или 4:3, до ~400 КБ —
   тяжёлые файлы с телефона стоит сжать перед загрузкой).
2. Добавляете строку в `data/gallery.json`:

```json
{ "file": "laminirovanie-05.jpg", "caption": "Ламинирование, холодный блик" }
```

`caption` необязателен — если его убрать, подпись просто не покажется. Порядок
в списке = порядок на странице. Файл из списка, которого нет в папке, молча
пропускается, так что битая ссылка карточку не сломает.

Синхронизация Instagram (`scripts/sync_instagram.py`, `.env`, cron) **не
запускается и не нужна для работы сайта** — раздел 3 остаётся справочным. Когда
задачу вернём, достаточно выполнить раздел 3: публикации из `data/feed/feed.json`
добавятся после ручных фото, код ничего менять не потребуется.

## 3. Лента Instagram без VPN (на паузе)

Браузер не должен обращаться к instagram.com — этот домен и его CDN в России
недоступны. Поэтому скрипт на вашей стороне (или в CI) забирает публикации через
Graph API, **скачивает файлы в `data/feed/media/`** и пишет `data/feed/feed.json`.
Сайт отдаёт посетителям только свои файлы.

Что нужно:

1. Instagram-аккаунт студии перевести в **Бизнес** (или Креатор) и привязать к
   странице Facebook.
2. Создать приложение Meta (тип Business) и получить разрешеня:
   `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`, `pages_show_list`.
3. В **Graph API Explorer** выбрать своё приложение → аккаунт → получить
   `instagram_account_id` (он же IG_USER_ID) и токен. Для долговременного токена:
   `GET /v21.0/access_token?grant_type=ig_exchange_token&client_secret=...&access_token=короткий`.
4. `.env` рядом с проектом (в git не попадает): `IG_USER_ID`, `IG_ACCESS_TOKEN`,
   `IG_USERNAME`, при необходимости `IG_TOKEN_SOURCE=graph`.

Синхронизация:

```bash
python scripts/sync_instagram.py --items 12 --dry-run   # посмотреть, что вернёт API
python scripts/sync_instagram.py                        # скачать и обновить data/feed/
```

Скрипт повторяемые: файлы с уже загруженными URL не качаются заново, устаревшие
сверх `FEED_KEEP` удаляются, `feed.json` всегда содержит актуальный список.
Если видео не отдаётся, в ленту кладётся его обложка.

Автообновление по расписанию — `.github/workflows/sync-feed.yml` (раз в 6 часов).
Раунд-трип: workflow запускается там, где Instagram доступен, и коммитит результат
в ветку сайта. Для PHP-хостинга эквивалент — cron раз в сутки:

```
0 */6 * * * /usr/bin/python3 /home/user/mimibrows/scripts/sync_instagram.py >> /home/user/logs/feed.log 2>&1
```

## 4. Локальный просмотр

```bash
cd mimibrows
python -m http.server 8080
# http://localhost:8080
```

Открывать двойным кликом (`file://`) не стоит: fetch блокируется политикой
протокола, и вместо цен и работ вы увидите заглушки.

## 5. Публикация

Хостинг должен быть доступен из России. Подходит обычный статический хостинг
(reg.ru, Beget, Hostland), GitHub Pages, Cloudflare Pages; при собственном домене —
NS-серверы, резолвящиеся без замеданий. Нужен только HTTPS и возможность
положить файлы. Пока Instagram на паузе, хостингу не нужен ни Python, ни cron,
ни Functions — просто отдача статики.

- **GitHub Pages** (бесплатно, домен вида `https://<логин>.github.io/<репозиторий>/`):

  ```bash
  cd mimibrows
  git init -b main
  git add -A && git commit -m "MiMi brows: статичный сайт"
  gh repo create mimi --public --source=. --push     # или создать репозиторий на сайте и git push
  gh api repos/<логин>/mimi/pages -X POST -f "source[branch]=main" -f "source[path]=/"
  ```

  Через минуту-две сайт отдаётся по адресу репозитория. Пути в `js/config.js`
  берутся от адреса самого скрипта, поэтому сайт одинаково работает и в корне
  домена, и в подпапке (`/mimi/`); относительные ссылки в HTML от этого не зависят.
- **Shared-хостинг** (reg.ru, Beget, Hostland): залить содержимое папки в `public_html`.
- `.github/workflows/sync-yclients.yml` раз в сутки обновляет услуги и цены
  в `pages/uslugi.html` из YClients.
- `.github/workflows/unused_sync-prices.yml (unused)` — резервный снимок Google Таблицы
  (`data/unused_prices-fallback.json (unused)`), на страницах сейчас не используется.
- `.github/workflows/sync-feed.yml` (лента Instagram) сейчас с выключенным расписанием —
  он для раздела 3, включается, когда задача вернётся в работу.
- `sitemap.xml` и `robots.txt` лежат в корне. На GitHub Pages robots.txt проекта
  не действует на весь домен: для своего домена файл заработает сразу, а сейчас
  sitemap лучше добавить вручную в Яндекс.Вебмастер и Google Search Console.

## 6. Что заменить перед запуском

- `assets/img/logo.png` — прозрачный PNG-логотип (сейчас типографская заглушка
  «MiMi brows»); положите свой файл с тем же именем, шапка подстроится по высоте.
- `assets/img/hero-bg.jpg` — фон главного экрана; подойдёт горизонтальное фото
  студии или крупный план брови. Страница сама размоет его и затемнит под текст.
- `assets/img/gallery/` + `data/gallery.json` — шесть примеров-заглушек заменить
  настоящими фото студии.
- `js/config.js` — телефон, адрес, мессенджеры, @аккаунт, часы работы, `metrikaId`.
- `pages/o-studii.html` — тексты мастеров и блок FAQ.
- `pages/kontakty.html` — маршрут, вход и парковка.
- `pages/uslugi.html` — блок между `YCLIENTS_SERVICES_*` обновляется автоматически;
  правьте только лид, CTA и `page-seo` вне маркеров.
- `pages/privacy.html`, `pages/usloviya.html`, `pages/oferta.html` — реквизиты и
  сроки под вашу студию.
- `css/style.css` — переменные `--accent` / `--ink` под фирменный цвет.

Шрифты — системные, без обращений к Google Fonts: внешний CDN может быть
недоступен, а шрифты всё равно не критичны для скорости.

## 7. Безопасность
- Секретов в репозитории нет: `.env` в `.gitignore`, токен читается только из
  окружения скриптом синхронизации.
- Токен с правами на чтение ленты отдавать только скрипту; при утечке —
  отозвать на `facebook.com/settings?tab=applications`.
- Ссылка на опубликованную таблицу публична: держите в ней только прайс, без
  персональных данных клиентов.
