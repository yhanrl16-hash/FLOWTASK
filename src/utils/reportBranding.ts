import {drawInstitutionalHeading} from './institutionalReport';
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
  const y=drawInstitutionalHeading(doc,title,undefined,subtitles);
  if(showLogo)addReportLogoToPdf(doc,14,6,compact?15:19,16);
  return y;
}
