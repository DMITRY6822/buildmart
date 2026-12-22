# BuildMart

Магазин стройматериалов на Node.js 24, TypeScript, NestJS, TypeORM, PostgreSQL 16 и Redis 7. Витрина и API работают на одном порту. [Шпаргалка для защиты](docs/defense.md) содержит карту кода и сценарий демонстрации по ТЗ.

## Скачать и запустить

- **[Скачать исходники из main](https://github.com/DMITRY6822/buildmart/archive/refs/heads/main.zip)**. В архиве есть [Dockerfile](Dockerfile), [compose.yaml](compose.yaml), витрина, сервер и инструкции. При первой сборке нужен интернет.
- **[Скачать Docker-архив 2.0.0 для Windows x64](https://github.com/DMITRY6822/buildmart/releases/download/docker-v2.0.0/BuildMart-Docker-linux-amd64.zip)**. Включает образы приложения, PostgreSQL и Redis. Для запуска без интернета Docker Desktop должен быть установлен заранее. Актуальные инструкции и памятка находятся в ветке `main`.

Распакуйте выбранный архив целиком в отдельную папку. Запустите Docker Desktop в режиме Linux, дождитесь готовности и откройте `Start.cmd`. После появления адресов откройте [витрину](http://127.0.0.1:8130/catalog.html) и [Swagger](http://127.0.0.1:8130/docs). Для остановки откройте `Stop.cmd`. Подробности в [START-HERE.txt](START-HERE.txt).

[Памятку на A4](docs/quick-defense.html) откройте в браузере из распакованной папки. Для просмотра коммитов и работы с Git можно получить свежую копию командой `git clone --branch main --single-branch https://github.com/DMITRY6822/buildmart.git`.

## Локальный запуск из терминала

Нужны Docker с Compose и Node.js 24 LTS. В корне проекта из исходников выполните

```sh
npm run setup
docker compose up --build
```

Первая команда создаёт корневой `.env` со случайными паролями, если файла ещё нет. Можно также вручную заполнить копию [.env.example](.env.example). Для фонового запуска используйте `docker compose up --build -d --wait`.

- [Магазин](http://127.0.0.1:8130/catalog.html)
- [Swagger UI](http://127.0.0.1:8130/docs) и [OpenAPI JSON](http://127.0.0.1:8130/docs-json)
- [Проверка каталога](http://127.0.0.1:8130/api/products?page=1&limit=2&sort_by=price&order=asc)
- [Сценарий проверки API в Swagger](docs/defense.md). После входа через `POST /api/auth/login` вставьте значение `access_token` в **Authorize** без префикса `Bearer`. Проверьте пользователя через `GET /api/auth/me` и его корзину через `GET /api/cart`.

При первом запуске применяются миграции, создаются шесть товаров, промокод SAVE10 и администратор. Логин и пароль администратора берутся из корневого `.env` при создании пользователя. Повторный запуск сохраняет данные, включая старый пароль. Каждый новый компьютер получает отдельную локальную базу. Облачные ключи и пароли владельца проекта для запуска не нужны.

Войдите на витрину через Sign in → Create an account. Добавьте товар, примените SAVE10 и оформите учебный заказ. В My account → My orders доступна история. Управление товарами выполняется через Swagger с токеном администратора. Реальных платежей и доставки нет.

Остановить проект можно командой `docker compose down`. Данные PostgreSQL сохраняются в томе pgdata проекта buildmart-v2. Контейнеры базы и Redis доступны внутри сети Compose.

## Конфигурация

| Переменная | Назначение |
|---|---|
| POSTGRES_PASSWORD | Пароль локального PostgreSQL. Должен совпадать с паролем в DATABASE_URL |
| DATABASE_URL | Строка PostgreSQL. В Docker хост postgres, на Render используется Neon с TLS |
| REDIS_URL | Локально redis://redis:6379, в облаке внутренний адрес кэша |
| CACHE_TTL | Время жизни страницы каталога в секундах, по умолчанию 90 |
| JWT_SECRET | Секрет подписи JWT, минимум 32 символа |
| ADMIN_EMAIL, ADMIN_PASSWORD | Начальная учётная запись администратора. Пароль от 12 символов до 72 байт |
| PORT | Порт приложения в контейнере, локально 3000. Внешний порт 8130 |
| PUBLIC_URL | Базовый URL для локальных фотографий |
| STOREFRONT_ORIGIN | Разрешённые CORS-источники через запятую, без завершающего слеша |
| RENDER_EXTERNAL_URL | Автоматический адрес Render для CORS и статических файлов при отсутствии явных настроек |
| CLOUDINARY_URL | Закрытая строка подключения Cloudinary для импорта фотографий |
| UPLOAD_ON_START | Значение true включает однократную загрузку через Cloudinary при наличии ключа |
| NODE_ENV | В финальном образе задан production |

## Облачное окружение

В Neon загружены шесть демотоваров с 18 фотографиями в Cloudinary. [Пример фотографии](https://res.cloudinary.com/eo92ox7r/image/upload/v1797889288/buildmart/premiumcementbags.jpg). Локальный Docker использует собственные PostgreSQL и изображения. Публичный API и Swagger на Render не развёрнуты. При проверке бесплатного плана Render вернул `need_payment_info`. Следующие шаги предназначены для отдельного облачного окружения.

1. Свяжите проект с Neon через CLI. Конфигурация лежит в [neon.ts](neon.ts). CLI сохраняет в `.env.local` переменные DATABASE_URL, DATABASE_URL_UNPOOLED, NEON_BRANCH, NEON_BRANCH_ID и NEON_FUNCTION_HOST_SUFFIX. Приложению нужна только DATABASE_URL. Для отдельного импорта на машине разработчика нужны `npm --prefix backend ci` и `npm --prefix backend run build`.
2. В локальном файле `.env.cloud` задайте CLOUDINARY_URL. Команда `npm run cloud:seed` применит миграции, загрузит фотографии в папку buildmart и сохранит URL в Neon. Повторный запуск после успешной загрузки пропускает импорт. Для уже работающего API после отдельного импорта перезапустите приложение, чтобы обновить кэш.
3. [Render Blueprint](render.yaml) задаёт сборку из Dockerfile ветки main и бесплатный Render Key Value. Укажите DATABASE_URL из Neon и отдельные ADMIN_EMAIL и ADMIN_PASSWORD для облака. JWT_SECRET генерируется автоматически. Импорт выполняется до деплоя, поэтому для раздачи фотографий серверу достаточно публичных URL. Локальная схема использует Redis, Render Key Value предоставляет совместимый интерфейс.
4. Проверьте адрес сервиса, пути `/docs`, `/api/products` и загрузку картинок с Cloudinary. Автодеплой отключён. Не публикуйте файлы с паролями и вывод docker compose config.

## Проверки

Выполните при запущенном локальном магазине

```sh
npm ci
npm run lint
npm test
npm run test:api
npm run test:mobile
```

Последняя проверка требует установленного Chrome. Интеграционные тесты создают локальные тестовые аккаунты и заказы. Мобильная проверка списывает единицу товара. GitHub Actions выполняет проверки в отдельном окружении. Для новой задачи создайте ветку feature/* от develop и используйте Conventional Commits.

[Исходный макет](https://www.figma.com/design/R5Mf1DmeVrcBBDUFQw02NY/Practice-2026?node-id=2-2&p=f) и [лицензия шрифта Inter](storefront/fonts/LICENSE).
