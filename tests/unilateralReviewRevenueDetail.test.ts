import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.ok(source.includes("mode==='review'&&task.category==='Distrato Unilateral'?buildFinancialSummary(task):null"));
assert.ok(source.includes("task.category==='Distrato Unilateral'&&doc.id===ADMIN_COST_FORM_DOCUMENT_ID&&reviewRevenueSummary"));
assert.ok(source.includes('reviewRevenueSummary?.revenueGroups.flatMap'));
assert.ok(source.includes('formatBRL(reviewRevenueSummary.recordedTotal)'));
assert.ok(source.includes('A exibição não confirma o documento automaticamente.'));
