# Дизайн и передача рабочего интерфейса Pulse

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

## ANA-01 / T0 — конструктор дашбордов, 23.10.2026

**Дизайн готов к реализации.** Пользователь одобрил проект и реализацию по ролям;
designer оформил34 новых editable frames в исходной Figma, architect-analyst
согласовал controls/DTO, scoped options, telemetry bounds и recovery. Это передача
целевого UI, а не утверждение готовности backend, React или browser QA. Прежние
экраны и глобальная дизайн-система не перерисованы.

Файл `km4tIbp3LnMTRrV6yi6Qho`, Light page `0:1`, Dark page `132:270`.
Ссылка для каждого ID: `https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=<id-с-дефисом>`.

| Экран / состояние | Light | Dark |
| --- | --- | --- |
| Список личных дашбордов | `904:2031` | `906:4389` |
| Пустой список / legacy workspace | `904:2154` | `906:4512` |
| Создание с default wells/table | `904:2227` | `906:4585` |
| Просмотр5 datasets/видов | [904:2395](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=904-2395) | [906:4759](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=906-4759) |
| Редактор canvas | `904:2613` | `906:4987` |
| Настройка виджета / preview | [904:2726](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=904-2726) | [906:5102](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=906-5102) |
| Interactions / defaults | `904:2924` | `906:5318` |
| Runtime / reset / clear | `904:3097` | `906:5495` |
| Наборы / виды / поля запроса | `904:3261` | `906:5665` |
| Loading/empty/error/insufficient/forbidden/conflict | `904:3459` | `906:5873` |
| Положение и размер / keyboard | `904:3587` | `906:6001` |
| 1024 px | `904:3728` | `906:6150` |
| 390 px view | `904:3848` | `906:6280` |
| 390 px settings | `904:3963` | `906:6405` |
| Scoped selectors / fixed bounds / null | `907:2401` | `907:5151` |
| Recovery / confirmations | `907:2600` | `907:5348` |
| Все4 сочетания filter/sort | `907:2740` | `907:5486` |

Маршруты: `/analytics` → список, `/analytics/new`, `/analytics/boards/:id`,
`/analytics/boards/:id/edit`. Сохраняется dashboard с1–20 вложенными widgets/layout;
отдельной сущности отчёта нет. Local admin/technologist видят «Личные дашборды»;
legacy — «Дашборды рабочего пространства». Local viewer получает причину
недоступности. Metabase остаётся отдельной прежней областью по старым правам.

Компоненты: существующий kit `741:347`, Button `745:333`, Input `746:330`,
Select `746:397`, Checkbox `746:535`, Toggle `746:599`, Card states `747:340`,
Table row `747:369`, Navigation `749:353`. Новые экраны повторяют Roboto:
Title28/40 Medium, Body14/20 Regular, Label13/19 Medium, Small12/17,
Metric32/45 Medium. Header64/nav224, padding32 (narrow16), gap16, radius4,
Input/Select44, Button40 с touch target44. Label над полем адаптивный и не
сжимается до букв. Деструктивное подтверждение использует Danger.

Источник цветов — существующая коллекция `VariableCollectionId:3:2`,
Light `3:0`, Dark `128:0`, и `src/theme/designTokens.ts`/Ant theme.
Ink/surface:14.39:1 Light и14.23 Dark; muted/surface4.77/7.50;
onAccent/actionPrimary4.55. У muted на Light canvas/selected контраст4.37/4.29:
**новый ANA-01 текст на этих фонах использует ink**, Dark сохраняет muted.
Это локальная роль текста, не изменение глобальных токенов/старых экранов.
В макетах184 Light text nodes исправлены по этому правилу.

Сетка считается по ширине содержимого после навигации и padding:
lg≥1200/12cols, md≥900/8cols, sm<900/4cols, rowHeight32/gap16.
Высота h рядов =32*h+16*(h−1), h8=368. Default chart/tablew6h8,
KPIw3h4; min chart/tablew4h6, KPIw2h3. При viewport1440/1280
содержимое1152/992→md;1024 с rail64 даёт896→sm;390 даёт358→sm.
Макет View иллюстрирует изменённый md layout: KPI(0,0,2,8), line(2,0,6,8),
category(0,8,4,8), histogram(4,8,4,8), table(0,16,8,8).
На1024/390 demo widgets идут одной колонкой w4 без overlap. В view drag
выключен. В edit «Положение и размер» даёт x/y/w/h и кнопки перемещения/
размера с тем же draft. Все3 breakpoint layouts сохраняются явно.
Таблица имеет локальный horizontal scroll со всеми columns; page overflow нет.
Settings последовательно складываются, если form/preview стали бы уже320px.

Пять наборов: wells, incidents, manual_checks, cohort_outcomes, telemetry.
Нет oilfield/pump/depth, external IDs, file jobs, research truth или нового
fund selector. Один widget — один dataset. У telemetry обязательные fixed
`query.where`: один well.id eq и один timestamp range,1well/≤31days/1–8channels,
включая hidden filter channels. Runtime только сужает границы. Русские profiles:
«Накопленные измерения Pulse» / «Архивные часовые отсчёты»; profile/resolution/
basis/lineage видны. Метаданные well текущие; один immutable cohort run/as_of
на загрузку, остальные reads не объявляются общим snapshot.

Для5 видов: line/null gaps/compatible units; category bars≤100; numeric
histogram2–100 bins, default20, полный server input, без повторного client binning;
table rows/aggregate с keyset; KPI ровно1 metric без fictitious trend.
0/false/null/absent различаются. Count_rows empty=0, avg/min/max/sum
без valid values — «Нет данных», insufficient не превращается в нулевой риск.

Control → DTO: fields/metrics/grouping/kind — widget.query; filter/sort switches
независимы в interactions; defaults только edit+save. Runtime filter:null
очищает только изменяемый default, sorts:[] очищает пользовательский порядок;
«Сбросить к начальным» удаляет overrides. Line/histogram/KPI не имеют sort.
Options читаются через узкий `POST /api/v1/analytics/catalog/options`
(field/cohort_run closed union, default20/max100, batch values), только current
scope. Поиск передаётся в body; варианты не обещают наличие фактов. Никаких
admin/raw endpoints или browser N+1. Ввод SQL/формул/owner/actor запрещён.

Preview debounce400ms с abort, max4 widget queries, явное «Обновить», без polling
и тяжёлого auto-retry. Невалидный kind/dataset reset требует подтверждения.
Выход с изменённым draft требует «Остаться»/«Уйти без сохранения».
Title1–120, description0–1000; длинные safe reasons переносятся.

Loading резервирует размер. Empty объясняет фильтры; error предлагает явный retry
и только безопасный X-Request-ID header. Incomplete/limit не показывает partial
aggregate. Insufficient показывает неоценённость и valid/null/absent counts.
Revision409 удерживает разрешённый draft, предлагает явный reload или Copy.
Copy — новый create только из своего валидного по текущему catalog draft,
с can_create и новым стабильным request_id. Catalog409 требует исправления
до save/copy. Idempotency409 не меняет UUID молча; неизвестный итог create
сначала проверяется обновлением списка. Context expiry обновляет все widgets,
draft остаётся только при действующих actor/scope/revision. Logout/401/
private403/404/scope_changed очищают draft/results/options; Copy отсутствует.

Keyboard: skip main, semantic headings, DOM order(y,x), видимый Focus2px/offset2,
labels/aria-describedby/aria-invalid. Layout numbers/buttons заменяют drag;
Enter применяет, Escape отменяет и возвращает focus. Dialog trap focus,
safe initial action, восстановление opener. Status polite/atomic, без ETA;
chart доступен с текстовым резюме и представлением данных, цвет не единственный
носитель смысла. Transition150ms ease-out; reduced motion отключает анимации/
shimmer, count-up и page entrance отсутствуют.

Самопроверка T0:34 frames, editable layers/instances, placeholders0, overflow0
кроме предусмотренного scroll. Исправлены labels, mobile rows, axes,20 bins,
числовое выравнивание, nav «Аналитика», Danger и контраст. Проверены выбранные
Figma renders обеих тем1440/1280/1024/390; это не browser/screen-reader gate.
Продуктовый React на T0 не менялся. Приёмка T7/T8 включает npm test/build,
обе темы/ширины,5datasets,4permissions, null semantics, все recovery и keyboard.

### ANA-01 / T7 — React-реализация, 23.10.2026

- [Список](../src/pages/AnalyticsPage.tsx), [просмотр](../src/pages/AnalyticsBoardPage.tsx),
  [редактор](../src/components/analytics/BoardEditor.tsx), [настройки](../src/components/analytics/WidgetEditor.tsx).
  Прежний [Metabase](../src/components/analytics/LegacyAnalytics.tsx) отделён маршрутом,
  прежние API/права не расширялись.
- [Сетка](../src/components/analytics/BoardGrid.tsx) и
  [layout logic](../src/lib/analyticsLayout.ts): content-width breakpoints 1200/900,
  12/8/4 cols, row32/gap16, pointer и кнопочные изменения проходят общую нормализацию.
- Grid dependency закреплена **react-grid-layout 1.5.4**, MIT, peer React/react-dom
  >=16.3.0; установлен React18.3.1 без upgrade. [Upstream пояснение исправленного
  legacy release](https://github.com/react-grid-layout/react-grid-layout/issues/2269).
  Версия1.5.2 не оставлена в lock: upstream признал лишние файлы в tarballs1.5.0–1.5.3.
- [Результат](../src/components/analytics/WidgetResult.tsx) использует существующие
  @ant-design/charts с ResizeObserver. Серверные bins сохранены; null и отсутствующий
  bucket разрывают линию; unsafe integer metric остаётся точной таблицей. Значения
  доступны клавиатурой через HTML table, включая0/false/null/absent.
- [Проверки](../tests/analytics-layout.test.mjs) и [rendering](../tests/analytics-rendering.test.mjs)
  покрывают layout/keyboard equivalence, ограничения controls, gaps, prebinned
  histogram и точные большие целые. Все штатные npm проверки запускаются standalone.
- Дополнительное workspace evidence (не требуется для сборки):
  [Light1440](../../../artifacts/t7-view-light-1440.png),
  [Dark390](../../../artifacts/t7-view-dark-390.png),
  [Settings390](../../../artifacts/t7-settings-dark-390.png),
  [private403](../../../artifacts/t7-private403-dark.png).
  Это screenshots изолированного UI с **fake HTTP boundaries**, не ответы рабочего API.
  Независимая визуальная сверка и real API gate выполняются координатором/T8.
