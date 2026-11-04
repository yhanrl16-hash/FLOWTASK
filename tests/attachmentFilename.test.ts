import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  formatBoletoIptuFilename, normalizeAttachmentFilename,
} from '../src/utils/attachmentFilename';

const fields = {
  anoInicial: '2026', anoFinal: '2027',
  quadra: '02', lote: '15', obra: 'Jardim das Palmeiras',
  vencimento: '2027-05-31',
};
const expected = 'BOLETO IPTU 2026 A 2027 QD 02 LT 15 (JARDIM DAS PALMEIRAS) VENC. 31-05-2027.pdf';
assert.equal(formatBoletoIptuFilename(fields, 'comprovante.pdf'), expected);
assert.equal(formatBoletoIptuFilename({...fields, quadra:'a5', lote:'09'},'scan.PNG'),
  'BOLETO IPTU 2026 A 2027 QD A5 LT 09 (JARDIM DAS PALMEIRAS) VENC. 31-05-2027.png');
assert.equal(normalizeAttachmentFilename('Anexo Editado.pdf','original.PDF'),'Anexo Editado.pdf');
assert.equal(normalizeAttachmentFilename('Anexo Editado','original.pdf'),'Anexo Editado.pdf');
assert.throws(()=>formatBoletoIptuFilename({...fields, anoFinal:'2025'},'x.pdf'), /ano final/);
assert.throws(()=>formatBoletoIptuFilename({...fields, anoInicial:'26'},'x.pdf'), /quatro dígitos/);
assert.throws(()=>formatBoletoIptuFilename({...fields, vencimento:'2027-02-30'},'x.pdf'), /inválida/);
assert.throws(()=>formatBoletoIptuFilename({...fields, quadra:''},'x.pdf'), /quadra/);
assert.throws(()=>normalizeAttachmentFilename('nome.exe','documento.pdf'), /extensão/);
assert.equal(normalizeAttachmentFilename('Doc / seguro.pdf','documento.pdf'),'Doc seguro.pdf');

const detail = readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const upload = readFileSync('src/services/driveAttachments.ts','utf8');
assert.ok(detail.includes('Modelo de renomeação do documento'));
assert.ok(detail.includes('formatBoletoIptuFilename'));
assert.ok(detail.includes('uploadProcessAttachment(selectedDriveFile,task.processNumber,filename)'));
assert.ok(detail.includes("id:'drive-'+result.id,name:filename"));
assert.ok(upload.includes('name:filename'));
console.log('Modelo de renomeação boleto IPTU e consistência do upload OK.');
