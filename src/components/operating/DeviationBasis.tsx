import "./OperatingReports.css";
import type { DeviationContext } from "@/api/deviations";
export function DeviationBasis({ context: c }: { context: DeviationContext }) {
  return (
    <section
      className="operating-panel ua-stack"
      aria-label="Основание отклонения"
    >
      <h3>Основание проверки</h3>
      {c.demo ? <p>Демонстрационный источник</p> : null}
      <p>
        Источник: {c.source_id} · Пара: {c.pair_id}
      </p>
      <p>
        Скважина · ID Pulse {c.well_id} · {c.measurement_channel} /{" "}
        {c.setpoint_channel}
      </p>
      <p>
        Замер: {c.fact} {c.measurement_unit} · Уставка: {c.setpoint}{" "}
        {c.measurement_unit} · Разница:{" "}
        {c.difference.toLocaleString("ru", { maximumFractionDigits: 6 })}{" "}
        {c.query.mode === "percent" ? "%" : c.unit === "%" ? "п.п." : c.unit}
      </p>
      <p>
        Измерено: {c.measured_at} · Качество: {c.quality || "не указано"}
      </p>
      <p>
        Уставка действует: {c.setpoint_valid_from} —{" "}
        {c.setpoint_valid_to ?? "без конечной границы"}
      </p>
      <p>
        Правило: {c.query.direction === "below" ? "ниже" : "выше"} уставки более
        чем на {c.query.threshold}{" "}
        {c.query.mode === "percent" ? "%" : c.unit === "%" ? "п.п." : c.unit} ·
        Срез: {c.query.as_of}
      </p>
    </section>
  );
}
