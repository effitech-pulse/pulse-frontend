import { useEffect, useRef, useState } from "react";
import { Alert, Button, Checkbox, Input, Modal, Select, Space } from "antd";
import { useAuth } from "@/auth/AuthProvider";
import {
  sourceFieldsApi,
  type SourceFieldDefinition,
  type SourceFieldDictionary,
} from "@/api/sourceFields";
import { sourceFieldPatches } from "@/lib/sourceFields";
import type { Source } from "@/api/integrations";
import "@/components/operating/OperatingReports.css";
const purposes = {
  measurement: "Измерение",
  setpoint: "Уставка",
  attribute: "Атрибут",
};
const types = {
  number: "Число",
  string: "Текст",
  boolean: "Да / Нет",
  datetime: "Дата и время",
};
export function SourceFieldEditor({
  source,
  onSaved,
}: {
  source: Source;
  onSaved?: () => void;
}) {
  const auth = useAuth(),
    [open, setOpen] = useState(false),
    [base, setBase] = useState<SourceFieldDictionary | null>(null),
    [draft, setDraft] = useState<SourceFieldDefinition[]>([]),
    [compared, setCompared] = useState<SourceFieldDictionary | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [denied, setDenied] = useState(false),
    lock = useRef(false),
    sequence = useRef(0);
  useEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  if (!auth.canFull("integrations.update")) return null;
  const failure = (e: unknown) => {
    const response = (
      e as {
        response?: {
          status: number;
          data?: { code?: string; detail?: string };
        };
      }
    )?.response;
    if ([401, 403, 404].includes(response?.status ?? 0)) {
      setBase(null);
      setDraft([]);
      setCompared(null);
      setDenied(true);
      return "Словарь недоступен. Проверьте права и источник.";
    }
    if (response?.status === 409)
      return response.data?.code === "source_field_semantics_locked" ||
        response.data?.detail === "source_field_semantics_locked"
        ? "После получения истории тип и назначение поля менять нельзя. Черновик сохранён."
        : "Словарь изменён. Черновик сохранён. Перечитайте текущие настройки и сравните их.";
    return "Не удалось сохранить или прочитать словарь. Черновик сохранён.";
  };
  async function read(compare = false) {
    if (lock.current) return;
    const ticket = auth.capturePrivate(),
      seq = ++sequence.current;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await sourceFieldsApi.dictionary(source.id);
      if (!ticket.current() || seq !== sequence.current) return;
      setDenied(false);
      if (compare) setCompared(result);
      else {
        setBase(result);
        setDraft(result.fields);
        setCompared(null);
      }
    } catch (e) {
      if (ticket.current() && seq === sequence.current) setError(failure(e));
    } finally {
      lock.current = false;
      if (ticket.current() && seq === sequence.current) setBusy(false);
    }
  }
  function change(key: string, patch: Partial<SourceFieldDefinition>) {
    setDraft((fields) =>
      fields.map((field) =>
        field.key === key ? { ...field, ...patch } : field,
      ),
    );
  }
  async function save() {
    if (!base || lock.current) return;
    try {
      const fields = sourceFieldPatches(draft);
      const ticket = auth.capturePrivate();
      lock.current = true;
      setBusy(true);
      setError("");
      try {
        const result = await sourceFieldsApi.save(source.id, {
          expected_revision: base.revision,
          fields,
        });
        if (!ticket.current()) return;
        setBase(result);
        setDraft(result.fields);
        setCompared(null);
        setError(
          "Настройки сохранены. Обновите словарь в отчёте, чтобы увидеть изменения.",
        );
        onSaved?.();
      } catch (e) {
        if (ticket.current()) setError(failure(e));
      } finally {
        lock.current = false;
        if (ticket.current()) setBusy(false);
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function acceptCurrent() {
    if (!compared) return;
    const patches = new Map(draft.map((field) => [field.key, field]));
    setDraft(
      compared.fields.map((field) => {
        const own = patches.get(field.key);
        return own
          ? {
              ...field,
              name: own.name,
              type: own.type,
              purpose: own.purpose,
              column_enabled: own.column_enabled,
              filter_enabled: own.filter_enabled,
              sort_enabled: own.sort_enabled,
            }
          : field;
      }),
    );
    setBase(compared);
    setCompared(null);
    setError("Текущая ревизия принята. Проверьте черновик перед сохранением.");
  }
  return (
    <>
      <Button
        disabled={!auth.canFull("integrations.update")}
        onClick={() => {
          setOpen(true);
          if (!base) void read();
        }}
      >
        Настроить поля отчёта
      </Button>
      <Modal
        className="pulse-system-overlay"
        title={`Поля источника · ${source.name}`}
        width={1000}
        open={open}
        footer={null}
        onCancel={() => {
          if (!busy) setOpen(false);
        }}
        destroyOnClose
      >
        <div className="operating-page">
          <p>
            Источник {source.id} · Связь со скважиной:{" "}
            {source.well_identity || "legacy"} / {source.well_field}
          </p>
          <p>
            Настройки колонки, фильтра и сортировки независимы. Единицы и
            привязка изменяются в сопоставлении источника; история защищает
            семантику поля.
          </p>
          {error ? <Alert type="info" message={error} /> : null}
          {busy ? <p role="status">Чтение или сохранение словаря…</p> : null}
          {!busy && !draft.length && !denied ? (
            <p>
              Нет сохранённых полей. Сначала добавьте и сохраните сопоставления
              источника.
            </p>
          ) : null}
          {draft.map((field) => (
            <section className="operating-panel" key={field.key}>
              <h3>
                {field.key} · {field.unit || "Без единицы"}
              </h3>
              <p>
                {field.entity} · {field.binding} / {field.entity_key} · ID{" "}
                {field.field_id}
              </p>
              <div className="operating-controls">
                <label className="operating-field">
                  Отображаемое имя
                  <Input
                    aria-label={`Название поля ${field.key}`}
                    disabled={busy}
                    maxLength={200}
                    value={field.name}
                    onChange={(e) =>
                      change(field.key, { name: e.target.value })
                    }
                  />
                </label>
                <label className="operating-field">
                  Тип
                  <Select
                    aria-label={`Тип поля ${field.key}`}
                    disabled={busy}
                    value={field.type}
                    options={Object.entries(types).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                    onChange={(type) => change(field.key, { type })}
                  />
                </label>
                <label className="operating-field">
                  Назначение
                  <Select
                    aria-label={`Назначение поля ${field.key}`}
                    disabled={busy}
                    value={field.purpose}
                    options={Object.entries(purposes).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                    onChange={(purpose) => change(field.key, { purpose })}
                  />
                </label>
              </div>
              <Space wrap>
                <Checkbox
                  aria-label={`Колонка ${field.key}`}
                  disabled={busy}
                  checked={field.column_enabled}
                  onChange={(e) =>
                    change(field.key, { column_enabled: e.target.checked })
                  }
                >
                  Колонка
                </Checkbox>
                <Checkbox
                  aria-label={`Фильтрация ${field.key}`}
                  disabled={busy}
                  checked={field.filter_enabled}
                  onChange={(e) =>
                    change(field.key, { filter_enabled: e.target.checked })
                  }
                >
                  Фильтрация
                </Checkbox>
                <Checkbox
                  aria-label={`Сортировка ${field.key}`}
                  disabled={busy}
                  checked={field.sort_enabled}
                  onChange={(e) =>
                    change(field.key, { sort_enabled: e.target.checked })
                  }
                >
                  Сортировка
                </Checkbox>
              </Space>
              <p>
                Операторы типа: {field.operators.join(", ") || "Нет"}. При смене
                типа обновятся после сохранения.
              </p>
            </section>
          ))}
          {compared ? (
            <section className="operating-panel">
              <h3>Текущие настройки · ревизия {compared.revision}</h3>
              {compared.fields.map((field) => (
                <p key={field.key}>
                  {field.key}: {field.name} · {types[field.type]} ·{" "}
                  {purposes[field.purpose]} · колонка{" "}
                  {field.column_enabled ? "Да" : "Нет"}, фильтр{" "}
                  {field.filter_enabled ? "Да" : "Нет"}, сортировка{" "}
                  {field.sort_enabled ? "Да" : "Нет"}
                </p>
              ))}
              <Button disabled={busy} onClick={acceptCurrent}>
                Сравнил: использовать текущую ревизию с моим черновиком
              </Button>
            </section>
          ) : null}
          <Space wrap>
            <Button disabled={busy} onClick={() => setOpen(false)}>
              Закрыть
            </Button>
            <Button disabled={busy} onClick={() => void read(!!base)}>
              Перечитать текущие настройки
            </Button>
            <Button
              disabled={busy || !base || denied || !!compared}
              loading={busy}
              type="primary"
              onClick={() => void save()}
            >
              Сохранить поля
            </Button>
          </Space>
        </div>
      </Modal>
    </>
  );
}
