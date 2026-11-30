import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('src/components/DashboardView.tsx','utf8');
assert.ok(source.includes('ft-glass-bar-track">{bar.value>0&&<>'));
assert.ok(source.includes('{p.value>0&&<><circle'));
assert.ok(source.includes('points={chart.map('));
assert.ok(source.includes('ft-glass-axis">{bar.label}'));
