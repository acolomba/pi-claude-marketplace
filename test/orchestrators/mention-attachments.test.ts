import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  appendMentionedFiles,
  NODE_MENTION_FILE_READER,
} from "../../extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts";
import { pdfDocument } from "../../features/lib/pdf-document.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { MentionFileReader } from "../../extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts";
import type { InputEvent } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CWD = "/work";
const HOME = "/home/ada";
const LIMIT = 262_144;

/** The fill of a text that names no option. */
const AS_WRITTEN = (text: string): string => text;

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * A reader over in-memory files, all regular, that records each `stat` and
 * each `read` with the byte count asked; a path it does not hold rejects.
 */
function createMentionFiles(files: Readonly<Record<string, string>>): {
  readonly asked: string[];
  readonly reader: MentionFileReader;
} {
  const asked: string[] = [];
  return {
    asked,
    reader: {
      stat: (file) => {
        asked.push(`stat ${file}`);
        const content = files[file];
        return content === undefined
          ? Promise.reject(
              Object.assign(new Error(`ENOENT: no such file, stat '${file}'`), { code: "ENOENT" }),
            )
          : Promise.resolve({ isFile: true, size: bytesOf(content).length });
      },
      read: (file, maxBytes) => {
        asked.push(`read ${file} ${maxBytes}`);
        return Promise.resolve(bytesOf(files[file] ?? "").subarray(0, maxBytes));
      },
      homeDir: () => HOME,
    },
  };
}

/** The Node reader with each file it reads recorded in `reads`. */
function recordingNodeReader(reads: string[]): MentionFileReader {
  return {
    ...NODE_MENTION_FILE_READER,
    read: (file, maxBytes) => {
      reads.push(file);
      return NODE_MENTION_FILE_READER.read(file, maxBytes);
    },
  };
}

describe("appendMentionedFiles", () => {
  test("delivers a PNG as image content and skips an invalid picture", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-image-");
    const png =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQI12P4z8DwHwAFAAH/cpxSZwAAAABJRU5ErkJggg==";
    const bytes = Buffer.from(png, "base64");
    await writeFile(path.join(cwd, "picture.png"), bytes);
    await writeFile(path.join(cwd, "bad.png"), bytes.subarray(0, 20));
    await writeFile(path.join(cwd, "unknown"), Buffer.from([0]));
    const images: NonNullable<InputEvent["images"]> = [];
    const body = "Review @bad.png @picture.png @unknown";

    // act
    const text = await appendMentionedFiles(
      { authored: body, rendered: body, cwd, fill: AS_WRITTEN, images },
      NODE_MENTION_FILE_READER,
    );

    // assert
    assert.strictEqual(text, body);
    assert.deepStrictEqual(images, [{ type: "image", data: png, mimeType: "image/png" }]);
  });

  test("attaches a PDF by its header and keeps page and mention order", async () => {
    // arrange
    const files = createMentionFiles({
      "/work/review": pdfDocument(["Introduction.", "Findings."]),
      "/work/next.md": "Done.",
    });

    // act
    const text = await appendMentionedFiles(
      {
        authored: "Read <option> @next.md @review $ARGUMENTS !`echo @printed.pdf`",
        fill: (part) => part.replace("<option>", "@review"),
        rendered: "Read @review @next.md @review @argument.pdf @printed.pdf",
        cwd: CWD,
      },
      files.reader,
    );

    // assert
    assert.strictEqual(
      text,
      "Read @review @next.md @review @argument.pdf @printed.pdf\n\n" +
        '<file name="/work/review">\nIntroduction.\nFindings.\n</file>\n' +
        '<file name="/work/next.md">\nDone.\n</file>',
    );
    assert.deepStrictEqual(files.asked, [
      "stat /work/review",
      "stat /work/next.md",
      "read /work/review 262145",
      "read /work/next.md 262145",
    ]);
  });

  test("skips an unreadable PDF, logs only the cause and keeps the next reference", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const files = createMentionFiles({
      "/work/private.pdf": "%PDF-1.7\nsecret",
      "/work/notes.md": "Notes.",
    });

    // act
    const text = await appendMentionedFiles(
      {
        authored: "@private.pdf @notes.md",
        fill: AS_WRITTEN,
        rendered: "@private.pdf @notes.md",
        cwd: CWD,
      },
      files.reader,
    );

    // assert
    assert.strictEqual(
      text,
      '@private.pdf @notes.md\n\n<file name="/work/notes.md">\nNotes.\n</file>',
    );
    assert.deepStrictEqual(logged, [
      "[mentions] a file mention is skipped: the PDF has no readable text within the limits",
    ]);
  });

  test("skips a PDF that grows past the byte limit after the size check", async () => {
    // arrange
    const files = createMentionFiles({
      "/work/review.pdf": pdfDocument(["One."]).padEnd(LIMIT + 1),
    });
    const reader: MentionFileReader = {
      ...files.reader,
      stat: () => Promise.resolve({ isFile: true, size: LIMIT }),
    };

    // act
    const text = await appendMentionedFiles(
      { authored: "@review.pdf", fill: AS_WRITTEN, rendered: "@review.pdf", cwd: CWD },
      reader,
    );

    // assert
    assert.strictEqual(text, "@review.pdf");
    assert.deepStrictEqual(files.asked, ["read /work/review.pdf 262145"]);
  });

  test("PG-SKILL-01 / D-PG11-05: appends the block of a mentioned file after one blank line", async () => {
    // arrange
    const files = createMentionFiles({ "/work/x.md": "Check.\n" });

    // act
    const text = await appendMentionedFiles(
      {
        authored: "Review @/work/x.md",
        fill: AS_WRITTEN,
        rendered: "Review @/work/x.md now",
        cwd: CWD,
      },
      files.reader,
    );

    // assert
    assert.strictEqual(
      text,
      'Review @/work/x.md now\n\n<file name="/work/x.md">\nCheck.\n\n</file>',
    );
  });

  test("D-PG11-02: scans only the authored text and asks nothing without a mention there", async () => {
    // arrange
    const files = createMentionFiles({ "/work/x.md": "Check." });

    // act
    const text = await appendMentionedFiles(
      { authored: "Review $ARGUMENTS", fill: AS_WRITTEN, rendered: "Review @/work/x.md", cwd: CWD },
      files.reader,
    );

    // assert
    assert.strictEqual(text, "Review @/work/x.md");
    assert.deepStrictEqual(files.asked, []);
  });

  test("D-PG11-04: resolves a relative mention against the session directory", async () => {
    // arrange
    const files = createMentionFiles({ "/work/notes/a.md": "A." });

    // act
    const text = await appendMentionedFiles(
      { authored: "See @notes/a.md", fill: AS_WRITTEN, rendered: "See @notes/a.md", cwd: CWD },
      files.reader,
    );

    // assert
    assert.strictEqual(text, 'See @notes/a.md\n\n<file name="/work/notes/a.md">\nA.\n</file>');
  });

  test("D-PG11-04: resolves a quoted ~ and a leading ~/ against the reader's home directory", async () => {
    // arrange
    const files = createMentionFiles({ "/home/ada/notes.md": "Notes." });

    // act
    const text = await appendMentionedFiles(
      { authored: 'See @~/notes.md and @"~"', fill: AS_WRITTEN, rendered: "See them", cwd: CWD },
      files.reader,
    );

    // assert
    assert.strictEqual(text, 'See them\n\n<file name="/home/ada/notes.md">\nNotes.\n</file>');
    assert.deepStrictEqual(files.asked, [
      "stat /home/ada/notes.md",
      "stat /home/ada",
      "read /home/ada/notes.md 262145",
    ]);
  });

  test("D-PG11-04: does not expand ~ before another user's name", async () => {
    // arrange
    const files = createMentionFiles({});

    // act
    const text = await appendMentionedFiles(
      { authored: "See @~other/x", fill: AS_WRITTEN, rendered: "See @~other/x", cwd: CWD },
      files.reader,
    );

    // assert
    assert.strictEqual(text, "See @~other/x");
    assert.deepStrictEqual(files.asked, ["stat /work/~other/x"]);
  });

  test("D-PG11-04: attaches only the lines that a line range selects", async () => {
    // arrange
    const files = createMentionFiles({ "/work/x.md": "one\ntwo\nthree\n" });

    // act
    const text = await appendMentionedFiles(
      { authored: "See @x.md#L2-3", fill: AS_WRITTEN, rendered: "See it", cwd: CWD },
      files.reader,
    );

    // assert
    assert.strictEqual(text, 'See it\n\n<file name="/work/x.md">\ntwo\nthree\n</file>');
  });

  test("D-PG11-05: keeps mention order when the second read resolves first", async () => {
    // arrange
    let resolveFirst: (bytes: Uint8Array) => void = () => undefined;
    const firstRead = new Promise<Uint8Array>((resolve) => {
      resolveFirst = resolve;
    });
    const reader: MentionFileReader = {
      stat: () => Promise.resolve({ isFile: true, size: 1 }),
      read: (file) =>
        file === "/work/a.md"
          ? firstRead
          : Promise.resolve(bytesOf("B")).finally(() => {
              resolveFirst(bytesOf("A"));
            }),
      homeDir: () => HOME,
    };

    // act
    const text = await appendMentionedFiles(
      { authored: "@a.md @b.md", fill: AS_WRITTEN, rendered: "Both", cwd: CWD },
      reader,
    );

    // assert
    assert.strictEqual(
      text,
      'Both\n\n<file name="/work/a.md">\nA\n</file>\n<file name="/work/b.md">\nB\n</file>',
    );
  });

  test("D-PG11-06: skips a missing file with a debug line that holds no path (D-PO1-09), and keeps the other block", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const files = createMentionFiles({ "/work/ok.md": "Ok." });

    // act
    const text = await appendMentionedFiles(
      { authored: "@missing.md @ok.md", fill: AS_WRITTEN, rendered: "Both", cwd: CWD },
      files.reader,
    );

    // assert
    assert.strictEqual(text, 'Both\n\n<file name="/work/ok.md">\nOk.\n</file>');
    assert.deepStrictEqual(logged, ["[mentions] a file mention is skipped: ENOENT"]);
  });

  for (const { title, failure, cause } of [
    {
      title: "an error with no code",
      failure: new TypeError("/work/locked.md is broken"),
      cause: "TypeError",
    },
    { title: "a value that is no error", failure: "/work/locked.md is broken", cause: "string" },
  ]) {
    test(`D-PG11-06 / D-PO1-09: skips a read that rejects with ${title}, logs only its kind, and keeps the other block`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const files = createMentionFiles({ "/work/locked.md": "Secret.", "/work/ok.md": "Ok." });
      const reader: MentionFileReader = {
        ...files.reader,
        read: (file, maxBytes) =>
          file === "/work/locked.md"
            ? // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- one row covers a rejection that is no error.
              Promise.reject(failure)
            : files.reader.read(file, maxBytes),
      };

      // act
      const text = await appendMentionedFiles(
        { authored: "@locked.md @ok.md", fill: AS_WRITTEN, rendered: "Both", cwd: CWD },
        reader,
      );

      // assert
      assert.strictEqual(text, 'Both\n\n<file name="/work/ok.md">\nOk.\n</file>');
      assert.deepStrictEqual(logged, [`[mentions] a file mention is skipped: ${cause}`]);
    });
  }

  test("D-PO2-04: attaches the file that a filled value names", async () => {
    // arrange
    const files = createMentionFiles({ "/work/x.md": "Check." });

    // act
    const text = await appendMentionedFiles(
      {
        authored: "Follow <m>",
        fill: (part) => part.replace("<m>", "@x.md"),
        rendered: "Follow @x.md",
        cwd: CWD,
      },
      files.reader,
    );

    // assert
    assert.strictEqual(text, 'Follow @x.md\n\n<file name="/work/x.md">\nCheck.\n</file>');
  });

  test("D-PG11-06: skips a file that grew past the limit after its stat, reading one byte over it", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const files = createMentionFiles({ "/work/big.md": "a".repeat(LIMIT + 10) });
    const reader: MentionFileReader = {
      ...files.reader,
      stat: async (file) => {
        await files.reader.stat(file);
        return { isFile: true, size: 10 };
      },
    };

    // act
    const text = await appendMentionedFiles(
      { authored: "@big.md", fill: AS_WRITTEN, rendered: "Big", cwd: CWD },
      reader,
    );

    // assert
    assert.strictEqual(text, "Big");
    assert.deepStrictEqual(files.asked, ["stat /work/big.md", "read /work/big.md 262145"]);
    assert.deepStrictEqual(logged, [
      "[mentions] a file mention is skipped: it is larger than 262144 bytes or holds a NUL byte",
    ]);
  });

  test("lists a mentioned directory once before the next file", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    const dir = path.join(cwd, "dir");
    await mkdir(path.join(dir, "examples"), { recursive: true });
    await writeFile(path.join(dir, "examples", "secret.md"), "Secret.");
    await writeFile(path.join(dir, "Review.md"), "Review.");
    await writeFile(path.join(cwd, "ok.md"), "Ok.");
    const reads: string[] = [];
    const logged = captureDebugLog(t);

    // act
    const text = await appendMentionedFiles(
      { authored: "@dir @ok.md @dir", fill: AS_WRITTEN, rendered: "Both", cwd },
      recordingNodeReader(reads),
    );

    // assert
    assert.strictEqual(
      text,
      `Both\n\n<file name="${dir}">\nexamples/\nReview.md\n</file>\n<file name="${cwd}/ok.md">\nOk.\n</file>`,
    );
    assert.deepStrictEqual(reads, [`${cwd}/ok.md`]);
    assert.deepStrictEqual(logged, []);
  });

  test("skips an unreadable directory from an option and logs only the cause", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const reader: MentionFileReader = {
      ...createMentionFiles({}).reader,
      stat: () =>
        Promise.resolve({
          isFile: false,
          size: 0,
          list: () => Promise.reject(Object.assign(new Error("/work/private"), { code: "EACCES" })),
        }),
    };

    // act
    const text = await appendMentionedFiles(
      {
        authored: "See <m>",
        fill: (part) => part.replace("<m>", "@private"),
        rendered: "See @private",
        cwd: CWD,
      },
      reader,
    );

    // assert
    assert.strictEqual(text, "See @private");
    assert.deepStrictEqual(logged, ["[mentions] a file mention is skipped: EACCES"]);
  });

  test("skips special files without reading them", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const files = createMentionFiles({});
    const reader: MentionFileReader = {
      ...files.reader,
      stat: () => Promise.resolve({ isFile: false, size: 0 }),
    };

    // act
    const text = await appendMentionedFiles(
      { authored: "@pipe", fill: AS_WRITTEN, rendered: "See @pipe", cwd: CWD },
      reader,
    );

    // assert
    assert.strictEqual(text, "See @pipe");
    assert.deepStrictEqual(files.asked, []);
    assert.deepStrictEqual(logged, [
      "[mentions] a file mention is skipped: it is not a regular file",
    ]);
  });

  test("D-PG11-06: skips a file over 262,144 bytes without reading it", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await writeFile(path.join(cwd, "big.md"), "a".repeat(LIMIT + 1));
    await writeFile(path.join(cwd, "ok.md"), "Ok.");
    const reads: string[] = [];
    const logged = captureDebugLog(t);

    // act
    const text = await appendMentionedFiles(
      { authored: "@big.md @ok.md", fill: AS_WRITTEN, rendered: "Both", cwd },
      recordingNodeReader(reads),
    );

    // assert
    assert.strictEqual(text, `Both\n\n<file name="${cwd}/ok.md">\nOk.\n</file>`);
    assert.deepStrictEqual(reads, [`${cwd}/ok.md`]);
    assert.deepStrictEqual(logged, [
      "[mentions] a file mention is skipped: it is larger than 262144 bytes",
    ]);
  });

  test("D-PG11-06: skips a file with a NUL byte and logs no content", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await writeFile(path.join(cwd, "bin.dat"), "secret\u0000bytes");
    await writeFile(path.join(cwd, "ok.md"), "Ok.");
    const logged = captureDebugLog(t);

    // act
    const text = await appendMentionedFiles(
      { authored: "@bin.dat @ok.md", fill: AS_WRITTEN, rendered: "Both", cwd },
      NODE_MENTION_FILE_READER,
    );

    // assert
    assert.strictEqual(text, `Both\n\n<file name="${cwd}/ok.md">\nOk.\n</file>`);
    assert.deepStrictEqual(logged, [
      "[mentions] a file mention is skipped: it is larger than 262144 bytes or holds a NUL byte",
    ]);
  });

  test("D-PG11-06: attaches the target of a symbolic link under the mention's own path", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await writeFile(path.join(cwd, "target.md"), "Target.");
    await symlink(path.join(cwd, "target.md"), path.join(cwd, "link.md"));

    // act
    const text = await appendMentionedFiles(
      { authored: "@link.md", fill: AS_WRITTEN, rendered: "Linked", cwd },
      NODE_MENTION_FILE_READER,
    );

    // assert
    assert.strictEqual(text, `Linked\n\n<file name="${cwd}/link.md">\nTarget.\n</file>`);
  });

  test("lists an empty directory under the name of the link to it", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await mkdir(path.join(cwd, "dir"));
    await symlink(path.join(cwd, "dir"), path.join(cwd, "link"));
    const logged = captureDebugLog(t);

    // act
    const text = await appendMentionedFiles(
      { authored: "@link", fill: AS_WRITTEN, rendered: "Linked", cwd },
      NODE_MENTION_FILE_READER,
    );

    // assert
    assert.strictEqual(text, `Linked\n\n<file name="${cwd}/link">\n(empty directory)\n</file>`);
    assert.deepStrictEqual(logged, []);
  });

  test("D-PG11-06: skips a dangling symbolic link with the error of its stat", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await symlink(path.join(cwd, "gone.md"), path.join(cwd, "link.md"));
    const logged = captureDebugLog(t);

    // act
    const text = await appendMentionedFiles(
      { authored: "@link.md", fill: AS_WRITTEN, rendered: "Linked", cwd },
      NODE_MENTION_FILE_READER,
    );

    // assert
    assert.strictEqual(text, "Linked");
    assert.deepStrictEqual(logged, ["[mentions] a file mention is skipped: ENOENT"]);
  });
});

describe("NODE_MENTION_FILE_READER", () => {
  test("reports a regular file with its size", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await writeFile(path.join(cwd, "x.md"), "abc");

    // act
    const file = await NODE_MENTION_FILE_READER.stat(path.join(cwd, "x.md"));

    // assert
    assert.deepStrictEqual(file, { isFile: true, size: 3 });
  });

  test("stops a directory read at the requested entry count", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await writeFile(path.join(cwd, "x.md"), "abc");
    await writeFile(path.join(cwd, "y.md"), "def");

    // act
    const directory = await NODE_MENTION_FILE_READER.stat(cwd);
    const names = await directory.list?.(1);

    // assert
    assert.strictEqual(directory.isFile, false);
    assert.ok(names?.[0] === "x.md" || names?.[0] === "y.md");
    assert.strictEqual(names.length, 1);
  });

  test("reads at most the asked bytes from the start of a longer file", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await writeFile(path.join(cwd, "x.md"), "abcdef");

    // act
    const bytes = await NODE_MENTION_FILE_READER.read(path.join(cwd, "x.md"), 4);

    // assert
    assert.deepStrictEqual(Buffer.from(bytes), Buffer.from("abcd"));
  });

  test("reads the whole of a file shorter than the asked bytes", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "mention-attachments-");
    await writeFile(path.join(cwd, "x.md"), "ab");

    // act
    const bytes = await NODE_MENTION_FILE_READER.read(path.join(cwd, "x.md"), 4);

    // assert
    assert.deepStrictEqual(Buffer.from(bytes), Buffer.from("ab"));
  });

  test("names the home directory of the process", async (t) => {
    // arrange
    const { home } = await createHermeticEnvironment(t, "mention-attachments-");

    // act
    const homeDir = NODE_MENTION_FILE_READER.homeDir();

    // assert
    assert.strictEqual(homeDir, home);
  });
});
