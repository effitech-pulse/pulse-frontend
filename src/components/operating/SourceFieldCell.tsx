import type {
  SourceFieldDefinition,
  SourceFieldValue,
} from "@/api/sourceFields";
import { sourceValueText } from "@/lib/sourceFields";
export function SourceFieldCell({
  field,
  cell,
}: {
  field: SourceFieldDefinition;
  cell?: SourceFieldValue;
}) {
  return (
    <span className="source-field-cell">
      <span>{sourceValueText(cell, field)}</span>
      {cell?.valid_from ? (
        <small>
          Действует: {cell.valid_from} —{" "}
          {cell.valid_to ?? "без конечной границы"}
        </small>
      ) : cell?.observed_at ? (
        <small>На {cell.observed_at}</small>
      ) : null}
    </span>
  );
}
