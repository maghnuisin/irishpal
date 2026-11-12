/** Read only fully closed top-level JSON strings, never partial prose or nested answer fields. */
export function earlyGuidance(json: string): { taskSummary: string; parentExplanation?: string } | null {
  let rest = json.trimStart();
  if (!rest.startsWith("{")) return null;
  rest = rest.slice(1);
  const fields: Record<string, string> = {};
  const literal = /^"((?:[^"\\]|\\.)*)"/;
  while (rest.length) {
    rest = rest.trimStart();
    const key = literal.exec(rest);
    if (!key) break;
    rest = rest.slice(key[0].length).trimStart();
    if (!rest.startsWith(":")) break;
    rest = rest.slice(1).trimStart();
    const value = literal.exec(rest);
    if (!value) break;
    try { fields[JSON.parse(key[0])] = JSON.parse(value[0]); } catch { return null; }
    rest = rest.slice(value[0].length).trimStart();
    if (!rest.startsWith(",")) break;
    rest = rest.slice(1);
  }
  if (!fields.taskSummary?.trim() || fields.taskSummary.length > 4000) return null;
  return {
    taskSummary: fields.taskSummary,
    ...(fields.parentExplanation?.trim() && fields.parentExplanation.length <= 12000
      ? { parentExplanation: fields.parentExplanation } : {}),
  };
}
