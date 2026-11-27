# Light Gallery

Простая лайтбокс-галерея на чистом JavaScript (без зависимостей и сборщиков). Изображения открываются в модальном окне, листаются, внизу выводится мини-галерея.

## Возможности

- Просмотр изображения в модальном окне с плавной анимацией
- Листание: стрелки по бокам, клавиши `←` `→`, свайп и перетаскивание мышью (изображение следует за пальцем/курсором, при малом сдвиге возвращается на место), клик по превью
- Мини-галерея (превью) внизу с активным кадром и автопрокруткой
- Группировка изображений: по контейнеру `data-gallery-container` или по значению атрибута `data-gallery`
- Подписи через `data-caption`
- Счётчик «3 / 7», предзагрузка соседних изображений
- Закрытие: `Esc`, крестик, клик по фону
- Блокировка прокрутки страницы при открытом окне

## Быстрое подключение

Скачайте архив [light-gallery.zip](dist/light-gallery.zip) — внутри `light-gallery.min.css` и `light-gallery.min.js` — и положите файлы рядом со своей страницей.

**1. Стили** (в `<head>`):

```html
<link rel="stylesheet" href="light-gallery.min.css">
```

**2. Разметка:**

```html
<!-- Вариант А: галерея внутри одного контейнера -->
<div data-gallery-container>
  <a href="img/1.jpg" class="lg-item" data-caption="Подпись">
    <img src="img/1-thumb.jpg" alt="Подпись">
  </a>
  <a href="img/2.jpg" class="lg-item">
    <img src="img/2-thumb.jpg" alt="Фото 2">
  </a>
</div>

<!-- Вариант Б: объединение по атрибуту (ссылки могут быть в разных div) -->
<a href="img/3.jpg" data-gallery="nature" class="lg-item"><img src="img/3-thumb.jpg" alt=""></a>
<a href="img/4.jpg" data-gallery="nature" class="lg-item"><img src="img/4-thumb.jpg" alt=""></a>

<!-- Вариант В: одиночное изображение -->
<a href="img/5.jpg" class="lg-item"><img src="img/5-thumb.jpg" alt=""></a>
```

**3. Скрипт и инициализация** (перед `</body>`):

```html
<script src="light-gallery.min.js"></script>
<script>
  document.addEventListener('DOMContentLoaded', function () {
    LightGallery.init();
  });
</script>
```

## Как работает группировка

Приоритет определения группы для каждой ссылки:

1. `data-gallery="имя"` — все ссылки с одинаковым значением образуют одну галерею, даже если находятся в разных контейнерах.
2. Ближайший родитель с `data-gallery-container` — все ссылки внутри одного контейнера образуют одну галерею.
3. Если ни атрибута, ни контейнера нет, но есть класс `lg-item` — ссылка открывается как одиночное изображение (без стрелок и мини-галереи).

## API

| Метод | Описание |
|---|---|
| `LightGallery.init(root?)` | Находит и навешивает обработчики. По умолчанию — весь документ. Для динамически добавленного контента вызовите повторно с нужным корнем, например `LightGallery.init(document.querySelector('#block'))` |

## Классы и атрибуты

Все классы библиотеки имеют префикс `lg-` и не пересекаются с версткой сайта: `lg-overlay`, `lg-stage`, `lg-image`, `lg-caption`, `lg-btn`, `lg-close`, `lg-prev`, `lg-next`, `lg-counter`, `lg-thumbs`, `lg-thumb`, `lg-active`, `lg-loading`, `lg-hidden`, `lg-lock`, `lg-open`.

Атрибуты разметки: `data-gallery` (имя группы), `data-gallery-container` (контейнер группы), `data-caption` (подпись).

Цвет акцента можно переопределить через CSS-переменную:

```css
:root {
  --lg-accent: #4f8cff;
  --lg-bg: rgba(13, 14, 18, 0.94);
}
```

## Структура проекта

```
gallery/
├── index.html           Демо-страница с инструкцией по подключению
├── light-gallery.js     Исходник библиотеки
├── light-gallery.css    Исходник стилей
├── build.js             Универсальный сборщик на Node.js (Windows/Linux/macOS)
├── package.json         Описание проекта, npm-скрипт build и зависимости сборки
├── dist/
│   ├── light-gallery.zip       Архив с минифицированными файлами для подключения
│   ├── light-gallery.min.js    Минифицированный JS
│   └── light-gallery.min.css   Минифицированный CSS
├── img/                 Тестовые изображения
└── README.md
```

## Пересборка проекта

Сборщик — `build.js` на Node.js, работает одинаково на Windows, Linux и macOS. Нужен установленный [Node.js](https://nodejs.org) (версия 14+).

**Первый запуск** — один раз установить зависимости сборки (esbuild ставится локально, дальше сборка работает офлайн):

```bash
npm install
```

**Сборка:**

```bash
node build.js
```

или через npm-скрипт:

```bash
npm run build
```

Без пересоздания архива (только минификация):

```bash
node build.js --skip-zip
```

**Что делает сборщик:**

1. `node --check` — проверяет синтаксис `light-gallery.js`, при ошибке сборка останавливается
2. Минифицирует `light-gallery.js` → `dist/light-gallery.min.js` (esbuild)
3. Минифицирует `light-gallery.css` → `dist/light-gallery.min.css` (esbuild)
4. Упаковывает оба минифицированных файла в `dist/light-gallery.zip` — ZIP-архив формируется встроенными средствами Node.js (zlib), внешние утилиты не нужны (пропускается с флагом `--skip-zip`)

Готовый к подключению результат всегда лежит в `dist/light-gallery.zip`.

## Совместимость

Современные браузеры (Chrome, Firefox, Edge, Safari), включая мобильные. Используются ES2015+ (классы, `dataset`, `closest`).
