import { DEFAULT_REPORT_LOGO_DATA_URL } from './defaultReportLogo';
import type jsPDF from 'jspdf';

const LOGO_KEY = 'flowtask_report_logo_v1';

export const getReportLogo = (): string | null => {
  try { return localStorage.getItem(LOGO_KEY) || DEFAULT_REPORT_LOGO_DATA_URL; } catch { return DEFAULT_REPORT_LOGO_DATA_URL; }
};

export const saveReportLogo = (dataUrl: string): void => {
  if (!/^data:image\/(png|jpeg);base64,/.test(dataUrl)) throw new Error('Use uma imagem PNG ou JPEG.');
  localStorage.setItem(LOGO_KEY, dataUrl);
};

export const removeReportLogo = (): void => {
  localStorage.removeItem(LOGO_KEY);
};

export const addReportLogoToPdf = (doc: jsPDF, x = 10, y = 4, width = 22, height = 18): boolean => {
  const logo = getReportLogo();
  if (!logo) return false;
  try {
    const format = logo.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    const properties = doc.getImageProperties(logo);
    const scale = Math.min(width / properties.width, height / properties.height);
    const fittedWidth = properties.width * scale;
    const fittedHeight = properties.height * scale;
    doc.addImage(logo, format, x + (width - fittedWidth) / 2, y + (height - fittedHeight) / 2, fittedWidth, fittedHeight, undefined, 'FAST');
    return true;
  } catch (error) {
    console.warn('Não foi possível incluir a logomarca no PDF', error);
    return false;
  }
};


export function drawReportHeader(doc: jsPDF, title: string, subtitles: string[], compact=false, showLogo=true) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const textX = showLogo?(compact?36:42):14;
  const textWidth = pageWidth - textX - 14;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  const titleLines: string[] = doc.splitTextToSize(title, textWidth);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  const lines: string[] = subtitles.flatMap(line => doc.splitTextToSize(line, textWidth));
  const height = Math.max(compact?24:30, (compact?9:13) + titleLines.length * 5 + lines.length * 3.5);
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, pageWidth, height, 'F');
  if(showLogo)addReportLogoToPdf(doc, 14, compact?3:5, compact?18:23, compact?18:20);
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(titleLines, textX, compact?7:10, { lineHeightFactor: 1.2 });
  doc.setTextColor(203, 213, 225); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text(lines, textX, (compact?8:11) + titleLines.length * 5, { lineHeightFactor: 1.25 });
  return height + (compact?5:8);
}
