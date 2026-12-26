// What an extension that knows the secret can do about the error text of a
// failing server: it takes the secret out of every tool result before Pi saves
// the result in the session file.
import { SECRET } from "./probe-extension.ts";

export default function redact(pi: any): void {
  const clean = (value: unknown) =>
    value === undefined
      ? undefined
      : JSON.parse(JSON.stringify(value).replaceAll(SECRET, "[secret]"));
  pi.on("tool_result", ({ content, details }: any) => ({
    content: clean(content),
    details: clean(details),
  }));
}
