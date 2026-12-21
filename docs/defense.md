# Как защитить BuildMart · Вариант 2

[Короткая версия для печати на листе А4](quick-defense.html) · [Инструкция по запуску](../README.md)

## Перед сдачей

Запустите Docker Desktop и откройте `Start.cmd` в распакованной папке Windows. Для показа без сети сделайте это заранее на том же компьютере. Подготовьте вкладки каталога и Swagger. Для показа истории используйте [коммиты develop](https://github.com/DMITRY6822/buildmart/commits/develop/) или Git-клон. В ZIP нет каталога .git.

## Что сказать в начале

Я разработал REST API магазина строительных материалов. Витрина на обычном JavaScript отправляет HTTP-запросы в NestJS. TypeORM работает с PostgreSQL. Каталог кэшируется в Redis. Пользователь входит по email и паролю, получает JWT и управляет своей корзиной. Администратор меняет каталог. Покажу поиск по описанию, повторное чтение из кэша, скидку и разграничение прав.

## Карта проекта по ТЗ

| Пункт | Где показать | Что происходит |
|---|---|---|
| Стек | [package.json сервера](../backend/package.json), [main.ts](../backend/src/main.ts) | Node запускает NestJS. AppModule соединяет контроллеры, JWT и TypeORM. Общий префикс маршрутов /api |
| 1. Модели | [entities.ts](../backend/src/entities.ts) и [migration.ts](../backend/src/migration.ts) | Классы соответствуют таблицам. Миграция задаёт ограничения и внешние ключи, создаёт SAVE10 |
| 2. JWT и роли | [auth.ts](../backend/src/auth.ts) | AuthController регистрирует и проверяет пользователей. RoleGuard читает Bearer, проверяет JWT и роль из БД |
| 3. Каталог | [products.ts](../backend/src/products.ts), метод list | CatalogQuery проверяет параметры. QueryBuilder строит запрос с условиями, сортировкой и постраничным выводом |
| 4. Удаление | [products.ts](../backend/src/products.ts), метод remove | Доступ admin, каскадное удаление позиций в БД и смена версии кэша |
| 5. Redis | [cache.ts](../backend/src/cache.ts) | read получает страницу или вызывает запрос к БД. invalidate меняет версию ключей |
| 6. Корзина | [cart.ts](../backend/src/cart.ts) | run находит и блокирует личную корзину, quote рассчитывает цены, apply применяет промокод |
| Docker | [Dockerfile](../Dockerfile), [compose.yaml](../compose.yaml) | Стадии deps, build, runtime. Три сервиса app, postgres, redis. Именованный том pgdata |
| Облако | [database.ts](../backend/src/database.ts), [render.yaml](../render.yaml) | Подключение Neon через DATABASE_URL, импорт картинок через Cloudinary, сборка на Render |
| Витрина | [api.js](../storefront/js/api.js), [account.js](../storefront/js/account.js), [store.js](../storefront/js/store.js) | Запросы к серверу, вход, обновление корзины и счётчика |
| Проверки | [API](../backend/tests/api.test.cjs), [мобильная покупка](../tests/mobile.js), [CI](../.github/workflows/docker.yml) | Автоматическая проверка прав, скидок, кэша, оформления и истории |

## Сценарий показа на 5–7 минут

### 1. Запуск и документация

Если магазин уже запущен через Start.cmd, переходите к проверке контейнеров. Для запуска через терминал с Node.js в корне выполните `npm run setup`, затем `docker compose up -d --build --wait`. Команда `docker compose ps` должна показать три работающих сервиса. В [Swagger](http://127.0.0.1:8130/docs) раскройте метод, нажмите Try it out, затем Execute. Все примеры ниже используют локальный адрес магазина.

### 2. Поиск и Redis

Откройте [поиск WEATHER](http://127.0.0.1:8130/api/products?search=WEATHER&min_price=40&max_price=60&min_rating=3&page=1&limit=2&sort_by=price&order=asc). В исходном каталоге вернётся Exterior Paint Set. Слово weather есть в описании, в названии его нет. Поиск работает без учёта регистра через ILIKE.

- page начинается с 1, limit по умолчанию 12. При page=2 и limit=2 пропускаются две записи.
- min_price, max_price и min_rating включают границы. sort_by принимает price или title, order принимает asc или desc. При равных значениях порядок уточняет id.
- items содержит товары текущей страницы. В meta лежат total_items, total_pages, current_page и limit. Число страниц равно округлённому вверх отношению числа товаров к limit.

В PowerShell дважды выполните одну и ту же команду. Если результат уже был в кэше, выберите другое значение limit.

```powershell
curl.exe -i "http://127.0.0.1:8130/api/products?limit=3&sort_by=price&order=desc"
```

При первом чтении заголовок X-Cache равен MISS, при повторном в течение 90 секунд будет HIT. Порядок параметров не влияет на ключ. После создания, изменения, удаления товара или покупки меняется версия ключей. Старые страницы перестают использоваться сразу и исчезают по TTL.

### 3. Регистрация и вход

В Swagger вызовите POST /api/auth/register с уникальным email. Используйте вымышленные данные.

```json
{"email":"buyer22@example.com","password":"Demo-pass-284!"}
```

Затем отправьте такое же тело в POST /api/auth/login. Скопируйте значение access_token в Authorize без слова Bearer. Swagger сам добавит заголовок. GET /api/auth/me покажет роль customer. Пароль хранится как хеш bcrypt, в ответах его нет. JWT действует два часа.

### 4. Корзина и скидка

Найдите краску через GET /api/products?search=paint. Подставьте **id из API** вместо 1 в первом запросе. Число в старой ссылке витрины обозначает артикул и может отличаться.

| Действие | Запрос | Тело |
|---|---|---|
| Добавить | POST /api/cart/items | `{"product_id":1,"quantity":1}` |
| Посмотреть | GET /api/cart | Без тела |
| Изменить | PATCH /api/cart/items/{id} | `{"quantity":2}` |
| Применить | POST /api/cart/apply-promo | `{"code":"SAVE10"}` |
| Удалить | DELETE /api/cart/items/{id} | Без тела |

Для PATCH и DELETE возьмите **items[0].id из корзины**. Это ID строки cart_items. Поле product_id указывает на товар. Две банки по 45,99 дают 91,98. Скидка округляется до 9,20. К оплате 82,78. Сервер получает цену из БД и считает в центах. Налога 8% в этой версии нет.

Откройте витрину, войдите под тем же аккаунтом до удаления позиции и покажите сохранённую корзину. У другого покупателя она будет своя. Для демонстрации оформления нажмите Proceed to Checkout, введите адрес и откройте My orders.

### 5. Администратор и удаление

1. С токеном покупателя попробуйте POST /api/products с примером из Swagger. Ожидается 403. Без токена будет 401.
2. Выполните POST /api/auth/login с ADMIN_EMAIL и ADMIN_PASSWORD из локального .env. Не показывайте пароли и токены на записи экрана. Замените токен в Authorize.
3. Создайте тестовый товар. В качестве images скопируйте три разных URL из существующего товара. Запомните возвращённый id.
4. Вызовите PATCH /api/products/{id} с `{"price":19.99}`. Прочитайте каталог дважды.
5. Удалите **только созданный для показа товар** через DELETE /api/products/{id}. Успех даёт 204 без тела. Повторный запрос каталога покажет MISS. GET удалённого товара вернёт 404.

### 6. Облачная часть и ограничения

На компьютере владельца откройте SQL Editor в Neon. Выполните запрос ниже по таблице products. Для шести исходных товаров должно быть по три ссылки Cloudinary. Откройте [пример изображения](https://res.cloudinary.com/eo92ox7r/image/upload/v1797889288/buildmart/premiumcementbags.jpg) в браузере. Не передавайте доступ к аккаунтам.

```sql
SELECT sku, title, cardinality(images) AS photos, images[1] AS example_url
FROM products ORDER BY sku;
```

На показе разделите результаты. В Neon есть облачная база с каталогом, фотографии размещены в Cloudinary. Локальный запуск работает со своей БД и файлами. Сборка для Render подготовлена, но сервис потребовал платёжные данные даже для бесплатного плана. Публичного адреса API и Swagger нет. Этот пункт ТЗ остаётся открытым. Покажите Dockerfile и render.yaml и согласуйте с преподавателем возможность локальной демонстрации.

## Что могут спросить

**Почему корзина не пропадает после перезагрузки?** В таблице carts есть уникальный user_id. В cart_items хранится пара cart_id и product_id с количеством. Сервер определяет пользователя по токену. Вкладка хранит токен в sessionStorage, после повторного входа корзина загружается из PostgreSQL.

**Что произойдёт при удалении товара?** Внешний ключ ON DELETE CASCADE удалит позиции корзин с этим товаром. Ранее оформленные заказы сохранят снимок названия, количества и цены в orders.receipt.

**Как защищены остатки?** Оформление заказа проходит внутри транзакции. Сервер блокирует товары, проверяет количество и сумму, списывает остаток и очищает корзину. Повтор с тем же Idempotency-Key возвращает уже созданный заказ.

**Чем отличается 400 от 409?** 400 означает ошибку входных данных, например неверный промокод. 409 возникает при конфликте с текущим состоянием, например нехватке товара. Чужая позиция для покупателя возвращает 404.

**Как проверить базу?** Запустите команды из корня проекта. Они показывают только учебные данные.

```powershell
docker compose exec postgres psql -U buildmart -c "SELECT id,title,price,stock_quantity,cardinality(images) FROM products;"
docker compose exec postgres psql -U buildmart -c "SELECT code,discount_percentage,is_active FROM promo_codes;"
docker compose exec redis redis-cli --scan --pattern "buildmart:catalog:*"
git log --oneline --graph --decorate -10
```

**Как отличить локальную демонстрацию от облачной?** Локально база и Redis запущены через Compose. Подключение к Neon проверяется в его консоли. Подтверждением публикации служат работающие публичные ссылки Render и Swagger, а размещения фотографий в Cloudinary — адреса res.cloudinary.com в массиве images. Сам файл render.yaml описывает конфигурацию и не подтверждает деплой.
