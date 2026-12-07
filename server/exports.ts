import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import PDFDocument from 'pdfkit';
import type { ExportDocType, ExportFormat, ProjectRecord } from '../src/types/briefready.ts';

function docTypeLabel(docType: ExportDocType): string {
  switch (docType) {
    case 'project_brief':
      return 'Complete Project Brief';
    case 'requirement_checklist':
      return 'Requirement Checklist & Traceability';
    case 'client_questionnaire':
      return 'Client Clarification Questionnaire';
    case 'risk_analysis':
      return 'Risk, Ambiguity & Conflict Analysis Report';
    case 'test_cases':
      return 'Requirement-to-Test Case Specification';
  }
}

interface ExportSection {
  heading: string;
  paragraphs?: string[];
  table?: { headers: string[]; rows: string[][] };
}

function buildExportSections(project: ProjectRecord, docType: ExportDocType): ExportSection[] {
  const { analysis } = project;
  const sections: ExportSection[] = [];

  if (docType === 'project_brief') {
    const b = analysis.projectBrief;
    sections.push({ heading: '1. Project Overview', paragraphs: [b.overview] });
    sections.push({ heading: '2. Business Objective', paragraphs: [b.businessObjective] });
    sections.push({
      heading: '3. Confirmed Requirements (Source-Verified)',
      paragraphs: b.confirmedRequirements.length
        ? b.confirmedRequirements.map((x) => `• ${x}`)
        : ['No confirmed requirements verified yet.'],
    });
    sections.push({
      heading: '4. Unclear Requirements (To Be Confirmed)',
      paragraphs: b.unclearRequirements.length
        ? b.unclearRequirements.map((x) => `• ${x}`)
        : ['None flagged.'],
    });
    sections.push({
      heading: '5. Missing Information (To Be Confirmed)',
      paragraphs: b.missingInformation.length
        ? b.missingInformation.map((x) => `• ${x}`)
        : ['No missing dependencies.'],
    });
    sections.push({
      heading: '6. Functional & Non-Functional Specifications',
      paragraphs: [
        ...b.functionalSpecifications.map((x) => `• [Functional] ${x}`),
        ...b.nonFunctionalSpecifications.map((x) => `• [Non-Functional] ${x}`),
      ],
    });
    sections.push({
      heading: '7. Deliverables, Constraints & Pending Decisions',
      paragraphs: [
        ...b.deliverables.map((x) => `• Deliverable: ${x}`),
        ...b.constraints.map((x) => `• Constraint: ${x}`),
        ...b.pendingDecisions.map((x) => `• Pending Decision: ${x}`),
      ],
    });
    sections.push({
      heading: '8. Effort & Cost Estimate (Informational Estimate Only)',
      paragraphs: [
        `Estimated Effort: ${analysis.effortEstimate.totalHoursMin}–${analysis.effortEstimate.totalHoursMax} hours`,
        `Estimated Duration: ${analysis.effortEstimate.durationWeeksMin}–${analysis.effortEstimate.durationWeeksMax} weeks (${analysis.effortEstimate.complexity} complexity)`,
        `Approximate Cost Range: $${analysis.effortEstimate.costRangeMinUsd.toLocaleString()}–$${analysis.effortEstimate.costRangeMaxUsd.toLocaleString()} USD`,
        `Confidence: ${analysis.effortEstimate.confidence}`,
        `Disclaimer: ${analysis.effortEstimate.isEstimateDisclaimer}`,
      ],
    });
    sections.push({
      heading: '9. Acceptance Criteria',
      paragraphs: b.acceptanceCriteria.map((x) => `• ${x}`),
    });
  } else if (docType === 'requirement_checklist') {
    sections.push({
      heading: 'Extracted Requirements & Evidence Matrix',
      table: {
        headers: ['ID', 'Category', 'Status', 'Requirement', 'Original Client Evidence'],
        rows: analysis.extractedRequirements.map((r) => [
          r.id,
          r.category,
          r.status.toUpperCase(),
          `${r.title} — ${r.description}`,
          r.sourceQuote,
        ]),
      },
    });
  } else if (docType === 'client_questionnaire') {
    sections.push({
      heading: 'Prioritized Client Clarification Questions',
      table: {
        headers: ['ID', 'Priority', 'Topic', 'Question', 'Client Response / Status'],
        rows: analysis.clarificationQuestions.map((q) => [
          q.id,
          q.priority,
          q.category,
          q.question,
          q.answered ? q.answer || 'Answered' : 'Pending Client Reply',
        ]),
      },
    });
  } else if (docType === 'risk_analysis') {
    sections.push({
      heading: '1. Detected Ambiguities',
      table: {
        headers: ['ID', 'Vague Term', 'Why Unclear', 'Status'],
        rows: analysis.ambiguities.map((a) => [
          a.id,
          a.term,
          a.reasonUnclear,
          a.resolutionStatus === 'clarified' ? `Clarified: ${a.selectedClarification || ''}` : 'Open',
        ]),
      },
    });
    sections.push({
      heading: '2. Missing Dependencies',
      table: {
        headers: ['ID', 'Severity', 'Missing Area', 'Why It Matters', 'Status'],
        rows: analysis.missingInformation.map((m) => [
          m.id,
          m.severity.toUpperCase(),
          m.title,
          m.whyItMatters,
          m.status === 'provided' ? m.userResponse || 'Provided' : 'Missing',
        ]),
      },
    });
    sections.push({
      heading: '3. Requirement Conflicts',
      table: {
        headers: ['ID', 'Conflict Pair', 'Why They Conflict', 'Status'],
        rows: analysis.conflicts.map((c) => [
          c.id,
          `${c.requirementA} vs. ${c.requirementB}`,
          c.conflictReason,
          c.status === 'resolved' ? `Resolved: ${c.selectedResolution || ''}` : 'Pending',
        ]),
      },
    });
  } else if (docType === 'test_cases') {
    sections.push({
      heading: 'Requirement-to-Test Traceability Matrix',
      table: {
        headers: ['Test ID', 'Req ID', 'Test Condition', 'Expected Result', 'Status'],
        rows: analysis.testCases.map((tc) => [
          tc.testCaseId,
          tc.requirementId,
          tc.description,
          tc.expectedResult,
          tc.status.toUpperCase(),
        ]),
      },
    });
  }

  return sections;
}

export async function generateProjectExport(
  project: ProjectRecord,
  docType: ExportDocType,
  format: ExportFormat
): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
  const title = docTypeLabel(docType);
  const safeSlug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  const dateStr = new Date().toISOString().slice(0, 10);
  const sections = buildExportSections(project, docType);

  if (format === 'docx') {
    const children: Array<Paragraph | Table> = [
      new Paragraph({
        children: [
          new TextRun({
            text: project.isDemo
              ? 'BRIEFREADY · DEMO DATA (SAMPLE CLIENT PROJECT)'
              : 'BRIEFREADY · SCOPE ENGINEERING SPECIFICATION',
            bold: true,
            size: 18,
            color: '6D28D9',
          }),
        ],
        spacing: { after: 100 },
      }),
      new Paragraph({
        text: `${project.name} — ${title}`,
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Client: ${project.clientName}${project.companyName ? ` (${project.companyName})` : ''} · Version v${project.currentVersionNumber} · Completeness ${project.completenessScore}% · Generated ${dateStr}`,
            size: 20,
            color: '52525B',
          }),
        ],
        spacing: { after: 280 },
      }),
    ];

    for (const sec of sections) {
      children.push(
        new Paragraph({
          text: sec.heading,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        })
      );

      if (sec.paragraphs) {
        for (const p of sec.paragraphs) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: p, size: 21 })],
              spacing: { after: 100 },
            })
          );
        }
      }

      if (sec.table) {
        const headerRow = new TableRow({
          children: sec.table.headers.map(
            (h) =>
              new TableCell({
                shading: { fill: 'F5F1FF' },
                children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 19 })] })],
              })
          ),
        });
        const dataRows = sec.table.rows.map(
          (row) =>
            new TableRow({
              children: row.map(
                (cell) =>
                  new TableCell({
                    children: [new Paragraph({ children: [new TextRun({ text: cell || '-', size: 18 })] })],
                  })
              ),
            })
        );
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: 'D4D4D8' },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: 'D4D4D8' },
              left: { style: BorderStyle.SINGLE, size: 1, color: 'D4D4D8' },
              right: { style: BorderStyle.SINGLE, size: 1, color: 'D4D4D8' },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'E4E4E7' },
              insideVertical: { style: BorderStyle.SINGLE, size: 1, color: 'E4E4E7' },
            },
            rows: [headerRow, ...dataRows],
          })
        );
      }
    }

    const doc = new Document({ sections: [{ children }] });
    const buffer = Buffer.from(await Packer.toBuffer(doc));
    return {
      buffer,
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileName: `${safeSlug}_${docType}_${dateStr}.docx`,
    };
  }

  // PDF generation
  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc
      .fontSize(9)
      .fillColor('#6D28D9')
      .text(
        project.isDemo
          ? 'BRIEFREADY · DEMO DATA (SAMPLE CLIENT PROJECT)'
          : 'BRIEFREADY · SCOPE ENGINEERING SPECIFICATION'
      );
    doc.moveDown(0.3);
    doc.fontSize(18).fillColor('#242333').text(`${project.name} — ${title}`);
    doc.moveDown(0.25);
    doc
      .fontSize(9.5)
      .fillColor('#52525B')
      .text(
        `Client: ${project.clientName}${project.companyName ? ` (${project.companyName})` : ''} · Version v${project.currentVersionNumber} · Completeness ${project.completenessScore}% · ${dateStr}`
      );
    doc.moveDown(0.8);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#E4E4E7').stroke();
    doc.moveDown(0.8);

    for (const sec of sections) {
      if (doc.y > 720) doc.addPage();
      doc.fontSize(12.5).fillColor('#242333').text(sec.heading);
      doc.moveDown(0.35);

      if (sec.paragraphs) {
        for (const p of sec.paragraphs) {
          if (doc.y > 750) doc.addPage();
          doc.fontSize(10).fillColor('#3F3F46').text(p, { lineGap: 3 });
          doc.moveDown(0.25);
        }
      }

      if (sec.table) {
        if (!sec.table.rows.length) {
          doc.fontSize(10).fillColor('#71717A').text('No items recorded in this section.');
        } else {
          for (const row of sec.table.rows) {
            if (doc.y > 720) doc.addPage();
            const line = sec.table.headers
              .map((h, i) => `${h}: ${row[i] || '-'}`)
              .join('  |  ');
            doc.fontSize(9.5).fillColor('#242333').text(line, { lineGap: 2 });
            doc.moveDown(0.2);
            doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#F4F4F5').stroke();
            doc.moveDown(0.25);
          }
        }
      }
      doc.moveDown(0.6);
    }

    doc.end();
  });

  return {
    buffer,
    contentType: 'application/pdf',
    fileName: `${safeSlug}_${docType}_${dateStr}.pdf`,
  };
}
