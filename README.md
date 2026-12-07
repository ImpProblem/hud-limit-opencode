# hud-limit-opencode

Плашки над полем ввода в OpenCode Desktop и индикатор в терминальном TUI: лимиты OpenCode Go и папка проекта.

![Плашки над полем ввода](docs/preview.png?v=3)

## Что показывает

- **Лимиты OpenCode Go** — `6% · 2% · 7%`: проценты трёх окон по порядку 5 часов, неделя, месяц. По клику: сами
  окна подписаны, с процентом и временем до сброса, плюс строка «Все лимиты», открывающая штатное окно использования.
  Плашка желтеет с 70% и краснеет с 90% или когда какое-то окно уже исчерпано.
- **Папка проекта** — имя текущей папки сессии. Клик открывает саму папку, а не родительскую с выделением.

Плашку папки можно выключить: **Настройки → Extensions → Плагины → «Плашки над вводом»**. Плашка лимитов
показывается всегда.

В терминальном клиенте (`opencode` в терминале) плагин добавляет ту же строку лимитов в футер под полем ввода.

## Требования

- OpenCode Desktop 2.4 или новее. GUI-API плагинов (`./gui-experimental`) экспериментальный и может меняться между
  релизами.
- Подписка OpenCode Go — только для плашки лимитов; папка работает и без неё.

## Установка

Одна команда в терминале:

```sh
git clone https://github.com/ImpProblem/hud-limit-opencode.git ~/.config/opencode/plugins/usage-hud
```

Если git не хочется (или его нет) — то же самое одной строкой без git:

```sh
curl -fsSL https://raw.githubusercontent.com/ImpProblem/hud-limit-opencode/main/install.sh | sh
```

Потом полностью закрой и открой OpenCode (Cmd+Q). Больше ничего настраивать не нужно: плагин находится по папке.

Обновление — повторить ту же команду (она перезапишет файлы) или `git -C ~/.config/opencode/plugins/usage-hud pull`.

> Не ставь плагин и папкой, и пакетом одновременно: будет две копии и две плашки.

## Сборка

Готовый `gui-experimental.cjs` лежит в репозитории, так что для установки сборка не нужна. Чтобы поменять исходник:

```sh
npm install
npm run deploy   # vite build + копирование файлов в ~/.config/opencode/plugins/usage-hud
```

`npm run pack` собирает npm-тарбол в `dist/`.

## Как это работает

- Лимиты берутся из серверного `/api/experimental/usage/limits`, опрос раз в минуту.
- Настройки плашек хранятся в глобальном сторе плагина, а не в конфиге OpenCode.

---

## English

Pills above the composer in OpenCode Desktop and a footer indicator in the terminal TUI: OpenCode Go limits and the
project folder. Click the limits pill for every window with reset times; the folder pill opens the project folder
itself. The folder pill can be turned off in **Settings → Extensions → Plugins → Usage pills**. Install with
`git clone https://github.com/ImpProblem/hud-limit-opencode.git ~/.config/opencode/plugins/usage-hud` and restart the
app. MIT.

## Лицензия

MIT
