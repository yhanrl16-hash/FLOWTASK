import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const sidebar=readFileSync('src/components/Sidebar.tsx','utf8');
const mark=readFileSync('src/components/FlowtaskBrandMark.tsx','utf8');
assert.ok(sidebar.includes('<FlowtaskBrandMark size="sm"/>'),'Animated icon remains alongside the wordmark');
assert.ok(sidebar.includes('hidden h-10 min-w-0 flex-col justify-center text-white lg:flex'),
 'Wordmark uses a fixed height aligned to the icon instead of a short text baseline');
assert.ok(sidebar.includes('text-[25px] leading-[26px] font-black'),'FLOWTASK text fills most of the mark height');
assert.ok(sidebar.includes('text-[10px] leading-[12px] font-semibold text-blue-200'),'Version remains visible on the second line');
assert.ok(sidebar.includes('lg:w-56'),'Keep established sidebar geometry');
assert.ok(mark.includes("flowtask-brand-animated"),'Keep animation for authenticated sidebar icon');
console.log('Sidebar branding: text height, version placement, animation and layout OK.');
