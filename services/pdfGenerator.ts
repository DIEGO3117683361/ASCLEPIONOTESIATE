import { Conversation } from '../types';

// Since jsPDF is loaded from a CDN, we need to declare it for TypeScript
declare const jspdf: any;

const MARGIN = 20;
const FONT_SIZES = {
  logo: 10, // Reduced logo size
  title: 20,
  heading: 14,
  body: 12,
};
const LINE_HEIGHT_FACTOR = 1.6;

/**
 * Converts a string containing simple HTML into a formatted plain text string
 * suitable for the PDF generator. It handles headings, paragraphs, lists, and bold tags.
 * @param html The HTML string to convert.
 * @returns A formatted plain text string.
 */
const convertHtmlToText = (html: string | undefined): string => {
    if (!html) return '';

    let text = html;
    // Convert block elements to text with newlines
    text = text.replace(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi, '\n\n$1\n');
    text = text.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n');
    text = text.replace(/<li[^>]*>(.*?)<\/li>/gi, '• $1\n');
    text = text.replace(/<br\s*\/?>/gi, '\n');

    // Strip remaining HTML tags (like <ul>, <strong>, etc.)
    text = text.replace(/<[^>]+>/g, '');

    // Decode HTML entities using a textarea
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    text = textarea.value;

    // Clean up whitespace
    return text.replace(/\n\s*\n/g, '\n\n').trim();
};


// Helper to add the header to the first page
const addHeader = (doc: any) => {
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(FONT_SIZES.logo);
  doc.setCharSpace(4);
  doc.text('A S C L E P I O', MARGIN, MARGIN);
  doc.setCharSpace(0);

  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setDrawColor(200, 200, 200); // Light gray line
  doc.line(MARGIN, MARGIN + 5, pageWidth - MARGIN, MARGIN + 5);
};

// Helper to add text with wrapping and page breaks
const addWrappedText = (doc: any, text: string | string[], x: number, y: number, options: any) => {
    const { maxWidth, isList = false } = options;
    const pageHeight = doc.internal.pageSize.getHeight();
    let currentY = y;
    const lineHeight = FONT_SIZES.body * LINE_HEIGHT_FACTOR / 2.5;

    const lines = Array.isArray(text) 
      ? text.flatMap(item => doc.splitTextToSize(isList ? `• ${item}` : item, maxWidth))
      : doc.splitTextToSize(text, maxWidth);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(FONT_SIZES.body);

    lines.forEach((line: string) => {
        if (currentY > pageHeight - MARGIN) {
            doc.addPage();
            currentY = MARGIN;
        }
        doc.text(line, x, currentY);
        currentY += lineHeight;
    });

    return currentY;
};

export const generateNotePDF = (conversation: Conversation) => {
  const { jsPDF } = jspdf;
  const doc = new jsPDF();

  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - (MARGIN * 2);
  let currentY = MARGIN;

  // 1. Header (first page only)
  addHeader(doc);
  currentY += 15;

  // 2. Main Title
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(FONT_SIZES.title);
  const title = `INFORME: ${conversation.name}`;
  const wrappedTitle = doc.splitTextToSize(title, contentWidth);
  doc.text(wrappedTitle, pageWidth / 2, currentY + 10, { align: 'center' });
  currentY += (wrappedTitle.length * FONT_SIZES.title / 2) + 20;

  const addSection = (title: string, content: string | string[] | undefined) => {
    if (!content || (Array.isArray(content) && content.length === 0)) {
      return; // Skip empty sections
    }
    
    // Check if there is enough space for the section header and at least one line of text
    if (currentY > doc.internal.pageSize.getHeight() - MARGIN - 30) {
        doc.addPage();
        currentY = MARGIN;
    }

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(FONT_SIZES.heading);
    doc.text(title, MARGIN, currentY);
    currentY += FONT_SIZES.heading;

    currentY = addWrappedText(doc, content, MARGIN, currentY, { maxWidth: contentWidth, isList: Array.isArray(content) });
    currentY += 15; // Add space after the section
  };

  const aiResults = conversation.aiResults;
  if (!aiResults) {
      doc.text("No hay datos analizados por la IA para mostrar.", MARGIN, currentY);
  } else {
    // Add sections based on what's available
    addSection('Resumen', convertHtmlToText(aiResults.summary));
    
    if (conversation.type === 'speech') {
        addSection('Texto Mejorado', aiResults.enhancedText);
        addSection('Puntos Clave', aiResults.keyPoints);
        addSection('Tareas', aiResults.tasks);
    }
    
    if (conversation.type === 'clinical-history' && aiResults.clinicalHistory) {
        addSection('Historia Clínica', convertHtmlToText(aiResults.clinicalHistory));
    }
  }

  // Save the PDF
  doc.save(`INFORME "${conversation.name}".pdf`);
};