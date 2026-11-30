import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.ok(source.includes("mode==='review'&&task.category==='Distrato Unilateral'?buildFinancialSummary(task):null"));
assert.ok(source.includes("task.category==='Distrato Unilateral'&&doc.id===ADMIN_COST_FORM_DOCUMENT_ID&&reviewRevenueSummary"));
assert.ok(source.includes('reviewRevenueSummary?.revenueGroups.filter'));
assert.ok(source.includes('formatBRL(reviewCostFormTotal)'));
assert.ok(source.includes('A exibição não confirma o documento automaticamente.'));

assert.ok(source.includes("group.key==='iptu:cost'"));
assert.ok(source.includes("group.key==='iptu:iptu-cost'"));
assert.ok(source.includes('Total das custas (sem IPTU em aberto)'));
assert.ok(!source.includes("group.key.startsWith('iptu:')"));
