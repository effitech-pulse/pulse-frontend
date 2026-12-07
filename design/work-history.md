# Работы и замены · WO-X-WORKS

Статус26.10.2026: Figma source и T1 draft для semantic check архитектором.
Реализация React/API и включение функции проверяются следующими этапами.
Файл Figma: `km4tIbp3LnMTRrV6yi6Qho`.
[Light source](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-5829) · [Dark source](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17105).
Новые слои находятся только в отдельных группах WO-X-WORKS; исходный паспорт и остальные экраны сохранены.

## Назначение и навигация

В существующем `tab=history` два представления: «История карточки» и «Работы и замены»,
`history_mode=card|works`. Семь top-level вкладок остаются в прежнем порядке.
Без mode/default открывается card при доступном `wells.history.read`; при единственном
`work_records.read` — works. Вкладка История доступна по OR этих read permissions.
Недоступное представление не запрашивается. На mobile в source показан видимый хвост
Ant Tabs после прокрутки к Истории; в DOM сохраняются все семь вкладок, существующие
Arrow/Home/End и автоматическая видимость выбранной вкладки.

`WellHistoryWorkspace` переключает существующий `WellHistoryPanel` и новый
`WorkRecordsPanel({wellId:string})`. Work owner содержит draft/File/preview/digest/UUID/
receipt/pending/AbortController в памяти. История карточки сохраняет свой owner.
Новая форма — inline workspace, а не дополнительная top-level вкладка или новая оболочка.
Query/hash/Back/Forward, точный well ID и состояние посещённых форм сохраняются.

## Карта Figma

Высота макетов показывает scroll content, не высоту viewport. Данные — иллюстрации,
не демо-ответы API. Кнопка в checked-ready preview означает уже подтверждённые warnings;
Excel с закрытым diff показывает disabled commit.

| Поверхность | Light node | Dark node |
| --- | --- | --- |
| 01 · Работы и замены | [1162:5836](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-5836) | [1169:17110](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17110) |
| 02 · Работа: замена насоса | [1162:5985](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-5985) | [1169:18081](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18081) |
| 03 · Добавить выполненную работу | [1162:6137](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-6137) | [1169:17257](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17257) |
| 04 · Архивный факт | [1162:6246](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-6246) | [1169:17362](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17362) |
| 05 · Замена и обновление паспорта | [1162:6402](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-6402) | [1169:19036](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19036) |
| 06 · Проверка работы и замены | [1162:6580](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-6580) | [1169:19174](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19174) |
| 07 · Квитанция операции | [1162:6745](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1162-6745) | [1169:18226](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18226) |
| 08 · Импорт работ из Excel | [1164:5930](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-5930) | [1169:17485](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17485) |
| 09 · Excel: найдены ошибки | [1164:6059](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6059) | [1169:17603](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17603) |
| 10 · Excel: полный пакет изменений | [1164:6183](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6183) | [1169:19334](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19334) |
| 11 · Пакет без изменений | [1164:6321](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6321) | [1169:18343](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18343) |
| 12 · Исправить запись работы | [1164:6441](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6441) | [1169:18460](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18460) |
| 13 · Аннулирование записи работы | [1164:6587](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6587) | [1169:18581](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18581) |
| 14 · Аннулированная работа | [1164:6704](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6704) | [1169:18690](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18690) |
| 15 · Сохранение и восстановление | [1164:6820](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6820) | [1169:19464](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19464) |
| 16 · Доступ и состояния функции | [1164:6952](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-6952) | [1169:17719](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17719) |
| 17 · Архив и доступность записи | [1164:7076](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-7076) | [1169:17841](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17841) |
| 18 · Архивная замена: оборудование и источник | [1164:7200](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-7200) | [1169:17959](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-17959) |
| 19 · История изменений работы | [1164:7351](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-7351) | [1169:18803](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18803) |
| 20 · Замена из паспорта: общий preview | [1164:7465](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-7465) | [1169:19588](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19588) |
| 21 · Загрузка, пустая выборка и ошибка | [1164:7592](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-7592) | [1169:18911](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-18911) |
| 22 · Ошибки формы и поля замены | [1164:7721](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1164-7721) | [1169:19709](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19709) |
| 23 · Сведения операции и состояния управления | [1169:6139](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-6139) | [1169:19824](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19824) |
| M01 · Работы и замены | [1165:6073](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6073) | [1169:19948](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19948) |
| M02 · Работа: замена насоса | [1165:6106](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6106) | [1169:20002](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20002) |
| M03 · Архивный факт | [1165:6144](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6144) | [1169:19975](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-19975) |
| M04 · Проверка работы и замены | [1165:6194](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6194) | [1169:20061](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20061) |
| M05 · Excel: ошибки пакета | [1165:6240](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6240) | [1169:20151](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20151) |
| M06 · Ответ не получен | [1165:6269](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6269) | [1169:20104](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20104) |
| M07 · Аннулированная работа | [1165:6286](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6286) | [1169:20038](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20038) |
| M08 · Внести работу | [1165:6309](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6309) | [1169:20177](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20177) |
| M09 · Проверка замены | [1165:6344](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1165-6344) | [1169:20121](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20121) |
| M10 · Источник и длинные ID | [1169:6266](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-6266) | [1169:20199](https://www.figma.com/design/km4tIbp3LnMTRrV6yi6Qho?node-id=1169-20199) |

## Визуальная система

Существующая Pulse Operate-композиция: Roboto, плоские поверхности, спокойные границы,
радиус4, синий акцент. Новая айдентика, изображения, набор иконок и CSS-библиотека не нужны.
Редактируемые слои Figma используют локальные semantic variables коллекции
`VariableCollectionId:3:2`: Light `3:0`, Dark `128:0`.

| Роль | Figma / код | Значение Light / Dark |
| --- | --- | --- |
| Основной текст | color/ink / designTokens.ink | #1d2b3a / #e5edf7 |
| Вторичный текст на surface | color/muted | #657487 / #9eafc4 |
| Фон workspace | color/canvas | #f3f5f7 / #0c131d |
| Панель / control | color/surface | #ffffff / #141e2b |
| Граница панелей | color/border | #dce3ea / #2d3e53 |
| Акцент / focus | color/blue | #2f6fed / #82adff |
| Primary action / текст | color/actionPrimary + color/onAccent | #2f6fed + #fff в обеих темах |
| Информационный фон | color/selected | #edf3ff / #1d3455 |
| Предупреждение | color/warning + color/warningBg | #986714 + #fff7e7 / #e8bb69 + #342b1c |
| Ошибка | color/danger + color/dangerBg | #b73437 + #fff1f0 / #ff989a + #3a2029 |
| Успех | color/success + color/successBg | #22734d + #edf7f0 / #7bcbA2 + #19322a |
| Отступы | gap / padding / spacing/12,20,24,32 | 8 /16 /12,20,24,32 px |
| Радиус / control | radius / control/44 | 4 /44 px |

Desktop1440: sidebar224 + workspace1216; content padding32, доступная ширина1152.
Панели padding20, gap16; между секциями20. Сопоставление снятого и установленного —
две равные колонки с gap16. 1280/1024 сохраняют существующую responsive оболочку;
контент использует доступную ширину, min-width:0. Ниже768 формы и diff переходят
в одну колонку. На390/320 page padding16, panel padding16, кнопки по ширине
контента, вертикальный gap16; нет фиксированного нижнего footer поверх полей.
Таблица работ на mobile представляет ту же серверную страницу карточками, без
перефильтрации/пересортировки страницы на клиенте. Контрол «Фильтры и сортировка»
раскрывает те же column filter/sort значения, а не другую независимую выборку.

Типографика: page20/28 Medium; section16/24 Medium; body14/20 Regular;
metadata12/18. Существующие text styles Пульс/Body и Пульс/Small сохранены.
Заголовок общего source28 относится к canvas-аннотации. Активная История использует
ink/Medium + синюю линию: blue-on-canvas в Light недостаточен для мелкого текста4.5:1.
На новых поверхностях muted применяется на surface, canvas-подписи — ink.
Hover/pressed остаются существующими Ant variants; focus — видимый2px blue outline
с отступом2px. Цвет дополнен подписью состояния.

Повторно использованные main components: WO-P1 Primary1044:5667,
Secondary5669, Text5671, Danger5673, Disabled5675, Focus5677,
Loading5679, Input5681, Checkbox unchecked5685/checked5688.
Полные ID начинаются с `1044:`; исходный responsive kit не изменён.
Новые панели, строки и diff — editable auto-layout, не изображения.
Компоненты Ant Table/Tabs/Button/Input/Select/DatePicker/Checkbox/Alert и
существующий PulseTable остаются базовыми механизмами реализации.

## Намерения и поля

До ввода пользователь выбирает:
- «Внести выполненную работу / архивный факт» → command `intent=historical_fact`.
  Постоянный текст: **«Текущий состав оборудования не изменится»**.
  Старые замены одного слота допустимы как несколько отдельных фактов, без replay.
- «Внести замену и обновить паспорт» → command `intent=apply_replacement`.
  Work diff и обе стороны паспортной замены показываются до одного commit/receipt.

В первой форме видны вид, описание, даты, длительность. Исполнитель, результат и
документ сгруппированы отдельно. Оборудование и ключи источника раскрываются по
запросу; raw revision/IDs/file SHA/origin не выносятся на первый экран.
Key namespace/key доступны для документного архива, с предупреждением о дублях.
Ручной default `manual:<account_id>` + UUID черновика создаётся один раз.
Excel server template выдаёт `upload:<UUID>` + стабильные ключи строк.
`passport:` зарезервирован сервером, не предлагается для создания через журнал.

| UI | DTO / значение | Правило |
| --- | --- | --- |
| Вид | kind | maintenance/repair/inspection/replacement/other → Обслуживание/Ремонт/Осмотр/Замена/Другая работа |
| Описание | description | Обязательное, ≤512; visible label, multiline при длинном тексте |
| Начало / окончание | started_on/completed_on | ISO date-only или null. В UI DD.MM.YYYY; дата неизвестна — явный checkbox. Не создавать timestamp/полночь |
| Длительность, ч | duration_hours | Decimal string≥0; null неизвестно, «0»/«0.00» →0 ч. Из дат не вычислять |
| Исполнитель работы | performer | Свободный исторический текст≤256; не подставлять current account |
| Результат / документ | result/source_reference | Nullable≤512; длинный текст переносится полностью в detail/diff |
| Автор внесения | server actor/account snapshot, recorded_at | Только сервер, отдельная секция от performer |
| Способ внесения | input_channel | manual/excel → Вручную/Excel; не доказательство достоверности источника |
| Источник / ключ | source_namespace/source_record_key | Opaque strings≤128; immutable, не ID скважины, не Number |
| Слот | slot | pump/motor/control_station → Насос/ПЭД/Станция управления; обязателен replacement |
| Архивное оборудование | old/new document snapshots | Неизвестные model/serial=null. Не создаёт current component/installation IDs |
| Проверенная связь | output effect + equipment | none/existing_installation/existing_replacement/applied_replacement; отдельного wire-поля link_kind нет |
| Состояние записи | state | recorded/voided → Внесена/Аннулирована. Не состояние производства |

Известные даты не позже today в service Location; начало≤окончания.
Для apply дата замены = completed_on, включая явный null с warning.
Известная дата строго позже installed_on снятой установки. При same-day error
дата не переносится автоматически. Exact current component/installation IDs и
expected well/passport revisions — basis owner, не свободный поиск по serial/дате.
Поля новой установки повторяют существующий typed passport:
общие model/manufacturer/serial; насос flow/head/stages; ПЭД power/voltage/current/
frequency; СУ power/voltage/current/min-max frequency. Номиналы не телеметрия.
В detail/diff сохраняется ноль и явно показан null каждого раскрытого поля.

## Проверка, исправление и аннулирование

Preview показывает все command rows, issues(row_key/field/code/severity/message),
`work_diff` и optional `passport_diff`, counts changed/unchanged.
Любая ошибочная строка остаётся видимой с row key, даже без diff.
Отсутствие diff при error не означает no-op. Errors блокируют весь пакет.
Полный diff раскрывает все поля работы и обе установки, включая неизвестные
значения, номиналы и физические даты. Точные технические ID/revisions доступны
в дополнительном разрешённом disclosure. Несколько строк раскрываются независимо.
До просмотра полного diff и acknowledgements всех warnings commit disabled.
Фильтры/страницы локального preview управляют просмотром всего пакета и не меняют commit.

M09 (320px) показывает сокращённое резюме до раскрытия: кнопка «Раскрыть полный diff»
доступна, acknowledgement и «Сохранить обе части» disabled. Раскрытие происходит
в том же workspace и включает все поля работы (вид/описание/начало/окончание/
длительность/исполнитель/результат/документ) и обе установки с датами,
изготовителем, моделью/серийным номером и всеми номиналами выбранного слота.
В частности, старые номиналы и новый изготовитель не пропускаются. Затем доступны
подтверждения предупреждений; commit включается только после полного просмотра
и acknowledgements. Ширина320px не сокращает контракт diff или проверки сохранения.

`correct` требует exact work ID и expected_revision; material correction — причину.
Поле называется «Причина исправления», без безусловной звёздочки. Кнопка «Проверить
исправление» доступна при пустой причине: её отсутствие не блокирует prepare на
клиенте. Сервер определяет наличие материального изменения; material CORRECT без
reason возвращает связанную ошибку, unchanged CORRECT проходит как no-op без reason.
В форме сохраняются три намерения PATCH: untouched→omitted; «Очистить»→null;
введённое значение→value. Unchanged correction получает no-op receipt без новой
revision/provenance. В UI у voided нет действий correct/«восстановить»; неизменённый
records export→import может подтвердить уже voided запись как no-op без reason.
Материальное изменение voided остаётся конфликтом work_voided.
Для applied replacement заблокированы kind, started_on/completed_on, slot,
IDs/link и immutable applied snapshots. Разрешены описание, result, performer,
source_reference и duration. Паспортные correct/void — отдельные прежние действия
по своим правам/revisions; work correct/void не требуют passport history.read.

Documentary void требует reason, preview и warning acknowledgement.
В receipt и постоянном detail связанной работы дословно:
**«Запись работы аннулирована. Замена в паспорте сохранена»**.
Автоматического inverse/восстановления predecessor нет. Снимок исходной операции
не называется текущим паспортом. Переход «Текущий паспорт» — отдельное действие,
только при праве equipment.read; паспортная история требует history.read паспорта.

## Excel и экспорт

Книга `work-history-v1`, строгие sheets meta/works/replacements.
На первом шаге два режима, один mode на книгу:
`archive_facts` — архивные create/correct, replacements пуст;
`apply_replacements` — все строки create replacement, ровно одна replacement row
на row_key, не больше одного apply на well/slot.
Ни mixed mode, ни historical replay, ни импорт void/history не допускаются.
В существующем passport XLSX формат и колонки сохраняются; только новые replace
после activation получают минимальную производную работу и общий preview/receipt.

Create blank→unknown; correct blank→preserve; clear_fields→явный null.
Required description/identity/actions не очищаются. IDs/revisions текстовые,
даты ISO, decimal без float fallback. Export для редактирования — archive_facts/
correct с исходными keys/revision, без повторного физического применения.
Скрытые equipment поля остаются preserve, не clear; неизменённый roundtrip=no-op.
Смена payload для занятого source key даёт409, без неявного upsert.
Повтор исходного create с теми же ключами не отменяет последующие correct/void.

Причина Excel-исправлений задаётся одним ключом `meta.correction_reason` на пакет,
≤512 символов. Она применяется к каждой material CORRECT и показывается в preview;
для разных причин нужны отдельные пакеты. Fixed works headers не расширяются
колонкой reason. При отсутствии причины каждая изменённая correct-строка получает
ошибку с row_key и текстом «Для исправления строки заполните meta.correction_reason»;
весь пакет блокируется. No-op без причины остаётся no-op. Шаблон/export оставляют
meta.correction_reason пустым, последняя историческая причина туда не копируется.
Ручной reason и паспортный change_reason сохраняют свои формы и семантику.
T3 transport freeze `38c40105c4f882594285218debd9b1e67eb56d1b`: row issues
приходят в `detail.issues`, для отсутствующей причины field=`meta.correction_reason`.
Каждая material CORRECT строка сохраняет свой row_key в ошибке.

UI показывает основные пределы:100 скважин,300 работ,2 МиБ. Правила заполнения
содержат300 replacements/30000 actual cells/16 МиБ expanded/64 ZIP entries и
ограничения текста. Серверный parser — authority; браузер не разбирает XLSX
для назначения оборудования и не исправляет revision cells.
Одна ошибка/недоступная скважина блокирует весь пакет, без частичного сохранения.
Импорт загружает весь файл, а не видимую страницу. Export передаёт тот же
server query/ordered sort по всей разрешённой выборке, максимум1000 records/events.
Превышение — явная ошибка без усечения. History export read-only и требует
work.history.read+export. Выбранный File и Blob URLs существуют только в памяти.

## Доступ и состояние функции

| Профиль / состояние | Доступное поведение |
| --- | --- |
| work.read без equipment.read | Work-поля видны; equipment_redacted=true, структурированные ID, snapshots и URL оборудования отсутствуют в DTO/XLSX. Плашка «Сведения об оборудовании недоступны» |
| work.update + work.read | Создание/исправление/void historical_fact; структурированный equipment input дополнительно требует equipment.read |
| Обычный apply | Дополнительно equipment.read+update; при отсутствии хотя бы одного права действие скрыто/объяснено |
| Passport-only owner | Только минимальная производная работа своей replace в своём preview/receipt. Нет произвольного work GET/журнала |
| Read-only | Нет mutation actions; history/export доступны только при собственных permissions |
| Archived well | historical_fact/correct/documentary void разрешены по work.update/current scope; apply/паспортные mutations запрещены |
| active=false без архива | Самостоятельного запрета/состояния «ремонт» из него не выводить |
| Activation off | Новые work mutations недоступны; существующий паспорт работает до cutoff по прежним правилам |
| writes_paused | Работы/receipts читаются; work mutations и passport replace приостановлены; прочие паспортные действия сохраняются |
| Revoke / 401/403/scoped404/logout/epoch change | Private draft/File/preview/receipt/Blob/cache очищаются, requests отменяются, late replies отбрасываются |

Capabilities читаются перед новым joint flow; mode/generation не дают прав.
Не выдавать grants автоматически. Подписи UI не заменяют server authorization.

## Состояния сохранения → DTO/owner

Точный manual wire сверён с backend checkpoint
`a55c10b3fbccc746c249ce70aba0fd9a7bc7554a`. Вход:
`WorkChangeSet {schema_version:"work-history-v1", rows:WorkMutation[]}`.
`action=create|correct|void`, `intent=historical_fact|apply_replacement` — поля команды;
`origin`, `effect`, `actor`, `input_channel` — только выход. Архив без проверенной
связи возвращает `effect=none`, с проверенной связью — existing_installation или
existing_replacement; физически применённая новая замена — `applied_replacement`.
Эти значения не следует переименовывать в historical_fact/apply_replacement в DTO.

Вход replacement использует существующий typed PassportMutation с exact targets
`component_id`/`installation_id` и expected revisions; дату reducer берёт из
`completed_on`, второй независимой даты в форме нет. Новый CREATE preview не имеет
назначенного work ID и server actor: не показывать zero-time recorded_at как дату
внесения и не подставлять аккаунт до квитанции.

Preview: `id`, `digest`, `expires_at`, `generation`, `commands.rows`,
`work_diff[{row_key,before,after}]`, `passport_diff`, `issues`,
`changed_count`/`unchanged_count`. Полный список строится по commands.rows с join
issues/diffs по row_key, чтобы строки без diff не пропадали.
Receipt: `id`, `request_id`, `recorded_at`, `actor`, `input_channel`, counts,
`rows[{row_key,work,passport_preserved}]`, optional typed `passport` receipt.
Warning code `passport_preserved` и receipt flag поддерживают дословный текст void.
Existing passport preview расширен `work_diff`, receipt — `work_rows`.
`equipment.applied_snapshot` — полный исходный PassportDiff before/after; new IDs
до persist могут быть null. В record/history/receipt redacted DTO целиком не имеет
equipment, а не возвращает его поля нулями. Capabilities:
`mode`, `generation`, `activation_id`, `activated_at`; cutoff описывается этими
activation-полями, отдельное выдуманное поле cutoff клиент не читает.
Excel HTTP-контракт зафиксирован T3 в `38c40105c4f882594285218debd9b1e67eb56d1b`;
UI использует серверный workbook parser. Полные backend/resource gates проверяет T3.

| Состояние | UI и действие |
| --- | --- |
| Pending | Один latch; «Сохраняем работу и замену…», повтор/новая операция заблокированы, проценты/ETA отсутствуют |
| Успех | Одна server receipt: row→work/revision/effect, разрешённая passport связь, server actor/time/channel и revisions до/после |
| All no-op | Не показывать «создано». «Получить квитанцию» потребляет preview; исходная запись и её текущие state/revision сохраняются |
| 409 | Draft и clear intent остаются, preview/key сбрасываются. Явное «Перечитать сведения» до нового prepare; для Excel новый server prepare файла |
| 410 | Новая проверка. Если consumed payload с доступным receipt ID — «Открыть квитанцию». Истечение/cancel без commit не создаёт receipt |
| commit_outcome_unknown / сеть / timeout / неопределённый5xx | «Не удалось подтвердить результат операции». Сохранить preview/digest/тот же UUID и повторять тот же commit; новая операция заблокирована |
| commit_not_started / commit_rolled_back | Только доказанный сервером исход; retry тем же UUID, payload не считается потреблённым |
| preview_consumed | Новый key запрещён; получить доступную исходную receipt, не повторять физическую замену |
| 422 | Focusable summary + конкретные inline/row errors. Форма/все исходные строки сохранены |
| 413 /429 | Исправить файл/пределы либо повторить позже/отменить свой preview, без сообщения об успешном сохранении |
| Initial loading | Skeleton с сохранением структуры + одна polite status region |
| Empty / filtered empty | Разные тексты: «Работы ещё не внесены» / «По фильтрам ничего не найдено» |
| Read error | Inline error + повтор; не empty и не выдуманные данные |

Receipt tuple неизменяем до известного результата. Retry того же UUID/digest
возвращает первоначальную квитанцию после актуальной authority-проверки, включая
retired payload/expiry. Обычное изменение draft инвалидирует preview и ключ.
Браузерное обновление теряет локальный draft; UI честно предупреждает об этом
при неизвестном исходе. Серверная receipt остаётся. В URL/storage не сохранять
private payload, filename, digest, UUID или квитанцию.
После успеха — targeted work/passport caches; общий AuthProvider/privateEpoch/
apiClient остаётся единственным owner сеанса.

## Таблицы и доступность

`table.work-records.<exact well id>` и независимый history key; exact ID нельзя
пропускать через Number. Первичный source order completed_on desc/null last + ID,
sort=[] пока пользователь не выбирал сортировку; стрелки/приоритеты только активным
ключам. Цикл asc→desc→none, multi-sort и фильтры по контракту PulseTable.
Server list/history не фильтруются локально поверх страницы. Полный preview —
PulseTable mode=local, query/page в памяти; filter/sort reset page1 с pageSize.
Идентичный query/sort у export. Technical table revision не заменяет work/passport basis.

Tab order: History mode → primary actions → column controls/rows → next page.
Кнопки44px, checkbox целиком44px и visible label. Native inputs/select/date picker;
даты объявляются как даты без времени. Локальный date-only formatter не меняет день.
После неудачной проверки фокус — summary heading/container tabindex=-1,
каждая ошибка ведёт к полю/строке, inline aria-describedby остаётся.
После prepare фокус на heading preview, после commit — heading receipt; cancel
возвращает фокус на исходный trigger в действующей private boundary.
Inline формы не перехватывают Tab. Escape закрывает table popover/disclosure
по существующему Ant поведению; в редакторе возврат сохраняет draft.
Pending/unknown не предлагают начать другое изменение; Escape не превращается
в отмену уже отправленного commit. Нет focus trap вне реального modal/popover.

Loading/pending/retry/result объявляются одной polite/atomic status region;
422 summary/критическая ошибка — alert. Никаких сообщений на каждом blur.
История recorded_at и даты выполнения подписаны отдельно.
Длинные строки/IDs в detail/diff переносятся полностью, min-width:0 и overflow-wrap:anywhere;
ellipsis допускается только в list с доступным полным detail.
При reduced motion убираются shimmer/необязательные transitions, статический статус остаётся.
Форма и diff reflow при200% zoom без горизонтальной прокрутки страницы.
Изменение цвета без текста не является единственным обозначением состояния.

## Приёмка реализации

Figma source QA проверяет только макет. Обязательные FE `npm test`, `npm run lint`,
`npm run build` выполняются исполнителем на его diff. Браузерный gate:
Light/Dark1440/1280/1024/390/320,200%zoom; keyboard/Escape/focus return;
loading/empty/error/forbidden/409/410/pending/unknown retry; permission OR/redaction;
date-only/null/0/exact int64; full error package/no-op; documentary void; оба replacement
entry points и одна квитанция. Реальный API/PG должен подтвердить атомарность,
idempotency, отказ после revoke и экспорт всей выборки. SSR/Figma PNG их не заменяют.
