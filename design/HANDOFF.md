# Дизайн и передача рабочего интерфейса Pulse

## Обзор: раскрываемые сведения о расчёте · 30.10.2026

Пользователь согласовал перенос нижней cohort-карточки в native details под целиком сохранённым notice у даты. Закрыто по умолчанию; summary «Сведения о расчёте» имеет цель44px, прозрачный фон, изменение цвета при hover и focus outline. Все прежние5 абзацев и ссылка «История расчётов» остаются внутри. Раскрытие в потоке до метрик/таблицы; закрытие не прячет notice с running/newer-error/no-scored/provenance. Research две карточки и fallback не меняются. Данные/query/API/export/start/права прежние. Drift остаётся отображением lastRun, его связь со snapshot не расширяется этой UI-правкой. Source и browser/runtime приёмка отражаются во внешней задаче REPORT-DETAILS-20261030. Последующее уточнение REPORT-INFO-20261030: открытый body получил синий информационный фон color-mix(blue6%,surface), границу1px color-mix(blue25%,border), radius4, padding16 и margin-top8; Light/Dark используют semantic tokens. Текст/summary/notice/данные прежние. Уточнение REPORT-WIDTH-20261030: cohort-scoped grid шапки выводит details отдельной строкой во всю ширину, края совпадают с метриками/таблицей; до640px кнопка запуска переносится в следующую строку. DOM и research-ветка сохраняются.

## Унификация таблиц данных · 30.10.2026

Пользователь поручил привести все таблицы данных к одному компоненту и отложить новые элементы. Принят [единый контракт PulseTable](tables-2026-10-24.md#единый-рендерер-таблиц-данных--уточнение-30102026): общий44px skin, singleton поля, сохранение local/server/export/private semantics и статическое представление подготовленных строк. Текущие Figma-источники сохраняются; новая live Figma-композиция не создавалась. Проверка реализации:572/572 теста, TypeScript/lint и Vite build PASS; независимое review без открытых замечаний. CUA: реальные компоненты с синтетическими данными, Light/Dark,390/640/1024/1280px, три родительских layout,44px controls; nullable int64/null, enum typed values/+N, remote search/load/retry, Summary details и Daily30 строк/CSV31 строка. Полная production/API-матрица и WCAG-аудит не заявляются. Runtime-публикация фиксируется отдельно во внешней задаче TABLE-UNIFY-20261030.

## Навигация и меню профиля · 28.10.2026

Figma `km4tIbp3LnMTRrV6yi6Qho`, [source1246:6841](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1246-6841), trigger1246:6775/popup1246:6821, component sets1248:6950/1248:6951. Expanded Light1246:6918/Dark1246:7174, header1246:7011/1246:7267, mobile3901246:7064/1246:7320. Изменены только новые scoped source.

Sidebar208/64px сохраняет responsive режимы. Sticky inner100dvh/min-height0, единственный скроллер — nav; бренд и профиль не сжимаются. Плашка56px: аватар32, имя с ellipsis, подпись. По уточнению пользователя 28.10 стрелка убрана; вся плашка открывает меню. Popup256px, gap8, header64, строки44; фактическая суммарная высота171px согласована вместо nominal169. Header trigger44×44 открывает меню вниз справа. Pulse-токены/Roboto/обе темы сохранены.

Enter/Space открывают, штатные стрелки Ant перемещаются внутри меню, Escape и Tab закрывают с возвратом фокуса; следующий Tab продолжает обычный порядок. Специальное открытие стрелками на закрытом trigger в объём не входит. Popup мобильной панели находится в dialog scope; следующий Tab после возврата на нижнюю плашку замыкает focus trap. Смена маршрута/режима закрывает меню. Shared workspace не получает действия личного профиля; ID и logout используют прежнюю auth boundary.

Source-проверки:447 тестов PASS, lint/build PASS. Browser QA реальных компонентов с синтетическим API: Light/Dark,1440×900/480,900×600,390×844 и320×640; autoFocus, стрелки/Escape/Tab/Shift+Tab, mobile trap и выход в QA-сеансе. Native preview с рабочим сеансом подтвердил закрепление при прокрутке до блокировки macOS. Production static повторно проверен через отдельный QA origin; интеграционный logout рабочего пользователя не выполнялся. Полный WCAG-аудит и native zoom200% не заявляются.

## WO-G · Суточный дебит жидкости · 25.10.2026

Согласованный Figma-источник и правила реализации: [суточный дебит](daily-flow.md). Режим внутри Телеметрии сохраняет семь вкладок, тестовую маркировку, null/0 и точный Excel одного серверного вида. Документирование дизайна не подтверждает готовность React/API/runtime.

## Таблицы · 24.10.2026

Согласован [единый контракт фильтров колонок и множественной сортировки](tables-2026-10-24.md). Все активные колонки показывают направление и приоритет; неактивные не показывают стрелок. Фильтр имеет тип данных колонки и не переключает сортировку. Параметры отчёта/периода отдельно определяют исходную выборку.

Перенос в React должен охватывать весь разрешённый набор до пагинации. Для cursor/limited историй и неподдержанных API-операторов требуется отдельная реализация; локальная сортировка загруженной страницы не считается глобальной. UI-состояние хранит упорядоченный набор ключей, а не один `sort`. Этот handoff описывает целевое поведение и не объявляет готовыми изменения runtime/API.

## Портал · 21.10.2026

Актуальный пользовательский runtime — `http://127.0.0.1:8088/`. Обзор, список
и карточка перенесены в первой волне; тревоги, проверка файла, журнал,
интеграции, система и вход — во второй. Журнал сверки Light/Dark Figma, границ API и
проверок сохранён в локальном workspace: `../../tasks/pulse-frontend/docs/portal-rest-2026-10-21.md`.

Источник тестовой выборки — **Pulse Connector**. Переключение рабочих/показательных
фондов, отдельный presentation-экран и автономный demo-entrypoint удалены из
рабочего приложения. Сервер возвращает единую разрешённую выборку; клиент не
фильтрует её по историческому `fund_type`. Старые enum в HTTP/исторических данных
сохранены только для совместимости и проверки прав. В существующих аккаунтах
`scope.funds` не расширяется. Сохранённые результаты и ID не мигрируют.


Основной источник UI — [Figma «Пульс скважины — рабочий интерфейс»](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho), `file_key=km4tIbp3LnMTRrV6yi6Qho`, подтверждён пользователем 19.10.2026. [README](../README.md) содержит точный исходный URL; [DESIGN](../DESIGN.md) — токены и правила реализации.

## Сверка текущего статуса — 19.10.2026

| Область | Подтверждённая реализация | Ограничения / целевой объём |
|---|---|---|
| Оболочка/обзор | Навигация Figma 3:52, контекстная шапка, темы, профиль; обзор с показателями/очередью/качеством/последним расчётом | Перенос частичный; все макеты/разрешения/состояния ещё не приняты |
| Карточка/телеметрия | ID Pulse, текущие риски/SHAP, каналы, A/B, таблица, файлы и недостаточность данных; F1 20.10: шесть вкладок реализованы, см. ниже | Историческое ограничение F1; browser QA текущего переноса21.10 приведён выше |
| Проверки/заключения | Сохранённая ManualChecks, версия модели/входа; ReviewPanel: ответственный, комментарий, conclusion, revision/request_id и история | Единый файловый сценарий и измеряемый прогресс длительных заданий требуют отдельной спецификации |
| Отказы/жизненный цикл | IncidentsTab для события с датой; версии паспорта, архив/восстановление и история карточки | Полный процесс ремонтов и экспорт технологического отчёта не объявлены завершёнными |
| Доступ | AuthProvider, local-сеансы, роли admin/technologist/viewer и серверный scope; экран accounts | Текущий локальный Compose legacy; самостоятельная регистрация, восстановление и OIDC ещё не подключены |
| Журнал/уведомления | HTTP-аудит, отдельные histories проверок/review/карточки, колокольчик текущей очереди | Общая предметная лента, прочтение/доставка/история уведомлений и почтовые рассылки не завершены |
| Реестр/агрегаты | Фильтры/сортировка, импорт/экспорт и архив; эксплуатационные счётчики по реализованным API | Единый пользовательский набор из 100 скважин и полная эксплуатационная статистика требуют дальнейшей работы |

Основания: `src/auth/AuthProvider.tsx`, `src/api/access.ts`, `src/components/telemetry/ManualChecks.tsx`, `src/components/wells/IncidentsTab.tsx`, `src/components/wells/WellHistoryPanel.tsx`, `src/pages/WellDetailPage.tsx`. Межмодульный [статус](../../pulse-backend/docs/project-handbook/chapters/02-status.md) и [traceability](../../pulse-backend/docs/project-handbook/chapters/19-traceability.md) находятся в соседнем backend; в standalone checkout локальные README/DESIGN и исходники остаются доступными без grant.

## Правила рабочего UI

### F1 — передача 20.10.2026

| Узел / состояние | Figma Light / Dark | Реализация / проверка |
|---|---|---|
| Существующие исходные карточки | `3:53` / `136:470` | Сохранены без изменения |
| Риски + шесть вкладок | `696:328` / `696:1766` | `WellDetailPage`: прежние риск/окна/ExplainBars, идентичный selected run; 37 тестов PASS, build PASS |
| Сведения | `696:528` / `696:2040` | Все 8 полей Descriptions, классификация и таблица осложнений перенесены; ошибки классификации видны вместо немого «—» |
| Мобильная строка 390px | `696:713` / `696:2299` | Ant Tabs с клавиатурой/локальным перемещением, тема фокуса, reduced motion; таблица осложнений scroll x=560 |
| Ошибка + код обращения | `696:733` / `696:2319` | `PageSpin`, `toApiError`: валидный header 16–64 safe ASCII; отдельный текст, без body fallback / подмены бизнес request_id |
| Loading / empty / insufficient / archived / inactive / forbidden | Прежние состояния компонентов; F1 меняет размещение | Существующие PageSpin/Empty/объяснения/архивный notice; unit проверяют честные null и отсутствие выдуманных графиков/SHAP |
| Saved check / 409 / роли | Существующие ManualChecks/ReviewPanel/IncidentsTab/WellHistoryPanel | Формы и API не менялись, visited panels сохраняются; реальные mounted/browser сценарии в финальном прогоне координатора |

Ссылки на варианты: `https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=<id-с-дефисом>`. Новые варианты показывают только согласованную F1 композицию, исходные графики и демо-значения не являются рабочими ML-данными. Оболочка, существующие графики/формы и их прежние расхождения с макетом вне F1 не перерабатывались; полное пиксельное соответствие всего приложения не заявляется.

Инвентарь: шапка сохраняет ID/номер/НГДУ/статус и admin-ссылку источников; Риски сохраняют два существующих блока оценки и окон; Телеметрия, Проверки, Отказы и История повторно используют прежние компоненты; в Сведения перенесены паспорт, классификация и осложнения. Нет новых writes, API, jobs или ML fallback. Старые URL keys и run/check сохранены; пользовательский переход push с Back/Forward, unknown→overview без переписывания остального URL.

Браузерный harness подготовлен координатору в `/private/tmp/pulse-o1-f1-20261020/f1-browser.cjs` (не исходник продукта): фактические saved run30/32 и saved check; обе темы 1440→390→1440, local scroll/focus, query/hash/history/reload, archived/inactive, scoped роли. HTTP error/transport и 409 retry отдельно помечены controlled fixtures; 409 перехватывает PUT и не изменяет backend. На момент передачи harness проверен `node --check`, но ещё не выполнен на новой assembled сборке. Предыдущий PREP browser PASS не подменяет этот этап.

Оценка модели, ярус и обработка независимы; подозрение не равно фактическому отказу. Недостаточность данных не равна норме. Качество на обзоре относится к последнему окну модели, а не к текущей связи. Порог и число окон читаются из метаданных; низкий последний риск не сбрасывает накопленный ярус.

Пропуски показываются разрывами, валидные нули сохраняются. Заполненный признак не называется реальным измерением; value_source и неизвестный источник старого ответа показываются честно. ID Pulse отличается от внешних идентификаторов. При 409 UI сохраняет черновик и показывает конфликт, не повторяет изменение с новой revision незаметно. Закрытие уведомления не меняет заключение.

## Исторические макеты и прототипы

Исходный handoff предшествовал переносу рабочих возможностей. Он перечислял роли, ответственного, комментарии/историю и событие отказа как будущие API-дополнения; теперь их статус приведён в таблице выше. Расширение v4: [бизнес-сценарии](v4/BUSINESS_CASES.md), [экраны/границы](v4/README.md). Макеты 1440/1280/1024, их значения демонстрационные.

Архивный прототип иллюстрировал путь «обзор→скважина→форма→результат→очередь», без настоящего ввода/загрузки/сохранения. Правило автоматического скрытия попапов через 4 секунды относилось к этому прототипу, а не к надёжной обработке уведомлений приложения. Figma-переходы не доказывают работу API, серверной истории или доставки.

## История проверки и оставшаяся приёмка

Запись прохода **18.10.2026**: production TypeScript/Vite build, 11 тестов импорта/экспорта/фильтров; browser QA оболочки, обзора, Light/Dark и текущей очереди через Docker. Это сохранённое свидетельство того прохода, не новый запуск всех проверок в рамках DOC-02. Исторический профиль8080 выведен из эксплуатации21.10.2026; актуальный портал: `http://127.0.0.1:8088/`. Автопрогон выключен.

Для следующего UI-изменения designer согласует с architect-analyst контракт и границы, затем фиксирует проверку рабочих сценариев, тем, разрешений и всех состояний. Полная сверка Figma, доступность, публичный onboarding, рассылки и эксплуатационная статистика остаются отдельными критериями. Очередь A изменяет документацию и не запускает эти продуктовые фазы.

## Q1/F2 — сохранённый synthetic file flow, 21.10.2026

Функциональная адаптация существующей композиции согласована. Новые F2 live variants
остаются OPEN; их наличие/синхронизация с Figma не заявляются.

Реализация: `FileJobUpload` использует исходный File, явные parsing/mapping поля и
ограниченный локальный preview. `fileJobsApi` обращается только к dedicated endpoints,
сохраняет well ID строкой и небезопасные JSON int64 без округления. StableFileSubmission
удерживает один request_id для неизменной операции при double click/потере 202.
`FileJobPanel` различает accepted/pending/queued/running/retry_wait/cancel_requested и
terminal states; status GET не вычисляет ML. Poll 2с→5с после минуты, network backoff≤30с,
pause hidden, refresh focus/online. Отмена — отдельный POST, не AbortController.

`ManualChecks` разделяет q1/period reader до запросов; file history и period history не
смешивают данные/курсоры. `SavedFileCheckResult` сохраняет null/0/false/value_source,
insufficient и provenance/decision rule в typed ответе. Review переиспользует текущую
форму на dedicated path; 409 сохраняет комментарий и поля, явная загрузка серверной
версии меняет revision для следующего осознанного сохранения.

AuthProvider размонтирует subtree при новом session epoch; file-запросы получают abort
signal и проверяют epoch перед применением ответа. Login/logout/401/изменение actor,
роли/scope очищают private cache и память. Private 403/404 закрывает private subtree до
нового входа; разрешённые period checks остаются доступны. Sidebar допускает технолога
на file page; feature off оставляет legacy sync admin-only.

Source/unit/build и browser evidence фиксируются отдельно. Успешная сборка не является
визуальной приёмкой, synthetic backend proof или проверкой всех состояний. Подробные
рабочие артефакты QA находятся вне product checkout в каталоге задач workspace.

## RBAC · передача source 23.10.2026

Владелец source: designer; реализация передаётся frontend-developer через
координатора. Постоянные ручные группы и навигация внутри «Системы» приняты
пользователем. Source создан до React; таблица 20 frames с Light/Dark/390px
ссылками и размерами — в [DESIGN](../DESIGN.md). Исходные `833:3319` / `833:4204`
сохранены, новые варианты редактируемые. Наличие макетов не активирует RBAC.

### Визуальная основа

Pulse Button `745:333`, Input `746:330`, Select `746:397`, Checkbox `746:535`,
Card `747:340`, Table row `747:369`; Roboto и существующие text styles/semantic
variables коллекции «Пульс / Токены». Scoped adaptations
[883:2396](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=883-2396)
исправляют text property bindings и размеры, сохраняя исходный дизайн-кит.

При 1440px sidebar 224px, workspace 1216px, content 1152px; panel padding 20px,
внутренняя таблица 1112px, header 44px, sample data row 80px. Длинный runtime
контент может увеличить высоту строки. Title 28/40, body 14/20, радиус 4px;
section gap 20px страницы / 16px формы, поля и действия 44px. В новых полях border
использует muted (4.77:1 на white), focus — blue. Новые подписи на canvas
используют ink: muted/canvas 4.37:1 ниже цели. Primary blue/white — 4.55:1.

User editor: drawer `min(600px, 100vw)`. Его 1418px source — весь прокручиваемый
контент, а не высота viewport. Role/group editor — композиция 760px, preview —
960px с ограничением viewport. Footer внутри overlay не перекрывает focus;
scroll padding учитывает его высоту. Большой каталог прав открывается в полном
представлении с возвратом, без вложенного drawer.

### Навигация, полномочия и API

- «Система / Управление доступом», один ряд «Пользователи · Группы пользователей ·
  Роли». Только разрешённые вкладки и queries; при единственной вкладке лишний
  переключатель не нужен. Вкладка, поиск и карточка поддерживают ссылку и Back.
- Чтение определяется `users.read`, `roles.read`, `groups.read`. При
  `access_model=legacy` новый editor недоступен. Enum `role` не авторизует UI.
- User metadata/status/password требуют `users.update`; direct roles —
  `users.roles.assign`; membership — `users.groups.assign`; org —
  `users.scope.assign`, с prerequisites. Без permission поле read-only и payload
  сохраняет текущие назначения. Create требует явного org, без `none`.
- Role/group definitions требуют manage + `access.manage_global`. Local manager
  меняет безопасное membership человека из user form. Group members требуют
  также `users.read`; чужие IDs/total/counts не раскрываются.
- Подразделение задаёт данные, роли — действия, группа — совместное назначение
  ролей. Смена НГДУ сбрасывает старый цех. Scope/direct/group changes сохраняются
  одним Apply, без автоматического повышения. Существующая reference pair без
  wells допустима. Технические `scope`/`funds` UI не редактирует.
- Legacy org показывается с расшифровкой; обычная правка опускает Organization.
  Existing `none`/сложную область явно исправляет global manager. Сохраняются
  null/[]/0. Новые access identity/revision/epoch — decimal strings; старые
  числовые поля не меняют JSON shape (точный mapping ниже).
- Direct role и group selectors поддерживают **множественный выбор**: `RoleIDs` /
  `GroupIDs` — массивы, выбранное видно chips и checkbox selection. Удаление
  одного chip снимает только это назначение; inherited roles остаются read-only.
  Single-select старого трёхзначного legacy enum здесь не используется.
- Assignments/account projections содержат actual direct roles и groups,
  включая пустые. Не восстанавливать их из `permission_sources`; sources
  объясняют права и сохраняют все пути. Нет implicit viewer при отсутствии ролей.
- Только server search/limit/opaque cursor/revision; нет глобальных status/org/
  role/group фильтров по одной странице, bulk или произвольного page number.
  Counts берутся из ответа сервера, unknown — «—».
- Полная замена `MemberIDs` группы требует baseline всех cursor pages на одной
  revision. Поиск не снимает невидимых участников. До полной загрузки baseline
  запись состава блокируется; stale cursor требует явного обновления с draft.

### Подтверждённый HTTP shape · 23.10.2026

Сверены OpenAPI и действующие transport/domain/service/read projections.
Основные DTO уточнены документацией. Единственное дополнение source —
согласованный поиск над таблицей Preview, без смены существующих frame IDs.

| Значение | Фактический wire и использование |
| --- | --- |
| User identity / revision | `access_id`, `access_revision` — точные decimal strings в Account-shaped ответах и authenticated self/login `principal`. Row key, user URL и `change.user.id/revision` используют именно их. Старые `Account.id/revision`, `Principal.account_id` остаются JSON numbers; не преобразовывать их в canonical ID через `String()`/`Number()` после возможного округления. |
| Role/group identity | `id`, `revision` в role/group/summary/membership — decimal strings; `role_ids`, `group_ids`, `member_ids` состоят из строк. Org reference IDs тоже строки, включая `"0"` и отрицательные значения. |
| Назначения | В HTTP нет отдельного `assignments`: flattened `role_ids`, `direct_roles`, `group_ids`, `groups`, уникальные `roles` сохраняют actual empty roles/groups. `permission_keys` / `permission_sources` описывают union/provenance; массивы и map не null. |
| Список пользователей | `GET /api/v1/auth/users?access_version=1` → `{items,next_cursor,total_visible,graph_revision}`. Без version сохраняется старый Account[] protocol. Новая карточка — `GET /api/v1/auth/users/{access_id}`. |
| Участники группы | `GET /api/v1/auth/groups/{group_id}/members` → та же account-shaped page, включая canonical user fields, но только доступные управляющему участники. |
| Groups/roles | List/detail содержат определения и IDs назначений; `AccessGroup`/`AccessRole` не содержат aggregate member/dependency counts. В списке групп неизвестный count — «—»; в открытой разрешённой member page используется её `total_visible`. После поиска это count совпадений, а не всего состава. Не делать fan-out чтение всех участников ради колонок списка и не вычислять total из загруженных rows. |

Self/session, managed card/list и group-member page используют согласованные
account/authorization views; frontend не обогащает ответ отдельными management
queries для реконструкции grants. Own role/group summaries могут быть доступны
в self при недоступном assignable definition — их наличие не открывает editor.
Четыре read операции реализованы `AccountViewStore` и `GroupMemberViewStore`.

Preview: `POST /api/v1/auth/access/preview` с `{access_version:1,change}`;
`change` содержит ровно один user/role/group variant, пароль отсутствует.
Handler принимает `search`, `limit` (default 50, max 100), `cursor`,
`graph_revision` через query. Согласованный поиск «Поиск по имени или логину»
фильтрует только `items` **на сервере до пагинации**; общие impact counters и
fingerprint сохраняются для всего изменения. Поиск сбрасывает cursor, но не draft
или receipt; очистка возвращает полный список последствий. Клиентский поиск по
одной загруженной странице не добавляется. Apply применяет весь Change, даже
если поиск вернул пустой список. Search обычных user/role/group/member lists
работает отдельно. Для следующих preview страниц сохраняется тот же draft и
revision. Response: receipt `graph_revision/actor_epoch/fingerprint`, counters,
`self_affected`, `items` и `next_cursor`; у items before/after содержат flattened
assignments, `active`, org и технический `scope`. Описание query параметров
preview совпадает с актуальным OpenAPI. Server filtering подтверждён backend
`d49f055`; это не только декларация query parameters.

Input «Поиск по имени или логину» над таблицей Preview: Light
[898:3950](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=898-3950), Dark
[898:3945](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=898-3945).
Это instances существующего scoped Pulse Input `883:2402`, 876×70 в desktop
контенте 920px. Preview source 960×977, padding 20px, gap 16px. На narrow input
сжимается до доступной ширины; таблица прокручивается локально. Tab идёт через
поиск и cursor controls к Apply; поиск не скрывает предупреждения/self impact или
нижние действия. Нулевой результат — Empty search со «Сбросить поиск», при прежних
общих счётчиках. Аннотации source фиксируют серверную фильтрацию, стабильные counters/
fingerprint, сохранение draft и receipt, сброс cursor и доступность footer.

Modern POST/PUT/DELETE отправляют `{access_version:1,change,graph_revision,
actor_epoch,fingerprint}`; при user password change `password` — отдельное
write-only поле wrapper. `reset_password` остаётся частью user Change.
`change.user.id/revision` берутся из текущих `access_id/access_revision`.
Modern response: `{user,role,group,graph_revision,affected_users}`, отсутствующие
variants null; создание 201, изменение/удаление 200. Использовать возвращённый
committed `user`, а не собирать его из preview after или повторных definition
queries. Старые legacy writes возвращают отдельный совместимый Account shape.

В compat preview/modern mutations дают 503, новый editor остаётся недоступным;
это не отсутствие пользователей. В enforce старый POST даёт 409; небезопасный
старый PUT также 409. Не повторять modern draft через legacy role/scope body.
Строгие modern/mixed поля и некорректные decimal strings дают 400; прежний 422
для malformed legacy JSON остаётся совместимым validation response. Обработка
отказов сохраняет разрешённый draft и существующий auth cleanup.

### Предпросмотр и состояния

User/role/group, включая metadata-only: «Проверить изменения» → read-only preview
→ «Применить изменения». Любая правка draft сбрасывает receipt. Modern write
идёт в соответствующий endpoint; generic apply endpoint не предполагается.
Пароль передаётся отдельно при записи, не попадает в preview/Change/audit/URL/storage.

Preview содержит before/after assignments, права, scope и все источники. Пустая
роль/группа видна как изменение назначения при прежнем union. Счётчики не
суммируются: `AssignedUsers` — уникальные before OR after; `ChangedUsers` —
permissions, org/funds или active; `DisabledUsers` — inactive after среди
затронутых. Labels: «Затронуто пользователей / Права изменятся / Среди затронутых
отключены». Sources-only/name/password могут завершить сеанс при нуле ChangedUsers;
Apply `AffectedUsers` означает invalidation count. `SelfAffected` выделяется.

Для group/role: «Подразделения участников не изменятся». Пользователь видит
предупреждение о завершении затронутых сеансов. 409 сохраняет допустимый draft и
предлагает «Обновить предпросмотр», без скрытой записи с новой revision. Удаление
назначенной роли не становится forced cascade. Last-manager отказ объясняется
полным набором полномочий и active, а не названием «Администратор».

| Состояние | Light / Dark node | Поведение |
| --- | --- | --- |
| Loading | `883:2872` / `890:4231` | Skeleton; unknown «—»; запись ждёт baseline/options |
| Empty search | `883:2879` / `890:4234` | Отличается от ошибки/первого запуска, «Сбросить поиск» |
| Error | `883:2886` / `890:4237` | Inline retry, не пустой список |
| Forbidden | `883:2893` / `890:4240` | Без закрытых участников/counts, stale subtree закрывается |
| Conflict 409 | `883:2900` / `890:4243` | Draft и явное обновление preview |
| Last manager | `883:2903` / `890:4246` | Понятный серверный отказ |
| Disabled/focus/legacy org/local | `880:1935` / `890:4227` | State board с variants и правилами |
| Direct/inherited/transfer | `880:1931` / `890:3919` | Org, direct и group отдельно; inherited read-only |
| Mobile list/form | `880:1936`, `880:1937` / `890:4293`, `890:4333` | 390px, controls 44px, целые labels |

Неопределённый сетевой результат Apply требует перечитать данные, а не заявлять
неуспех и повторять запись вслепую. 401/epoch change очищает private cache/draft/
receipt; поздний ответ не возвращает их в DOM. Успех — после server Apply.
Audit открывается по собственному разрешению, не по одному management permission.

### Адаптация, доступность и приёмка

Существующие breakpoints shell: sidebar ниже 992px, content padding 32/24/16px
по текущему CSS. Narrow toolbar/поля — одна колонка; tabs прокручиваются локально
с видимыми selection/focus. Имя, org и статус первичны, наборы grants раскрываются
в карточке. Group/preview table scroll локален; документ не растёт по горизонтали.
Форма и preview ограничены viewport. 390px показывает полный контент; 320/768/
1024/1280 и zoom 200% проверяются на реализации.

Tablist/tab/tabpanel с Arrow/Home/End, labels и accessible names обязательны.
Drawer переносит/удерживает/возвращает focus; dirty close предлагает продолжить
либо отменить draft. Escape не означает Apply. Validation summary ведёт к полю.
Loading/success — polite announcement; ошибки не исчезают по таймеру. Статусы
обозначаются текстом; touch ≥44px, sticky действия не скрывают focus. Reduced
motion отключает необязательные переходы. Статический Figma не доказывает runtime.

Source self-check обеих тем и mobile выполнен. После добавления Preview search:
906 nodes / 372 texts / 129 instances по теме, Roboto-only, 0 image fills, Dark mode `128:0`. Clipping и disconnected
text properties исправлены scoped компонентами. Original kit и System сохранены.
Измерены конкретные сочетания токенов, полный WCAG-аудит не заявляется.

HTTP DTO backend Task 4 сверен по реализованным serializer/read seams и OpenAPI;
canonical fields / assignments / counts / compatibility matched. Preview search
сверен с backend fix и source обеих тем; API-semantic handoff завершён.
Последующие проверки: frontend tests/build, grants/transfers/empty assignments,
membership cursor preservation, stale preview, last manager, 401 cleanup,
Light/Dark, keyboard/zoom/contrast/reduced motion и runtime visual match.

### Task 9 · runtime source checkpoint · 23.10.2026

React source реализует `/system/access?tab=users|groups|roles`; `/accounts`
перенаправляет туда. Списки и редакторы используют actual source Users
`880:1502` / `890:3428`, Groups `880:1645` / `890:3595`, Roles `880:1788` /
`890:3752`; user editor `880:1931` / `890:3919`, role `880:1932` / `890:4002`,
group `880:1933` / `890:4064`, Preview `880:1934` / `890:4152`, mobile
`880:1936` / `880:1937`. Новый source не создавался. Использованы существующий
shell, Roboto, semantic tokens и Ant Design; изображения макетов не входят в UI.

На изолированной SPA с перехватом HTTP проверены Light/Dark списков, редакторов
и Preview; ширины 390/1024/1280/1440, 44px controls, local table scroll,
viewport-bounded drawer и footer; keyboard tablist, focus trap, Escape, dirty
close/Back, server search, unknown counts/loading, empty/error/forbidden,
409 draft/receipt invalidation без retry/write, disabled, legacy scope/model,
401/epoch cleanup. Source snapshots сопоставлены по композиции, отступам,
типографике, токенам и порядку полей. Runtime rows, названия подразделений и
размер каталога зависят от API; при отсутствии reference label выводится точный
ID. Невидимые permissions не вызывают дополнительных management queries.
Числа примеров Figma не переносятся в ответы сервера.

Evidence хранится во внешней workspace-задаче
`rbac-configurable-2026-10-23/execution/plan/task-9-browser/`: реальные SPA
screenshots, воспроизводимый Playwright script и `evidence.json`. Это source/
mocked HTTP checkpoint. **Live acceptance с настоящими management endpoints
ожидает изолированный backend gate6; итоговое независимое frontend review
выполняется по поручению координатора.** Рабочий runtime и БД не изменялись.

Профиль в прежней строке показывает actual modern roles/groups, включая пустые;
legacy enum используется только для legacy/absent model. Декоративные loading
icons скрыты от accessibility tree, Verify/Apply имеют стабильные русские имена
и aria-busy. Финальная mock-матрица: 24 сценария, 36 screenshots с проверкой
целевой геометрии drawer до съёмки; browser page errors — 0.


### Task 8–9 · исправления после единого review · 23.10.2026

Focused runtime checkpoint исправляет замечания FR-01–09: graph/display refresh
сохраняет конфликтный черновик, настоящая identity/authz epoch смена очищает его;
Back удерживается во время Preview/Apply; последний Preview search владеет
результатом при обратном порядке ответов. FULL guards требуют всей организации
и обоих фондов только для соответствующих серверных операций. References-only
principal открывает справочники без wells/risks queries. Новые grants ограничены
raw permission keys actor, существующие selections и fragments сохраняются.
Для existing user global manager может явно выбрать «Подразделение не назначено».
Ошибки полей связаны через aria-invalid/describedby и фокусируют неверное поле;
кнопка снятия назначения измерена 44×44 CSS px.

Внешние evidence: `execution/plan/frontend-fixes-browser/` в той же задаче,
18 focused intercepted-HTTP сценариев / 0 page errors. Исходные Figma nodes,
композиция, токены и theme mappings сохранены; новые макеты не создавались.
Это исправленный source checkpoint для того же reviewer; live backend
acceptance и его итоговый verdict по-прежнему ожидаются.


Focused followup FR-01-R/FR-10: наблюдаемая смена graph revision инвалидирует
также первый in-flight Preview без receipt; Change сохраняется. Новый Preview
может вернуть более свежий граф, чем self-profile, и принимается без сравнения
с устаревшим closure. Icon-only actions НГДУ/цехов имеют русские contextual
aria-label (действие, название, ID); сами icons остаются декоративными.
Три narrow browser cases / 0 page errors и два rendered-name tests находятся
во внешнем `execution/plan/frontend-fixes-followup-browser/`. Source composition
не менялась; live acceptance по-прежнему pending backend gate.

### Task 8–9 · итоговая frontend-приёмка · 23.10.2026

Этот итог заменяет pending-статусы checkpoints выше. Единый назначенный frontend
reviewer принял source `c20ba6ee46ff7b081cf29808fbd9285e0daf87f3` и live evidence;
все FR и LIVE-GAP-01 закрыты. Проверки принятого кода: 118 tests PASS,
TypeScript/Vite build PASS.

В реальной изолированной SPA с Gin/Access/Postgres backend
`5812b409c11636b2ecaa00985289ea8d900703d6` проверены шесть групп сценариев:
постоянные роли/группы, union и перекрывающиеся источники, локальная область
управления и скрытие недоступных пользователей, перевод между подразделениями
с отзывом сеанса, stale409 с сохранением черновика и запрет удаления последнего
manager с очисткой private state при настоящей смене сеанса. Отдельно подтверждён
успешный local leader write: Preview200 → PUT200 → committed GET200,
без изменения назначений, подразделения и active. Page errors — 0.
Auth/management endpoints и PostgreSQL были настоящими; подменялся только
внешний ML. Обе временные backend fixtures и frontend/Chrome остановлены;
координатор подтвердил отсутствие обеих тестовых схем после cleanup.

Прежние source/theme/responsive/keyboard evidence сохраняют силу. Native browser
zoom200%, screen reader/VoiceOver и полный runtime contrast audit не проверены;
полное WCAG-соответствие не заявляется. Итоговая frontend-приёмка не заменяет
общий workspace backend full gate, который на момент этой записи ещё pending.
Рабочие deployment и activation не выполнялись. Сведения выше самостоятельны:
standalone checkout не требует внешних task-артефактов для сборки или тестов.

### Role rows · runtime checkpoint · 24.10.2026

Новый source file `km4tIbp3LnMTRrV6yi6Qho`: form desktop Light923:2520 /
Dark927:5116; mobile923:2720 /927:5415; full-page Preview923:2620 /927:5274;
states923:2721 /927:5499; narrow group923:2722 /927:5598. По запросу пользователя
24.10 удалены прежние редакторы ролей880:1932 /890:4002 и групп880:1933 /890:4064.
Актуальные списки, user editor, состояния и общий kit сохранены. Role editor
использует отдельную страницу, group drawer — форму без назначения ролей.
Новых UI raster/assets, design-system/dependency изменений нет: shell и
Ant controls переиспользованы, semantic selected token привязан только внутри
role page к source Light/Dark значениям.

Сохранены query URLs /system/access?tab=roles&entity=roles&id=new|<decimal>
и copy=1. Name/description и typed stable rows принадлежат AccountsPage draft;
backend wire остаётся flat permission_keys. «Проверить изменения» вызывает
Preview, «Сохранить роль» — actual Apply. Ноль строк допустим; added incomplete
row показывает associated field error и focus. Add — blue text/link с44px целью.
Existing unknown/ungrantable keys read-only; actor prerequisites ограничивают
новый выбор, partial roles разрешены без auto grants. Existing delete-role
capability сохранена в действиях формы. Для group форма не запрашивает roles:
existingrole_ids точно сохраняются, new[], полный member baseline/участники
работают по прежнему contract. Нейтральный общий callout не обещает назначения
ролей в форме группы.

Проверки принятого implementation checkpoint:127 tests PASS, TypeScript/Vite
build PASS; реальные DOM interactions SPA с intercepted API проверяют stable
rows/add/remove/resource reset/selection, full-page form/Preview, empty/incomplete,
readonly/unknown/copy, actor dependencies, group immutable IDs+member pagination,
409/graph/epoch/403/401/pending/unknown outcome и focus return. Source Light/Dark
1440/390 сопоставлены, дополнительные320/768/1024 не имеют document overflow.
Это UI-only mocked-backend QA новой формы; прежнее real API evidence не
выдаётся за новый live run. Изолированный Vite3049 и Chrome остановлены.

Native keyboard установленного Ant Design5.29.3/rc-select14.16.8 проверен через
Arrow/Enter/Escape и typing search. Home/End option jump библиотекой не
поддерживается; по решению координатора остаётся native input semantics, без
synthetic-key/private API wrapper. Source keyboard annotations уточнены тем же
правилом. Add/Remove/Preview heading/Back/Cancel восстанавливают focus; page не
создаёт focus trap, confirm dialog остаётся modal. Native browser200%, SR/VoiceOver
и полный runtime contrast остаются вне выполненных проверок. Единое scoped review
приняло implementation `639fca0c40b943eb0b463ae8cf4d8c80cfd61ac2` со статусом
ACCEPTED, блокирующих дефектов — 0. Приёмка относится к описанному UI-only diff
и mocked-API evidence; новый real API run и полный прежний RBAC review не
выполнялись. Необязательные P3 о плотности подсказок и фоне двухстрочного chip
зафиксированы без расширения отложенного пользователем дизайна.

### Role rows · настоящий API · 24.10.2026

Последняя форма дополнительно проверена с настоящими Gin/Access/Postgres:
frontend9887a03 (код639fca0), backend0ace525. Шесть сквозных сценариев PASS,
page errors0: создание роли с двумя ресурсами и несколькими действиями,
редактирование и повторное чтение, назначение нескольких прямых ролей,
сохранение права через группу после снятия прямой роли, изменение группы без
role picker с сохранением role IDs и полного состава, вход сотрудника с union
и доступом только к скважине своего НГДУ/цеха (чужая скважина404).

Auth/management HTTP не перехватывались; подменён только внешний ML, не
участвующий в этих сценариях. Native Select проверен через поиск, Arrow/Enter
и Escape. Новые Preview200, role POST201, role/user/group PUT200 сверены
с последующим серверным чтением. Дополнительно повторены127 frontend tests,
TypeScript/Vite build и backend make check/build — PASS. Полный прежний backend
integration suite и независимые ревью неизменённого кода не повторялись.

Проверка использовала отдельную временную схему тестовой БД localhost55432;
fixture завершиласьexit0, схема удалена (read-only COUNT0), свои Vite5189,
API18088 и headless Chrome остановлены. Рабочая БД и приложение8088 не
переключались; ветки сохранены для последующего переноса. Прежние ограничения
ручного accessibility/zoom/contrast QA остаются в силе.

### USERS-PAGE · source implementation checkpoint · 24.10.2026

Новые editable frames: file `km4tIbp3LnMTRrV6yi6Qho`, профиль Light976:3547,
редактирование Light976:3667, создание Light976:3895. Прочитаны high-fidelity
context и screenshots. Исходные shell/icons/Roboto/Ant Design переиспользованы;
Figma raster в UI не добавляется. Исправляемая designer height1 проблема
свободных TEXT не переносится в CSS: применяется нормальная высота строк28/40,
14/20 и13/20 с интервалами20px между панелями и16px внутри.

UserEditorPage — только route wrapper; AccountsPage остаётся единственным
владельцем draft/password/Preview/Apply/private epoch. `/accounts` compatibility
и access tabs сохранены; старые user entity-query URLs переводятся в страницу.
Успех возвращает к users-tab с поиском. На профиль-only успехе инвалидируются
оба кэша access и people. Формы не пишут пароль/черновик в URL или storage.

Руководитель выбирается через safe directory search/cursor, включая отключённые
аккаунты. Выбранный ID сохраняется вне текущей страницы и отдельно читается
для подписи; self исключён, цикл проверяет сервер. Неподдерживаемый старым API
профиль не получает выдуманную revision. Изменение только метаданных показывает
profile_change при items[] и server session_effect=none, без обещания отзыва.

409/422 сохраняют draft и инвалидируют receipt. Неопределённый сетевой исход
не повторяет запись: явное чтение показывает сохранённую managed запись,
сохраняя черновик и пароль в памяти. Для create поиск точного логина проходит
все необходимые управленческие страницы на одной graph revision. Загрузка
серверной версии отдельно подтверждается и очищает draft/password; пароль
невозможно проверить чтением. Настоящая смена private epoch/401 очищает память
через существующий AuthProvider. Reload/Back и pending защищены guard.

Unit/SSR/transport tests подтверждают profile revision/payload/Unicode/null,
сохранение multiple assignments, zero-permission routing, отсутствие security
данных в safe markup, inactive manager, endpoint/query routing и profile-only
Preview. Browser/live/theme/mobile проверяет координатор на изолированном
runtime; до его evidence полное runtime визуальное соответствие не заявляется.
Ручной SR/VoiceOver, native zoom200% и полный contrast audit не выполнены.

Финальная дизайнерская передача подтвердила те же три Light desktop IDs и PNG
после autogrow fix. Создание directory/Dark/mobile source не подтверждено из-за
Figma transport error; возможный partial batch в wrapper975:3546 не повторялся.
Новые IDs этих вариантов отсутствуют. Список использует текущие table/card
conventions, Dark и320/390px — существующие Pulse tokens/breakpoints и явные
адаптивные правила передачи. Их runtime проверка принадлежит координатору.

USERS-PAGE pre-review corrections: exact422 validation_error сообщения
«Цикл руководителей недопустим» и «Руководитель не найден» связаны с manager
полем и ссылкой из summary; форма возвращается из Preview к полю, draft остаётся.
Generic «Некорректный профиль сотрудника» связывается с manager только при
детерминированной self-reference в текущем typed draft, иначе остаётся summary.
Маршрут new/edit/profile фокусирует свой заголовок один раз при открытии,
перерисовка формы/загрузка профиля не перехватывает фокус у поля. Own profile
использует canonical access_id; legacy numeric fallback разрешён только для
положительного Number.isSafeInteger, иначе ссылка отсутствует.

USERS-PAGE source recovery завершён: прежний OPEN transport статус выше
заменён подтверждёнными editable кадрами и12designer PNG. Каталог
Light981:3743/Dark981:4409, desktop profile/edit/create Dark981:3891/981:3997/
981:4203; mobile profile Light981:4534/Dark981:4640, edit Light981:4746/
Dark981:4952. Scope оригинального kit и прежних ролей/групп сохранён.
Frontend дополнительно прочитал high-fidelity contexts/screenshots каталога
обеих тем и mobile profile Light; runtime сравнение поздних вариантов остаётся
обязанностью координатора. Source availability больше не является блокером.

Scoped review corrections F1–F4: после подтверждения найденного create readback
открывается canonical edit найденного ID с server account/profile revisions,
назначениями и сохранённым поиском списка. При отсутствии записи отдельное
подтверждение начинает новую операцию с сохранённым содержимым и очищенным
паролем; автоматического повторения записи нет. Возврат в каталог теперь
семантическая ссылка с44px зоной; мобильный каталог сохраняет имя/ссылку/статус
руководителя и честный null. CSS checkbox row scoped только к people toolbar.

Runtime correction F5: CUA320px на разрешённых name120/title200 и workplace200
подтвердил переполнение страницы длинными строками. Profile и mobile people
получили локальный inherited overflow-wrap:anywhere, shrinkable containers и
links с max-width100%/normal whitespace. Имя, subtitle/отдел, имя/должность
руководителя и поля карточки остаются целиком читаемыми; truncation/скрытие
или горизонтальная прокрутка страницы не применяются. CSS проверяется живым
320/390px повтором координатора, не source-snapshot тестом.

### USER-EDITOR-COLLAPSE · source implementation · 24.10.2026

Существующие шесть editor/create кадров обновлены только заголовками:
edit1440 Light976:3667/Dark981:3997; create1440 Light976:3895/Dark981:4203;
edit390 Light981:4746/Dark981:4952. Closed320 board1016:4236 включает
Light1016:4237/Dark1016:4396. Header source1016:4218, closed1016:4262/4275/4285.
Прочитаны high-fidelity context и screenshots header/обеих closed320 тем.

UserEditorSection использует независимые native details без общего name,
default-open и всегда смонтированный body. Summary — одна44px цель: заголовок
16/22, action13/19, ширина action88px, gap12px; panel padding20desktop/16narrow,
body gap16. Native open state не хранится в draft/URL/storage и не изменяет
preview receipt/password/permissions/search. Private/target key создаёт новые
sections; обычные controlled rerenders не сбрасывают native collapse.

revealAccessField раскрывает ancestor details снаружи внутрь до focus/scroll.
Один helper подключён к AccessFieldError effect, повторному summary-link и
post-render возврату пользователя из Preview к имени. Delayed focus проверяет
private ticket и актуальный sequence, затем ищет текущий DOM target. Различие
workplace_department и security department сохраняется через прежние IDs.
Preview lifecycle/условный remount не переделывался; role editor back неизменён.

Unit/source-execution/SSR проверки покрывают reveal order, повторное раскрытие,
все field IDs, текущие3sections/default-open/mounted fields, сохранение
черновика/пароля/assignments, server422 и guard позднего фокуса. Native keyboard,
collapse→rerender state, hidden Tab order и320/390 геометрию проверяет координатор
на настоящем CUA runtime; один SSR не является доказательством этих свойств.

### USER-ORGANIZATION-TREE · source implementation · 24.10.2026

Source: wrapper1019:4196; desktop1022:4253/1022:4481,
390px1022:4671/1022:4885, row family1022:4226, responsive search1022:4247,
long320 leaf1022:5099. Прочитаны final designer handoff и high-fidelity
context/screenshots desktop Light, обеих390тем и320long proof. Directory source
981:3743/981:4409 сохраняет список и получает только44px переключатель.

Search/include_inactive общие для list/structure; list cursor сбрасывается при
возврате. Дерево читает один GET /api/v1/people/organization/tree, без cursor-all
fallback, Account/manager API и клиентской группировки страницы. Strict complete,
arrays/counts/positive string int64 parser не показывает partial/malformed200.
404/405/501 имеют unsupported state и явный возврат к списку;400/generic errors,
typed503too_large/timeout и401/403 отличаются. Counts относятся к совпавшим
сотрудникам снимка, не штатной численности. Политика5k/8MiB/5s — серверные
защитные границы, не измеренная production capacity.

Null узлы сохраняют все уровни и отличаются от реального placeholder-name.
Точные серверные keys/order сохранены. Все организации исходно свёрнуты;
поиск не инициирует expand-all. Branch buttons и employee profile Links имеют
44px минимум; Arrow/Home/End управляют roving focus, Enter/Space ветвей native,
листья открываются Enter. Visible rows измеряются ResizeObserver, окно620desktop/
520mobile ограничивает DOM и учитывает auto-height/long labels. Один focused row
может оставаться смонтированным вне viewport, предотвращая потерю фокуса при
прокрутке; keyboard moves прокручивают к актуальной строке.

Tree query key включает privateEpoch, normalized search и inactive; успешная
профильная invalidation ['people'] уже охватывает новый вид. Новая выборка/reset
response очищает expansion/measurements; фильтр/private scope размонтирует старый
subtree. Error state скрывает stale data. Native auth boundary и cancellation
signal защищают поздние ответы. CSS scoped к people tree; collapse editor не менялся.

Unit/transport/SSR/source-state проверки отделены от CUA: root проверяет old API
unsupported→new API,320/390 Light/Dark, keyboard, long rows и bounded DOM на
настоящем fixture. Реальные latency/RAM и полный accessibility audit не заявлены.


## Графическая структура сотрудников · 24.10.2026

Актуальный renderer `/users` → «Структура» — карточки с линиями по workplace,
вместо исторического списка с отступами. Figma file `km4tIbp3LnMTRrV6yi6Qho`,
wrapper1033:4536: [Light1440](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1034-4566),
Dark1440 1037:4652; Light390 1037:4821 / Dark390 1037:4994;
long320 Light1037:5168 / Dark1037:5188; card family1034:4540.
API/complete parser/people query/auth/errors/list/profile/editor сохранены.

Card248world, minheight88; обычный branch110/employee88, padding12top/sides8bottom,
border1/radius12, gap104 между subtree,24 между уровнями/сотрудниками и left rail24.
Parent над первой дочерней колонкой; сотрудники отдела одной вертикальной колонкой,
общий rail связывает их с отделом. Full raw strings wrap, autoheight измеряется в
world units. HTML native branch button / employee Link и декоративные SVG connectors
используют один geometry;2D card/edge clipping + один pinned active ограничивают DOM.
5000 сотрудников могут дать20000 logical nodes; нет paging/discard/fake root.

Первый существующий org/div/dept путь раскрыт при100%; соседние branches закрыты.
Zoom50–200%, step25, toolbar44px вне transform; min88world даёт44screen при50%.
«По центру» →100% activecard, иначе initialpath, без сброса expansion/query/focus.
Viewport640desktop/520mobile имеет внутреннюю2D прокрутку; background mouse drag
после5px threshold, native scroll/touch и browser zoom сохранены. Управление tree
клавиатурой использует preorder; отложенные measurements уточняют target camera,
wheel/pointer/touch/выход focus снимают keyboard intent. Измерения mounted карточек
применяются одной пачкой на animation frame, чтобы mount→measure→camera не создавал
неограниченную вложенную цепочку React commits; cleanup отменяет позднюю пачку.
Private/query scope remount
сбрасывает локальную camera/expansion/measurements; snapshot refresh сохраняет
surviving active key. Независимое CUA проверяет geometry/focus/scroll/темы/320/390;
unit/SSR не заменяют браузерное evidence. Новых raster assets/dependencies нет.

Scaled spacer ограничивает overflow внутренних world/SVG точными logical bounds;
viewport-sized SVG overlay не расширяет native scroll extent вслед за camera.
Zoom clamp по scaled bounds и reveal active после world-center anchor сохраняют
активную карточку видимой, включая collapsed forest, который уже viewport.

## F3 — история событий и exact основание, 23.10.2026

O-06 designer/architect-analyst принят координатором. Новые страницы повторяют
вертикальные cards, существующий shell/AntD/tokens; source frames не изменялись.

| Композиция | Figma Light / Dark |
|---|---|
| История событий, desktop | `865:1345` / `871:2729` |
| История событий,390 | `865:1528` / `871:2876` |
| Exact saved check | `865:1699` / `871:3018` |
| Exact review | `865:1822` / `871:3121` |
| Exact lifecycle | `865:1944` / `871:3223` |
| Well exact mode | `865:2065` / `871:3324` |
| Review390 | `865:2182` / `871:3423` |
| Saved check390 | `865:2300` / `871:3524` |
| Feedback/roles/session | `865:2419` / `871:3626` |

Ссылки используют основной file_key и `?node-id=<id-с-дефисом>`. Высоты Figma —
полное scroll content, без фиксирования viewport. Desktop padding/section gap32/24,
card padding20/radius4/gap12, Roboto28/40 heading,16/22 card title,14/20 body и12/17
metadata. Existing AntD controls44; mobile buttons hit44, все поля/cards и before/after
переносятся в один столбец. На1024 filters используют две колонки. Timeline/contributions
имеют локальные подписанные scroll regions и клиентскую пагинацию по25 строк без
урезания сохранённого результата; список событий использует только server LoadMore.
Новые текст/selected-entry Light применяют existing ink для контраста на canvas;
полная замена shell/дизайн-системы вне F3 не выполнялась. Иконки/логотип — существующие
точные assets/library components оболочки, новые image assets отсутствуют.

Реализация: `EventsPage`, `EventDetailPage`, `WellEventRoute`, одна `EventDetailView`.
Навигация «История событий» доступна read-ролям, «Технический журнал» только admin;
bell сохраняет свою очередь. Фильтры — draft до Apply, clear/default25, UTC `[from,to)`.
Результаты читаются по source order, footer явно говорит «не полный аудит», только
«Загружено N», без total/read/dismiss/notification семантики. Карточка не единственный
click target: отдельная ссылка «Открыть событие».

Exact API/SPA/well используют opaque eventId и исходный строковый ID Pulse.
Dispatch well event выполняется до legacy Number/hooks. Без event прежний маршрут
(Q1/check/tab/run_id) не меняется. Masked404/mismatch → unavailable без latest;
close удаляет только event и сохраняет query/hash. Current compact well header
не подменяет исторические review/well snapshots; check показывает весь typed
saved result, без ReviewPanel/writes/ML или raw JSON passthrough. Microseconds,
max-int64, null/false/0 и before.updated_at=null первой ревизии сохранены.

Состояния: initial loading; empty200; append pending с текущими rows;
503 retry того же cursor; точный422 validation_error/cursor_restart_required
с явным restart; другие422 — invalid conditions;401 — существующий login lifecycle;
403/404 — без private header/rows/links. F3 denial очищает только events cache,
останавливает другие текущие F3 reads и не отзывает private-file session глобально.
AuthProvider epoch по-прежнему определяет actor/role/scope/logout invalidation;
late resolved replies не заполняют новый кэш. Ни данные, ни raw IDs в browser storage
не сохраняются. Inactive/archive history читается по текущим разрешениям API.

Клавиатура: native AntD controls/ссылки, видимый focus обеих тем, h1 получает focus
при маршрутизации; Back/«К истории» восстанавливает доступную source link текущего
epoch при её наличии, иначе heading. После LoadMore не выполняется перемещение
focus; одна polite/atomic region сообщает loaded count. Error не захватывает focus
при каждом retry. Reduced motion отключает F3 transitions/animations.

Source evidence: focused contract/URL/session/rendered route tests используют
локальную frozen wire fixture, реальные React Query/Router/SSR и Axios adapter.
Компилятор проверяет closed DTO/negative cases; SSR не доказывает работу DOM effects,
клавиатуру, CSS layout или реальный proxy/backend. Финальные `npm test`/`npm run build`,
Light/Dark1440/1280/1024/390,200% zoom, roles/session/revoke/late responses,
list→exact→well/reload/Back/Forward и оба неизменённых nginx — отдельные gates
координатора после frozen diff. Полный visual/WCAG/runtime PASS этой записью
не объявляется. Figma прочитана read-only; новые mutations не выполнялись.

## TABLE-RUNTIME · реализация 24.10.2026

Обычные реестры используют PulseTable: отдельную строку условий в общей сетке и
упорядоченные ключи сортировки. Полные массивы скважин, источников, справочников,
отказов и разрешённого ML snapshot обрабатываются до клиентской пагинации.
Audit, collection logs, проверки, файловые задания, история карточки, RBAC lists,
участники, Preview, сотрудники и события используют opt-in `table_query` с серверным
фильтром/порядком до cursor pagination. Прежние legacy readers сохранены.

Условия, порядок и пагинация обычных списков сохраняются по ключам таблиц
в React Router history state; legacy `table.<name>` импортируются атомарно через replace.
На страницах Wells/MlRisk рядом с общим экспортом в utility header — compact CopyOutlined44px
с Tooltip по hover/focus и aria-label «Скопировать параметры выборки»; width120 и export32 сохранены.
В остальных adapters shareSelection по умолчанию выключен; локальные скрытые вкладки не получают невосстановимых ссылок.
Источник [compact share Light/Dark/mobile](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1284-7239).
Ссылка передаёт query/sort/pageSize с первой страницы, без cursors/revision;
success message и selectable readonly fallback Modal сохраняются.
выбранные run/check/tab и hash не сбрасываются. Preview условий доступа остаётся
в памяти владельца черновика, сохраняя receipt/revision и sequence guards.
Назначения и полный baseline группы не подменяются выбранной страницей участников.
ID Pulse сохраняется точно через HTTP decode, join, ссылку и Excel; экспорт
реестра использует полный обработанный порядок, а не одну загруженную страницу.

Text sort/contains: явное приведение ASCII A–Z, А–Я/Ё, ӘӨҮҖҢҺ к нижнему регистру,
затем Unicode scalar ordinal; пробелы сохраняются. Null-last в обоих направлениях.
Audit ts хранится без доказанного пояса: «Время записи · пояс не задан», сравнение
календарного времени без UTC/МСК. Другие timestamps требуют явного offset;
микросекунды сохраняются, календарная дата отказа не сдвигается. Поля интервала
не применяют неверный черновик. Телеметрия сохраняет внешний период/каналы и
явно предупреждает об ограниченном загруженном наборе при truncated.

Dashboard priority, очередь уведомлений, prepared-file/mapping editors и
immutable объяснения/динамика результатов сохраняют исходный порядок как
обоснованные исключения. Обычные списки больше не дублируют фильтры внешней панелью.
Браузерная, Light/Dark/narrow и независимая приёмка выполняется координатором
после фиксированного diff; сборка/unit не объявляются визуальной приёмкой.

## WO-P1 · Паспорт оборудования · 25.10.2026

В карточке добавлена вкладка `equipment` «Оборудование» между «История» и
«Сведения». Она передаёт `exactWellId` в `EquipmentPassportPanel`; порядок,
query/hash/history и посещённые панели сохраняются. Административный паспорт
и сохранённые ML-результаты независимы от версии оборудования.

Принятый источник — Figma `km4tIbp3LnMTRrV6yi6Qho` (Light/Dark):

| Поверхность | Light | Dark |
| --- | --- | --- |
| Текущий состав | [1041:10493](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-10493) | [1046:9916](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-9916) |
| Неизвестное / архив | [1041:10729](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-10729), [1041:10854](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-10854) | [1046:10757](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-10757), [1046:11400](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-11400) |
| Register / update / replace | [1041:11040](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-11040), [1041:11204](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-11204), [1041:11373](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-11373) | [1046:9274](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-9274), [1046:10117](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-10117), [1046:10871](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-10871) |
| Linked correct / close / void | [1041:11537](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-11537), [1041:11671](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-11671) | [1046:11591](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-11591), [1046:9403](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-9403) |
| Manual diff / receipt | [1041:11809](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-11809), [1041:11985](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-11985) | [1046:10247](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-10247), [1046:11000](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-11000) |
| История | [1041:12098](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-12098) | [1046:11714](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-11714) |
| Excel selection / errors / diff / no-op | [1041:12298](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-12298), [1041:12471](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-12471), [1041:12630](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-12630), [1041:12839](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-12839) | [1046:9520](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-9520), [1046:10436](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-10436), [1046:11118](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-11118), [1046:11879](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-11879) |
| Recovery / loading | [1041:12994](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-12994) | [1046:9662](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-9662) |
| Mobile current / editor / full diff entry | [1041:13164](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-13164), [1041:13255](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-13255), [1041:13362](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1041-13362) | [1046:10576](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-10576), [1046:11339](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-11339), [1046:12028](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-12028) |
| Motor/control fields / actions | [1045:6651](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1045-6651), [1045:7002](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1045-7002) | [1046:12077](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-12077), [1046:10640](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1046-10640) |

API: `GET /api/v1/wells/{id}/equipment-passport` и `/history`;
`POST /api/v1/equipment-passports/previews`, `/import/previews`;
`GET|DELETE /previews/{id}`, `POST /previews/{id}/commit`,
`GET /receipts/{id}`, `POST /template`, `POST /export`.
Используются существующие apiClient, AbortSignal, PrivateEpoch и table runtime.
Браузер не разбирает XLSX для назначения оборудования. Template/import требуют
`equipment_passports.import`; current export — `export`, history export —
`history.read` + `export`. Все пять новых ключей имеют requires closure;
legacy mappings не получают автоматических грантов.

Current provenance берётся только из typed `provenance[].last_change`.
Принятая scoped поправка25.10 в current frames1041:10493/1046:9916 и
mobile1041:13164/1046:10576 добавляет Ant Dropdown «Ещё» заполненного слота:
«Исправить запись» (correct), «Отметить запись ошибочной» (void, danger).
Оба входа требуют read+update и используют exact current IDs/revisions;
history.read и history lookup для них не требуются. Используются прежние
reason → Preview → Commit формы. Закрытые/linked targets доступны через
разрешённую историю; current вход не вычисляет их по соседям. Меню скрыто
для read-only/архива/revoked; после отмены фокус возвращается к его trigger.
История отдельно запрашивается при `history.read`, по полному серверному query:
recorded_at/range; action,slot,source/in; actor_name,reason,changes/contains.
Revision только справочная. Query key содержит точный well ID и private epoch;
фильтрация истории на клиенте поверх страницы отсутствует.

Preview использует `PulseTable mode=local` и owned query/page state в памяти.
Полный diff раскрывает все эпизоды и их nullable поля вертикально на mobile.
Перед commit требуется раскрытие полного diff, подтверждение намерения и всех
warnings. Фильтр не исключает строки из all-or-nothing пакета. No-op завершается
серверной квитанцией. Filename показывается только из выбранного файла текущего
сеанса; template version в receipt не выдумывается.

409 сохраняет draft и clear-намерения, блокируя новую проверку до явного
перечитывания basis. Изменение намерения инвалидирует preview/key; сетевой retry
commit сохраняет прежний UUID/digest и не допускает новую операцию до ответа.
410 требует нового Prepare; 401/403/404 очищают private state, файлы, квитанции,
feature cache и Blob URLs. Поздние callbacks защищены epoch/sequence/signal.

Проверки исходников и браузерная приёмка различаются: targeted tests и
`tsc --noEmit -p tsconfig.json` проверяют логику/компиляцию. Полный npm test,
Vite build, real HTTP e2e, обе темы1440/1280/1024/390,320/200%zoom, keyboard,
VoiceOver и визуальная сверка этой реализации остаются отдельным runtime gate.
Figma screenshots и исходные токены не объявляются доказательством browser PASS.

### Интеграция пользователей с актуальными таблицами · 25.10.2026

Список `/users` сохраняет ServerEntityTable: column filters, multi-sort,
URL query/cursor/revision и AbortSignal. Переключатель «Список / Структура»
не изменяет URL-состояние списка. Поиск и показ отключённых записей структуры
независимы; продуктовая подсказка объясняет это рядом с её контролами.
Полный snapshot структуры получает только search/include_inactive, без
переноса табличных фильтров и без построения из страниц списка.

AccountsPage сохраняет текущий table-query Preview, отмену предыдущего запроса,
восстановление invalid_table_cursor и инвалидацию access/people/table после Apply.
RevealAccessField раскрывает native секции перед фокусом на ошибку/возвратом
из Preview; keyed секции по private epoch/target сохраняются. Новое визуальное
решение не вводилось: использованы принятые source collapse/chart и таблиц.

## F4 · персональные уведомления · передача source25.10.2026

Статус: Figma source готов до React. Дизайнер передаёт координатору для одного
architect-analyst agreement с финальным контрактом. F4 runtime/migration/UI flag
этой записью не включены. Источники существующих функций и их проверки сохранены.

В том же файле `km4tIbp3LnMTRrV6yi6Qho`:
Light wrapper1136:5624, Dark1143:9882, scoped components1136:5543.

| Поверхность | Light | Dark |
| --- | --- | --- |
| Drawer / unread desktop | [1137:5564](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1137-5564) | [1143:9887](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-9887) |
| Drawer / all | [1137:5821](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1137-5821) | [1143:10095](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10095) |
| Drawer / unread mobile | [1137:5873](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1137-5873) | [1143:10107](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10107) |
| Read pending/error/receipt | [1137:5928](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1137-5928) | [1143:10120](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10120) |
| Mark retry mobile | [1137:5967](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1137-5967) | [1143:10128](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10128) |
| Keyboard / update rules | [1137:6011](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1137-6011) | [1143:10139](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10139) |
| Initial loading | [1138:5711](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5711) | [1143:10157](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10157) |
| Unread empty | [1138:5727](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5727) | [1143:10173](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10173) |
| All empty / first run | [1138:5738](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5738) | [1143:10178](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10178) |
| No permitted families | [1138:5742](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5742) | [1143:10182](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10182) |
| Feature off | [1138:5751](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5751) | [1143:10187](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10187) |
| Unauthorized / cleared | [1138:5755](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5755) | [1143:10191](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10191) |
| Bell 0 / 3 / 99+ / unknown / stale | [1138:5767](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5767) | [1143:10197](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10197) |
| List and count errors | [1138:5800](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5800) | [1143:10230](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10230) |
| Pagination / restart | [1138:5818](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5818) | [1143:10240](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10240) |
| Focus / buffered new head | [1138:5848](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1138-5848) | [1143:10252](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10252) |
| Exact saved alert / content | [1139:5747](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1139-5747) | [1143:10261](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10261) |
| Exact saved alert / mobile | [1139:5776](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1139-5776) | [1143:10284](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10284) |
| Safe source overview / content | [1139:5801](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1139-5801) | [1143:10307](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10307) |
| Safe source overview / mobile | [1139:5817](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1139-5817) | [1143:10320](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10320) |
| Exact unavailable | [1139:5834](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1139-5834) | [1143:10334](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10334) |
| Null / archived / legacy result absent | [1139:5850](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1139-5850) | [1143:10341](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10341) |
| Detail loading / error | [1139:5862](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1139-5862) | [1143:10352](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1143-10352) |
| Source current failure / null times | [1146:5796](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1146-5796) | [1146:13150](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1146-13150) |

Высоты source показывают полный scroll content. Desktop1440 сохраняет
существующий shell;1024px target frames — контент внутри workspace. На390px
Drawer занимает всю ширину, viewport ограничен100dvh, прокручивается body.
Padding20/16, строка16, gap12, radius4; controls44px. Roboto body14/20,
section16/22, metadata12/17. Цвета/spacing/radius — existing semantic variables,
Light3:0 / Dark128:0. Новые строки/вкладки —7 scoped main components; Ant
Button745:333 и BellOutlined исходной оболочки переиспользованы.

### Персональный поток и состояния

Default unread; «Все» включает прочитанные. Семейства «Тревога» и «Сбор данных»
в одной серверной ленте. Identity — notification_id, порядок recorded_at/PK.
Изменение review или восстановление источника не удаляют факт и не пишут read.
Открытие, закрытие, Escape, переход и просмотр также не пишут read.

Open и Mark — отдельные44px действия. Pending блокирует повторную отметку этой
строки, показывает «Сохраняем отметку…». После PUT200 unread-строка удаляется;
all-строка остаётся с серверным read_at. Ошибка/потеря ответа оставляет строку
непрочитанной с inline retry того же ID, безопасным благодаря идемпотентности.

Count200 value0/cappedfalse скрывает badge;100+ показывает99+ по value99/cappedtrue.
Initial unknown/error не показывают0. Старое значение допускается только с
явной stale меткой и только в той же private boundary. List error не означает
empty. Initial skeleton; unread-empty и all-empty различаются. Feature off и
no_families — самостоятельные объяснения без list/count/read и без legacy
snapshot как F4. В shared режиме персональных запросов нет; нужен local вход.

Count30с visible/online, head только при открытой панели, один controller на
Bell+Drawer. Focus/online сначала session refresh. Backoff30/60/120с,
explicit retry немедленно. Load more — server cursor, dedupe по identity, без
global total. Append error сохраняет разрешённые строки и тот же cursor.
Continuation422 требует явного restart; применённая новая голова сбрасывает tail.

Если auto head заменит активную строку или нарушит scroll, response буферизуется
в памяти, появляется «Есть новые уведомления». Явное обновление применяет
голову с удержанием focus. Новые факты не открывают Drawer, не создают toast
и не перехватывают focus. Revoke не сохраняет данные в таком buffer.

### Safe targets и wire

Alert route `/wells/<well>/alerts/<alert>?run_id=<run>` читает только dedicated
GET `/api/v1/wells/<well>/runs/<run>/alerts/<alert>`. Все новые ID decimal
strings; нельзя пропускать их через legacy selectedRun=Number. Показаны
исходный risk/window, exact run и сохранённый outcome, а текущий alert_status
отдельно. Null не становится0/нормой; legacy saved_result=null объясняет
отсутствие полного снимка. «Текущая карточка скважины» — отдельное действие.
Mismatch/hidden/deleted404 не подменяется последним прогоном.

Source route `/integrations/source-overview?source_id=<encoded>` читает
GET `/api/v1/notification-targets/source?source_id=<encoded>`. Static query
с URLSearchParams/params encoder сохраняет opaque source ID, decode один раз;
slash, literal%2F, percent, question, plus и Unicode не нормализуются.
Прежнее path-param предложение не используется.

Safe overview DTO: id/name/kind/status/interval_seconds/last_received/
last_measured/error_code. Config/raw source.error/endpoint/logs не читаются
и не выводятся. error_code=collection_failed — фиксированное безопасное
«Попытка сбора завершилась ошибкой». Текущий status отображается отдельно от
historical caption. Прямой overview не содержит receipt/date; точная дата
остаётся в notification row. Null time — «—», unknown — «Неизвестно».
Обычные интеграции/actions сохраняются отдельно со своими permissions.

Capabilities enabled/reason/families предшествуют private list/count.
List items содержат notification_id/kind/code/text/recorded_at/read_at/typed
target, next_cursor. Mark PUT имеет0 body bytes, без account/time.
Target alert содержит well{id,number,active,archived_at},run_id,alert_id,
nullable risk/window_end; exact context добавляет run metadata, current
alert_status,nullable snapshot_id и saved_result. Unknown fields не рендерятся.

### Клавиатура, приватность и проверка

Явное открытие фокусирует heading/container Drawer; native trap и Escape,
возврат к Bell. Tab проходит close→tabs→Open/Mark→Load more→Refresh;
Ant Tabs поддерживают Arrow/Home/End. После read success в unread focus —
следующий Open, иначе предыдущий, иначе empty heading. Error сохраняет retry
focus. Load more сообщает loaded count через одну polite/atomic region.
Route h1 фокусируется однократно; возврат к исходному действию допускается
только внутри действующей private boundary.

Logout/401/account/epoch/релевантные grants/scope changes очищают F4
items/count/cursor/pending/buffer, отменяют polling и отбрасывают late replies.
403 очищает F4 перед session recheck; target404 оставляет generic unavailable.
AuthProvider остаётся authority owner; чужие Q1/F3/profile-only правила не
переписываются. Payload не сохраняется в browser storage/query persistence.

При320/390 текст/ID переносятся, min-width0/max-width100%, page overflow нет.
200%zoom/reflow и viewport scroll не перекрывают focus. Reduced motion
отключает slide/необязательные transitions/shimmer; status текст остаётся.
Цвет дополнен текстом;44px targets и видимый theme-blue focus обязательны.

Designer source QA: обе темы/390px по Figma PNG, Roboto-only и0 image fills;
выбранные11 text/background pairs ≥4.5:1. Light muted/surface4.77,
blue/white4.55; подписи на canvas используют ink. Технические annotations
state boards не являются продуктовой копией. Примеры имён/чисел/рисков
не переносятся в API. Полный WCAG/SR/runtime contrast не заявляется.

Далее обязательны реальные API/PG readA/readB/relogin, private epoch и late
responses, canary raw-error absence, exact tuple/max-int64/opaque-ID tests;
browser Light/Dark1440/1280/1024/390/320,200%zoom, keyboard/Escape/focusreturn,
pending/error/retry, buffered head и cursor restart. Source screenshots
не заменяют эти проверки. Рабочие8088/8018/БД55439 designer не использовал.

## WO-X-WORKS · работы и совместные замены · 26.10.2026

T1 draft готовится к semantic check architect-analyst через координатора.
Полная постоянная спецификация: [Работы и замены](work-history.md).
Figma file `km4tIbp3LnMTRrV6yi6Qho`: scoped
[Light1162:5829](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-5829),
[Dark1169:17105](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17105).
В каждой теме33 поверхности/состояния: desktop1440, основные390 и ключевые320.
Таблица всех node links, токены, component seams, copy, state→DTO mapping и
критерии реализации находятся в scoped спецификации; общий DESIGN не переписан.

В `tab=history` добавляется `history_mode=card|works`, семь top-level вкладок
сохранены. `historical_fact` не меняет текущий состав; `apply_replacement`
объединяет работу и обе стороны паспортной замены в одном preview/commit/receipt.
Existing manual/XLSX passport replace после activation использует тот же joint flow.
Входной intent отличается от server output effect: none/existing_installation/
existing_replacement/applied_replacement. Manual wire сверён с BE checkpoint
`a55c10b3fbccc746c249ce70aba0fd9a7bc7554a`; Excel/bootstrap завершает T3.

При documentary void постоянный detail и receipt содержат дословно:
«Запись работы аннулирована. Замена в паспорте сохранена».
Исходный applied snapshot не называется текущим паспортом; actor и исторический
исполнитель разделены. Unknown date/duration не подменяются нулём или временем внесения.
Предусмотрены all-invalid rows/full-package/no-op, conflict/retry/pending,
redacted equipment, passport-only owner, archived facts, off/writes_paused.

Source QA и Figma PNG не являются проверкой React/HTTP/PG, keyboard runtime,
200%zoom или полным WCAG-аудитом. Реализация и независимое frontend ревью
следуют после semantic check и готового backend/Excel контракта.

Уточнения semantic check26.10: M09 (320) — резюме перед раскрытием, с явной кнопкой
«Раскрыть полный diff». До просмотра всех work fields и обеих установок, включая
старые номиналы и нового изготовителя, acknowledgement и commit disabled.
Полный diff раскрывается в том же workspace; ширина320 не отменяет этот gate.
В форме12 «Причина исправления» без безусловного required: пустая причина не
блокирует prepare. Только material CORRECT требует reason; unchanged CORRECT,
включая неизменённый export→import, даёт no-op без причины. Исправление voided
по-прежнему не предлагается. Подробнее — в scoped спецификации.
T3 wire freeze `38c40105c4f882594285218debd9b1e67eb56d1b` уточняет: неизменённый
CORRECT экспортированной voided записи разрешён как no-op без reason; материальный
voided change —409 work_voided. Это не добавляет UI-действие исправления voided.
Причина Excel-исправления приходит в row issues field=meta.correction_reason,
в единственном meta ключе книги; unchanged export roundtrip не требует заполнения.
## Справочная принадлежность · 26.10.2026

Небольшое дополнение прежних create/edit/profile/list/tree: источники и поведение
описаны в [DESIGN](../DESIGN.md#справочная-принадлежность-сотрудника--26102026).
Форма сохраняет legacy-поля и добавляет два очищаемых Select по отдельному
management справочнику. Canonical display применяется также к Preview/readback;
write DTO не содержит reference_names. Смена рабочего НГДУ не вызывает scope
pending и не меняет права. Дерево проверяет signed IDs и parent relationship,
сохраняя layout/camera. Неизвестная новая пара422 и profile409 сохраняют draft.

Проверки кода: `tests/employee-workplaces.test.mjs` — сериализация, signed границы,
capability нового/старого сервера, пары, pending/error/403, сохранённые подписи,
field errors и отдельный abortable transport; `organization-tree.test.mjs` —
metadata/null-ЦДНГ/legacy и прежняя механика. Это source/component-contract QA;
интегрированный браузерный прогон Light/Dark,390/320, keyboard/reduced motion и
pan/zoom/collapse выполняется отдельно на изолированном стенде до runtime-приёмки.

## FEEDBACK27 · 27.10.2026

Обновлённый source — [DESIGN](../DESIGN.md), раздел «Исправления стенда». Дополнительные responsive источники: [rail1024](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1226-7484), [notifications390](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1226-7681), [320](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1226-8077), [graph390](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1226-7885), [nav768](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1226-8000), [account/interaction states](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1226-8148). Основные Light frames прочитаны через design context со screenshots до реализации. Existing Pulse SVG/Ant icons, tokens и TABLE-UX переиспользованы.

React: responsive shell в потоке; отдельная страница уведомлений с тем же controller, без drawer; footer profile/dropdown; People create → существующий user editor; System roles/groups; локальный graph drag/keyboard/pointer alternative/reset; real run history и explicit snapshot reader; overview typed column filters/multisort. Audit page/route/nav удалены, backend internal audit не изменяется. Connector хранится и настраивается через обычную строку источника, без отдельной вкладки.

Run DTO additive: state queued/running/success/failed, enqueued_at, execution_started_at, snapshot_id, failure_reason_code. Legacy status сохраняется. Queue wait не прибавляется к execution duration. Серверные counts/null/0 и actual snapshot links сохранены; historical result не читается через latest fallback. `/ml/runs` limit1000 — ограниченная загруженная история, не обещание полной серверной выборки.

Координатор выполняет браузерную проверку через CUA: Light/Dark1440/1200/1024/991/768/390/320,200%zoom, keyboard/menu/logout, notifications read/open/filter/target/back/private boundary, graph drag/keyboard/buttons/pan/zoom/reset без mutation запросов, actual run states/snapshot permissions, People create/System roles/groups, overview TABLE-UX. Unit/component и TypeScript/build сами по себе не являются visual/runtime PASS; результаты проверок передаются отдельным отчётом задачи.

### Уточнённые границы поведения

Desktop/rail оболочка явно сохраняет горизонтальную композицию; mobile override переводит её в поток. Список сотрудников и профиль имеют переход «Редактировать» только при `users.update`, с исходным строковым ID и прежним managed editor. Пользователи без этого права видят профиль без действия записи.

Обычный рассчитанный результат, включая риск0 и tier=null, имеет нейтральную подпись «Рассчитано» в строке и объяснении. Фильтр основания читает тот же основной текст правил, который отображается в строке. История расчётов при подтверждённом401/403 закрывает список и выбранный снимок, отменяет и удаляет только свои scoped reads, перепроверяет сеанс; поздние ответы прежнего разрешения не возвращают данные. Повторная проверка доступа выполняется явно.

Keyboard/tap перемещение оргкарточки раскрывает её handle в пределах canvas на50/100/200%; pointer drag не получает принудительного центрирования. Escape восстанавливает геометрию и видимость handle. Вход в историю расчётов фокусирует h1 однократно; polling и фильтры не переносят фокус.

### Проверка связи последнего окна · T9

Существующие обзор, таблицы и пояснение показывают optional проверку связи того
же последнего окна, что latest_risk. `last_window_data_ok` отсутствует/null в старом
снимке — «Нет результата проверки связи»; false сохраняется, true допускает
findings других правил. Только bool подтверждает наличие проверки. Это не
полнота каналов, не текущая связь и не качество модели; риск, ярус и peak explanation
остаются независимыми. Сводка считает только известные проверки в знаменателе,
неизвестные результаты показывает отдельно. Нового layout/Figma frame нет.

### Browser routes сотрудников · 28.10.2026

Канонические адреса: `/users`, `/users/:id`, `/users/new`, `/users/:id/edit`.
Legacy `/people/*` и `/system/access/users/*` содержат только redirect, сохраняющий
суффикс, query, hash и history state. Приватность списка/профиля и отдельный барьер
users.read для редактора сохранены; API `/api/v1/people` и private query keys прежние.
Файлы PeoplePage/peopleApi не переименованы. Макет и Figma-узлы не меняются из-за URL.


### Редактор сотрудника · 28.10.2026

Источник этой локальной корректировки — три скриншота пользователя от 28.10.2026, согласованные координатором с designer и architect-analyst; новых Figma-узлов нет. Desktop: две равные колонки, gap 20 px, align-items/start и max-width:none у карточек; закрытая карточка 86 px (20 + 44 + 20 + 2), соседняя высота независима. До 900 px — одна колонка; внутренние группы переходят в одну колонку при ширине карточки до 420 px. Native default-open details остаются независимыми, потомки не размонтируются. Персональные данные содержат одно существующее поле имени; структурное подразделение включает должность, текстовые поля и справочные НГДУ/ЦДНГ; руководитель — отдельная группа. В «Доступе» сохранены scope, legacy/none/errors, роли, группы и «Получены через группы»; удалены итоговые права с кнопкой и статические access-note пояснения этого раздела. Preview/Apply и серверные guards не менялись. Браузерная проверка и доказательства находятся во внешнем отчёте USER-EDITOR-20261028.


### Уточнение персональных данных · 28.10.2026

Прямое уточнение пользователя добавляет Имя / Фамилия, Отчество / Дата рождения (две внутренние колонки, одна на узком экране). DatePicker показывает ДД.ММ.ГГГГ, сохраняет nullable YYYY-MM-DD без часового пояса и запрещает даты после текущего UTC-дня; некорректный ручной ввод блокирует сохранение. Старое имя не разбирается; при пустых частях показывается «Сохранённое имя». Изменение частей формирует отображаемое Фамилия Имя Отчество, очистка всех сохраняет старое отображаемое имя. Добавочные поля передаются только в управляемом профиле и его предпросмотре; безопасный справочник коллег дату рождения не раскрывает.

В редакторе оба шага прежнего Preview/Apply подписаны «Сохранить». Синяя кнопка «← Все сотрудники» сохраняет защиту черновика; сохранённое имя под заголовком ведёт через RouterLink к профилю по access_id. Кнопка сохранения компактна на desktop и занимает ширину на mobile.

### Read-only профиль · 01.11.2026

Источник и состояния — [DESIGN](../DESIGN.md#просмотр-профиля-сотрудника--01112026).
Переиспользованы UserEditorSection, EmployeeProfileFields, Ant Input/Select/Checkbox
и прежняя сетка. Явный readOnly закрывает options-запросы и cached-error retry UI,
скрывает пароль/очистку; scope виден с `users.read` без assign. Отдельный safe
renderer перечисляет только поля people DTO, не создаёт фиктивный Account.
Руководитель сохраняет безопасную ссылку/должность/неактивность внутри «Сотрудник».
GET профиль/Account/catalog принимают AbortSignal; query keys содержат epoch/id,
а managed cache используется только при текущем разрешении, успехе и совпадении ID.
Preview/Apply редактора остаётся прежним. Component/transport проверки:
`tests/user-profile-readonly.test.mjs`; визуальная проверка Light/Dark/узких
экранов, клавиатуры и сворачивания фиксируется координатором отдельно.

### Фиксированная высота ролей и групп · 01.11.2026

[Источник](../DESIGN.md#компактные-назначения--01112026): устойчивая общая
AssignmentPresentation хранит локальное раскрытие выше исчезающего placeholder.
Collapsed —44px/nowrap/ellipsis и `maxTagCount="responsive"`; expanded — все теги,
auto-height/wrap полных названий. «+N» больше не открывает Popover/options menu.
Кнопка «Свернуть» под полем находится вне disabled Select; post-commit focus
переводится на неё, collapse возвращает фокус на видимый counter или поле.
Escape на collapse сворачивает; Escape/IME поискового input не сворачивают теги.
Стили ограничены assignment: остальные Select и соседние поля сохраняются.
Readonly SavedAssignments отделён от query/options, disabled и full IDs неизменны;
в редакторе остаются поиск, пагинация, снятие отдельных тегов и Preview/Apply.
Проверки `assignment-inline`, `assignment-overflow`, `assignment-checkboxes`
покрывают состояние/события/фокус/значения; реальная геометрия и темы проверяются
координатором отдельно по1304:7637 и1304:7727.


### Подгрузка вариантов назначений · 04.11.2026

Источник — [первые пять](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1308-7686),
[подгрузка](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1308-7712),
[ошибка следующей порции](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1308-7738),
[поиск Dark mobile](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1308-7764)
и [пустой поиск](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1308-7783).
Редакторский AssignmentSelector получает первые5 вариантов, затем следующие5 по
намерению прокрутить нижнюю границу или ArrowDown на последнем варианте. Отдельный
infinite reader сохраняет cursor/revision, отменяет прежний поиск и отделяет
kind/privateEpoch. Ввод виден сразу, серверный поиск отложен на250ms; IME не
публикует промежуточный запрос. Сервер ищет по названию и описанию.

Options содержат только принятые серверные страницы без повторных ID. Полный
массив выбранных ID и подписи тегов сохраняются независимо от выдачи через
labelRender. Строки имеют минимум44px и перенос названий20px, viewport до220px;
загрузка/ошибка находятся в том же scroll content и не выбираются. Ручных
«Назад/Далее» и счётчика здесь нет. Ошибка следующей порции сохраняет список и
ждёт явного «Повторить» с тем же cursor;409 требует обновления с первой страницы,
403 закрывает варианты до восстановления доступа. После append активный ID
восстанавливается штатной mousemove-активацией rc-select без выбора и смены фокуса.
Общие useAccessPage/PageControls других панелей, readonly-поля, inline раскрытие
тегов и Preview/Apply сохраняют прежнее поведение.

### Отчётные ссылки и одинаковые действия · 04.11.2026

Источник — [1284:7239](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1284-7239),
desktop Light7245/Dark7299 и mobile7281/7331. Export/Copy32px desktop,
44px до767px и на coarse/touch, SVG16px; utility120px и gap8px сохранены.
Ant Button/Tooltip используют прежние токены; Tab/Enter/Space, aria-label,
manual-copy Modal/focus return остаются общими. На загрузке маска блокирует
данные таблицы, сохраняя доступ к Copy; обычная ошибка показывает feedback.

Общие adapters по-прежнему opt-in. Владелец каждого отчёта задаёт read-политику;
useTableState создаёт ссылку с query/sort/pageSize и адресуемым контекстом
(см. DESIGN). Вложенные Equipment/Work read modes синхронизированы с URL,
work ID загружается отдельным защищённым GET и сверяется с well ID. Телеметрия
восстанавливает period/channels/zoom до defaults; суточный pinned range читает
указанную версию dataset. Static saved results сохраняют исходный порядок.
Не сериализуются draft, server cursor/revision, candidates и preview.

## WO-R1 — эксплуатационные отчёты (04.11.2026)

Новый scoped source: [За период Light1312:7732](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1312-7732),
[На момент1313:8037](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1313-8037),
[Timeline1313:8403](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1313-8403),
[Форма1313:8589](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1313-8589),
[Пять команд/состояния1313:8704](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1313-8704).
Dark1314:8291, mobile1314:7879; полный node map — в внешней передаче задачи.

React `/operating-reports` использует текущие shell, PulseTable и токены.
API даёт50/page (макетные значения иллюстративны), отдельные ID/номер controls
следуют singular field binding существующей таблицы. Сводки/группы/Excel —
серверные, только manual intervals, без inference из работ или телеметрии.

Согласованная адаптация: специфическая работа открывается existing same-well GET
в read-only WorkRecordDetails с подписью «текущая запись на момент открытия»,
вне frozen report/Excel; общего deep-link на work ID в старом WO-X нет.
Общая ссылка работ использует `tab=history&history_mode=works`.
Runtime visual QA и единое независимое ревью выполняются отдельно;
этот источник и сборка не означают публикацию или выдачу production grants.

User override04.11.2026: для пункта «Эксплуатация» согласована `ControlOutlined`
(контурные регуляторы) вместо `BarChartOutlined`; designer и architect-analyst
подтвердили замену. «Аналитика» сохраняет `BarChartOutlined`. Live Figma в этой
узкой правке не изменялась; остальная навигация и поведение сохранены.

### Упрощение WO-R1 · 06.11.2026

По явному поручению пользователя и согласованной передаче designer/architect-analyst
отчёт читается автоматически: пустые границы — current, две валидные — period,
частичные/неверные — отмена прежнего read без подстановки периода. Два стандартных
Ant DatePicker(showTime), общий «Период · МСК», DD.MM.YYYY HH:mm, по220px desktop
и вертикально100% mobile. Scoped popup складывает calendar/time на узком экране.
Нетронутые границы shared links сохраняют исходные микросекунды; изменённая граница
выражает выбранную минуту МСК. Live Figma этой узкой user override не изменялась.

Убраны ручное формирование, refresh (включая служебную строку только этой таблицы),
mode buttons, server-snapshot/оргструктурные пояснения, нижние notice/export note/groups
и математическое пояснение сводки. Сводка и колонные фильтры остаются серверными.
Новый query после300ms отменяет предыдущий read/page; invalid controls скрывают
устаревшие строки/итоги и блокируют Excel. После write автоматически читается новый
отчёт с сохранением квитанции. Report/source_changed получает один fresh read,
без автоматического повторения Excel. Права, ручные команды, revision-conflict,
точные retry envelopes и frozen context detail/pages/Excel сохраняются.

### WO-R1 табличные controls · 06.11.2026

По следующему явному уточнению пользователя возвращён ReloadOutlined только в
служебную строку колонных фильтров, без верхнего refresh. Operating server table
использует opt-in стандартную Ant Pagination с номерами и pageSize10/20/50/100,
default50. Переход — один page_number read с frozen query/view; смена размера,
условий или refresh — новая страница1/new view. Номер принимается после успешного
ответа; pending блокирует повторный переход/размер/refresh/Excel. Другие cursor
server tables и local pagination сохраняются.

Архив перенесён из headercheckbox в колонку после ЦДНГ: Да/Нет по archived_at,
boolean filter defaultНет, clearВсе. Фильтр archived/in передаётся серверу при
include_archived=true; totals/detail/Excel используют ту же полную выборку.
Legacy ссылки archive=false/true восстанавливаются как Нет/Все; explicit archived
filter имеет приоритет. Новые ссылки сохраняют pageSize и настоящий boolean filter.
Standalone общее N и повторный footer таблицы убраны; четыре state metrics/coverage
сохранены. Согласование designer/architect опирается на прежний Pulse kit;
новой live Figma композиции и backend/grant миграций в FE нет.
## UA · Task 9 · 04.11.2026

Реализованы `/work` и `/work/team` с заданиями/доступными результатами и деталь `/work/tasks/:id`. Figma источники: My Light `1321:8357`, Dark `1322:14010`; Team Light `1321:8528`, Dark `1322:14181`; task/form/history states Light `1321:8962`, Dark `1322:14615`; create `1321:8991`, complete `1321:9017`, reason/due/reassign `1321:9031`; policy `1321:9204`. Существующие sidebar208/rail64/header, theme tokens и PulseTable остаются общими.

Новый typed client читает current capabilities/policy, разрешённый employee directory, task history и exact source readers. Формы используют server actions и обязательную заметку без доступного результата. Lost-response retry сохраняет UUID/payload; 409 не подставляет новую revision автоматически. Private epoch и UA generation очищают память/формы, отменяют запросы и отбрасывают поздние ответы. Q1 `check_id` имеет существующий вид `q1_<32 lower hex>`; file review читает bare hex job и точную decimal review revision. Source receipts не получают расширенных прав через UA.

Проверка браузера выполнена с синтетическими перехваченными HTTP-ответами: начало, обязательная заметка, конфликт/сохранение draft/retry UUID; Light/Dark1440, manager1024, mobile390/320 без page overflow. Это проверка frontend и визуальных состояний; она не подтверждает работоспособность backend, реальные grants, PostgreSQL, source ACL или end-to-end приёмку. Полный pixel/WCAG gate всех состояний и 200% zoom остаётся отдельной проверкой с настоящим API. Временные scripts/screenshots хранятся у координатора вне product checkout.

Task 10 отдельно добавляет usage-инструментацию, self/manager usage, `/product/usage` и feedback. Персональный экспорт UA отсутствует; существующие table/export/copy источников не менялись. Независимое frontend-review всего итогового scope назначает координатор после обоих этапов.

## UA · Task10 implementation handoff · 04.11.2026

Добавлены self/manager usage, product report и явный feedback по утверждённому scoped Figma package. Product Light/Dark `1321:8720`/`1322:14373`; summary `1321:9103`; feedback contact off/on/closed `1321:9168`/`1321:9189`/`1321:9198`. Переиспользуются общий PulseTable и theme; UA не получает export/report registry entry. Outcome-панель выбирает функцию локально, без нового server среза.

Instrumentation подключена к именованным source handlers и optional explicit headers; generic HTTP interceptor/route observer отсутствуют. View hook учитывает только успешно загруженное видимое основное содержимое, сохраняет opening identity при рендерах. Token и события живут в памяти, уходят при private epoch/generation/offline/hidden/dispose; retry сохраняет event/intent IDs и исходный domain request_id. Очередь ограничена100/20/2s и тремя retry2/5/15s. Потери возможны и не превращаются в «0 использований» или source success. Глобальный next-read bridge удалён после review: query/cache-driven navigation и Apply учитывают UI-use без attribution произвольному фоновому запросу. Только явно переданные headers конкретной операции связывают read outcome; фиктивных GET нет.

Синтетический Playwright browser run проверил7/28/90/server UTC window, suppression/low_use/insufficient, contact off/null и on/required validation, close/contact removal, Light/Dark1440,390/320 без page overflow и never-collected self summary. Снимки — во внешних артефактах координатора; реальные API/grants/PG/source outcomes и полный keyboard/contrast/reduced-motion/zoom matrix не объявляются принятыми. Единое независимое frontend review и реальная связка принадлежат общему Task11. Точный diff и source-level команды — в отчёте Task10 у координатора.

Исправления UA review FE01–08: readiness видимого содержимого, purpose/cursor справочников, единое завершение по receipt и постоянный recovery, типизированные retry/restart списка/истории, explicit period A/B Apply, единственный main. Строка product table использует native45px геометрию с44px областью нажатия; исходы размещены компактными адаптивными колонками. Self-check и оставшиеся real API/visual ограничения описаны во внешнем frontend-fixes report; scoped recheck reviewer ещё требуется.

## UA · принятая доска и общий UX · 08.11.2026

Источник актуальных доски/preview/mobile — Figma1348:8741/8960/9232/9451; ссылки и визуальные инварианты приведены в DESIGN. Create/edit сохраняют kit Modal по1333:8956/9096 и10109/10249, feedback по1333:9159/9288 и10312/10441, policy по1333:9346/9472 и10499/10625, required notice по1337:9025/9155 и9203/9333. Label «Ответственный» означает прежнего единственного assignee.

`UAController` хранит страницы, ошибки, loading/cursor и request sequence отдельно по статусам. Изменение фильтра/scope/private epoch/generation отменяет старые чтения; matching command receipt обновляет головы всех видимых колонок без оптимистичного переноса. Work-purpose employee search не требует assignment authority; read-only `/ua/task-ngdus` зависит от view/employee и своего поиска. Signed NGDU/reference IDs, включая0/отрицательные, остаются строками. Create/edit используют один полный `well_ids` массив, scoped assignment catalogue, календарную дату по МСК и прежний request identity/409 recovery.

Обычный click/Space карточки открывает shared preview в текущем work URL через canonical `task` query; настоящий href и «Открыть отдельно» ведут `/work/tasks/:id`. Back/Forward меняют открытый preview; close использует явный allowlist work context. Filter/scroll/focus state остаётся в памяти текущего private epoch. Прямой deep route работает без background, с безопасным work fallback. Верхний popup/modal обрабатывает Escape раньше preview. Смена private boundary очищает формы, выбранные значения, columns, background handles и exact readers.

Глобальная «Справка» содержит единственный feedback host и единственный policy host под Auth/UA providers. Обычное закрытие feedback сохраняет in-memory draft/UUID/неизвестный исход; retry повторяет тот же payload, success/явный сброс очищают его. Контакт default off, контекст скважины/задания автоматически не добавляется. Policy доступна глобально при required notice, закрытие не ACK; явный ACK относится к прочитанной текущей версии, fresh capabilities определяют сбор. История сравнивает только saved before/after, раскрывает полный разрешённый snapshot и исходный ISO без подстановки текущей задачи/справочника.

Standalone tests включают точные JSON fixtures из isolated Gin+PG HTTP проверки нового wire. Browser QA использует отдельный synthetic HTTP fixture; он не доказывает реальные grants/PG/source ACL. Фактические runtime evidence и ограничения передаются при приёмке отдельно от этих продуктовых правил.

## UA navigation and feedback visibility · 08.11.2026

Figma additive frames1361:9101/9428,9753/9855,9957/10157,10357/10434 refine navigation and existing table composition. Product CTA is in h1 row and stays independent from product reader permission; Summary/Feedback tabs retain in-memory feedback close UUIDs and pages. Work derives active section from current capabilities before render, including history-only/usage-only scopes; create and view controls belong only to Tasks. Desktop List passes scalar controls through the optional static PulseTable slot; shared geometry/row menu stay in PulseTable. All other table consumers keep their existing default behavior. No API, grants, sort, totals, export or local filtering added.

## HELP · центр справки · 08.11.2026

Реализованы локальный JSON renderer без HTML, поиск полного текста по двум руководствам,
устойчивые адреса статей, честный not-found, копирование ссылки без query и статусы
ошибки/загрузки чанка. Header использует общий HelpMenu с ReadOutlined44×44.
Runtime UAHelpMenu остаётся адаптером к действующим feedback/policy; их provider
и lifecycle сохранены. В canonical этих UA-действий нет, общий menu показывает
руководства. Ссылки на отсутствующие в host checkout разделы скрыты.
Figma: [HELP](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1365-8727).
Browser QA runtime candidate: Light1440/1024/390, Dark1440/1280/320, поиск,
deep refresh/Back/Forward/not-found, mobile оглавление, keyboard menu/Escape,
открытие policy и feedback. Runtime и canonical сборки проверяются отдельно;
визуальное QA canonical оболочки этим свидетельством не подменяется.

## HELP · оболочка документации по прежнему образцу · 08.11.2026

Коррекция по образцу business-handbook: справка использует собственные header76,
sidebar288 с поиском и двумя группами21 статьи и широкую article до1160. Глобальная
навигация продукта внутри `/help` не отображается; «В приложение» возвращает на `/`
с прежними проверками доступа. `/help` и `/help/user-guide` сразу показывают статью
«Начало работы и доступ», `/help/business-guide` — «Назначение системы и границы
применения», сохраняя URL. Копируется каноническая ссылка показанной статьи.
Поиск фильтрует sidebar и выводит результаты в документе; очистка возвращает
содержимое текущего адреса. Используется native system stack образца; Dark —
существующие semantic токены. Содержание JSON, права, модель поиска и menu
feedback/policy не менялись. Новый источник: [Figma HELP reference](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1374-9301),
[mobile390](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1374-9549).

## EXT-05 · отклонение и проверка

В `/operating-reports?view=deviations` пара обозначает источник/ID и оба канала;
измерение и уставка используют исходную единицу, направленная разница — отдельную.
Контекст строки сохраняется сервером. `results.open` и `results.latest_completed`
показываются независимо. UA форма фиксирует единственную скважину источника и
сохраняет выбранного исполнителя при конфликте. Возврат восстанавливает исходный
query/as_of с повторной проверкой доступа. Наблюдение открывает собственные
well/source/channels/from/to/comment; unavailable не заменяется предыдущим рядом.
График использует общие mouse/slider/keyboard границы. Неизвестные единицы наблюдения
явно обозначены; историческая уставка не продлевается произвольно по графику.

## EXT-01/02 · source fields

Администратор меняет поля сохранённого источника отдельным действием в профиле
сопоставления; сырой source mapping workflow сохраняется. Поля `column_enabled`,
`filter_enabled`, `sort_enabled` не зависят друг от друга. Ревизия и полный список
ключей проверяются сервером; перечитывание показывает сравнение, не стирая draft.
Колонки отчёта группируются по источнику; value filters и sort доступны отдельно,
включая скрытые колонки. Qualified labels используются и в активных условиях.
После выбора dropdown закрывается, чтобы Tab установленного rc-select не отменял
уже подтверждённое значение. В period источник-панель объясняет границу и отключена.
Current as_of, source query, legacy query и page size переносятся одной ограниченной
ссылкой; слишком длинная выборка даёт явную ошибку, а не усечённый набор условий.

## TEAM-REPORT · 06.12.2026

Источник — [сводка Light/Dark](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1404-8946),
[хронология](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1403-8761)
и [mobile390](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1404-9273).
В `/work/team?view=report` даты `report_from`/`report_to` включительны для пользователя,
`report_employee` хранит точный ID. API получает следующую календарную дату как
исключительную верхнюю границу. Связанные результаты открываются через поручение
с повторной проверкой доступа. Внешний идентификатор показывается текстом.

Смена периода/сотрудника/поколения UA отменяет старые запросы. Приватный ticket
отбрасывает ответ прежнего сеанса. Detail использует `view_id` сводки и cursor API.
При изменении представления или отзыве доступа прежние строки очищаются, доступно
обновление сводки. Таблица переиспользует общий renderer без новых экспортных действий.
Численная оценка качества остаётся недоступной до сохранения вердикта проверяющего.

## TEAM-RESULT-REVIEW · 06.12.2026

Источник — [очередь](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1407-8789),
[сдача](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1413-9285),
[отчёт](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1407-9007).
`/work/team?view=reviews` хранит отдельный `review_employee`; текущая очередь
не наследует календарный период отчёта. `task` и `submission` открывают preview,
`/work/tasks/:id?submission=:id` — ту же сдачу отдельно. По глубокой ссылке
история продолжается серверными страницами до выбранной сдачи без замены её новой.
Frozen links открываются существующим exact reader с актуальными предметными правами.
Решение accepted сохраняет task revision, returned использует серверный reopen.
При unknown outcome сохраняются request_id и payload, новая команда создаётся
только после явного отказа от прежней. Ввод причины переживает перечитывание 409.
После matching receipt обновляются задача, очередь и сводка.

## FUND-SHORTFALL · 06.12.2026

[Сводка](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1418-8752),
[320](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1420-9033),
[источники](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1423-8745).
`ShortfallReport` читает полный scoped серверный снимок, не обходит WO-G по
скважинам и не пересчитывает сводку. PREP 24.10 в Figma — исторический пример;
начальная дата остаётся реальным вчера по Москве. Missing reasons сохранены,
0 и null различаются. Disabled/empty/error не взаимозаменяемы.

Форма фиксирует исходную скважину; при изменении фильтров её описание сохраняет
первоначальные значения. UAController владеет командой/UUID, повтором и 409.
Закрытие и редактирование блокируются до явного решения о неизвестном результате;
новая операция подписана как возможное дополнительное задание. DatePicker
предотвращает implicit submit по Enter. Приватный epoch и sequence/abort guard
отбрасывают старые ответы. Реальный браузерный сценарий обеих ролей и визуальная
приёмка выполняются координатором отдельно от unit/build/lint gates.

После переключения сортировки успешное чтение возвращает фокус на исходный
заголовок desktop или мобильную кнопку. Намерение отменяется при другом
взаимодействии, смене фильтров/прав, ошибке чтения, уходе со страницы или окна;
завершение запроса не перехватывает фокус пользователя. Для UA сохранение
в процессе, неизвестный результат и конфликт обозначены разными текстами.
До подтверждённого ответа интерфейс сообщает о сохранённом черновике,
без заявления об успешно созданном задании и технических идентификаторов операции.

Во время sort GET сохраняется высота контейнера отчёта: скрытие прежнего среза
не схлопывает страницу и не сбрасывает scrollY на длинном мобильном отчёте.
После ответа исходная кнопка сохраняет относительное положение в viewport,
с ограничением по видимой области. Scroll/wheel/touchmove во время загрузки
отменяют восстановление; смена фильтров не наследует резерв высоты.


## EXT-03 · выбор фонда отклонений

Три Select перед парой сохраняют строковые ID в selection, нормализованном
серверном query, cursor pagination и URL возврата из графика/карточки. Каталог
берётся из полного scoped `/wells`, без ограничения active-only; архив управляется
отдельно. Ошибка каталога сохраняет выбранные ID и не блокирует серверный поиск
или формирование. Числовые unsafe int64 из legacy каталога не предлагаются.
Переход из текущих controls WO-R1 переносит поддерживаемый фонд/as_of и объясняет,
что условия состояния/полей источников не применяются; «только архивные» требует
снять условие перед переходом. Current-only переносится без расширения.
Dropdown закрывается после выбора. Tab при поиске закрывает список без выбора
подсвеченного значения и переводит фокус дальше; Enter подтверждает выбор.
Переход из WO-R1 с неверным моментом RFC3339 блокируется с пояснением, сохраняя
выбранный фонд до исправления момента.
Редактор пары читает отдельный словарь: numeric measurement/setpoint, numeric
measurement для running; атрибуты не подходят. Уставки отбираются по одинаковой
единице, для °C разрешена абсолютная разница. Недоступный словарь блокирует публикацию.
Browser QA выполнено на изолированном API, Light1440/Dark390; область проверки —
новые controls и существующий редактор пары. Полная визуальная приёмка WO-R1
и производственные grants этим не подменяются.

## EXT-04 · самостоятельные наблюдения телеметрии

В существующем ParametersWorkspace добавлена секция по принятому telemetry pattern:
Ant Select/Input/Button/Alert, плоская operating-panel и прежний DeviationGraph
Drawer. Новая палитра и композиция графика не вводились. Конкретный новый Figma
узел для самостоятельного сценария не передан; полное визуальное соответствие
новому макету не заявляется. Источник существующих controls — раздел телеметрии
основного файла Figma; график, поля границ и список наблюдений переиспользованы
из EXT-05. Сверка браузером выполняется координатором на изолированном runtime.

Standalone view не создаёт фиктивную пару отклонений. Safe source catalogue
задаёт source/channels/units/from/to. Каталог и телеметрия требуют отдельных
read permissions; чтение/создание/выгрузка наблюдений не требуют прав заданий.
Source Select и channels Select закрываются при выборе; Tab закрывает popup без
неявного подтверждения подсвеченного пункта и сохраняет native переход фокуса.
Поля RFC3339 доступны с клавиатуры. Сохранённые строки показывают исходные границы,
автора, время регистрации (`recorded_at`) и комментарий. График подсвечивает
выделенный интервал тем же token/opacity, что существующее выделение мышью.
Зоны отсутствующих данных остаются разрывами; предупреждение truncated требует
сократить архив. Empty, catalogue/list errors и недоступный source различаются.
Список/выгрузка фильтруются по источнику; превышение 1000 записей явно объясняется.
Restore исторического наблюдения не зависит от текущего create-каталога:
исходные source/channels/from/to передаются в реальное чтение телеметрии.
Если словарь недоступен, alias сохраняются, неизвестная единица явно обозначена;
ошибка чтения показывается в графике без подмены источника.
После независимого ревью масштаб наблюдения вычисляется из фактически округлённых
микросекундных границ: движение ползунка не может оставить несогласованный raw zoom
и скрыть единственный замер. Координаты графика сравнивают точные времена через
bigint-разницу, поэтому разные микросекунды внутри одной ms не сливаются.
Одиночный фильтр источника использует существующий operating-controls, исключая
вертикальный flex-basis поля при мобильной компоновке.
