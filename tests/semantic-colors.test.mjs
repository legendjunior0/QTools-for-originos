import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ui=read('src/UIModel.ts');
const design=read('src/Design.tsx');
const home=read('src/Screens.tsx');
const hardware=read('src/HardwareDetails.tsx');
const report=read('src/ReportModel.ts');
const compare=read('src/PerformanceReport.tsx');
for(const value of ['#ABE0F6','#28627A','#91E5C3','#00694F','#C6AEFF','#6743A7','#FFD28A','#885000','#FF9CB7','#A32B54']){
 assert.ok(ui.includes(value),'Original soft accent missing: '+value);
}
assert.ok(design.includes('const red=p.danger;'));
assert.ok(!design.includes('const red=p.light?'));
assert.ok(home.includes('amount={h.cpu} color="#05BBD2"'),'CPU cluster telemetry retains the reference cyan accent');
assert.ok(home.includes('amount={h.memory.percent} color={p.accent}'),'Memory usage follows the selected app accent');
assert.ok(home.includes('amount={h.battery} color={p.good}'),'Battery status uses the semantic positive colour');
assert.ok(home.includes('amount={storageAmount} color="#C6AEFF"'),'Storage retains the reference lavender accent');
assert.ok(home.includes('homeTemperatureColor(h.temperature,p.light,p.accent,p.muted)'));
assert.ok(hardware.includes('hardwareWarning(shownPct,isStorage?available:null)?p.danger:p.accent'));
assert.ok(compare.includes('reportColor(reportColors.compareA,p.light,p.ink)'));
assert.ok(compare.includes('reportColor(reportColors.compareB,p.light,p.ink)'));
for(const value of ["'#B91C1C'","'#EF5350'"]) {
 assert.ok(!design.includes(value),'Ad hoc dialog warning shade remains');
 assert.ok(!home.includes(value),'Ad hoc Home warning shade remains');
 assert.ok(!hardware.includes(value),'Ad hoc hardware warning shade remains');
}
for(const value of ["'#2196F3'","'#F97316'"])assert.ok(!compare.includes(value),'Compare colours must use named semantic roles');
assert.ok(report.includes('export const reportColors'));
assert.ok(report.includes('cpuTemperature:reportColors.socTemperature'));
assert.ok(report.includes('gpuTemperature:reportColors.gpuTemperature'));
assert.ok(report.includes('diskReadMiBs:reportColors.storageRead'));
assert.ok(report.includes('rxKBps:reportColors.networkReceive'));
console.log('PASS: original accents retained, shared danger token and named report-series roles');
