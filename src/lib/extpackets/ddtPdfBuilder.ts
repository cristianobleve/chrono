import { getRuntimeLanguage, tf, type SupportedLanguage } from "@/i18n/translator";

export interface BuildDdtPdfInput {
  documentNumber: string;
  issueDate: string;
  workspaceName: string;
  projectIdentifier: string;
  projectName: string;
  recipientName: string;
  recipientVat?: string;
  recipientAddress?: string;
  transportReason?: string;
  lang?: SupportedLanguage;
  items: Array<{
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    vatRate: number;
    netAmount: number;
    grossAmount: number;
  }>;
  totals: {
    netTotal: number;
    vatTotal: number;
    grossTotal: number;
    currency: string;
  };
}

function toPdfAscii(text: string): string {
  return String(text || "")
    .replace(/€/g, "EUR")
    .replace(/[àáâãä]/g, "a'")
    .replace(/[èéêë]/g, "e'")
    .replace(/[ìíîï]/g, "i'")
    .replace(/[òóôõö]/g, "o'")
    .replace(/[ùúûü]/g, "u'")
    .replace(/[—–]/g, "-")
    .replace(/[^\x20-\x7E]/g, " ")
    .trim();
}

function truncateLine(text: string, maxLen: number): string {
  const clean = toPdfAscii(text);
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 3))}...`;
}

/**
 * Generates an interactive A4 DDT PDF document (with AcroForm signature fields)
 * asynchronously using pdf-lib, ready for @cristianobleve/pdfvisualizer and @cristianobleve/pdfcompiler.
 */
export async function buildDdtPdfBytes(input: BuildDdtPdfInput): Promise<Uint8Array> {
  const lang = input.lang || getRuntimeLanguage();
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const inkPrimary = rgb(0.07, 0.08, 0.1);
  const inkMuted = rgb(0.42, 0.45, 0.5);
  const lineBorder = rgb(0.84, 0.85, 0.88);
  const cardBg = rgb(0.96, 0.965, 0.975);

  const left = 42;
  const right = 553;
  let y = 795;

  // Header
  page.drawText(toPdfAscii(input.workspaceName || "Chrono Workspace"), {
    x: left,
    y,
    size: 15,
    font: fontBold,
    color: inkPrimary,
  });
  page.drawText(`DDT ${toPdfAscii(input.documentNumber)}`, {
    x: right - 170,
    y,
    size: 13,
    font: fontMono,
    color: inkPrimary,
  });
  y -= 18;

  const projectLabel = tf(lang, "Project", "Commessa");
  const dateLabel = tf(lang, "Date", "Data");
  page.drawText(
    `${projectLabel}: ${toPdfAscii(input.projectIdentifier)} - ${truncateLine(input.projectName, 44)}`,
    { x: left, y, size: 10, font: fontRegular, color: inkMuted }
  );
  page.drawText(`${dateLabel}: ${toPdfAscii(input.issueDate)}`, {
    x: right - 170,
    y,
    size: 10,
    font: fontMono,
    color: inkMuted,
  });
  y -= 26;

  // Recipient & Transport Box
  page.drawRectangle({
    x: left,
    y: y - 54,
    width: right - left,
    height: 60,
    color: cardBg,
    borderColor: lineBorder,
    borderWidth: 1,
  });

  page.drawText(tf(lang, "RECIPIENT", "DESTINATARIO"), {
    x: left + 12,
    y: y - 10,
    size: 8,
    font: fontBold,
    color: inkMuted,
  });
  page.drawText(truncateLine(input.recipientName || tf(lang, "Client", "Cliente"), 45), {
    x: left + 12,
    y: y - 24,
    size: 11,
    font: fontBold,
    color: inkPrimary,
  });
  if (input.recipientVat) {
    const vatPrefix = tf(lang, "VAT / Tax ID", "P.IVA / CF");
    page.drawText(truncateLine(`${vatPrefix}: ${input.recipientVat}`, 44), {
      x: left + 12,
      y: y - 36,
      size: 8.5,
      font: fontMono,
      color: inkMuted,
    });
  }
  if (input.recipientAddress) {
    page.drawText(truncateLine(input.recipientAddress, 48), {
      x: left + 12,
      y: input.recipientVat ? y - 47 : y - 36,
      size: 8.5,
      font: fontRegular,
      color: inkMuted,
    });
  }

  page.drawText(tf(lang, "TRANSPORT REASON", "CAUSALE TRASPORTO"), {
    x: left + 275,
    y: y - 10,
    size: 8,
    font: fontBold,
    color: inkMuted,
  });
  page.drawText(
    truncateLine(input.transportReason || tf(lang, "Supply / Works", "Fornitura / Lavori"), 38),
    {
      x: left + 275,
      y: y - 26,
      size: 10,
      font: fontRegular,
      color: inkPrimary,
    }
  );
  y -= 78;

  // Table Headers
  page.drawText(tf(lang, "ITEM / SERVICE DESCRIPTION", "DESCRIZIONE ARTICOLO / PRESTAZIONE"), {
    x: left,
    y,
    size: 8,
    font: fontBold,
    color: inkMuted,
  });
  page.drawText(tf(lang, "QTY", "QTA"), { x: 325, y, size: 8, font: fontBold, color: inkMuted });
  page.drawText(tf(lang, "PRICE", "PREZZO"), { x: 392, y, size: 8, font: fontBold, color: inkMuted });
  page.drawText(tf(lang, "VAT", "IVA"), { x: 452, y, size: 8, font: fontBold, color: inkMuted });
  page.drawText(tf(lang, "NET", "NETTO"), { x: 500, y, size: 8, font: fontBold, color: inkMuted });
  y -= 8;
  page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: lineBorder });
  y -= 16;

  for (const item of input.items.slice(0, 18)) {
    page.drawText(truncateLine(item.description, 48), {
      x: left,
      y,
      size: 9.5,
      font: fontRegular,
      color: inkPrimary,
    });
    page.drawText(`${item.quantity} ${toPdfAscii(item.unit)}`, {
      x: 325,
      y,
      size: 9,
      font: fontMono,
      color: inkMuted,
    });
    page.drawText(`${item.unitPrice.toFixed(2)}`, {
      x: 392,
      y,
      size: 9,
      font: fontMono,
      color: inkMuted,
    });
    page.drawText(`${item.vatRate}%`, {
      x: 452,
      y,
      size: 9,
      font: fontMono,
      color: inkMuted,
    });
    page.drawText(`${item.netAmount.toFixed(2)} EUR`, {
      x: 492,
      y,
      size: 9.5,
      font: fontMono,
      color: inkPrimary,
    });
    y -= 20;
  }

  y -= 10;
  page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: lineBorder });
  y -= 20;

  const currency = toPdfAscii(input.totals.currency || "EUR");
  const taxableLabel = tf(lang, "Taxable", "Imponibile");
  const vatTotalLabel = tf(lang, "Total VAT", "IVA totale");
  const grossTotalLabel = tf(lang, "Gross total", "Totale lordo");

  page.drawText(`${taxableLabel}: ${input.totals.netTotal.toFixed(2)} ${currency}`, {
    x: 370,
    y,
    size: 10,
    font: fontMono,
    color: inkMuted,
  });
  y -= 16;
  page.drawText(`${vatTotalLabel}: ${input.totals.vatTotal.toFixed(2)} ${currency}`, {
    x: 370,
    y,
    size: 10,
    font: fontMono,
    color: inkMuted,
  });
  y -= 18;
  page.drawText(`${grossTotalLabel}: ${input.totals.grossTotal.toFixed(2)} ${currency}`, {
    x: 370,
    y,
    size: 11.5,
    font: fontBold,
    color: inkPrimary,
  });

  // Fillable AcroForm Fields for @cristianobleve/pdfcompiler
  const form = pdfDoc.getForm();
  const fieldY = Math.max(90, Math.min(200, y - 75));

  page.drawText(tf(lang, "DELIVERY / ACCEPTANCE DATE", "DATA CONSEGNA / ACCETTAZIONE"), {
    x: left,
    y: fieldY + 32,
    size: 8,
    font: fontBold,
    color: inkMuted,
  });
  const deliveryDateField = form.createTextField("data_consegna");
  deliveryDateField.setText(toPdfAscii(input.issueDate));
  deliveryDateField.addToPage(page, { x: left, y: fieldY, width: 150, height: 24 });

  page.drawText(tf(lang, "DRIVER / CARRIER SIGNATURE", "FIRMA CONDUCENTE / VETTORE"), {
    x: left + 175,
    y: fieldY + 32,
    size: 8,
    font: fontBold,
    color: inkMuted,
  });
  const driverField = form.createTextField("firma_vettore");
  driverField.addToPage(page, { x: left + 175, y: fieldY, width: 170, height: 24 });

  page.drawText(tf(lang, "RECIPIENT SIGNATURE", "FIRMA DESTINATARIO"), {
    x: left + 365,
    y: fieldY + 32,
    size: 8,
    font: fontBold,
    color: inkMuted,
  });
  const recipientSignField = form.createTextField("firma_destinatario");
  recipientSignField.addToPage(page, { x: left + 365, y: fieldY, width: 146, height: 24 });

  page.drawText(
    tf(
      lang,
      "Document generated with Chrono for ExtPackets PdfVisualizer / PdfCompiler.",
      "Documento generato con Chrono e predisposto per ExtPackets PdfVisualizer / PdfCompiler."
    ),
    { x: left, y: 42, size: 8, font: fontRegular, color: inkMuted }
  );

  return pdfDoc.save();
}
