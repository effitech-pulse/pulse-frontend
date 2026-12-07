import {sourceFieldsApi,type SourceFieldDefinition} from "@/api/sourceFields";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
} from "antd";
import { deviationApi, type DeviationPair } from "@/api/deviations";
import type { Source } from "@/api/integrations";
import { useAuth } from "@/auth/AuthProvider";
import { buildDeviationPair, type PairDraft } from "@/lib/deviationPair";
const blank: PairDraft = {
  pair_id: "",
  source_id: "",
  measurement_channel: "",
  setpoint_channel: "",
  direction: "below",
  relative_allowed: false,
  max_age_seconds: 3600,
  running_field: "",
  running_threshold: 0,
  mapping_version: "",
  demo: false,
};
export function DeviationPairSettings({ sources }: { sources: Source[] }) {
  const auth = useAuth(),
    [open, setOpen] = useState(false),
    [pairs, setPairs] = useState<DeviationPair[]>([]),
    [draft, setDraft] = useState<PairDraft>(blank),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    lock = useRef(false);
  const [fields,setFields]=useState<SourceFieldDefinition[]|null>(null);
  const [dictionaryError,setDictionaryError]=useState("");
  const source = sources.find((s) => s.id === draft.source_id);
  useEffect(() => {
    if (!open) return;
    const ticket = auth.capturePrivate(),
      abort = new AbortController();
    void deviationApi
      .catalog(abort.signal)
      .then((data) => {
        if (ticket.current()) setPairs(data.items);
      })
      .catch(() => {
        if (ticket.current() && !abort.signal.aborted)
          setError("Список пар недоступен");
      });
    return () => abort.abort();
  }, [open, auth.privateEpoch]);
  useEffect(()=>{
    setFields(null);setDictionaryError("");
    if(!open||!source)return;
    const ticket=auth.capturePrivate(),abort=new AbortController();
    void sourceFieldsApi.dictionary(source.id,abort.signal).then(result=>{
      if(ticket.current()&&!abort.signal.aborted)setFields(result.fields);
    }).catch(()=>{if(ticket.current()&&!abort.signal.aborted)setDictionaryError("Словарь источника недоступен. Публикация пары недоступна.");});
    return ()=>abort.abort();
  },[open,source?.id,auth.privateEpoch]);
  const measurementUnit=source?.mappings.find(m=>m.parameter===draft.measurement_channel)?.unit;
  const temperature=["°C","C","degC","deg C","Celsius"].includes(measurementUnit??"");
  const eligible=(parameter:string,purpose:SourceFieldDefinition["purpose"])=>fields?.some(f=>f.source_id===source?.id&&f.key===parameter&&f.type==="number"&&f.purpose===purpose)??false;
  if (!auth.canFull("integrations.update")) return null;
  const update = (patch: Partial<PairDraft>) =>
    setDraft((value) => ({ ...value, ...patch }));
  async function save() {
    if (lock.current || !source || !fields) return;
    const ticket = auth.capturePrivate();
    try {
      const input = buildDeviationPair(draft, source, fields);
      lock.current = true;
      setBusy(true);
      setError("");
      await deviationApi.savePair(input);
      if (!ticket.current()) return;
      setPairs((current) => [
        input,
        ...current.filter((p) => p.pair_id !== input.pair_id),
      ]);
      setError(
        "Пара опубликована. Она доступна в отчёте без нового выпуска приложения.",
      );
    } catch (e) {
      if (ticket.current())
        setError(
          e instanceof Error
            ? e.message
            : "Сохранение не подтверждено. Черновик сохранён.",
        );
    } finally {
      lock.current = false;
      if (ticket.current()) setBusy(false);
    }
  }
  return (
    <>
      <Button onClick={() => setOpen(true)}>Настроить пары отклонений</Button>
      <Modal
        className="pulse-system-overlay"
        open={open}
        title="Пары измерений и индивидуальных уставок"
        width={720}
        footer={null}
        destroyOnClose
        onCancel={() => {
          if (!busy) setOpen(false);
        }}
      >
        <Form
          layout="vertical"
          className="pulse-stack"
          disabled={busy}
          onFinish={() => void save()}
        >
          {error ? <Alert type="info" message={error} /> : null}
          {dictionaryError ? <Alert type="warning" message={dictionaryError}/> : null}
          <Form.Item label="Опубликованная пара">
            <Select
              allowClear
              aria-label="Опубликованная пара"
              placeholder="Новая пара"
              value={
                pairs.some((p) => p.pair_id === draft.pair_id)
                  ? draft.pair_id
                  : undefined
              }
              options={pairs.map((p) => ({
                value: p.pair_id,
                label: `${p.pair_id} · ${p.measurement_channel} / ${p.setpoint_channel}`,
              }))}
              onChange={(id) =>
                setDraft(pairs.find((p) => p.pair_id === id) ?? blank)
              }
            />
          </Form.Item>
          <Form.Item label="ID пары" required>
            <Input
              aria-label="ID пары"
              value={draft.pair_id}
              onChange={(e) => update({ pair_id: e.target.value })}
            />
          </Form.Item>
          <Form.Item label="Источник" required>
            <Select
              aria-label="Источник пары"
              value={draft.source_id || undefined}
              options={sources.map((s) => ({ value: s.id, label: s.name }))}
              onChange={(source_id) =>
                update({
                  source_id,
                  measurement_channel: "",
                  setpoint_channel: "",
                  running_field: "",
                })
              }
            />
          </Form.Item>
          <Form.Item label="Измерение из словаря" required>
            <Select
              aria-label="Измерение пары"
              value={draft.measurement_channel || undefined}
              options={source?.mappings
                .filter((m) => !m.is_set && eligible(m.parameter,"measurement"))
                .map((m) => ({
                  value: m.parameter,
                  label: `${m.parameter} · ${m.unit}`,
                }))}
              onChange={(measurement_channel) =>
                update({ measurement_channel, setpoint_channel:"", relative_allowed:false })
              }
            />
          </Form.Item>
          <Form.Item label="Индивидуальная уставка из словаря" required>
            <Select
              aria-label="Уставка пары"
              value={draft.setpoint_channel || undefined}
              options={source?.mappings
                .filter((m) => m.is_set && eligible(m.parameter,"setpoint") && (!measurementUnit || m.unit===measurementUnit))
                .map((m) => ({
                  value: m.parameter,
                  label: `${m.parameter} · ${m.unit}`,
                }))}
              onChange={(setpoint_channel) => update({ setpoint_channel })}
            />
          </Form.Item>
          <Form.Item label="Направление">
            <Select
              aria-label="Направление пары"
              value={draft.direction}
              options={[
                { value: "above", label: "Выше уставки" },
                { value: "below", label: "Ниже уставки" },
              ]}
              onChange={(direction) => update({ direction })}
            />
          </Form.Item>
          <Form.Item label="Канал работающей установки" required>
            <Select
              aria-label="Канал состояния пары"
              value={draft.running_field || undefined}
              options={source?.mappings
                .filter((m) => !m.is_set && eligible(m.parameter,"measurement"))
                .map((m) => ({
                  value: m.parameter,
                  label: `${m.parameter} · ${m.unit}`,
                }))}
              onChange={(running_field) => update({ running_field })}
            />
          </Form.Item>
          <Form.Item label="Работает при значении строго выше">
            <InputNumber
              aria-label="Порог работающей установки"
              value={draft.running_threshold}
              onChange={(value) => update({ running_threshold: value ?? 0 })}
            />
          </Form.Item>
          <Form.Item label="Допустимый возраст измерения, секунд">
            <InputNumber
              min={1}
              max={86400}
              precision={0}
              aria-label="Допустимый возраст измерения"
              value={draft.max_age_seconds}
              onChange={(value) => update({ max_age_seconds: value ?? 0 })}
            />
          </Form.Item>
          <Form.Item label="Версия сопоставления" required>
            <Input
              aria-label="Версия сопоставления пары"
              value={draft.mapping_version}
              onChange={(e) => update({ mapping_version: e.target.value })}
            />
          </Form.Item>
          <Checkbox
            disabled={temperature}
            checked={draft.relative_allowed && !temperature}
            onChange={(e) => update({ relative_allowed: e.target.checked })}
          >
            Шкала допускает относительное отклонение{temperature ? " · для °C доступна абсолютная разница" : ""}
          </Checkbox>
          <Checkbox
            checked={draft.demo}
            onChange={(e) => update({ demo: e.target.checked })}
          >
            Демонстрационные данные
          </Checkbox>
          <p>
            Единицы берутся из словаря. Измерение и уставка должны иметь
            одинаковые канонические единицы.
          </p>
          <Space wrap>
            <Button disabled={busy} onClick={() => setOpen(false)}>
              Закрыть
            </Button>
            <Button disabled={!fields} loading={busy} type="primary" htmlType="submit">
              Опубликовать пару
            </Button>
          </Space>
        </Form>
      </Modal>
    </>
  );
}
