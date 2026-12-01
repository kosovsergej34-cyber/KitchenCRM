/**
 * Атомарные счётчики номеров документов/заказов.
 * Таблица doc_counters(key, value); инкремент выполняется одним
 * атомарным UPSERT — параллельные запросы получают разные номера.
 *
 * key включает тип и год: "ORD-2026", "INV-2026", "DOG-2026", "PUR-2026".
 */

type RawClient = {
  $queryRaw: <T = unknown>(query: TemplateStringsArray, ...values: unknown[]) => Promise<T>;
};

export async function nextSequence(db: RawClient, scope: string): Promise<number> {
  const rows = await db.$queryRaw<Array<{ value: number | bigint }>>`
    INSERT INTO doc_counters ("key", "value") VALUES (${scope}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = doc_counters."value" + 1
    RETURNING "value"`;
  if (!rows.length) throw new Error(`Counter increment failed for scope ${scope}`);
  return Number(rows[0].value);
}

export function yearScope(prefix: string, date = new Date()): string {
  return `${prefix}-${date.getFullYear()}`;
}
