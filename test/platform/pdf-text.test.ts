import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { openLocalPdf, pdfText } from "../../extensions/pi-claude-marketplace/platform/pdf-text.ts";
import { pdfDocument } from "../../features/lib/pdf-document.ts";

describe("openLocalPdf", () => {
  test("rejects an incomplete document", async () => {
    // arrange
    const bytes = Buffer.from("%PDF-1.7\ninvalid");

    // act & assert
    await assert.rejects(() => openLocalPdf(bytes), { name: "InvalidPDFException" });
  });
});

describe("pdfText", () => {
  test("reads the pages in order without taking ownership of the caller's buffer", async () => {
    // arrange
    const document = pdfDocument(["Opening.", "Closing."]);
    const bytes = new TextEncoder().encode(document);
    const pdf = await openLocalPdf(bytes);
    const task = pdf.loadingTask;

    // act
    const text = await pdfText(pdf, 17);

    // assert
    assert.deepStrictEqual(text, new TextEncoder().encode("Opening.\nClosing."));
    assert.deepStrictEqual(bytes, new TextEncoder().encode(document));
    assert.strictEqual(task.destroyed, true);
  });

  test("counts page breaks toward the byte limit and skips the whole oversized document", async () => {
    // arrange
    const pdf = await openLocalPdf(Buffer.from(pdfDocument(["One", "Two"])));
    const task = pdf.loadingTask;

    // act
    const text = await pdfText(pdf, 6);

    // assert
    assert.strictEqual(text, undefined);
    assert.strictEqual(task.destroyed, true);
  });

  test("closes a PDF that exceeds the page limit before reading any page", async (t) => {
    // arrange
    const pages = Array.from({ length: 101 }, () => "Page");
    const pdf = await openLocalPdf(Buffer.from(pdfDocument(pages)));
    const task = pdf.loadingTask;
    const getPageSpy = t.mock.method(pdf, "getPage");

    // act
    const text = await pdfText(pdf, 1000);

    // assert
    assert.strictEqual(text, undefined);
    assert.strictEqual(task.destroyed, true);
    assert.strictEqual(getPageSpy.mock.callCount(), 0);
  });

  test("skips a document with no text", async () => {
    // arrange
    const pdf = await openLocalPdf(Buffer.from(pdfDocument(["", ""])));
    const task = pdf.loadingTask;

    // act
    const text = await pdfText(pdf, 10);

    // assert
    assert.strictEqual(text, undefined);
    assert.strictEqual(task.destroyed, true);
  });

  test("closes the document if reading a page fails", async (t) => {
    // arrange
    const pdf = await openLocalPdf(Buffer.from(pdfDocument(["One"])));
    const task = pdf.loadingTask;
    t.mock.method(pdf, "getPage", () => Promise.reject(new RangeError("Unreadable page")));

    // act
    await assert.rejects(() => pdfText(pdf, 10), RangeError);

    // assert
    assert.strictEqual(task.destroyed, true);
  });
});
