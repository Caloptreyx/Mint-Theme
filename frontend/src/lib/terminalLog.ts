// The console's 'Download log' button: the terminal's buffer as plain text and the file's name. No DOM or core
// imports, so tests/console.test.ts runs it on plain objects.

/** The part of xterm's `IBuffer` the log reads. */
export interface LogBuffer {
  readonly length: number;
  getLine(y: number): { readonly isWrapped: boolean; translateToString(trimRight?: boolean): string } | undefined;
}

/**
 * Every row of the buffer (scrollback and screen), one line each: a row xterm wrapped onto the next joins it (the
 * row before a wrap keeps its trailing spaces, they are part of the line), trailing spaces and the blank rows under
 * the last output are dropped. Ends in a newline unless empty.
 */
export function bufferText(buffer: LogBuffer): string {
  const lines: string[] = [];
  let next = buffer.getLine(0);
  for (let y = 0; y < buffer.length; y++) {
    const line = next;
    next = buffer.getLine(y + 1);
    if (!line) continue;
    const text = line.translateToString(!next?.isWrapped);
    if (line.isWrapped && lines.length > 0) lines[lines.length - 1] += text;
    else lines.push(text);
  }
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.length > 0 ? `${lines.join('\n')}\n` : '';
}

const MAX_NAME = 100;
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * `<server name>-<yyyy-mm-dd-hhmm>.log` in local time. Characters a file system refuses (and control characters)
 * become `-`; leading and trailing dots, dashes and spaces go, so the file is never hidden; an empty name is
 * `console`.
 */
export function logFileName(serverName: string, date: Date): string {
  const name =
    serverName
      // oxlint-disable-next-line no-control-regex -- control characters are among what it replaces
      .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '-')
      .slice(0, MAX_NAME)
      .replace(/^[\s.-]+|[\s.-]+$/g, '') || 'console';
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${name}-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.log`;
}
