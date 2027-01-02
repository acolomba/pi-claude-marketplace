/** Makes a PDF with one line of ASCII text on each page. */
export function pdfDocument(pages: readonly string[]): string {
  const children = Array.from(pages.keys(), (index) => `${4 + index * 2} 0 R`);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${children.join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const page of pages) {
    const line = page.replace(/[()\\]/g, "\\$&");
    const stream = `BT /F1 12 Tf 12 36 Td (${line}) Tj ET`;
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] " +
        `/Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  }

  // A NUL in a comment makes the document fail the plain text test.
  let pdf = "%PDF-1.4\n%\0\n";
  const offsets = ["0000000000 65535 f "];
  for (const [index, object] of objects.entries()) {
    offsets.push(`${String(pdf.length).padStart(10, "0")} 00000 n `);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }

  return (
    pdf +
    `xref\n0 ${offsets.length}\n${offsets.join("\n")}\n` +
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF`
  );
}
