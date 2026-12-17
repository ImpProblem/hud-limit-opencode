# hud-limit-opencode

Плашки над полем ввода в OpenCode Desktop и индикатор в терминальном TUI: лимиты OpenCode Go, лимиты OpenAI и папка проекта.

![Плашки над полем ввода](docs/preview.png?v=3)

## Что показывает

- **Лимиты OpenCode Go** — `6% · 2% · 7%`: проценты трёх окон по порядку 5 часов, неделя, месяц. По клику: сами
  окна подписаны, с процентом и временем до сброса, плюс строка «Все лимиты», открывающая штатное окно использования.
  Плашка желтеет с 70% и краснеет с 90% или когда какое-то окно уже исчерпано.
- **Лимиты OpenAI** — `12% · 34%`: окна ChatGPT-плана (5 часов и неделя, набор зависит от тарифа). По клику: окна
  с процентом, временем до сброса, тариф и остаток кредитов, плюс строка «Открыть использование». Желтеет с 70%,
  краснеет с 90% или когда окно исчерпано.
- **Папка проекта** — имя текущей папки сессии. Клик открывает саму папку в Finder.

Плашки папки и OpenAI можно выключить: **Настройки → Extensions → Плагины → «Плашки над вводом»**.
Плашка лимитов OpenCode Go показывается всегда.

### Лимиты OpenAI

У OpenAI два способа входа в OpenCode. «Sign in with ChatGPT» (token sharing) не отдаёт приложению остаток
лимитов — это известное ограничение OpenAI, поэтому плашка читает окна через вход **Codex browser (legacy)**.
Подключи OpenAI ещё раз этим способом в `/connect`: после этого плашка появится и будет обновляться вместе с
токеном, который обновляет сам OpenCode.

Если переключить аккаунт OpenAI обратно на «Sign in with ChatGPT», плашка продолжит работать, пока жив
access-токен Codex (около часа), а потом попросит войти заново. Для свежих цифр оставь у провайдера выбранным
аккаунт Codex (legacy).

В терминальном клиенте (`opencode` в терминале) плагин добавляет ту же строку лимитов Go в футер под полем ввода.

## Требования

- OpenCode Desktop 2.6 или новее. GUI-часть — это Psychoscript-плагин (`gui/plugin.toml` + `gui/init.js`,
  контракт 1.20); старые Electron `.cjs`-бандлы OpenCode 2.6 больше не загружает.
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

Потом полностью закрой и открой OpenCode (Cmd+Q). При первом запуске OpenCode спросит разрешение для плагина
«Usage pills» (нужно право `server-write` для вызова OpenAI-лимитов через RPC) — включи его.
Больше ничего настраивать не нужно: плагин находится по папке.

Обновление — повторить ту же команду (она перезапишет файлы) или `git -C ~/.config/opencode/plugins/usage-hud pull`.

> Не ставь плагин и папкой, и пакетом одновременно: будет две копии и две плашки.

## Разработка

Сборка не нужна: GUI-часть — обычный CommonJS в `gui/init.js` и манифест `gui/plugin.toml`, локали в
`gui/locales/`. Серверная часть — `index.ts`, контракт RPC — `src/rpc.ts`, терминальная — `tui.tsx`.

```sh
npm run deploy   # копирует файлы в ~/.config/opencode/plugins/usage-hud
```

После изменений перезагрузи плагин в **Настройки → Extensions → Плагины → Reload** (или перезапусти OpenCode;
при запуске с `--plugin-hot` GUI-плагин перезагружается на сохранении файлов).

`npm run pack` собирает npm-тарбол в `dist/`.

## Как это работает

- Лимиты OpenCode Go берутся из `/api/experimental/usage/limits` через `Server.RequestAsync`, опрос раз в минуту.
- Лимиты OpenAI: GUI читает `/api/credential`, находит вход **Codex browser/headless (legacy)** и вызывает
  серверный RPC `usage-hud-openai`, который ходит в `chatgpt.com/backend-api/wham/usage`. Плашка хранит последний
  удачный снимок, чтобы показывать цифры с `~`, если запрос не прошёл.
- Настройки и снимок лежат в сторе плагина `pills` (не в конфиге OpenCode).

---

## English

Pills above the composer in OpenCode Desktop and a footer indicator in the terminal TUI: OpenCode Go limits, OpenAI
limits and the project folder. Click the limits pill for every window with reset times; the folder pill opens the
project folder itself. The OpenAI pill reads the ChatGPT plan through the legacy Codex browser login, because
Sign in with ChatGPT does not expose its usage. The folder and OpenAI pills can be turned off in
**Settings → Extensions → Plugins → Usage pills**.

Requires OpenCode Desktop 2.6+ (Psychoscript GUI plugin: `gui/plugin.toml` + `gui/init.js`, contract 1.20) and
approval of the `server-write` capability on first launch. Install with
`git clone https://github.com/ImpProblem/hud-limit-opencode.git ~/.config/opencode/plugins/usage-hud` and restart the
app. MIT.

## Лицензия

MIT
