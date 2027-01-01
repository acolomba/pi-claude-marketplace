/** @fileoverview ZIP files for the plugin archive host and reader tests. */

import { crc32, deflateRawSync } from "node:zlib";

export interface Member {
  readonly name: string;
  readonly text?: string;
  readonly mode?: number;
  readonly encrypted?: boolean;
  readonly size?: number;
  readonly checksum?: number;
}

/** Build a ZIP whose central directory can describe malformed entries. */
export function pluginArchive(members: readonly Member[]): Buffer<ArrayBuffer> {
  const files: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const member of members) {
    const name = Buffer.from(member.name);
    const bytes = Buffer.from(member.text ?? "");
    const compressed = deflateRawSync(bytes);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(member.encrypted ? 1 : 0, 6);
    header.writeUInt16LE(8, 8);
    header.writeUInt32LE(member.checksum ?? crc32(bytes), 14);
    header.writeUInt32LE(compressed.length, 18);
    header.writeUInt32LE(member.size ?? bytes.length, 22);
    header.writeUInt16LE(name.length, 26);
    files.push(header, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(0x0314, 4);
    header.copy(central, 6, 4);
    central.writeUInt32LE((member.mode ?? 0) * 65536, 38);
    central.writeUInt32LE(offset, 42);
    directory.push(central, name);
    offset += header.length + name.length + compressed.length;
  }

  const records = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(members.length, 8);
  end.writeUInt16LE(members.length, 10);
  end.writeUInt32LE(records.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, records, end]);
}
