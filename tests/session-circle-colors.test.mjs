import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,nextResolve){
 if(context.parentURL?.endsWith('/src/ReportModel.ts')&&specifier==='./UIModel')return nextResolve(specifier+'.ts',context);
 return nextResolve(specifier,context);
}});
const {summaryCircleColors,summaryStatusColor,reportColors}=await import('../src/ReportModel.ts');
const {accentColor}=await import('../src/UIModel.ts');
for(const [label,accent] of [['Avg FPS','Rose'],['5% Low','Amber'],['Jitter','Mint']]){
 for(const light of [false,true])for(const status of ['green','orange','red','neutral']){
  const color=accentColor(accent,light);
  assert.deepEqual(summaryCircleColors({label,value:'69',unit:'FPS',status},light,'#999999'),{ring:color,value:color});
  assert.deepEqual(summaryCircleColors({label,value:'-',unit:'FPS',status},light,'#999999'),{ring:'#999999',value:'#999999'});
 }
}
assert.equal(summaryStatusColor('green',false,'#999999'),'#91E5C3');
assert.deepEqual(
 Object.keys(reportColors).filter(key=>key!=='cpuPolicy').sort(),
 ['batteryTemperature','compareA','compareB','cyan','deepBlue','deepIndigo','display','fps','frameTime','gpu','gpuTemperature','magenta','memory','memoryAvailable','mint','networkReceive','networkSend','orange','orangeRed','power','red','socTemperature','storageRead','storageWrite','swap','teal','yellow','zram'].sort()
);
assert.equal(reportColors.fps,'#2196F3');
assert.equal(reportColors.gpu,'#A855F7');
assert.equal(reportColors.mint,'#22C55E');
assert.equal(reportColors.orange,'#F59E0B');
assert.equal(reportColors.cyan,'#06B6D4');
assert.equal(reportColors.deepIndigo,'#4265EB');
assert.equal(reportColors.magenta,'#D946EF');
assert.equal(reportColors.teal,'#14B8A6');
assert.equal(summaryStatusColor('orange',false,'#999999'),'#FFD28A');
assert.equal(summaryStatusColor('red',false,'#999999'),'#FF9CB7');
assert.equal(summaryStatusColor('green',true,'#999999'),'#00694F');
assert.equal(summaryStatusColor('orange',true,'#999999'),'#885000');
assert.equal(summaryStatusColor('red',true,'#999999'),'#A32B54');
console.log('PASS: metric-specific shared accents, light/dark colours, missing values and unchanged status headings');
