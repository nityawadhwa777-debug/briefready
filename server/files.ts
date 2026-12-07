import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import mammoth from 'mammoth';
import PDFDocument from 'pdfkit';
import { extractText } from 'unpdf';

export const DEMO_PROJECT_METADATA = {
  projectName: 'Veloce Atelier — Omnichannel Apparel & Custom Fit Portal',
  clientName: 'Rohan Malhotra',
  companyName: 'Veloce Atelier Pvt. Ltd.',
  category: 'E-Commerce & B2B Portal',
  fileNameBase: 'veloce_atelier_client_brief_demo',
};

export const DEMO_CLIENT_REQUIREMENTS_TEXT = `Client Brief: Veloce Atelier — Custom Apparel & Wholesale Ordering Platform
Submitted by: Rohan Malhotra, Veloce Atelier Pvt. Ltd.

Project Overview:
I want to build a modern, super fast, and very attractive e-commerce website and mobile ordering app for my luxury clothing brand Veloce Atelier. Customers should be able to browse our seasonal collections, filter garments by fabric, size, and color, add items to their shopping cart, register, log in, and complete online payments seamlessly.

We also need an admin dashboard where our operations team can manage product inventory, upload lookbook photos, process returns, and track orders in real time. The website should include Home, Shop, Custom Tailoring, Lookbook, About Us, and Contact pages.

Special Requirements & Constraints:
1. Customers at our pop-up trunk shows have poor venue Wi-Fi, so the mobile ordering app must work 100% offline with zero internet dependency at all times.
2. Simultaneously, every order placed on the mobile app or website must show live real-time warehouse inventory synchronization and process instant credit card and UPI payments immediately.
3. We also want an interactive 3D garment configurator, full ERP integration with our legacy accounting software, and a multi-vendor marketplace feature for partner tailors.
4. The platform must be highly secure, scalable, and user-friendly for both retail buyers and wholesale boutique owners.
5. Target launch deadline: ASAP — ideally within 14 days from kickoff.

Budget & Notes:
We want a clean, Apple-inspired minimalist aesthetic. Some product photography is ready, though copywriting and size chart assets are still being finalized. Let us know what else you need to start immediately.`;

export async function extractTextFromUploadedFile(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<{ text: string; fileType: 'pdf' | 'docx' | 'txt' }> {
  const lower = originalName.toLowerCase();

  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') {
    const uint8 = new Uint8Array(buffer);
    const result = await extractText(uint8, { mergePages: true });
    const extracted = (Array.isArray(result.text) ? result.text.join('\n\n') : result.text || '').trim();
    if (!extracted) {
      throw new Error('The uploaded PDF appears empty or contains only scanned images without selectable text.');
    }
    return { text: extracted, fileType: 'pdf' };
  }

  if (
    lower.endsWith('.docx') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    const extracted = (result.value || '').trim();
    if (!extracted) {
      throw new Error('The uploaded DOCX document contains no readable text.');
    }
    return { text: extracted, fileType: 'docx' };
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md') || mimeType.startsWith('text/')) {
    const extracted = buffer.toString('utf8').trim();
    if (!extracted) {
      throw new Error('The uploaded text file is empty.');
    }
    return { text: extracted, fileType: 'txt' };
  }

  throw new Error('Unsupported file format. Please upload a PDF, DOCX, or TXT file.');
}

export async function buildDemoSampleFile(format: 'pdf' | 'docx' | 'txt'): Promise<{
  buffer: Buffer;
  contentType: string;
  fileName: string;
}> {
  if (format === 'txt') {
    return {
      buffer: Buffer.from(DEMO_CLIENT_REQUIREMENTS_TEXT, 'utf8'),
      contentType: 'text/plain; charset=utf-8',
      fileName: `${DEMO_PROJECT_METADATA.fileNameBase}.txt`,
    };
  }

  if (format === 'docx') {
    const lines = DEMO_CLIENT_REQUIREMENTS_TEXT.split('\n');
    const paragraphs = lines.map((line, index) => {
      if (index === 0) {
        return new Paragraph({
          text: line,
          heading: HeadingLevel.HEADING_1,
          spacing: { after: 200 },
        });
      }
      if (
        line.endsWith(':') &&
        line.length < 50
      ) {
        return new Paragraph({
          text: line,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 220, after: 120 },
        });
      }
      return new Paragraph({
        children: [new TextRun({ text: line, size: 22 })],
        spacing: { after: 100 },
      });
    });

    const doc = new Document({
      sections: [{ children: paragraphs }],
    });
    const buffer = await Packer.toBuffer(doc);
    return {
      buffer: Buffer.from(buffer),
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileName: `${DEMO_PROJECT_METADATA.fileNameBase}.docx`,
    };
  }

  // PDF format
  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 54, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(10).fillColor('#6D28D9').text('BRIEFREADY SAMPLE CLIENT SUBMISSION (DEMO DATA)', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(18).fillColor('#242333').text(DEMO_PROJECT_METADATA.projectName);
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#52525B')
      .text(`Client: ${DEMO_PROJECT_METADATA.clientName} · ${DEMO_PROJECT_METADATA.companyName}`);
    doc.moveDown(1);

    const paragraphs = DEMO_CLIENT_REQUIREMENTS_TEXT.split('\n\n');
    for (const block of paragraphs) {
      doc.fontSize(11).fillColor('#242333').text(block, { lineGap: 4 });
      doc.moveDown(0.8);
    }

    doc.end();
  });

  return {
    buffer,
    contentType: 'application/pdf',
    fileName: `${DEMO_PROJECT_METADATA.fileNameBase}.pdf`,
  };
}
