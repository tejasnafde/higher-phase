// What goes into a report, and the zip it travels in. Adapted from the owner's
// Voidstrike, electron/diagnostics.mjs.
import { crc32, deflateRawSync } from 'node:zlib';

/** Packs files into a plain zip. */
export function buildZip(files) {
  const parts = [];
  const list = [];
  let offset = 0;
  for (const { name, data } of files) {
    const title = Buffer.from(name);
    const body = deflateRawSync(data);
    // Both headers share these 26 bytes: version, UTF-8 names, deflate, no date, checksum, sizes, length of the name.
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(0x0800, 2);
    shared.writeUInt16LE(8, 4);
    shared.writeUInt16LE(0x21, 8);
    shared.writeUInt32LE(crc32(data), 10);
    shared.writeUInt32LE(body.length, 14);
    shared.writeUInt32LE(data.length, 18);
    shared.writeUInt16LE(title.length, 22);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    shared.copy(entry, 6);
    entry.writeUInt32LE(offset, 42);
    list.push(entry, title);
    const head = Buffer.alloc(4);
    head.writeUInt32LE(0x04034b50, 0);
    parts.push(head, shared, title, body);
    offset += 30 + title.length + body.length;
  }
  const size = list.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...list, end]);
}

/** Local time for a file name: 20261229-154210. */
export function stamp(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
}

/** Takes the folders of this machine, and with them the name of its user, out of a text. */
export function stripPaths(text, folders) {
  let out = String(text);
  for (const folder of folders) {
    const slashes = folder.replaceAll('\\', '/');
    for (const form of new Set([folder, slashes, encodeURI(slashes)])) out = out.replaceAll(form, '<folder>');
  }
  return out.replace(/([\\/](?:Users|home)[\\/])[^\\/\s"']+/gi, '$1<user>');
}

/** The cards in the machine, without the rest of what Chromium knows about it. */
export function gpuParts(info) {
  const { glRenderer, glVersion } = info?.auxAttributes ?? {};
  return {
    glRenderer, glVersion,
    cards: (info?.gpuDevice ?? []).map((d) => ({ active: d.active, vendorId: d.vendorId, deviceId: d.deviceId, name: d.deviceString, driver: d.driverVersion })),
  };
}
