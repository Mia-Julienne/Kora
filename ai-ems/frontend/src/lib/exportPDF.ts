import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface RankedStudent {
  student: { name: string; email: string; studentId?: string };
  mcqScore: number;
  structuralScore: number;
  totalScore: number;
  passed: boolean;
  cheatEvents: number;
}

interface ReportData {
  examTitle: string;
  subject: string;
  totalStudents: number;
  totalMarks: number;
  passMark: number;
  average: number;
  highest: number;
  lowest: number;
  passRate: number;
  ranked: RankedStudent[];
}

export function exportReportPDF(report: ReportData): void {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('AI-EMS - Class Examination Report', 14, 20);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text(report.examTitle, 14, 30);
  doc.text(`Subject: ${report.subject}`, 14, 37);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 44);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0);
  doc.text('Summary Statistics', 14, 56);

  autoTable(doc, {
    startY: 60,
    head: [['Metric', 'Value']],
    body: [
      ['Total Students', String(report.totalStudents)],
      ['Total Marks', String(report.totalMarks)],
      ['Pass Mark', String(report.passMark)],
      ['Class Average', `${report.average} / ${report.totalMarks}`],
      ['Highest Score', String(report.highest)],
      ['Lowest Score', String(report.lowest)],
      ['Pass Rate', `${report.passRate}%`],
    ],
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: { 0: { fontStyle: 'bold' } },
    margin: { left: 14 },
    tableWidth: 80,
  });

  const finalY = (doc as any).lastAutoTable.finalY + 12;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Results (Ranked)', 14, finalY);

  autoTable(doc, {
    startY: finalY + 4,
    head: [['Rank', 'Name', 'Student ID', 'MCQ', 'Structural', 'Total', 'Result', 'Violations']],
    body: report.ranked.map((row, index) => [
      `#${index + 1}`,
      row.student.name,
      row.student.studentId || '-',
      String(row.mcqScore),
      String(row.structuralScore),
      String(row.totalScore),
      row.passed ? 'PASS' : 'FAIL',
      String(row.cheatEvents),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42] },
    bodyStyles: { fontSize: 9 },
    didParseCell: (data) => {
      if (data.column.index === 6) {
        if (data.cell.raw === 'PASS') {
          data.cell.styles.textColor = [22, 163, 74];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.raw === 'FAIL') {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { left: 14 },
  });

  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let index = 1; index <= pageCount; index += 1) {
    doc.setPage(index);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
      `AI-EMS - SHIBAT, Douala, Cameroon - Page ${index} of ${pageCount}`,
      14,
      doc.internal.pageSize.height - 10
    );
  }

  doc.save(`${report.examTitle.replace(/\s+/g, '_')}_report.pdf`);
}
