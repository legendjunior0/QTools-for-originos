import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {customOverlayHex,overlayColorHex,overlayPresets,hexToHsv,hsvToHex} from '../src/OverlayColorModel.ts';
import {ramGroups,ramBytes} from '../src/RamModel.ts';
import {appPrefs,filters,risks,sorts,selectApps} from '../src/ToolsModel.ts';
import {defaults,palette,ROOT_HEADER_FADE_HEIGHT,shortcutIds} from '../src/UIModel.ts';
import {modernIcon,modernIconPaths} from '../src/ModernIcons.ts';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const apk=read('src/ApkEditorScreen.tsx'),design=read('src/Design.tsx'),common=read('src/ToolCommon.tsx'),screens=read('src/Screens.tsx'),tweaks=read('src/SystemTweaksScreen.tsx'),manager=read('src/AppManager.tsx'),ram=read('src/RamMonitorScreen.tsx'),refresh=read('src/RefreshRateScreen.tsx');
assert.ok(apk.includes('<SegmentedPill items={tabs} selected={tab} disabled={busy} onSelect={switchTab}/>'));
for(const label of ['Common','Permissions','Manifest','Resources','Files','Signing'])assert.ok(apk.includes("'"+label+"'"));
for(const button of ['Undo','Redo','Refresh workspace','All projects','Build & sign APK'])assert.ok(apk.includes('title="'+button+'"'));
assert.ok(!tweaks.includes('Previous touch settings recovery')&&!tweaks.includes('Restore previous touch settings'));
assert.ok(tweaks.includes('Restore Original Settings')&&tweaks.includes('state.retiredTouchBackup')&&tweaks.includes("restore('all')"));
const permission=screens.slice(screens.indexOf('export function PermissionsPage'),screens.indexOf('export function AboutPage'));
for(const action of ["requestConnection('overlay')","requestConnection('notifications')","nav.navigate('PrivilegeProvider')",'openBatterySettings()','Linking.openSettings()','Background restrictions'])assert.ok(permission.includes(action),action);
assert.ok(permission.includes('q.providerStatus')&&permission.includes('background.active'));

assert.deepEqual(Object.keys(overlayPresets),['white','mint','cyan','amber']);
const native=read('native/OverlayPolicy.kt'),nativeSettings=read('native/OverlaySettings.kt');
for(const [name,hex] of Object.entries(overlayPresets)){
 assert.equal(overlayColorHex(name),hex);
 assert.ok(native.toLowerCase().includes('0xff'+hex.slice(1).toLowerCase()),name);
}
for(const value of [null,123,'red','__proto__','#123','#12345678','#ABCDEF\n',' #123456','#12345G','#123456 '])assert.equal(customOverlayHex(value),null);
assert.equal(customOverlayHex('#abcdef'),'#ABCDEF');
for(let i=0;i<65536;i+=19){
 const hex='#'+((i*257)%0x1000000).toString(16).padStart(6,'0').toUpperCase();
 assert.equal(hsvToHex(hexToHsv(hex)),hex);
}
assert.equal(hsvToHex({h:360,s:100,v:100}),'#FF0000');
assert.equal(hsvToHex({h:120,s:100,v:100}),'#00FF00');
assert.equal(hsvToHex({h:240,s:100,v:100}),'#0000FF');
assert.equal(hsvToHex({h:0,s:100,v:0}),'#000000');
assert.ok(nativeSettings.includes('OverlayPolicy.normalizeColor')&&read('native/FpsOverlayService.kt').includes('val accent = fpsAccent'));
const picker=read('src/OverlayColorPicker.tsx');
for(const field of ['Hue','Saturation','Brightness','HEX overlay colour','Apply colour','Cancel'])assert.ok(picker.includes(field));
assert.ok(screens.includes('return ok;')&&screens.includes('overlayColorHex(preview.color)'));
for(const sample of ['62°C','64°C','38°C'])assert.ok(screens.includes(sample),'Overlay preview must show Celsius units');
console.log('PASS: APK UI, legacy recovery boundaries, permissions and custom-overlay colour compatibility');

assert.ok(manager.includes('<SegmentedPill items={filters} selected={prefs.filter}')&&manager.includes('<FloatingPanel title="Filter & sort"')&&manager.includes('<FloatingPanel title="App Manager"'));
for(const key of ['risk','sort','descending'])assert.ok(manager.includes('prefs.'+key));
assert.equal(filters.length,5);assert.equal(risks.length,8);assert.equal(sorts.length,4);
assert.deepEqual(appPrefs(null),{filter:'All',risk:'All risks',sort:'Name',descending:false});
const apps=[{pkg:'a',label:'Alpha',risk:'Recommended',system:false,installed:true,enabled:true,apkBytes:10},{pkg:'b',label:'Beta',risk:'Critical',system:true,installed:true,enabled:true,apkBytes:100}];
assert.deepEqual(selectApps(apps,'All','All risks','','APK size',true).map(a=>a.pkg),['b','a']);
assert.deepEqual(selectApps(apps,'All','Critical','','Name',false).map(a=>a.pkg),['b']);
assert.ok(manager.includes("ask('forceStop')")&&manager.includes('actionDenied(a,action)')&&manager.includes('prefsQueue.current'));
for(const label of ['Requested rate','Maximum','Restore on reboot','Reset to system default'])assert.ok(refresh.includes(label));
assert.ok(refresh.includes('status.pending')&&refresh.includes('native.apply(choice)')&&refresh.includes('native.setRestoreOnBoot')&&refresh.includes('native.reset()'));
assert.ok(!ram.includes('showProcesses')&&ram.includes('data={q.running?[]:groups}')&&ram.includes('onRefresh={refresh}')&&ram.includes('procLoop.dispose()'));
const rows=[{pid:1,uid:2000,name:'sys',rssKiB:50,pssKiB:null,packageName:null,label:'System',system:true},{pid:2,uid:10001,name:'app',rssKiB:250,pssKiB:200,packageName:'test.app',label:'App',system:false}];
assert.equal(ramGroups(rows,'All','')[0].label,'App');
assert.equal(ramGroups(rows,'System','')[0].label,'System');
assert.deepEqual(ramBytes(rows.slice(0,1)),{bytes:50*1024,metric:'RSS'});
for(const name of ['JoyBoy','Mahesh','Aditya','##UNKNOWN','Atom','Soum'])assert.ok(screens.includes(name));
assert.ok(common.includes('borderRadius:999')&&design.includes('borderRadius:999'));
for(const tint of ['rgba(255,255,255,0.92)','rgba(20,20,20,0.86)','rgba(34,34,34,0.90)'])assert.ok(design.includes(tint)&&!read('src/FloatingNav.tsx').includes(tint));
assert.equal(defaults.mode,'AMOLED');assert.equal(defaults.accent,'Ice');assert.equal(palette(defaults,false).bg,'#000000');assert.equal(ROOT_HEADER_FADE_HEIGHT,24);
console.log('PASS: App Manager, refresh-rate states, auto-visible RAM, contributor names and shared theme controls');

// Unified selection dock and separated contributor identities.
const {segmentedLayout,segmentedScrollOffset}=await import('../src/SegmentedPillModel.ts');
const segmentUI=read('src/SegmentedPill.tsx');
assert.ok(segmentUI.includes('Animated.timing(position')&&segmentUI.includes('useNativeDriver:true')&&segmentUI.includes('if(reduce)'));
assert.ok(segmentUI.includes('numberOfLines={1}')&&segmentUI.includes('setLabelWidths')&&segmentUI.includes('items.map(item=>'));
assert.ok(ram.includes('<SegmentedPill items={filters} selected={filter} onSelect={setFilter}/>'));
assert.ok(![manager,ram,apk,common].some(s=>s.includes('PillRow')));
const appFilters=['All','User','System','Disabled','Removed'];
const ramFilters=['All','Apps','System'];
const apkTabs=['Common','Permissions','Manifest','Resources','Files','Signing'];
for(const items of [appFilters,ramFilters,apkTabs])for(const width of [160,240,272,320,360,418,480,800])for(const scale of [1,1.15,1.5,2]){
 const layout=segmentedLayout(width,items,scale);
 assert.ok(layout.cell>=48&&layout.contentWidth>=width-.01);
 assert.equal(layout.scrollable,layout.contentWidth>width+.5);
 for(let index=0;index<items.length;index++){
  const x=segmentedScrollOffset(index,layout.cell,width,items.length);
  assert.ok(x>=0&&x<=Math.max(0,layout.contentWidth-width)+.01);
  if(layout.cell<=width)assert.ok(index*layout.cell>=x-.01&&(index+1)*layout.cell<=x+width+.01);
 }
}
assert.equal(segmentedLayout(320,appFilters,1).scrollable,false);
assert.equal(segmentedLayout(418,appFilters,1).scrollable,false);
assert.equal(segmentedLayout(418,apkTabs,1).scrollable,true);
assert.equal(segmentedLayout(320,appFilters,2).scrollable,true);
assert.equal(segmentedLayout(320,appFilters,1,80).cell,90);
assert.equal(segmentedScrollOffset(-10,60,200,5),0);
assert.equal(segmentedScrollOffset(100,60,200,5),100);
const about=screens.slice(screens.indexOf('export function AboutPage'),screens.indexOf('export function DiagnosticsPage'));
assert.ok(about.includes("['Mahesh','Aditya','##UNKNOWN','Atom','Soum']")&&!about.includes('Mahesh & Aditya'));
assert.ok(about.includes('<Section>Contributors</Section>')&&about.includes("textAlign:'left'")&&about.includes('name="user"'));
for(const item of ['JoyBoy','Developer','Version {version}','communityLinks.support','communityLinks.donate'])assert.ok(about.includes(item));
assert.equal((about.match(/title="Source code"/g)??[]).length,1);
assert.ok(about.includes('subtitle="Star us on GitHub to support QTools"')&&about.includes('onPress={()=>open(repositoryPage)}')&&!about.includes('title="Star the repository"'));
console.log('PASS: adaptive equal-width animated selection dock, measured custom fonts and five independent contributor rows');

// Exact Stitch Home and Tools redesign, while preserving live data and routes.
const dock=read('src/FloatingNav.tsx');
assert.ok(dock.includes('backgroundColor:p.surface')&&dock.includes("backgroundColor:p.accent+'24'")&&!dock.includes('rgba('));
for(const name of ['smartphone','memory','developer_board','battery_charging_full','hard_drive','sports_esports','apps','terminal','home','grid_view','show_chart','tune','search','speed','auto_awesome','layers','cell_tower','folder','code','verified_user','chevron_right']){
 assert.ok(design.includes(name+':'), 'Missing Material-style glyph '+name);
}
assert.ok(design.includes('materialAliases')&&design.includes('materialPaths')&&design.includes("fillRule=\"evenodd\""));
for(const group of ['processor','memory','battery','storage'])assert.ok(screens.includes("nav.navigate('Hardware',{group:'"+group+"'})"));
const tile=screens.slice(screens.indexOf('function HardwareTile('),screens.indexOf('const hardwareValue'));
assert.ok(tile.includes('borderRadius:22')&&tile.includes('minHeight:138')&&tile.includes('paddingHorizontal:18')&&tile.includes('3E')&&tile.includes('4M')&&tile.includes('1P'));
const hardware=screens.slice(screens.indexOf('function LiveHardware('),screens.indexOf('const shortcutInfo'));
assert.ok(hardware.includes('homeHardware(device)')&&hardware.includes('homeHardwareColumns(width,fontScale)'));
assert.ok(hardware.includes("nav.navigate('Hardware',{group:'processor'})")&&hardware.includes("nav.navigate('Hardware',{group:'storage'})"));
const home=screens.slice(screens.indexOf('function Home({nav'),screens.indexOf('const LiveGraph='));
assert.ok(home.includes('<DeviceHero device={device}')&&home.includes('ORIGINOS · ROOTLESS')===false);
assert.ok(home.includes('<QuickAccess nav={nav} openFps={openFps} openTools={openTools}/>'));
assert.ok(home.includes('<AccessDomainCard')&&home.includes('privilege.ready'));
const deviceHero=screens.slice(screens.indexOf('function DeviceHero('),screens.indexOf('function AccessDomainCard('));
assert.ok(deviceHero.includes('ORIGINOS · ROOTLESS')&&deviceHero.includes('iQOO Neo 10')&&deviceHero.includes('ARM64'));
const domainCard=screens.slice(screens.indexOf('function AccessDomainCard('),screens.indexOf('function Home('));
assert.ok(domainCard.includes('QTools Domain')&&domainCard.includes('Tap to pair · Wireless ADB / Shizuku')&&domainCard.includes('chevron_right'));
assert.ok(home.includes("nav.navigate('PrivilegeProvider')")&&home.indexOf('<QuickAccess')<home.indexOf('<View style={{gap:13}}><Copy style={{fontSize:19,fontWeight:\'600\'}}>Connectivity'));
const tools=screens.slice(screens.indexOf('function Tools({nav}'),screens.indexOf('export function GamesPage()'));
assert.ok(tools.includes('placeholder="Search tools, ADB, CoreSync..."')&&tools.includes("setCategory(item)")&&tools.includes('filtered.length'));
assert.ok(tools.includes("names:['Ultra Monster Mode']")&&tools.includes("names:['CoreSync']")&&tools.includes("names:['Battery Monitor','RAM Monitor']"));
assert.ok(tools.includes("names:['Force Refresh Rate','Game Mode Editor','Frame Interpolation & SR']")&&tools.includes("names:['App Manager','App Compiler','ADB Shell','Network Lock','File Manager','APK Editor','System Tweaks','QSpoof']"));
assert.ok(tools.includes('CoreSync')&&tools.includes('GAMING &amp; PERFORMANCE')&&tools.includes('SYSTEM UTILITIES'));
assert.ok(tools.includes("require('./assets/qspoof_icon.webp')")===false&&tools.includes("icon:'speed'"));
assert.ok(screens.includes("open:()=>{void Linking.openURL('https://t.me/iqoo_neo10_channel/700')"));
assert.equal((screens.match(/require\('\.\/assets\/qtools_icon\.webp'\)/g)||[]).length,2);
const monsterScreen=read('src/MonsterModeScreen.tsx'),monsterModel=read('src/MonsterModel.ts');
assert.ok(monsterScreen.includes('export function MonsterModePage()')&&monsterScreen.includes('monsterProgress(performance.now()-started)')&&monsterScreen.includes('Linking.openURL(MONSTER_URL)'));
assert.ok(monsterModel.includes('MONSTER_DURATION=20000')&&monsterModel.includes("MONSTER_URL='https://youtu.be/QDia3e12czc'"));
assert.ok(dock.includes("Glyph name={name}")&&dock.includes('fill={active?color:"none"}'));
const shortcuts=read('src/UIModel.ts');
assert.ok(shortcuts.includes("defaultShortcuts:ShortcutId[]=['Shell','Games','AppManager','SystemTweaks']"));
assert.ok(shortcuts.includes("const previousDefault:ShortcutId[]=['Games','BatteryMonitor','RamMonitor','Shell']"));
const shortcutRegistry=screens.slice(screens.indexOf('const shortcutInfo'),screens.indexOf('function QuickAccess'));
const shortcutUI=screens.slice(screens.indexOf('function QuickAccess'),screens.indexOf('function useHomePrivilege'));
const shortcutEntries=[...shortcutRegistry.matchAll(/(\w+):\{label:'[^']+',icon:'([^']+)'\}/g)];
assert.deepEqual(shortcutEntries.map(m=>m[1]).sort(),[...shortcutIds].sort());
for(const name of shortcutEntries.map(m=>m[2]))assert.ok(design.includes(name+':')||name==='plus','Missing shortcut glyph '+name);
assert.ok(shortcutUI.includes('quickShortcuts(prefs.quickAccess)')&&shortcutUI.includes('save({quickAccess:[...draft]})')&&shortcutUI.includes('Array.from({length:4}'));
assert.ok(shortcutUI.includes('Quick Access')&&shortcutUI.includes('All tools')&&shortcutUI.includes('onLongPress'));
const homeHeader=screens.slice(screens.indexOf('export function RootPage'),screens.length);
assert.ok(homeHeader.includes("t==='Home'?")&&homeHeader.includes("t==='Tools'?")&&homeHeader.includes('backgroundColor:providerReady?'));
console.log('PASS: Stitch-reference Home, Tools, typography, icons, navigation, shortcut migration and preserved routes');
