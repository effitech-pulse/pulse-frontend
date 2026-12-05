import { useCallback, useEffect, useRef, useState } from "react";
import {
  sourceFieldsApi,
  type SourceFieldDefinition,
} from "@/api/sourceFields";
import { useAuth } from "@/auth/AuthProvider";
export function useSourceFields() {
  const auth = useAuth(),
    latest = useRef(auth);
  latest.current = auth;
  const [fields, setFields] = useState<SourceFieldDefinition[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    sequence = useRef(0),
    abort = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const ticket = latest.current.capturePrivate(),
      seq = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const result = await sourceFieldsApi.catalog(controller.signal);
      if (
        ticket.current() &&
        seq === sequence.current &&
        !controller.signal.aborted
      )
        setFields(result.items);
    } catch {
      if (
        ticket.current() &&
        seq === sequence.current &&
        !controller.signal.aborted
      ) {
        setFields([]);
        setError(
          "Поля источников недоступны. Проверьте права или повторите чтение словаря.",
        );
      }
    } finally {
      if (
        ticket.current() &&
        seq === sequence.current &&
        !controller.signal.aborted
      )
        setLoading(false);
    }
  }, [auth.privateEpoch]);
  useEffect(() => {
    void refresh();
    return () => {
      sequence.current++;
      abort.current?.abort();
    };
  }, [refresh]);
  return { fields, loading, error, refresh };
}
