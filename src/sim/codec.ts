// The state as bytes. Keys are written in alphabetical order, so two equal
// states give equal bytes whatever way their objects were put together.
import type { WorldState } from '../shared/state';

function write(value: unknown, out: string[]): void {
  if (Array.isArray(value)) {
    out.push('[');
    value.forEach((item, i) => {
      if (i > 0) out.push(',');
      write(item, out);
    });
    out.push(']');
  } else if (value !== null && typeof value === 'object') {
    const row = value as Record<string, unknown>;
    out.push('{');
    let first = true;
    for (const key of Object.keys(row).sort()) {
      if (row[key] === undefined) continue;
      out.push(first ? '' : ',', JSON.stringify(key), ':');
      first = false;
      write(row[key], out);
    }
    out.push('}');
  } else out.push(JSON.stringify(value));
}

/** Any plain value as text that does not depend on the order of its keys. Compare terms with this, never with JSON.stringify. */
export function textOf(value: unknown): string {
  const out: string[] = [];
  write(value, out);
  return out.join('');
}

/** The whole state as bytes. */
export function encode(state: WorldState): Uint8Array {
  return new TextEncoder().encode(textOf(state));
}

/** The state back from its bytes. */
export function decode(bytes: Uint8Array): WorldState {
  return JSON.parse(new TextDecoder().decode(bytes)) as WorldState;
}

/** FNV-1a over the bytes, 32 bits, unsigned. */
export function hashBytes(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 1) h = Math.imul(h ^ (bytes[i] as number), 0x01000193);
  return h >>> 0;
}
