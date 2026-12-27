# ATLANT ID 1.0.4

## Номер аккаунта во всех приложениях

Новый интерфейс подключается через `index.js`. Файл `atlant-id.js` содержит зафиксированный набор компонентов версии 1.0.0. Для профиля и навигации используйте актуальные экспорты из `index.js`.

Единый номер создаётся триггером при регистрации в Supabase Auth. В каждой программе показывается одно и то же поле `public.atlant_numbers.number`. Оно доступно владельцу аккаунта. Формат начинается с `ID:000001` и расширяется после миллиона. При удалении аккаунта его номер остаётся занятым. Связи данных и проверка прав по-прежнему используют UUID. Гостю номер не присваивается.

Для нового приложения можно подключить только `account-number.js`. Создайте источник один раз после входа и передайте его в `mountProfileView` как `registration` или подпишитесь на обновления.

```js
import { accountNumber } from "./account-number.js";

const registration = accountNumber(supabase, session.user);
const unsubscribe = registration.subscribe(label => {
  idElement.textContent = label || "ATLANT ID";
});

// При выходе или смене аккаунта
function disposeProfile() {
  unsubscribe();
  registration.destroy();
}
```

Добавьте модуль в офлайн-кэш своего приложения. Номер из кэша используется только для отображения. При первом входе без сети приложение ждёт ответа сервера. Для обновления после восстановления связи предусмотрен обработчик online.

Центральная платформа экосистемы **ATLANT 1.0** (Вариант B: 5 независимых репозиториев и PWA на GitHub Pages с конфигурируемым `basePath` для переезда на собственный домен).

## Состав платформы
- **Дизайн-система Apple Liquid Glass Dark**: `src/tokens/*`, `src/styles/*`
- **Инженерная инфраструктура**: `src/core/*` (`config`, `viewport-keyboard`, `sanitize`, `validators`, `money` на `BigInt`, user-scoped `idb-store`, `sync-engine`, `update-guard`, `sw-kit`)
- **Авторизация и единый профиль**: `src/auth/*` (`intro-earth`, `particles-bg`, `session-manager` под Supabase Auth v2 PKCE, `auth-screen`, `profile-view`)
- **UI Kit**: `src/ui/*` (`nav-lens`, `modal-sheet`, `charts`, `calendar`, формы, примитивы, состояния)
- **Портал ATLANT-ID**: `index.html`, `manifest.webmanifest`, `sw.js`, `src/portal/portal-app.js`
- **Неизменяемый релиз**: `releases/v1.0.0/` + `scripts/build-release.mjs`

## Подключение Supabase Auth v2 (PKCE)
Перед публикацией задайте `supabaseUrl` и `supabaseAnonKey` в `window.__ATLANT_CONFIG__` (в `index.html` или отдельном `env.js`).
Разрешённые провайдеры: **Email + Password**, **Apple**, **Google**.

## Сборка нового релиза
```bash
node scripts/build-release.mjs
```

## Контрольные суммы v1.0.0 (SRI SHA-384)
- `releases/v1.0.0/atlant-id.css`: `sha384-ETs+j2SRMyT1CFOaObR4o2FFfHsab1hAznKAjTQvY/TmxtqSQCxYkoz8VWmsst0H`
- `releases/v1.0.0/atlant-id.js`: `sha384-9ncKRwKrX5HFznVrSlZ/jLSUBBghV/M/kDi+L965AN3ic2RTS55a3SNeIWwLTOxu`

## Формы добавления и редактирования

[Эталон редактора ATLANT](ui-kit/editor/README.md) применяется в Finance и CRM. Для новых форм используйте центрированный редактор с выбором параметров до ввода текста. Модуль modal-sheet остаётся доступен для информационных окон и подтверждений.
