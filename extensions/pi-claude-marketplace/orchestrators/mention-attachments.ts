// orchestrators/mention-attachments.ts
//
// PG-SKILL-01: reads the files that a command or skill body mentions and
// appends them to the text the model receives. The caller passes the body as
// the author wrote it, with its variables filled and no argument substituted,
// so no argument and no command output can name a file (D-PG11-02). An option
// value of the user can (D-PO2-04).
//
// A directory contributes its immediate entries and a PDF contributes its
// text in page order (PSKL-04). Plain text must fit the byte limit and hold
// no NUL byte (D-PG11-06). A skipped mention stays in the text. The debug
// log gives only the cause because a path can be an option value (D-PO1-09).
//
// D-PG11-07 / D-PG11-08: `MentionFileReader` is the only way this module
// reaches the filesystem, and each invocation orchestrator injects it. The
// module reads and never writes, so NFR-1 and NFR-10 do not apply. No
// containment rule applies either: the author of the body can already run `!`
// commands in the same invocation (D-CF1-02).

import { open, opendir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

import {
  appendFileBlocks,
  findFileMentions,
  MENTION_DIRECTORY_LIMIT,
  MENTION_FILE_BYTE_LIMIT,
  renderDirectoryBlock,
  renderMentionBlock,
} from "../domain/file-mentions.ts";
import { openLocalPdf, pdfText } from "../platform/pdf-text.ts";
import { detectSupportedImageMimeTypeFromFile, resizeImage } from "../platform/pi-api.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { isErrnoException } from "../shared/errors.ts";

import type { FileMention } from "../domain/file-mentions.ts";
import type { InputEvent } from "../platform/pi-api.ts";
import type { FileHandle } from "node:fs/promises";

/** D-PG11-08: the filesystem reads behind an attachment. */
export interface MentionFileReader {
  /** What `file` is, after following a symbolic link. */
  readonly stat: (file: string) => Promise<{
    readonly isFile: boolean;
    readonly size: number;
    /** Only directories offer a listing. A trailing slash marks each child directory. */
    readonly list?: (limit: number) => Promise<readonly string[]>;
  }>;
  /** At most `maxBytes` bytes from the start of `file`. */
  readonly read: (file: string, maxBytes: number) => Promise<Uint8Array>;
  /** Decodes an image using the same bytes as the bounded read. */
  readonly image?: (
    file: string,
    bytes: Uint8Array,
  ) => Promise<NonNullable<InputEvent["images"]>[number] | undefined>;
  /** The home directory that `~` names. */
  readonly homeDir: () => string;
}

async function fillFrom(handle: FileHandle, buffer: Buffer, offset: number): Promise<number> {
  if (offset === buffer.length) {
    return offset;
  }

  const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, offset);
  return bytesRead === 0 ? offset : fillFrom(handle, buffer, offset + bytesRead);
}

async function readStart(file: string, maxBytes: number): Promise<Uint8Array> {
  const handle = await open(file, "r");
  try {
    const buffer = Buffer.alloc(maxBytes);
    return buffer.subarray(0, await fillFrom(handle, buffer, 0));
  } finally {
    await handle.close();
  }
}

async function listDirectory(directory: string, limit: number): Promise<readonly string[]> {
  const names: string[] = [];
  for await (const entry of await opendir(directory)) {
    names.push(entry.isDirectory() ? `${entry.name}/` : entry.name);
    if (names.length === limit) {
      break;
    }
  }

  return names;
}

/** The reader of a running Pi. */
export const NODE_MENTION_FILE_READER: MentionFileReader = {
  stat: async (file) => {
    const status = await stat(file);
    if (status.isDirectory()) {
      return { isFile: false, size: status.size, list: (limit) => listDirectory(file, limit) };
    }

    return { isFile: status.isFile(), size: status.size };
  },
  read: readStart,
  image: async (file, bytes) => {
    const mime = await detectSupportedImageMimeTypeFromFile(file);
    if (mime === null) {
      return undefined;
    }

    const resized = await resizeImage(bytes, mime);
    return resized === null
      ? undefined
      : { type: "image", data: resized.data, mimeType: resized.mimeType };
  },
  homeDir: homedir,
};

/** D-PG11-04: `~` and a leading `~/` name the home directory; any other path is relative to `cwd`. */
function resolveMention(mentionPath: string, cwd: string, reader: MentionFileReader): string {
  if (mentionPath === "~") {
    return reader.homeDir();
  }

  return mentionPath.startsWith("~/")
    ? path.join(reader.homeDir(), mentionPath.slice(2))
    : path.resolve(cwd, mentionPath);
}

/** The block of a mentioned file, or why the file does not qualify. */
type MentionRead =
  | { readonly block: string }
  | { readonly cause: string }
  | { readonly image: NonNullable<InputEvent["images"]>[number] };

const PDF_HEADER = Buffer.from("%PDF-");

async function readMention(
  file: string,
  mention: FileMention,
  reader: MentionFileReader,
): Promise<MentionRead> {
  const status = await reader.stat(file);
  if (status.list !== undefined) {
    // One extra entry tells us whether the listing fits.
    const names = await status.list(MENTION_DIRECTORY_LIMIT + 1);
    return { block: renderDirectoryBlock(file, names) };
  }

  if (!status.isFile) {
    return { cause: "it is not a regular file" };
  }

  if (status.size > MENTION_FILE_BYTE_LIMIT) {
    return { cause: `it is larger than ${MENTION_FILE_BYTE_LIMIT} bytes` };
  }

  // One byte over the limit tells a file that grew after the `stat` from one that fits.
  const bytes = await reader.read(file, MENTION_FILE_BYTE_LIMIT + 1);
  const content =
    bytes.length <= MENTION_FILE_BYTE_LIMIT &&
    PDF_HEADER.equals(bytes.subarray(0, PDF_HEADER.length))
      ? await openLocalPdf(bytes)
          .then((pdf) => pdfText(pdf, MENTION_FILE_BYTE_LIMIT))
          .catch(() => undefined)
      : bytes;
  if (content === undefined) {
    return { cause: "the PDF has no readable text within the limits" };
  }

  if (content.length <= MENTION_FILE_BYTE_LIMIT && content.includes(0)) {
    const image = await reader.image?.(file, content);
    if (image !== undefined) {
      return { image };
    }
  }

  const block = renderMentionBlock(file, content, mention);
  return block === undefined
    ? { cause: `it is larger than ${MENTION_FILE_BYTE_LIMIT} bytes or holds a NUL byte` }
    : { block };
}

/** Why a read failed, without the message, which holds the path. */
function failureCause(err: unknown): string {
  if (isErrnoException(err)) {
    return err.code;
  }

  return err instanceof Error ? err.name : typeof err;
}

/** The file block of one mention, or `undefined` with a debug line when the file does not qualify. */
async function mentionBlock(
  mention: FileMention,
  cwd: string,
  reader: MentionFileReader,
): Promise<MentionRead> {
  let read: MentionRead;
  try {
    read = await readMention(resolveMention(mention.path, cwd, reader), mention, reader);
  } catch (err) {
    read = { cause: failureCause(err) };
  }

  if ("cause" in read) {
    hookDebugLog(`a file mention is skipped: ${read.cause}`, "mentions");
  }

  return read;
}

/** The two texts of a typed start whose mentioned files are attached. */
export interface MentionedText {
  readonly images?: NonNullable<InputEvent["images"]>;
  /** The author's body with no argument substituted, which names the files. */
  readonly authored: string;
  /** Puts the option values into a part of `authored` (D-PO2-04). */
  readonly fill: (text: string) => string;
  /** The text that the file blocks follow. */
  readonly rendered: string;
  readonly cwd: string;
}

/**
 * PG-SKILL-01 / D-PG11-05: `input.rendered` with the file block of each file
 * that `input.authored` mentions, in mention order. The files are read in
 * parallel. A mention that does not qualify gives no block. No read rejects it.
 */
export async function appendMentionedFiles(
  input: MentionedText,
  reader: MentionFileReader,
): Promise<string> {
  const attachments = await Promise.all(
    findFileMentions(input.authored, input.fill).map(async (mention) =>
      mentionBlock(mention, input.cwd, reader),
    ),
  );
  const blocks: string[] = [];
  for (const attachment of attachments) {
    if ("block" in attachment) {
      blocks.push(attachment.block);
    } else if ("image" in attachment) {
      input.images?.push(attachment.image);
    }
  }

  return appendFileBlocks(input.rendered, blocks);
}
