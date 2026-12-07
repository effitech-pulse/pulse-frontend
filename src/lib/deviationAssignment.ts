export interface DeviationDraft {
  assignee_id: string;
  due_date: string;
  title: string;
  description: string;
}
export interface DeviationCreate extends DeviationDraft {
  request_id: string;
  context_token: string;
}
/** An uncertain operation retains its immutable payload until explicit abandonment. */
export class DeviationAssignment<T> {
  private input: DeviationCreate | null = null;
  private pending = false;
  private send: (input: DeviationCreate) => Promise<T>;
  private current: () => boolean;
  private uuid: () => string;
  constructor(
    send: (input: DeviationCreate) => Promise<T>,
    current: () => boolean,
    uuid = () => crypto.randomUUID(),
  ) {
    this.send = send;
    this.current = current;
    this.uuid = uuid;
  }
  begin(token: string, draft: DeviationDraft) {
    if (this.pending) throw Error("Ожидается ответ");
    this.input = { ...draft, context_token: token, request_id: this.uuid() };
  }
  async save(): Promise<T | undefined> {
    if (this.pending || !this.input) throw Error("Операция недоступна");
    this.pending = true;
    try {
      const result = await this.send(this.input);
      return this.current() ? result : undefined;
    } finally {
      this.pending = false;
    }
  }
}
