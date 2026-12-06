import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {LayoutColors} from '../src/components/LayoutThemeSettings';
import {DESIGN_THEMES,normalizeDesignTheme,themeColors} from '../src/utils/designStudioThemes';
import {auditThemeContrast} from '../src/utils/themeContrastAudit';
import {parseCssColor,contrastRatio,compositeColor} from '../src/utils/globalContrastGuard';
import {normalizeDashboardTheme,DASHBOARD_CARD_IDS,bestCardTextColor} from '../src/utils/dashboardCardColors';
const defaults:LayoutColors={sidebar:'#101c30',background:'#0b1321',primary:'#2456b0',accent:'#a6ccff',surface:'#1b293d',cardOpacity:92};
assert.equal(DESIGN_THEMES.length,24);
assert.equal(new Set(DESIGN_THEMES.map(t=>t[0])).size,24);
for(const [id] of DESIGN_THEMES){
 const theme=normalizeDesignTheme({...defaults,themeId:id,surface:'#ffffff',cardText:'#ffffff',inputTextColor:'#ffffff',inputBackground:'#ffffff',cardOpacity:0},defaults);
 assert.equal(theme.themeId,id);
 assert.deepEqual(auditThemeContrast(theme),[]);
 assert.equal(theme.cardOpacity,40);
 const bg=parseCssColor(theme.surface)!;
 const worst=compositeColor({...bg,a:.90},parseCssColor('#ffffff')!);
 for(const c of [theme.cardText,theme.mutedColor,theme.headingColor]){
  assert.ok(contrastRatio(parseCssColor(c!)!,worst)>=4.5,id+' foreground over bright photo');
 }
 const colors=Object.fromEntries(DASHBOARD_CARD_IDS.map(k=>[k,theme.surface]));
 assert.deepEqual(normalizeDashboardTheme(colors),colors);
 assert.ok(contrastRatio(parseCssColor(bestCardTextColor(theme.surface))!,bg)>=4.5);
}
assert.equal(normalizeDesignTheme({...defaults,themeId:'unknown'},defaults).themeId,'glassy');
assert.equal(normalizeDesignTheme({...defaults,primary:'#176e5e'},defaults).themeId,'emerald');
assert.deepEqual(normalizeDashboardTheme({'kpi-total':'#ffffff'}),{});
assert.deepEqual(normalizeDashboardTheme(Object.fromEntries(DASHBOARD_CARD_IDS.map(k=>[k,'#ffffff']))),{});
assert.ok(themeColors('royal').surface!=='#ffffff');
assert.doesNotMatch(readFileSync('src/components/DesignStudio.tsx','utf8'),/type="color"/);
assert.doesNotMatch(readFileSync('src/components/DashboardCardColorEditor.tsx','utf8'),/type="color"/);
console.log('Design Studio: 24 temas, segurança de pares, opacidade ajustável, migração e bloqueio de cores avulsas.');
