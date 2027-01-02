import {diagnosticRoute} from './DiagnosticsClient';
import {DiagnosticsConsent} from './DiagnosticsConsent';
import React,{useState,useEffect,useRef,useCallback} from 'react';
import {Animated,AppState,FlatList,Linking,RefreshControl,NativeModules,Image,Pressable,StyleSheet,View,Modal,ScrollView,ToastAndroid,useWindowDimensions} from 'react-native';
import {useFocusEffect,useIsFocused} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import Svg,{Path,Line,Circle,Defs,LinearGradient,Stop,Rect} from 'react-native-svg';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import {useUI,Copy,Surface,Section,Row,Action,Divider,Loading,ErrorText,Glyph,ThemedSwitch,ScreenContext} from './Design';
import {Text as NativeText,TextInput,useAppFont} from './Fonts';
import {useQ,type HudStyle} from './Controller';
import {duration,numberText,homeHardware,gibToGb,hardwareWarning,homeTemperatureColor,homeHardwareColumns,LivePoint,modes,accents,accentLabel,accentColor,palette,communityLinks,ROOT_HEADER_FADE_HEIGHT} from './UIModel';
import type {Routes} from './Routes';
export {HardwareDetails as HardwarePage} from './HardwareDetails';
import {GameIcon} from './GameIcon';
import {efficiencyModes} from './QualityModel';
import {FloatingNav,tabs} from './FloatingNav';
import {TabSwipeGuard,TabSwipeGuardContext,useRootTabPager} from './TabPager';
import {quickShortcuts,defaultShortcuts,type ShortcutId} from './UIModel';
import {RangeSlider} from './RangeSlider';
import {OverlayColorPicker} from './OverlayColorPicker';
import {overlayPresets,overlayColorHex,customOverlayHex} from './OverlayColorModel';
import {MAIN_BATTERY_GROUP,MAIN_SEPARATOR,MAIN_DIVIDER_HEIGHT,MAIN_PADDING_X,MAIN_PADDING_Y,MAIN_ROW_HEIGHT,MAIN_LABEL_GAP,MAIN_TEXT_SIZE,MAIN_FPS_SIZE,MAIN_LABEL_SIZE,mainHudSlot,mainRows,mainRowWidth,mainRadius,mainHudHeight} from './OverlayLayoutModel';
import {SessionList,PageScroll} from './HistoryScreen';
import {UpdateRow} from './UpdateRow';
import {repositoryPage} from './UpdateModel';
import {toolColumnCount,toolRows,toolGridTitleLines} from './ToolsLayout';
const bridge=NativeModules.QTools;
type Nav=NativeStackScreenProps<Routes,'Root'>['navigation'];
const thermal=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=6?['None','Light','Moderate','Severe','Critical','Emergency','Shutdown'][v]:'Unavailable';
function useVisible(name:string){const {setTab}=useQ();useFocusEffect(useCallback(()=>{setTab(name);},[setTab,name]));}
function HardwareBar({amount,color}:{amount:number|null;color:string}){
 const {p}=useUI();
 const valid=amount!=null&&Number.isFinite(amount)&&amount>=0&&amount<=100;
 return <View accessible={false} style={{height:6,borderRadius:99,backgroundColor:p.bg,overflow:'hidden'}}>
  {valid&&amount>0?<View style={{height:6,borderRadius:99,backgroundColor:color,width:(amount+'%') as any}}/>:null}
 </View>;
}
function HardwareTile({label,value,topValue,topColor,amount,color,footer,kind,onPress}:{label:string;value:string;topValue:string;topColor?:string;amount:number|null;color:string;footer?:string;kind:'cpu'|'standard';onPress:()=>void}){
 const {p,tap}=useUI();
 return <Pressable accessibilityRole="button" onPress={()=>{tap();onPress();}} style={({pressed})=>({flex:1,minWidth:0,minHeight:138,paddingHorizontal:18,paddingVertical:17,borderRadius:22,backgroundColor:p.surface,gap:8,opacity:pressed ? .72 : 1})}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}>
   <Copy muted style={{fontSize:13,fontWeight:'700',letterSpacing:.55}}>{label}</Copy>
   <Copy style={{fontSize:13,fontWeight:'600',fontVariant:['tabular-nums'],color:topColor??p.accent}}>{topValue}</Copy>
  </View>
  <Copy style={{fontSize:29,lineHeight:36,fontWeight:'700',fontVariant:['tabular-nums'],letterSpacing:-.35,flexShrink:1}}>{value}</Copy>
  {kind==='cpu'?<View style={{gap:7}}>
   <View style={{height:7,flexDirection:'row',gap:4}}>
    <View style={{flex:3,backgroundColor:'#05BBD2',borderRadius:99}}/>
    <View style={{flex:3,backgroundColor:'#C6AEFF',borderRadius:99}}/>
    <View style={{flex:1,backgroundColor:'#F39DB7',borderRadius:99}}/>
   </View>
   <View style={{flexDirection:'row',alignItems:'center',gap:9}}>
    {[['#05BBD2','3E'],['#C6AEFF','4M'],['#F39DB7','1P']].map(([tone,label])=><View key={label} style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:tone}}/><Copy muted style={{fontSize:11}}>{label}</Copy></View>)}
   </View>
  </View>:<View style={{gap:6}}>
   <HardwareBar amount={amount} color={color}/>
   <Copy muted style={{fontSize:13,lineHeight:17,fontVariant:['tabular-nums']}}>{footer??''}</Copy>
  </View>}
 </Pressable>;
}
const hardwareValue=(v:number|null,digits:number)=>v==null?'-':numberText(v,digits);
function LiveHardware({device,nav}:{device:Record<string,unknown>|null;nav:Nav}){
 const {p}=useUI(),{width,fontScale}=useWindowDimensions(),h=homeHardware(device);
 const columns=homeHardwareColumns(width,fontScale);
 const storageAmount=h.storage.installed!=null&&h.storage.available!=null?100*(1-gibToGb(h.storage.available)/h.storage.installed):h.storage.percent;
 const storageUsed=h.storage.used==null?'-':hardwareValue(gibToGb(h.storage.used),1)+'G';
 const memoryUsed=h.memory.used==null?'-':hardwareValue(h.memory.used,1)+' GiB';
 const tempColor=homeTemperatureColor(h.temperature,p.light,p.accent,p.muted);
 const row=(items:React.ReactNode[])=> <View style={{flexDirection:columns===2?'row':'column',gap:14,alignItems:'stretch'}}>{items.map((item,i)=><View key={i} style={{flex:1,minWidth:0}}>{item}</View>)}</View>;
 return <View style={{gap:14}}>
  {row([
   <HardwareTile label="CPU" value={h.clockGHz==null?'-':hardwareValue(h.clockGHz,2)+' GHz'} topValue={h.cpu==null?'-':hardwareValue(h.cpu,0)+'%'} amount={h.cpu} color="#05BBD2" kind="cpu" onPress={()=>nav.navigate('Hardware',{group:'processor'})}/>,
   <HardwareTile label="MEMORY" value={memoryUsed} topValue={h.memory.percent==null?'-':hardwareValue(h.memory.percent,0)+'%'} amount={h.memory.percent} color={p.accent} kind="standard" footer={h.memory.available==null?'-':hardwareValue(h.memory.available,1)+' GiB free'} onPress={()=>nav.navigate('Hardware',{group:'memory'})}/>
  ])}
  {row([
   <HardwareTile label="BATTERY" value={h.battery==null?'-':hardwareValue(h.battery,0)+'%'} topValue={h.temperature==null?'-':hardwareValue(h.temperature,1)+' °C'} topColor={tempColor} amount={h.battery} color={p.good} kind="standard" footer={h.cycles==null?'-':hardwareValue(h.cycles,0)+' cycles'} onPress={()=>nav.navigate('Hardware',{group:'battery'})}/>,
   <HardwareTile label="STORAGE" value={storageUsed} topValue={h.storage.percent==null?'-':hardwareValue(h.storage.percent,0)+'%'} topColor="#C6AEFF" amount={storageAmount} color="#C6AEFF" kind="standard" footer={h.storage.available==null?'-':hardwareValue(h.storage.available,1)+' GiB free'} onPress={()=>nav.navigate('Hardware',{group:'storage'})}/>
  ])}
 </View>;
}
const shortcutInfo:Record<ShortcutId,{label:string;icon:string}>={SystemTweaks:{label:'System Tweaks',icon:'tune'},Games:{label:'Games',icon:'sports_esports'},BatteryMonitor:{label:'Battery',icon:'battery_charging_full'},RamMonitor:{label:'RAM',icon:'developer_board'},RamBoost:{label:'RAM Boost',icon:'bolt'},Shell:{label:'Shell',icon:'terminal'},MonsterMode:{label:'Monster Mode',icon:'flame'},NetworkLock:{label:'Network Lock',icon:'cell_tower'},FileManager:{label:'File Manager',icon:'folder'},AppManager:{label:'App Manager',icon:'apps'},RefreshRate:{label:'Refresh Rate',icon:'speed'},GameMode:{label:'Game Mode',icon:'sports_esports'},FrameEngine:{label:'Frame Interpolation & Super Resolution',icon:'auto_awesome'},ApkEditor:{label:'APK Editor',icon:'code'},FPS:{label:'FPS Monitor',icon:'show_chart'}};
function QuickAccess({nav,openFps,openTools}:{nav:Nav;openFps:()=>void;openTools:()=>void}){
 const {p,prefs,save,tap,error}=useUI(),inset=useSafeAreaInsets();
 const selected=quickShortcuts(prefs.quickAccess);
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState<ShortcutId[]>([]);
 function edit(){setDraft([...selected]);setEditing(true);}
 function open(id:ShortcutId){switch(id){case 'FPS':openFps();break;case 'Games':nav.navigate('Games');break;case 'BatteryMonitor':nav.navigate('BatteryMonitor');break;case 'RamMonitor':nav.navigate('RamMonitor');break;case 'RamBoost':nav.navigate('RamMonitor',{boost:true});break;case 'Shell':nav.navigate('Shell');break;case 'MonsterMode':nav.navigate('MonsterMode');break;case 'SystemTweaks':nav.navigate('SystemTweaks');break;case 'NetworkLock':nav.navigate('NetworkLock');break;case 'FileManager':nav.navigate('FileManager');break;case 'AppManager':nav.navigate('AppManager');break;case 'RefreshRate':nav.navigate('RefreshRate');break;case 'GameMode':nav.navigate('GameMode');break;case 'FrameEngine':nav.navigate('FrameEngine');break;case 'ApkEditor':nav.navigate('ApkEditor');break;}}
 function move(i:number,d:number){setDraft(old=>{const next=[...old],j=i+d;if(j<0||j>=next.length)return old;[next[i],next[j]]=[next[j],next[i]];return next;});}
 const quickLabel=(id:ShortcutId|undefined)=>id==='AppManager'?'Apps':id==='SystemTweaks'?'Tweaks':id?shortcutInfo[id].label:'';
 return <>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Edit quick access shortcuts" onLongPress={()=>{tap();edit();}}><Copy style={{fontSize:19,fontWeight:'600'}}>Quick Access</Copy></Pressable>
   <Pressable accessibilityRole="button" onPress={openTools} style={{minHeight:38,justifyContent:'center',paddingLeft:10}}><Copy style={{fontSize:14,fontWeight:'600',color:p.accent}}>All tools</Copy></Pressable>
  </View>
  <View style={{flexDirection:'row',gap:10}}>
   {Array.from({length:4},(_,i)=>selected[i]).map((id,i)=><Pressable key={i} accessibilityRole="button" accessibilityLabel={id?shortcutInfo[id].label:'Add shortcut'} onPress={()=>{tap();id?open(id):edit();}} style={({pressed})=>({flex:1,minWidth:0,minHeight:72,paddingHorizontal:4,paddingVertical:9,borderRadius:25,backgroundColor:p.surface,alignItems:'center',justifyContent:'center',gap:6,opacity:pressed ? .7 : 1})}>
    <Glyph name={id?shortcutInfo[id].icon:'plus'} color={id==='SystemTweaks'?'#F39DB7':id==='AppManager'?'#C6AEFF':id==='Games'?'#67E4B1':p.accent} size={26}/>
    <Copy style={{fontSize:13,fontWeight:'600',textAlign:'center'}}>{quickLabel(id)}</Copy>
   </Pressable>)}
  </View>
  <ErrorText text={error}/>
  <Modal visible={editing} transparent animationType="none" onRequestClose={()=>setEditing(false)}><View style={{flex:1,backgroundColor:'#00000080',justifyContent:'flex-end'}}><Pressable accessibilityLabel="Cancel shortcut editing" style={{flex:1}} onPress={()=>setEditing(false)}/><View style={{backgroundColor:p.surface,borderTopLeftRadius:24,borderTopRightRadius:24,padding:16,paddingBottom:16+inset.bottom,maxHeight:'85%',gap:12}} accessibilityViewIsModal>
   <Copy style={{fontSize:20,fontWeight:'600'}}>Customize shortcuts</Copy><Copy muted>Select up to four tools · {draft.length}/4 selected</Copy>
   <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={{gap:4}}>
    {(Object.keys(shortcutInfo) as ShortcutId[]).map(id=>{const checked=draft.includes(id),disabled=!checked&&draft.length>=4;return <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{checked,disabled}} disabled={disabled} onPress={()=>{tap();setDraft(old=>old.includes(id)?old.filter(x=>x!==id):old.length<4?[...old,id]:old);}} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:48,opacity:disabled ? .45 : 1}}><Glyph name={shortcutInfo[id].icon} color={p.accent} size={24}/><Copy style={{flex:1}}>{shortcutInfo[id].label}</Copy><View style={{width:22,height:22,borderWidth:1,borderColor:checked?p.accent:p.muted,borderRadius:5,backgroundColor:checked?p.accent:'transparent',alignItems:'center',justifyContent:'center'}}>{checked?<Glyph name="check" color={p.onAccent} size={16}/>:null}</View></Pressable>;})}
    {draft.length>1?<><Divider/><Copy muted>Shortcut order</Copy>{draft.map((id,i)=><View key={id} style={{flexDirection:'row',alignItems:'center',minHeight:48,gap:8}}><Copy style={{flex:1}}>{i+1}. {shortcutInfo[id].label}</Copy>{[-1,1].map(d=><Pressable key={d} accessibilityRole="button" accessibilityLabel={'Move '+shortcutInfo[id].label+(d<0?' up':' down')} accessibilityState={{disabled:i+d<0||i+d>=draft.length}} disabled={i+d<0||i+d>=draft.length} onPress={()=>move(i,d)} style={{width:48,height:48,alignItems:'center',justifyContent:'center',opacity:i+d<0||i+d>=draft.length ? .3 : 1}}><Glyph name={d<0?'up':'down'}/></Pressable>)}</View>)}</>:null}
   </ScrollView><View style={{flexDirection:'row',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}><Action title="Reset" onPress={()=>setDraft([...defaultShortcuts])}/><Action title="Cancel" onPress={()=>setEditing(false)}/><Action title="Save" primary onPress={()=>{save({quickAccess:[...draft]});setEditing(false);}}/></View>
  </View></View></Modal>
 </>;
}
function useHomePrivilege(){
 const {connection,providerStatus,providerStatusError}=useQ();
 const selectedProvider=providerStatus?.provider??connection?.provider;
 const ready=providerStatus?.provider===selectedProvider&&providerStatus?.connected===true&&providerStatus?.authorized===true;
 const status=ready?'Connected':providerStatusError?'Unverified':providerStatus&&providerStatus.provider===selectedProvider?'Disconnected':'Checking';
 return {ready,status};
}
function DeviceHero({device,onPress}:{device:Record<string,unknown>|null;onPress:()=>void}){
 const {p,prefs}=useUI();
 const deviceId=String(device?.device??'').toLowerCase();
 const friendly=deviceId==='vivo i2405'?'iQOO Neo 10':String(device?.device??'iQOO Neo 10');
 const soc=String(device?.soc??'SM8735').replace(/^QTI\s+/i,'');
 const os=String(device?.os??'Android 17');
 const heroBg=p.light?'#E4F1F4':({Ice:'#172F35',Mint:'#17342D',Violet:'#29213B',Amber:'#352C1C',Rose:'#35212A',Monochrome:'#242424'} as Record<string,string>)[prefs.accent];
 return <Pressable accessibilityRole="button" accessibilityLabel="Device overview and QTools Domain" onPress={onPress} style={({pressed})=>({minHeight:130,paddingHorizontal:23,paddingVertical:19,borderRadius:28,backgroundColor:heroBg,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,opacity:pressed ? .88 : 1})}>
  <View style={{flex:1,minWidth:0,gap:5}}>
   <Copy style={{fontSize:13,fontWeight:'700',letterSpacing:.85,color:p.accent}}>ORIGINOS · ROOTLESS</Copy>
   <Copy style={{fontSize:31,lineHeight:37,fontWeight:'700',letterSpacing:-.6,flexShrink:1}}>{friendly}</Copy>
   <Copy style={{fontSize:14,lineHeight:20,color:p.light?p.muted:'#9CCBD3',fontVariant:['tabular-nums']}}>{soc}  ·  {os}  ·  ARM64</Copy>
  </View>
  <View style={{width:76,height:76,alignItems:'center',justifyContent:'center',flexShrink:0}}>
   <Svg width={76} height={76} viewBox="0 0 100 100" style={{position:'absolute'}}>
    <Path d="M50 2 C61 2 64 14 74 18 C85 22 96 31 91 43 C87 54 87 61 93 72 C98 83 88 94 76 91 C64 88 59 99 48 98 C37 97 32 86 21 84 C9 82 2 72 8 61 C14 50 10 41 5 31 C0 19 11 10 23 13 C35 16 39 2 50 2Z" fill={p.accent+'35'}/>
   </Svg>
   <Glyph name="smartphone" color={p.accent} size={34}/>
  </View>
 </Pressable>;
}
function AccessDomainCard({ready,status,onPress}:{ready:boolean;status:string;onPress:()=>void}){
 const {p,tap}=useUI();
 const state=ready?'Active':status==='Checking'?'Checking':status==='Unverified'?'Unverified':'Inactive';
 const dot=ready?p.good:status==='Checking'?p.muted:p.danger;
 return <Pressable accessibilityRole="button" accessibilityLabel={'QTools Domain, '+state+'. Manage access'} onPress={()=>{tap();onPress();}} style={({pressed})=>({minHeight:82,paddingHorizontal:18,paddingVertical:13,borderRadius:38,backgroundColor:p.surface,flexDirection:'row',alignItems:'center',gap:13,opacity:pressed ? .75 : 1})}>
  <View style={{width:48,height:48,borderRadius:24,backgroundColor:p.accent+'20',alignItems:'center',justifyContent:'center',flexShrink:0}}><Glyph name="verified_user" color={p.accent} size={23}/></View>
  <View style={{flex:1,minWidth:0,gap:3}}>
   <Copy style={{fontSize:18,fontWeight:'600'}}>QTools Domain</Copy>
   <Copy muted style={{fontSize:13,lineHeight:18}}>Tap to pair · Wireless ADB / Shizuku</Copy>
  </View>
  <View style={{width:9,height:9,borderRadius:5,backgroundColor:dot}}/>
  <Glyph name="chevron_right" color={p.muted} size={22}/>
 </Pressable>;
}
function Home({nav,openFps,openTools}:{nav:Nav;openFps:()=>void;openTools:()=>void}){
 const {device,deviceError,refreshDevice,deviceRefreshing}=useQ(),{p}=useUI();
 const privilege=useHomePrivilege();
 return <PageScroll docked padding={18} refreshControl={<RefreshControl refreshing={deviceRefreshing} onRefresh={()=>void refreshDevice(true)} tintColor={p.accent} colors={[p.accent]} progressBackgroundColor={p.surface}/>}>
  <DeviceHero device={device} onPress={()=>nav.navigate('PrivilegeProvider')}/>
  <View style={{gap:13}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
    <Copy style={{fontSize:19,fontWeight:'600'}}>Live Hardware</Copy>
    <Pressable accessibilityRole="button" onPress={()=>nav.navigate('Hardware',{group:'processor'})}><Copy style={{fontSize:14,fontWeight:'600',color:p.accent}}>Specs</Copy></Pressable>
   </View>
   {!device&&!deviceError?<Loading text="Reading device metrics…"/>:null}
   <LiveHardware device={device} nav={nav}/>
  </View>
  <QuickAccess nav={nav} openFps={openFps} openTools={openTools}/>
  <View style={{gap:13}}>
   <Copy style={{fontSize:19,fontWeight:'600'}}>Connectivity</Copy>
   <AccessDomainCard ready={privilege.ready} status={privilege.status} onPress={()=>nav.navigate('PrivilegeProvider')}/>
  </View>
  <ErrorText text={deviceError}/>{deviceError?<Action title="Retry device readings" onPress={()=>void refreshDevice()}/>:null}
 </PageScroll>;
}
function Tools({nav}:{nav:Nav}){
 const {p,tap}=useUI(),{connection,device}=useQ();
 const {width,fontScale}=useWindowDimensions();
 const [query,setQuery]=useState(''),[category,setCategory]=useState<'All'|'Gaming'|'Monitoring'|'System'>('All'),[contentWidth,setContentWidth]=useState(0);
 const toolsWidth=Math.min(contentWidth||Math.max(0,width-36),Math.max(0,width-36));
 const columns=toolColumnCount(toolsWidth,fontScale);
 const titleLines=toolGridTitleLines(toolsWidth,fontScale,columns);
 const gridColumn={flex:1,minWidth:0} as const;
 const hardware=homeHardware(device);
 const cards=[
  {name:'Ultra Monster Mode',icon:'flame',tint:'#A5EFFF',category:'Gaming',subtitle:'Open Ultra Monster Mode',tag:'EXCLUSIVE',open:()=>nav.navigate('MonsterMode')},
  {name:'CoreSync',icon:'memory',tint:'#91E7F5',category:'System',subtitle:'CPU & memory performance profiles',open:()=>nav.navigate('CoreSync')},
  {name:'Battery Monitor',icon:'battery_charging_full',tint:'#00D58B',category:'Monitoring',subtitle:'Live drain & thermal',open:()=>nav.navigate('BatteryMonitor')},
  {name:'RAM Monitor',icon:'developer_board',tint:'#9AEAF7',category:'Monitoring',subtitle:'Diagnostics & boost',open:()=>nav.navigate('RamMonitor')},
  {name:'Force Refresh Rate',icon:'speed',tint:'#9CEBFA',category:'Gaming',subtitle:'Vivo RMS · no Shizuku',open:()=>nav.navigate('RefreshRate')},
  {name:'Game Mode Editor',icon:'sports_esports',tint:'#70E7B5',category:'Gaming',subtitle:'Per-game interventions & FPS caps',tag:'BETA',open:()=>nav.navigate('GameMode')},
  {name:'Frame Interpolation & SR',icon:'auto_awesome',tint:'#C6AEFF',category:'Gaming',subtitle:'Native graphics enhancements',tag:'EXPERIMENTAL',open:()=>nav.navigate('FrameEngine')},
  {name:'App Manager',icon:'apps',tint:'#C6AEFF',category:'System',subtitle:'Packages & backups',open:()=>nav.navigate('AppManager')},
  {name:'App Compiler',icon:'layers',tint:'#91E7F5',category:'System',subtitle:'ART compile modes',open:()=>nav.navigate('AppCompiler')},
  {name:'ADB Shell',icon:'terminal',tint:'#95EAF8',category:'System',subtitle:'Streamed commands',open:()=>nav.navigate('Shell')},
  {name:'Network Lock',icon:'cell_tower',tint:'#00BBD2',category:'System',subtitle:'NR & band lock',open:()=>nav.navigate('NetworkLock')},
  {name:'File Manager',icon:'folder',tint:'#69E0B0',category:'System',subtitle:'Files & archives',open:()=>nav.navigate('FileManager')},
  {name:'APK Editor',icon:'code',tint:'#F39DB7',category:'System',subtitle:'Resources & sign',tag:'BETA',open:()=>nav.navigate('ApkEditor')},
  {name:'System Tweaks',icon:'tune',tint:'#F39DB7',category:'System',subtitle:'Display & animation',open:()=>nav.navigate('SystemTweaks')},
  {name:'QSpoof',icon:'speed',tint:'#00D58B',category:'System',subtitle:'Community link',open:()=>{void Linking.openURL('https://t.me/iqoo_neo10_channel/700').catch(()=>ToastAndroid.show('Could not open QSpoof.',ToastAndroid.LONG));}}
 ];
 type ToolCard=typeof cards[number];
 const normalized=query.trim().toLowerCase();
 const filtered=cards.filter(card=>(category==='All'||card.category===category)&&(!normalized||(card.name+' '+card.subtitle+' '+(card.tag??'')).toLowerCase().includes(normalized)));
 const groups=[
  {name:'Featured',layout:'featured',names:['Ultra Monster Mode']},
  {name:'CoreSync',layout:'single',side:'iQOO Neo 10',names:['CoreSync']},
  {name:'Monitoring',layout:'monitor',side:'Live',names:['Battery Monitor','RAM Monitor']},
  {name:'Gaming & performance',layout:'list',side:'Performance',names:['Force Refresh Rate','Game Mode Editor','Frame Interpolation & SR']},
  {name:'System utilities',layout:'grid',side:'8 tools',names:['App Manager','App Compiler','ADB Shell','Network Lock','File Manager','APK Editor','System Tweaks','QSpoof']}
 ];
 const open=(card:ToolCard)=>{tap();card.open();};
 const icon=(card:ToolCard,small=false)=><View style={{width:small?38:42,height:small?38:42,borderRadius:999,backgroundColor:card.tint+'18',alignItems:'center',justifyContent:'center',flexShrink:0}}><Glyph name={card.icon} color={card.tint} size={small?20:22}/></View>;
 const description=(card:ToolCard,grid=false)=><View style={{gap:4,minWidth:0}}><Copy style={{fontWeight:'600',fontSize:16,lineHeight:20,...(grid?{minHeight:20*titleLines}:{} )}}>{card.name}</Copy><Copy muted style={{fontSize:13,lineHeight:17,...(grid?{minHeight:17*(columns===2?2:1)}:{})}}>{card.subtitle}</Copy></View>;
 const filteredGroup=(group:{names:string[]})=>group.names.flatMap(name=>filtered.filter(card=>card.name===name));
 const feature=(card:ToolCard)=><Pressable key={card.name} accessibilityRole="button" accessibilityLabel={card.name+', exclusive'} onPress={()=>open(card)} style={({pressed})=>({minHeight:98,borderRadius:22,backgroundColor:p.accent,paddingHorizontal:17,paddingVertical:14,flexDirection:'row',alignItems:'center',gap:13,opacity:pressed ? .78 : 1})}>
  <View style={{width:48,height:48,borderRadius:24,backgroundColor:p.onAccent+'16',alignItems:'center',justifyContent:'center'}}><Glyph name={card.icon} color={p.onAccent} size={26}/></View>
  <View style={{flex:1,minWidth:0,gap:3}}><Copy style={{fontSize:11,fontWeight:'700',letterSpacing:.65,color:p.onAccent}}>{card.tag}</Copy><Copy style={{fontSize:17,fontWeight:'700',color:p.onAccent}}>{card.name}</Copy><Copy style={{fontSize:13,color:p.onAccent}}>{card.subtitle}</Copy></View>
  <Glyph name="chevron_right" color={p.onAccent} size={22}/>
 </Pressable>;
 const single=(card:ToolCard)=><Pressable key={card.name} accessibilityRole="button" accessibilityLabel={card.name} onPress={()=>open(card)} style={({pressed})=>({minHeight:70,borderRadius:20,backgroundColor:p.surface,paddingHorizontal:13,paddingVertical:11,flexDirection:'row',alignItems:'center',gap:12,opacity:pressed ? .72 : 1})}>
  {icon(card)}<View style={{flex:1,minWidth:0}}>{description(card)}</View>
  <Glyph name="chevron_right" color={p.muted} size={20}/>
 </Pressable>;
 return <PageScroll padding={18} docked>
  <View style={{gap:13}}>
   <View style={{height:44,borderRadius:24,backgroundColor:p.surface,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:15}}>
    <Glyph name="search" color={p.accent} size={20}/>
    <TextInput value={query} onChangeText={setQuery} placeholder="Search tools, ADB, CoreSync..." placeholderTextColor={p.muted} accessibilityLabel="Search tools" autoCorrect={false} style={{flex:1,minWidth:0,color:p.ink,fontSize:14,paddingVertical:0}}/>
   </View>
   <View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>
    {(['All','Gaming','Monitoring','System'] as const).map(item=><Pressable key={item} accessibilityRole="tab" accessibilityState={{selected:category===item}} onPress={()=>{tap();setCategory(item);}} style={{minHeight:27,paddingHorizontal:13,borderRadius:99,alignItems:'center',justifyContent:'center',backgroundColor:category===item?p.accent:p.surface,borderWidth:category===item?0:1,borderColor:p.line}}><Copy style={{fontSize:12,fontWeight:'600',color:category===item?p.onAccent:p.muted}}>{item}</Copy></Pressable>)}
   </View>
   <Copy muted style={{fontSize:12,fontVariant:['tabular-nums'],paddingHorizontal:3}}>{filtered.length+' utilities · Rootless · '+(connection?.authorized&&connection.connected?'Domain connected':'Domain selected')}</Copy>
  </View>
  <View onLayout={e=>setContentWidth(e.nativeEvent.layout.width)} style={{gap:23}}>
   {groups.map(group=>{
    const items=filteredGroup(group);
    if(!items.length)return null;
    if(group.layout==='featured')return <View key={group.name}>{items.map(feature)}</View>;
    if(group.layout==='single')return <View key={group.name} style={{gap:10}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Copy muted style={{fontSize:12,fontWeight:'700',letterSpacing:1.1}}>CORESYNC</Copy><Copy muted style={{fontSize:12,fontVariant:['tabular-nums']}}>{group.side}</Copy></View>
     {items.map(single)}
    </View>;
    if(group.layout==='monitor')return <View key={group.name} style={{gap:11}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Copy muted style={{fontSize:12,fontWeight:'700',letterSpacing:1.1}}>MONITORING</Copy><Copy muted style={{fontSize:12}}>Live</Copy></View>
     <View style={{flexDirection:columns===2?'row':'column',gap:12}}>
      {items.map(card=><Pressable key={card.name} accessibilityRole="button" accessibilityLabel={card.name} onPress={()=>open(card)} style={({pressed})=>({flex:1,minWidth:0,minHeight:126,borderRadius:20,backgroundColor:p.surface,padding:14,gap:10,opacity:pressed ? .72 : 1})}>
       <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}>{icon(card,true)}<Copy style={{fontSize:12,fontVariant:['tabular-nums'],color:card.tint}}>{card.name==='Battery Monitor'?(hardware.temperature==null?'-':hardwareValue(hardware.temperature,1)+'°C'):(hardware.memory.percent==null?'-':hardwareValue(hardware.memory.percent,0)+'%')}</Copy></View>
       {description(card)}
      </Pressable>)}
     </View>
    </View>;
    if(group.layout==='list')return <View key={group.name} style={{gap:10}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Copy muted style={{fontSize:12,fontWeight:'700',letterSpacing:1.1}}>GAMING &amp; PERFORMANCE</Copy><Copy muted style={{fontSize:12}}>{group.side}</Copy></View>
     <View style={{gap:8}}>{items.map(card=><Pressable key={card.name} accessibilityRole="button" accessibilityLabel={card.name} onPress={()=>open(card)} style={({pressed})=>({minHeight:61,borderRadius:20,backgroundColor:p.surface,paddingHorizontal:12,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:12,opacity:pressed ? .72 : 1})}>
      {icon(card,true)}<View style={{flex:1,minWidth:0}}>{description(card)}</View><Glyph name="chevron_right" color={p.muted} size={19}/>
     </Pressable>)}</View>
    </View>;
    return <View key={group.name} style={{gap:11}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Copy muted style={{fontSize:12,fontWeight:'700',letterSpacing:1.1}}>SYSTEM UTILITIES</Copy><Copy muted style={{fontSize:12,fontVariant:['tabular-nums']}}>{group.side}</Copy></View>
     <View style={{gap:12}}>
      {toolRows(items,columns).map(row=><View key={row[0].name} style={{flexDirection:'row',alignItems:'stretch',gap:12}}>
       {row.map(card=><View key={card.name} style={gridColumn}><Pressable accessibilityRole="button" accessibilityLabel={card.name} onPress={()=>open(card)} style={({pressed})=>({minHeight:137,minWidth:0,backgroundColor:p.surface,borderRadius:22,padding:16,gap:11,opacity:pressed ? .72 : 1})}>
        {icon(card)}
        {description(card,true)}
       </Pressable></View>)}
       {columns===2&&row.length===1?<View pointerEvents="none" style={gridColumn}/>:null}
      </View>)}
     </View>
    </View>;
   })}
   {filtered.length===0?<View style={{paddingVertical:30,alignItems:'center',gap:8}}><Glyph name="search" color={p.muted} size={28}/><Copy muted>No tools match this search.</Copy></View>:null}
  </View>
 </PageScroll>;
}
const LiveGraph=React.memo(function LiveGraph({points}:{points:LivePoint[]}){
 const {p}=useUI();const end=points[points.length-1]?.at??0,start=end-30000;
 const valid=points.filter(x=>x.fps!=null);
 const peak=Math.max(60,Math.ceil(Math.max(0,...valid.map(x=>x.fps!))/30)*30);
 const x=(at:number)=>32+Math.max(0,Math.min(1,(at-start)/30000))*264;
 const y=(fps:number)=>8+76*(1-fps/peak);
 let path='',previous=false;for(const point of points){if(point.fps==null){previous=false;continue;}path+=(previous?' L':' M')+x(point.at)+' '+y(point.fps);previous=true;}
 return <View accessibilityLabel="Live FPS samples from the last 30 seconds"><Svg viewBox="0 0 306 110" width="100%" height={112}>
   {[0,.5,1].map(v=><Line key={v} x1={32} x2={296} y1={y(v*peak)} y2={y(v*peak)} stroke={p.line}/>)}
   {path?<Path d={path} stroke={p.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none"/>:null}
   {points.map((point,i)=>point.fps!=null&&(i===0||points[i-1].fps==null)&&(i===points.length-1||points[i+1].fps==null)?<Circle key={point.at} cx={x(point.at)} cy={y(point.fps)} r={2.5} fill={p.accent}/>:null)}
 </Svg><View style={{flexDirection:'row',justifyContent:'space-between',marginTop:-12}}><Copy muted style={{fontSize:11}}>30s ago</Copy><Copy muted style={{fontSize:11}}>0–{peak} FPS</Copy><Copy muted style={{fontSize:11}}>Now</Copy></View></View>;
});
function FPS({nav,enabled}:{nav:Nav;enabled:boolean}){
 const q=useQ(),{p,quality,showDialog}=useUI();
 const {snapshot:s,running,busy,live}=q;
 const rec=s.recording?.active===true;
 useEffect(()=>{bridge.setScreenAwake(Boolean(enabled&&running&&quality.keepAwake));return()=>bridge.setScreenAwake(false);},[enabled,running,quality.keepAwake]);
 const [notice,setNotice]=useState('');
 const starting=useRef(false),[preflight,setPreflight]=useState(false);
 const stateLabel:Record<string,string>={stopped:'Ready',monitoring:'Live',idle:'Idle',warming:'Warming up',waiting_game:'Waiting for app',searching:'Finding surface',paused:'Paused',unavailable:'No FPS data',disconnected:'Disconnected',error:'Error'};
 async function start(){if(starting.current)return;starting.current=true;setPreflight(true);setNotice('');try{
   const c=JSON.parse(await bridge.monitorConnectionStatus());const o=JSON.parse(await bridge.overlaySettings());
   if(!o.permitted){nav.navigate('Permissions');return;}
   if(!c.connected||!c.authorized){nav.navigate(c.provider==='daemon'?'PrivilegeProvider':'Permissions');return;}
   await q.control(true,true);
 }catch(e){setNotice(String(e));}finally{starting.current=false;setPreflight(false);}}
 function stop(){if(rec)showDialog('Stop FPS monitor?','Your current recording will be finalized.',[{text:'Cancel',style:'cancel'},{text:'Stop',onPress:()=>void q.control(false)}]);else void q.control(false);}
 const openSession=useCallback((id:string)=>nav.navigate('Session',{id}),[nav]);
 const header=<View style={{gap:14,paddingBottom:14}}>
   <Surface style={{gap:12}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Copy muted style={{fontSize:13}}>System-wide FPS</Copy><Copy style={{fontSize:12,color:running?p.good:p.muted}}>● {stateLabel[s.state]??s.state}</Copy></View>
     <View style={{flexDirection:'row',alignItems:'baseline',gap:8}}><Copy style={{fontSize:48,lineHeight:56,fontWeight:'600',color:p.accent,fontVariant:['tabular-nums']}}>{running?numberText(s.fps):'-'}</Copy><Copy muted>FPS</Copy></View>
     {running?<Copy muted>{s.packageName&&(!s.automatic||s.packageName===s.foregroundPackage)?(q.labels[s.packageName]??s.packageName):'Waiting for tracked app'}</Copy>:<Copy muted>Start monitoring to see live presentation FPS.</Copy>}
     <LiveGraph points={running?live:[]} />
     {running&&live.every(x=>x.fps==null)?<Copy muted style={{fontSize:12}}>Waiting for measured samples.</Copy>:null}
     {rec?<Copy style={{color:p.danger,fontWeight:'600'}}>● Recording · {duration(s.recording?.recordingElapsedMs)}{s.recording?.durationMinutes?' / '+s.recording.durationMinutes+'m':''}</Copy>:null}
     <Action primary title={busy||preflight?'Working…':running?'Stop monitoring':'Start FPS monitor'} disabled={busy||preflight||q.overlayBusy||q.gamesBusy} icon={running?'stop':'play'} onPress={()=>running?stop():void start()}/>
     {running?<Copy muted style={{fontSize:12}}>Tap the FPS overlay to record or stop recording. The secondary overlay is live only.</Copy>:null}
   </Surface>
   <Surface><Row title="Overlay customization" icon="sliders" subtitle="Two overlays · metrics and appearance" onPress={()=>nav.navigate('Overlay')}/></Surface>
   <ErrorText text={notice||s.error||s.overlayError||s.historyError||q.actionError||q.overlayError}/>
   <Section>Sessions</Section><Copy muted style={{fontSize:13}}>Recordings are saved locally on this device</Copy>
 </View>;
 return <SessionList header={header} enabled={enabled} onOpen={openSession} docked/>;
}
function Tools({nav}:{nav:Nav}){
 const {p,tap}=useUI(),{connection}=useQ();
 const {width,fontScale}=useWindowDimensions();
 const [contentWidth,setContentWidth]=useState(0);
 const toolsWidth=Math.min(contentWidth||Math.max(0,width-32),Math.max(0,width-32));
 const columns=toolColumnCount(toolsWidth,fontScale);
 const gridTitleLines=toolGridTitleLines(toolsWidth,fontScale,columns);
 const gridColumn={flexGrow:1,flexBasis:0,minWidth:0} as const;
 const cards=[
  {name:'Ultra Monster Mode',icon:'flame',tag:'EXCLUSIVE',subtitle:'Open Ultra Monster Mode',open:()=>nav.navigate('MonsterMode')},
  {name:'CoreSync',icon:'memory',tag:'iQOO Neo 10',subtitle:'CPU & memory performance profiles',open:()=>nav.navigate('CoreSync')},
  {name:'Battery Monitor',icon:'battery',subtitle:'Live drain & thermal',open:()=>nav.navigate('BatteryMonitor')},
  {name:'RAM Monitor',icon:'memory',subtitle:'Diagnostics & boost',open:()=>nav.navigate('RamMonitor')},
  {name:'Force Refresh Rate',icon:'hz',subtitle:'Vivo RMS · no Shizuku',open:()=>nav.navigate('RefreshRate')},
  {name:'Game Mode Editor',icon:'games',tag:'BETA',subtitle:'Per-game interventions & FPS caps',open:()=>nav.navigate('GameMode')},
  {name:'Frame Interpolation & Super Resolution',icon:'frameGraph',tag:'EXPERIMENTAL',subtitle:'Native graphics enhancements',open:()=>nav.navigate('FrameEngine')},
  {name:'App Manager',icon:'package',subtitle:'Packages & backups',open:()=>nav.navigate('AppManager')},
  {name:'App Compiler',icon:'layers',subtitle:'ART compile modes',open:()=>nav.navigate('AppCompiler')},
  {name:'ADB Shell',icon:'terminal',subtitle:'Streamed commands',open:()=>nav.navigate('Shell')},
  {name:'Network Lock',icon:'network',subtitle:'NR & band lock',open:()=>nav.navigate('NetworkLock')},
  {name:'File Manager',icon:'folder',subtitle:'Files & archives',open:()=>nav.navigate('FileManager')},
  {name:'APK Editor',icon:'code',tag:'BETA',subtitle:'Resources & sign',open:()=>nav.navigate('ApkEditor')},
  {name:'System Tweaks',icon:'sliders',subtitle:'Display & animation',open:()=>nav.navigate('SystemTweaks')},
  {name:'QSpoof',icon:'shield',subtitle:'Community link',open:()=>{void Linking.openURL('https://t.me/iqoo_neo10_channel/700').catch(()=>ToastAndroid.show('Could not open QSpoof.',ToastAndroid.LONG));}}
 ];
 const groups=[
  {name:'Featured',layout:'featured',names:['Ultra Monster Mode','CoreSync']},
  {name:'Monitoring',layout:'grid',names:['Battery Monitor','RAM Monitor']},
  {name:'Gaming & performance',layout:'list',names:['Force Refresh Rate','Game Mode Editor','Frame Interpolation & Super Resolution']},
  {name:'System utilities',layout:'grid',names:['App Manager','App Compiler','ADB Shell','Network Lock','File Manager','APK Editor','System Tweaks','QSpoof']}
 ];
 type ToolCard=typeof cards[number];
 const open=(card:ToolCard)=>{tap();card.open();};
 const accessibility=(card:ToolCard)=>card.name+(card.tag==='EXCLUSIVE'?', EXCLUSIVE':'');
 const icon=(card:ToolCard)=><View style={{width:44,height:44,borderRadius:14,backgroundColor:p.raised,alignItems:'center',justifyContent:'center',flexShrink:0}}>{card.name==='QSpoof'?<Image source={require('./assets/qspoof_icon.webp')} accessibilityLabel="QSpoof icon" resizeMode="contain" style={{width:34,height:34,borderRadius:7}}/>:<Glyph name={card.icon} color={p.accent} size={24}/>}</View>;
 const description=(card:ToolCard,grid=false)=><View style={{gap:4,minWidth:0}}><Copy style={{fontWeight:'600',fontSize:16,...(grid?{lineHeight:20,includeFontPadding:false,minHeight:20*fontScale*gridTitleLines}:{})}}>{card.name}</Copy><Copy muted style={{fontSize:13,...(grid?{lineHeight:18,includeFontPadding:false,minHeight:18*fontScale*(columns===2?2:1)}:{})}}>{card.subtitle}</Copy></View>;
 const listBody=(card:ToolCard)=><><View style={{flexShrink:0}}>{icon(card)}</View><View style={{flex:1,minWidth:0}}>{description(card)}</View></>;
 const featured=(card:ToolCard)=>{
  if(card.name==='Ultra Monster Mode')return <Pressable key={card.name} accessibilityRole="button" accessibilityLabel={accessibility(card)} onPress={()=>open(card)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,padding:20,backgroundColor:p.accent,borderRadius:22,opacity:pressed ? .78 : 1})}>
   <View style={{width:32,alignItems:'center',flexShrink:0}}><Glyph name={card.icon} size={30} color={p.onAccent}/></View>
   <View style={{flex:1,minWidth:0,gap:4}}><Copy style={{fontSize:11,fontWeight:'600',letterSpacing:1.2,color:p.onAccent}}>{card.tag}</Copy><Copy style={{fontSize:19,fontWeight:'600',color:p.onAccent}}>{card.name}</Copy><Copy style={{fontSize:13,color:p.onAccent}}>{card.subtitle}</Copy></View>
   <Glyph name="next" size={20} color={p.onAccent}/>
  </Pressable>;
  return <Pressable key={card.name} accessibilityRole="button" accessibilityLabel={accessibility(card)} onPress={()=>open(card)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,padding:16,backgroundColor:p.surface,borderRadius:24,borderWidth:StyleSheet.hairlineWidth,borderColor:p.line,opacity:pressed ? .72 : 1})}>
   {icon(card)}
   <View style={{flex:1,minWidth:0,gap:4}}>
    <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:7}}>
     <Copy style={{fontSize:16,fontWeight:'600'}}>{card.name}</Copy>
     {card.tag?<View style={{paddingHorizontal:8,paddingVertical:4,borderRadius:999,backgroundColor:p.raised}}><Copy style={{fontSize:10,fontWeight:'700',letterSpacing:.3,color:p.accent}}>{card.tag}</Copy></View>:null}
    </View>
    <Copy muted style={{fontSize:13}}>{card.subtitle}</Copy>
   </View>
   <Glyph name="next" size={18} color={p.accent}/>
  </Pressable>;
 };
 return <PageScroll padding={16} docked>
  <Copy muted style={{fontSize:12,paddingHorizontal:4}}>{cards.length+' utilities · Rootless'} · {connection?.authorized&&connection.connected?'Domain connected':'Domain selected'}</Copy>
  <View onLayout={e=>setContentWidth(e.nativeEvent.layout.width)} style={{gap:24}}>
   {groups.map(group=>{
    const items=group.names.flatMap(name=>cards.filter(c=>c.name===name));
    if(!items.length)return null;
    if(group.layout==='featured')return <View key={group.name} style={{gap:12}}>{items.map(featured)}</View>;
    return <View key={group.name} style={{gap:12}}>
     <Copy muted style={{fontSize:12,fontWeight:'600',letterSpacing:1.1}}>{group.name.toUpperCase()}</Copy>
     {group.layout==='list'?<View style={{backgroundColor:p.surface,borderRadius:22,overflow:'hidden'}}>
      {items.map((card,i)=><React.Fragment key={card.name}>{i>0?<Divider/>:null}<Pressable accessibilityRole="button" accessibilityLabel={accessibility(card)} onPress={()=>open(card)} style={({pressed})=>({padding:16,gap:8,opacity:pressed ? .7 : 1})}>
       <View style={{flexDirection:'row',alignItems:'center',gap:14}}>
        {listBody(card)}
        <Glyph name="next" size={18}/>
       </View>
      </Pressable></React.Fragment>)}
     </View>:<View style={{gap:12}}>
      {toolRows(items,columns).map(row=><View key={row[0].name} style={{flexDirection:'row',alignItems:'stretch',gap:12}}>
       {row.map(card=><View key={card.name} style={gridColumn}><Pressable accessibilityRole="button" accessibilityLabel={accessibility(card)} onPress={()=>open(card)} style={({pressed})=>({flexGrow:1,minWidth:0,backgroundColor:p.surface,borderRadius:22,padding:16,gap:14,opacity:pressed ? .7 : 1})}>
        <View style={{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',gap:4}}>{icon(card)}</View>
        {description(card,true)}
       </Pressable></View>)}
       {columns===2&&row.length===1?<View pointerEvents="none" style={gridColumn}/>:null}
      </View>)}
     </View>}
    </View>;
   })}
  </View>
 </PageScroll>;
}
export function GamesPage(){
 useVisible('Games');const inset=useSafeAreaInsets();const q=useQ(),{p}=useUI(),[adding,setAdding]=useState(false),[error,setError]=useState('');
 const list=adding?q.unclassified.filter(x=>!q.extraGames.includes(x.packageName)):q.included;
 async function launch(pkg:string){try{setError('');await bridge.launchApp(pkg);}catch(e){setError(String(e));}}
 return <FlatList data={list} keyExtractor={x=>x.packageName} contentContainerStyle={{padding:20,paddingTop:ROOT_HEADER_FADE_HEIGHT,gap:8,paddingBottom:28+inset.bottom}} keyboardShouldPersistTaps="handled"
  ListHeaderComponent={<View style={{gap:12}}><ScreenContext icon="games">{adding?'Find an installed app to include.':q.included.length+' games · independent of FPS monitoring'}</ScreenContext>
  <Action title={adding?'Back to library':'Add games'} icon={adding?'back':'plus'} disabled={q.running&&!adding} onPress={()=>{setAdding(v=>!v);q.setSearch('');}}/>
  {adding?<TextInput value={q.search} onChangeText={q.setSearch} placeholder="Search installed apps" placeholderTextColor={p.muted} accessibilityLabel="Search installed apps" style={{color:p.ink,backgroundColor:p.surface,borderColor:p.line,borderWidth:StyleSheet.hairlineWidth,borderRadius:10,padding:12,minHeight:48}}/>:null}
  {q.running?<Copy muted>Stop monitoring to edit the library.</Copy>:null}<ErrorText text={error||q.appsError}/></View>}
  renderItem={({item})=><View style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:68,paddingVertical:8}}>
   <GameIcon pkg={item.packageName} label={item.label}/><View style={{flex:1}}><Copy style={{fontWeight:'600'}}>{item.label}</Copy><Copy muted style={{fontSize:12}}>{item.game?'Recognized game':adding?item.packageName:'Manually added'}</Copy></View>
   <Action title={adding?'Add':'Play'} disabled={adding&&(q.running||q.gamesBusy)} onPress={()=>adding?void q.toggleExtra(item.packageName):void launch(item.packageName)}/>
   {!adding&&!item.game&&!q.running?<Pressable accessibilityRole="button" accessibilityLabel={'Remove '+item.label} onPress={()=>void q.toggleExtra(item.packageName)} disabled={q.gamesBusy} style={{minWidth:48,minHeight:48,justifyContent:'center',alignItems:'center'}}><Copy style={{color:p.danger}}>×</Copy></Pressable>:null}
  </View>} ItemSeparatorComponent={Divider} refreshing={q.appsLoading} onRefresh={()=>void q.loadApps()}
  ListEmptyComponent={q.appsLoading?<Loading/>:<Copy muted>{adding?'No matching apps.':'No games yet. Add a game to begin.'}</Copy>}/>;
}
export function OverlayPage(){
 useVisible('Overlay');const [dragging,setDragging]=useState(false);return <PageScroll scrollEnabled={!dragging}><OverlayControls onDrag={setDragging}/></PageScroll>;
}
const hudGroups: Record<string, [string,string,string][]> = {
 Performance:[['fps','FPS','120'],['average','Average FPS','118'],['low','1% low','96'],['low5','5% low','110'],['frameTime','Frame time','8.3ms'],['fpsGraph','FPS graph',''],['frameGraph','Frame time graph',''],['refresh','Refresh rate','120Hz']],
 CPU:[['cpuUsage','CPU usage','48%'],['cpuFrequency','CPU frequency','2200MHz'],['little','Little cluster','1400MHz'],['middle','Middle cluster','1800MHz'],['big','Big cluster','2200MHz'],['prime','Prime cluster','3200MHz'],['coreUsage','Per-core usage','40/50/60/70/34/27/40/58']],
 GPU:[['gpuUsage','GPU usage','76%'],['gpuFrequency','GPU frequency','800MHz']],
 Memory:[['ramUsed','RAM used','4.2GB'],['ramAvailable','RAM available','3.8GB'],['ramPercent','RAM usage','52%'],['swapUsed','Swap','1.2GB'],['zramMemory','ZRAM','0.5GB'],['memoryFrequency','DDR frequency','2133MHz']],
 Temperatures:[['batteryC','Battery temperature','38.0°C'],['cpuTemperature','CPU temperature','62.0°C'],['gpuTemperature','GPU temperature','64.0°C'],['ddrTemperature','DDR temperature','46.1°C'],['cameraTemperature','Camera temperature','45.7°C']],
 Battery:[['batteryPercent','Battery level','82%'],['batteryPowerW','Power draw','5.2W'],['batteryMa','Battery current','-1200mA'],['batteryVoltage','Battery voltage','4.1V'],['thermalStatus','Thermal status','Light']],
 Network:[['rxKBps','Download','0.4MB/s'],['txKBps','Upload','0.1MB/s'],['connection','Connection','Wi-Fi']]
};
const hudLabels:Record<string,string>={fps:'FPS',average:'AVG',low:'1%L',low5:'5%L',frameTime:'FT',refresh:'Hz',cpuUsage:'CPU',cpuTemperature:'CPU T',cpuFrequency:'CPU MHz',little:'LITTLE',middle:'MID',big:'BIG',prime:'PRIME',coreUsage:'CORES',gpuUsage:'GPU',gpuFrequency:'GPU MHz',gpuTemperature:'GPU T',ramUsed:'RAM',ramAvailable:'FREE',ramPercent:'RAM %',swapUsed:'SWAP',zramMemory:'ZRAM',memoryFrequency:'DDR',batteryPercent:'BAT',batteryC:'TEMP',batteryPowerW:'PWR',batteryMa:'mA',batteryVoltage:'V',thermalStatus:'THERM',rxKBps:'NET↓',txKBps:'NET↑',connection:'NET'};
const mainHudIds=['fps','average','low','cpuUsage','gpuUsage','ramPercent','batteryC','batteryPowerW','fpsGraph'];
const mainHudOptions: [string,string,string][]=mainHudIds.map(id=>{
 const item=Object.values(hudGroups).flat().find(m=>m[0]===id)!;
 return id==='cpuUsage'?[id,'CPU + temperature','48% 62°C']:id==='gpuUsage'?[id,'GPU + temperature','76% 64°C']:id==='batteryC'?[id,'Temperature (battery)','38°C']:item;
});
function hudLabel(id:string,secondary:boolean){
 if(!secondary)return id==='ramPercent'?'RAM':hudLabels[id]??id;
 return ({cpuUsage:'CPU%',gpuUsage:'GPU%',cpuTemperature:'CPU',gpuTemperature:'GPU',batteryC:'BAT',ddrTemperature:'DDR',cameraTemperature:'CAM',batteryPercent:'BAT%',memoryFrequency:'DDR MHz'} as Record<string,string>)[id]??(id.startsWith('sensor:')?id.slice(7,25):hudLabels[id]??id);
}
function hudCells(id:string,secondary:boolean){return ['fps','average','low','low5'].includes(id)?3:['cpuUsage','gpuUsage'].includes(id)?(secondary?4:10):['ramPercent','batteryPercent'].includes(id)?4:['cpuTemperature','gpuTemperature','batteryC','ddrTemperature','cameraTemperature','batteryPowerW'].includes(id)||id.startsWith('sensor:')?7:id==='coreUsage'?31:id==='connection'?16:['rxKBps','txKBps'].includes(id)?12:9;}
function mainHudLabel(id:string){return id==='batteryC'||id===MAIN_BATTERY_GROUP?'Battery':id==='ramPercent'?'RAM':hudLabels[id]??id;}
function OverlayControls({onDrag}:{onDrag:(active:boolean)=>void}){
 const q=useQ(),{p,prefs}=useUI(),o=q.overlay;
 const [secondary,setSecondary]=useState(false),[draft,setDraft]=useState<Partial<HudStyle>>({}),[pickerOpen,setPickerOpen]=useState(false),[recordingPreview,setRecordingPreview]=useState(false);
 const [previewWidth,setPreviewWidth]=useState(0);
 const [expanded,setExpanded]=useState<string>('Temperatures');
 const [sensors,setSensors]=useState<string[]>([]);
 const [sensorLoading,setSensorLoading]=useState(false);
 useEffect(()=>{if(!secondary||expanded!=='Temperatures')return;let active=true;setSensorLoading(true);void bridge.hardwareDetails('processor').then((raw:string)=>{if(!active)return;const sample=JSON.parse(raw);const names=(sample.values?.thermalSensors??[]).map((v:{name?:string})=>v.name).filter((v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,80}$/.test(v));setSensors([...new Set<string>(names)]);}).catch(()=>{}).finally(()=>{if(active)setSensorLoading(false);});return()=>{active=false;};},[secondary,expanded]);
 const sensorOptions: [string,string,string][]=[...new Set([...sensors.map(n=>'sensor:'+n),...o.secondary.metrics.filter(id=>id.startsWith('sensor:'))])].map(id=>[id,id.slice(7),'—']);
 const groups:Record<string,[string,string,string][]>=secondary?{...hudGroups,Temperatures:[...hudGroups.Temperatures,...sensorOptions]}:{'Essential metrics':mainHudOptions};

 const style=secondary?o.secondary:o;
 const preview={...style,...draft};
 const disabled=q.busy||q.overlayBusy;
 useEffect(()=>{void q.refreshOverlay();return()=>onDrag(false);},[]);
 async function commit(patch:Partial<HudStyle>){const ok=await q.changeOverlay(secondary?{secondary:{...style,...patch}}:patch);setDraft({});return ok;}
 const selected=(secondary?preview.metrics:mainHudIds.filter(id=>preview.metrics.includes(id))).map(id=>Object.values(groups).flat().find(m=>m[0]===id)).filter((v):v is [string,string,string]=>!!v);
 const rawMetrics=selected.filter(m=>!m[0].endsWith('Graph'));
 const combineBattery=!secondary&&rawMetrics.some(m=>m[0]==='batteryC')&&rawMetrics.some(m=>m[0]==='batteryPowerW');
 const metrics=combineBattery?rawMetrics.filter(m=>m[0]!=='batteryPowerW').map(m=>m[0]==='batteryC'?[MAIN_BATTERY_GROUP,'Battery','38°C 5.2W'] as [string,string,string]:m):rawMetrics;
 const labels=preview.showMetricLabels||secondary;
 const label=(id:string)=>labels?hudLabel(id,secondary):'';
 const slot=(id:string)=>secondary?7.2*(hudCells(id,secondary)+label(id).length)+(label(id)?3:0)+4:mainHudSlot(id,labels);
 const requestedScale=.75+.75*preview.size/100;
 const padding=secondary?12:MAIN_PADDING_X*2-MAIN_SEPARATOR;
 const maxWidth=previewWidth?previewWidth/requestedScale-padding:999;
 const rows=secondary?metrics.map(m=>[m]):mainRows(metrics.map(m=>m[0]),preview.layout,maxWidth,slot).map(ids=>ids.map(id=>metrics.find(m=>m[0]===id)!));
 const color=preview.color==='theme'?accentColor(prefs.accent,false):overlayColorHex(preview.color);
 const labelWidth=Math.max(0,...metrics.map(m=>label(m[0]).length))*7.2;
 const valueWidth=Math.max(0,...metrics.map(m=>hudCells(m[0],secondary)))*7.2;
 const contentWidth=secondary?labelWidth+4+valueWidth:Math.max(0,...rows.map(r=>mainRowWidth(r.map(m=>m[0]),slot)));
 const graphCount=selected.filter(m=>m[0].endsWith('Graph')).length;
 const baseWidth=Math.max(36,contentWidth+(secondary?padding:MAIN_PADDING_X*2),graphCount?100:0);
 const baseHeight=secondary?Math.max(24,rows.length*15+10+graphCount*32):mainHudHeight(rows.length,graphCount);
 const radius=secondary?6:mainRadius(baseWidth,baseHeight,preview.layout,rows.length,graphCount);
 const scale=Math.min(requestedScale,previewWidth?previewWidth/baseWidth:requestedScale);
 const tab=(value:boolean,label:string)=><Pressable disabled={disabled} accessibilityRole="tab" accessibilityState={{selected:secondary===value}} onPress={()=>{setSecondary(value);setDraft({});setPickerOpen(false);onDrag(false);}} style={{flex:1,padding:12,borderRadius:12,backgroundColor:secondary===value?p.accent:p.raised,alignItems:'center'}}><Copy style={{color:secondary===value?p.onAccent:p.ink,fontWeight:'600'}}>{label}</Copy></Pressable>;
 return <>
 <View style={{flexDirection:'row',gap:8}}>{tab(false,'FPS overlay')}{tab(true,'Secondary overlay')}</View>
 <Surface><Row title={secondary?'Live metrics overlay':'FPS overlay'} subtitle={secondary?'Live only · independent position':'Tap to record or stop · drag to move'} tail={<ThemedSwitch accessibilityLabel="Show overlay" disabled={disabled} value={style.enabled} onValueChange={enabled=>void commit({enabled})}/>}/><Copy muted style={{fontSize:12}}>Monitoring must be active. Both overlays can run together.</Copy></Surface>
 <Surface style={{paddingVertical:20,backgroundColor:p.raised}}><Copy muted>Live preview · example values</Copy>
 <View style={{width:'100%',minHeight:100,alignItems:'center',justifyContent:'center'}} onLayout={e=>setPreviewWidth(e.nativeEvent.layout.width)}>
 <View style={{width:baseWidth*scale,backgroundColor:!secondary&&recordingPreview?'rgba(164,40,53,'+Math.max(.8,preview.opacity/100)+')':'rgba(20,20,21,'+(preview.opacity/100)+')',borderRadius:radius*scale,paddingHorizontal:(secondary?6:MAIN_PADDING_X)*scale,paddingVertical:(secondary?5:MAIN_PADDING_Y)*scale,minHeight:(secondary?24:baseHeight)*scale}}>
 {rows.map((row,i)=><View key={i} style={{flexDirection:'row',height:(secondary?15:MAIN_ROW_HEIGHT)*scale,alignItems:'center',justifyContent:secondary?'flex-start':'center'}}>{row.map((m,index)=>secondary?<View key={m[0]} style={{width:(labelWidth+4+valueWidth)*scale,flexDirection:'row',alignItems:'center'}}><NativeText numberOfLines={1} allowFontScaling={false} style={{width:(labelWidth+4)*scale,fontFamily:'monospace',fontSize:12*scale,color,includeFontPadding:false}}>{label(m[0])}</NativeText><NativeText numberOfLines={1} allowFontScaling={false} style={{fontFamily:'monospace',fontSize:12*scale,color,fontWeight:'700',includeFontPadding:false}}>{m[2]}</NativeText></View>:<View key={m[0]} style={{width:(slot(m[0])-(index===row.length-1?MAIN_SEPARATOR:0))*scale,flexDirection:'row',alignItems:'center'}}>
 <View style={{width:(slot(m[0])-MAIN_SEPARATOR)*scale,flexDirection:'row',alignItems:'center',justifyContent:'center'}}>
 {m[0]!=='fps'&&labels?<NativeText allowFontScaling={false} numberOfLines={1} style={{fontFamily:'sans-serif',fontSize:MAIN_LABEL_SIZE*scale,color:'#ccc',marginRight:MAIN_LABEL_GAP*scale,includeFontPadding:false}}>{mainHudLabel(m[0])}</NativeText>:null}
 <NativeText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{fontFamily:'sans-serif',fontSize:(m[0]==='fps'?MAIN_FPS_SIZE:MAIN_TEXT_SIZE)*scale,color,fontWeight:m[0]==='fps'?'700':'400',fontVariant:['tabular-nums'],includeFontPadding:false,flexShrink:1}}>{m[2]}</NativeText>{m[0]==='fps'&&labels?<NativeText allowFontScaling={false} numberOfLines={1} style={{fontFamily:'sans-serif',fontSize:MAIN_LABEL_SIZE*scale,color:'#ccc',marginLeft:MAIN_LABEL_GAP*scale,includeFontPadding:false}}>FPS</NativeText>:null}
 </View>
 {index<row.length-1?<View style={{width:MAIN_SEPARATOR*scale,alignItems:'center',justifyContent:'center'}}><View style={{width:.8*scale,height:MAIN_DIVIDER_HEIGHT*scale,backgroundColor:'#666'}}/></View>:null}</View>)}</View>)}
 {selected.filter(m=>m[0].endsWith('Graph')).map(m=><View key={m[0]} style={{height:32*scale}}><NativeText style={{fontSize:9*scale,color}}>{m[0]==='fpsGraph'?'FPS':'ms'}</NativeText><Svg width="100%" height={19*scale} viewBox="0 0 100 20" preserveAspectRatio="none"><Path d="M0 10 L8 8 L16 9 L24 6 L32 12 L40 7 L48 9 L56 10 L64 6 L72 9 L80 7 L88 12 L100 8" fill="none" stroke={color} strokeWidth={1.3}/></Svg></View>)}
 {!selected.length?<Copy muted>Select metrics</Copy>:null}</View></View>
 {!secondary?<Row title="Recording preview" tail={<ThemedSwitch accessibilityLabel="Recording preview" value={recordingPreview} onValueChange={setRecordingPreview}/>}/>:null}</Surface>
 <Section>{secondary?`Metrics · ${style.metrics.length}/10 selected`:'Metrics'}</Section>
 {secondary?<Copy muted style={{fontSize:12}}>Choose up to 10 metrics. Tap a selected metric to remove it.</Copy>:null}
 {Object.entries(groups).map(([name,items])=><Surface key={name}>{secondary?<Row title={name} subtitle={`${items.filter(m=>style.metrics.includes(m[0])).length} selected`} onPress={()=>setExpanded(v=>v===name?'':name)} tail={<Glyph name="chevron-down"/>}/>:null}{!secondary||expanded===name?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{items.map(([id,label])=>{const active=style.metrics.includes(id),blocked=disabled||(active&&style.metrics.length===1)||(!active&&secondary&&style.metrics.length>=10);return <Pressable key={id} disabled={blocked} accessibilityRole="checkbox" accessibilityState={{checked:active,disabled:blocked}} onPress={()=>void commit({metrics:active?style.metrics.filter(m=>m!==id):[...style.metrics,id]})} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:active?p.accent:p.line,backgroundColor:p.bg,opacity:blocked&&!active?.45:1}}><Copy style={{fontSize:12,color:active?p.accent:p.muted}}>{active?'✓ ':''}{label}</Copy></Pressable>;})}{secondary&&name==='Temperatures'&&sensorLoading?<Copy muted>Checking available sensors…</Copy>:null}</View>:null}</Surface>)}
 <Copy muted style={{fontSize:12}}>Unavailable or stale readings show —. Battery power is positive while discharging.</Copy>
 <Section>Appearance</Section>
 <Surface>{!secondary?<><Row title="Layout" tail={<View style={{flexDirection:'row',gap:8}}>{(['pill','stacked'] as const).map(layout=><Pressable key={layout} disabled={disabled} onPress={()=>void commit({layout})} style={{padding:8,borderRadius:8,backgroundColor:style.layout===layout?p.accent:p.raised}}><Copy style={{color:style.layout===layout?p.onAccent:p.ink}}>{layout==='pill'?'Pill':'Stacked'}</Copy></Pressable>)}</View>}/><Divider/></>:null}
 <RangeSlider label="Overlay size" value={style.size} disabled={disabled} onDrag={onDrag} onPreview={size=>setDraft({size})} onCommit={async size=>{await commit({size});}}/><Divider/>
 <RangeSlider label="Background opacity" value={style.opacity} disabled={disabled} onDrag={onDrag} onPreview={opacity=>setDraft({opacity})} onCommit={async opacity=>{await commit({opacity});}}/>
 {!secondary?<Row title="Show metric labels" tail={<ThemedSwitch accessibilityLabel="Show metric labels" disabled={disabled} value={style.showMetricLabels} onValueChange={showMetricLabels=>void commit({showMetricLabels})}/>}/>:null}</Surface>
 <Surface><Copy>Accent color</Copy><View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{['theme',...Object.keys(overlayPresets)].map(c=><Pressable key={c} disabled={disabled} accessibilityLabel={c} onPress={()=>void commit({color:c})} style={{width:38,height:38,borderRadius:19,borderColor:style.color===c?p.accent:p.line,borderWidth:style.color===c?3:1,backgroundColor:c==='theme'?accentColor(prefs.accent,false):overlayColorHex(c)}}/>)}</View>
 <Row title="Custom colour" subtitle={customOverlayHex(style.color)??undefined} disabled={disabled} onPress={()=>setPickerOpen(v=>!v)} tail={<Glyph name="palette" color={p.accent}/>}/>
 {pickerOpen?<OverlayColorPicker color={color} disabled={disabled} onDrag={onDrag} onCancel={()=>{onDrag(false);setPickerOpen(false);}} onApply={async hex=>{const ok=await commit({color:hex});if(ok){onDrag(false);setPickerOpen(false);}return ok;}}/>:null}</Surface>
 <ErrorText text={q.overlayError}/></>;
}

function StorageSettings({enabled}:{enabled:boolean}){
 const {p,showDialog}=useUI();
 const [folder,setFolder]=useState<{granted:boolean;selected:boolean;location:string|null}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const locked=useRef(false);
 const read=useCallback(async()=>{try{setFolder(JSON.parse(await bridge.reportFolderStatus()));setError('');}catch(e){setFolder(null);setError(String(e));}},[]);
 useEffect(()=>{if(!enabled)return;void read();const sub=AppState.addEventListener('change',s=>{if(s==='active'&&!locked.current)void read();});return()=>sub.remove();},[enabled,read]);
 const change=async(reset=false)=>{if(locked.current)return;locked.current=true;setBusy(true);setError('');try{if(reset)await bridge.resetReportFolder();else await bridge.chooseReportFolder();await read();}catch(e){setError(String(e));}finally{locked.current=false;setBusy(false);}};
 return <><Section>Storage</Section><Surface><Row title="Save location" icon="folder" subtitle={folder?.location??"Choose a writable folder"} disabled={busy} onPress={()=>void change()}/><Divider/>
 <Row title="Folder access" tail={<Copy style={{color:folder?.granted?p.good:p.muted}}>{folder==null?'Checking…':folder.granted?'Granted':folder.selected?'Access lost':'Not granted'}</Copy>}/><Divider/>
 <Row title="Change save location" icon="folder" disabled={busy} onPress={()=>void change()}/><Divider/>
 <Row title="Reset folder access" icon="refresh" disabled={busy||!folder?.selected} onPress={()=>showDialog('Reset folder access?','Saved files will not be deleted. Choose a folder again before exporting.',[{text:'Cancel',style:'cancel'},{text:'Reset',style:'destructive',onPress:()=>void change(true)}])}/><ErrorText text={error}/></Surface></>;
}
function Settings({nav,enabled}:{nav:Nav;enabled:boolean}){
 const {p,prefs,save,quality,saveQuality,error}=useUI(),q=useQ(),{selected:font}=useAppFont();
 const [version,setVersion]=useState('');useEffect(()=>{let alive=true;void bridge.appVersion().then((v:string)=>{if(alive)setVersion(v);}).catch(()=>{});return()=>{alive=false;};},[]);
 return <PageScroll docked><Section>Appearance</Section><Surface><Copy style={{fontWeight:'600'}}>Theme</Copy><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{modes.map(mode=>{const preview=palette({...prefs,mode},p.light),selected=prefs.mode===mode;return <Pressable key={mode} accessibilityRole="radio" accessibilityState={{checked:selected}} onPress={()=>save({mode})} style={{width:'48%',gap:6,alignItems:'center',minHeight:76}}><View style={{width:'100%',backgroundColor:preview.bg,borderRadius:10,padding:8,gap:6}}><View style={{width:'50%',height:5,backgroundColor:preview.muted,borderRadius:3}}/><View style={{flexDirection:'row',gap:5}}><View style={{flex:1,height:20,backgroundColor:preview.surface,borderRadius:4}}/><View style={{flex:1,height:20,backgroundColor:preview.surface,borderRadius:4}}/></View><View style={{height:4,width:'60%',backgroundColor:preview.accent,borderRadius:2}}/></View><Copy style={{fontSize:12,color:selected?p.accent:p.ink}}>{mode}{selected?' ✓':''}</Copy></Pressable>;})}</View><Divider/><View style={{flexDirection:'row',justifyContent:'space-between'}}><Copy>Accent colour</Copy><Copy muted>{accentLabel(prefs.accent)}</Copy></View><View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'}}>{accents.map(accent=><Pressable key={accent} accessibilityRole="radio" accessibilityLabel={accentLabel(accent)} accessibilityState={{checked:prefs.accent===accent}} onPress={()=>save({accent})} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><View style={{width:32,height:32,borderRadius:16,backgroundColor:palette({...prefs,accent},p.light).accent,borderColor:p.line,borderWidth:1,alignItems:'center',justifyContent:'center'}}>{prefs.accent===accent?<Glyph name="check" color={p.onAccent}/>:null}</View></Pressable>)}</View><Divider/><Row title="Haptic feedback" subtitle="Subtle feedback for app controls" tail={<TabSwipeGuard><ThemedSwitch accessibilityLabel="Haptic feedback" value={prefs.haptics} onValueChange={haptics=>save({haptics})}/></TabSwipeGuard>}/></Surface>
 <Surface><Row title="Font" subtitle={font.label} icon="sliders" onPress={()=>nav.navigate('Fonts')}/></Surface>
 <Section>Efficiency</Section><Surface><View style={{flexDirection:'row',backgroundColor:p.bg,borderRadius:12,padding:4,gap:4}}>{efficiencyModes.map(mode=>{const active=quality.efficiencyMode===mode,modeColor=accentColor(mode==='eco'?'Mint':mode==='balanced'?'Ice':'Rose',p.light);return <Pressable key={mode} accessibilityRole="radio" accessibilityState={{checked:active}} onPress={()=>saveQuality({efficiencyMode:mode})} style={{flex:1,minWidth:0,minHeight:56,backgroundColor:active?modeColor:'transparent',borderRadius:9,alignItems:'center',justifyContent:'center',gap:4,padding:4}}><Glyph name={mode==='eco'?'leaf':mode==='balanced'?'balance':'zap'} color={active?p.onAccent:modeColor}/><Copy style={{color:active?p.onAccent:modeColor,fontSize:12,textAlign:'center'}}>{mode==='eco'?'Eco':mode==='balanced'?'Balanced':'Precision'}</Copy></Pressable>;})}</View><Copy muted>{quality.efficiencyMode==='eco'?'Less frequent live hardware refreshes':quality.efficiencyMode==='balanced'?'Balanced (default) · Responsive live readings with moderate overhead':'High Precision · Faster visible hardware refreshes'}</Copy></Surface>
 <Section>Monitoring</Section><Surface><Row title="Keep screen awake" subtitle="Only while live FPS monitoring is visible" tail={<TabSwipeGuard><ThemedSwitch accessibilityLabel="Keep screen awake" value={quality.keepAwake} onValueChange={keepAwake=>saveQuality({keepAwake})}/></TabSwipeGuard>}/><Divider/><Row title="Recording notifications" subtitle={q.notificationAllowed===false?'Android notification permission required':'Notify when a completed session is saved'} tail={<TabSwipeGuard><ThemedSwitch accessibilityLabel="Recording notifications" value={quality.recordingNotifications} onValueChange={recordingNotifications=>{saveQuality({recordingNotifications});if(recordingNotifications&&q.notificationAllowed===false)void q.requestConnection('notifications');}}/></TabSwipeGuard>}/></Surface><ErrorText text={error}/>

 <StorageSettings enabled={enabled}/>
 <Section>Privacy</Section><DiagnosticsConsent/>
 <Section>System</Section><Surface><Row title="Hardware" icon="phosphor:cpu" onPress={()=>nav.navigate('Hardware',{group:'processor'})}/><Divider/><Row title="Display" icon="phosphor:monitor" onPress={()=>nav.navigate('Hardware',{group:'display'})}/><Divider/><Row title="Network" icon="phosphor:wifi-high" onPress={()=>nav.navigate('Hardware',{group:'network'})}/><Divider/><Row title="Permissions" icon="phosphor:shield-check" onPress={()=>nav.navigate('Permissions')}/><Divider/><Row title="About QTools" icon="phosphor:info" tail={version?<Copy muted style={{fontSize:12}}>{version}</Copy>:null} onPress={()=>nav.navigate('About')}/><Divider/><UpdateRow enabled={enabled}/></Surface>
 </PageScroll>;
}
export function AppearancePage({navigation}:NativeStackScreenProps<Routes,'Appearance'>){
 useVisible('Appearance');const {p,prefs,save,error}=useUI(),{selected:font}=useAppFont();
 return <PageScroll><ScreenContext icon="palette">Choose the appearance and feedback that feel comfortable on your device.</ScreenContext><Section>Theme</Section><Surface>{modes.map((mode,i)=><React.Fragment key={mode}>{i>0?<Divider/>:null}<Row title={mode} onPress={()=>save({mode})} tail={prefs.mode===mode?<Glyph name="check"/>:null}/></React.Fragment>)}</Surface>
 <Section>Accent colour</Section><Surface>{accents.map((accent,i)=><React.Fragment key={accent}>{i>0?<Divider/>:null}<Row title={accent} onPress={()=>save({accent})} tail={<View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:24,height:24,borderRadius:12,backgroundColor:palette({...prefs,accent},p.light).accent,borderWidth:1,borderColor:p.line}}/>{prefs.accent===accent?<Glyph name="check"/>:null}</View>}/></React.Fragment>)}</Surface>
 <Surface><Row title="Font" subtitle={font.label} icon="sliders" onPress={()=>navigation.navigate('Fonts')}/><Divider/><Row title="Haptic feedback" subtitle="Subtle feedback for app controls" tail={<ThemedSwitch accessibilityLabel="Haptic feedback" value={prefs.haptics} onValueChange={haptics=>save({haptics})}/>}/></Surface><ErrorText text={error}/></PageScroll>;
}
export function PermissionsPage({navigation:nav}:NativeStackScreenProps<Routes,'Permissions'>){
 useVisible('Permissions');const q=useQ(),{p,showDialog}=useUI(),[error,setError]=useState('');
 const [background,setBackground]=useState<{unrestricted:boolean;active:boolean}|null>(null);
 const refreshProvider=q.refreshProviderStatus;
 useFocusEffect(useCallback(()=>{let alive=true;let sequence=0;const update=()=>{const token=++sequence;void refreshProvider();void bridge.backgroundStatus().then((raw:string)=>{if(alive&&token===sequence){setBackground(JSON.parse(raw));setError('');}}).catch((e:unknown)=>{if(alive&&token===sequence){setBackground(null);setError(String(e));}});};update();const sub=AppState.addEventListener('change',s=>{if(s==='active')update();else {sequence++;setBackground(null);}});return()=>{alive=false;sub.remove();};},[refreshProvider]));
 const provider=q.providerStatus,selected=provider?.provider??q.connection?.provider;
 const active=!!provider?.connected&&!!provider.authorized;
 const status=(title:string,allowed:boolean|null)=><Copy style={{fontSize:12,color:allowed===true?p.good:p.muted,textAlign:'right'}}>{title}</Copy>;
 return <PageScroll>
 <Section>Access</Section><Surface>
 <Row title="QTools Domain" iconColor={p.accent} icon="shield" onPress={()=>nav.navigate('PrivilegeProvider')} tail={status(q.providerStatusError?'Unverified':provider?(active?'Active':'Inactive'):'Checking…',active)}/>
 <Divider/><Row title="Floating overlay" iconColor={p.accent} icon="display" tail={q.overlay.permitted?status('Allowed',true):<Action title="Grant" disabled={q.connectionBusy} onPress={()=>void q.requestConnection('overlay')}/>}/>
 <Divider/><Row title="Notifications" iconColor={p.accent} icon="info" tail={q.notificationAllowed===false?<Action title="Grant" disabled={q.connectionBusy} onPress={()=>void q.requestConnection('notifications')}/>:status(q.notificationAllowed===true?'Allowed':'Checking…',q.notificationAllowed)}/>
 </Surface>
 <Section>Background usage</Section><Surface>
 <Row title="Persistent FPS monitoring" iconColor={p.accent} icon="display" tail={status(background==null?'Checking…':background.active?'Running':'Not running',background?.active??null)}/>
 <Divider/><Row title="Battery optimization" iconColor={p.accent} icon="battery" tail={status(background==null?'Checking…':background.unrestricted?'Exempt':'Optimized',background?.unrestricted??null)}/>
 <Action title="Manage battery settings" onPress={()=>void bridge.openBatterySettings().catch((e:unknown)=>setError(String(e)))}/>
 <Row title="Background restrictions" iconColor={p.accent} icon="info" onPress={()=>showDialog('Background restrictions','On OriginOS, allow background activity in app battery settings. QTools cannot bypass force-stop, Android Task Manager stop, or system process termination. Recovery requires a matching live Domain session.')}/>
 </Surface>
 <Surface><Row title="Android app settings" iconColor={p.accent} icon="Settings" onPress={()=>void Linking.openSettings().catch(e=>setError(String(e)))}/></Surface>
 <ErrorText text={error||q.connectionError||q.providerStatusError}/></PageScroll>;
}
export function AboutPage(){
 useVisible('About');const {p}=useUI(),[version,setVersion]=useState('-'),[error,setError]=useState('');
 useEffect(()=>{let alive=true;bridge.appVersion().then((v:string)=>{if(alive)setVersion(v);}).catch(()=>{});return()=>{alive=false;};},[]);
 function open(url:string){setError('');void Linking.openURL(url).catch(e=>setError(String(e)));}
 return <PageScroll><View style={{alignItems:'center',gap:8,paddingVertical:20}}>
 <Image source={require('./assets/qtools_icon.webp')} accessibilityLabel="QTools logo" resizeMode="contain" style={{width:72,height:72,borderRadius:16}}/>
 <Copy style={{fontSize:24,fontWeight:'600'}}>QTools</Copy><Copy muted>Rootless tools for OriginOS</Copy><Copy style={{fontSize:13,color:p.accent}}>Version {version}</Copy></View><Section>Development</Section>
 <Surface style={{padding:14}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}>
  <View style={{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:p.raised}}><Glyph name="code" size={24} color={p.accent}/></View>
  <View style={{flex:1,minWidth:0,gap:3}}><Copy style={{fontSize:20,fontWeight:'600'}}>JoyBoy</Copy><Copy muted style={{fontSize:13}}>Developer</Copy></View>
 </View></Surface>
 <Section>Contributors</Section><Surface style={{paddingVertical:8,paddingHorizontal:14,gap:4}}>
  {['Mahesh','Aditya','##UNKNOWN','Atom','Soum'].map((name,i)=><React.Fragment key={name}>{i>0?<Divider/>:null}
   <View style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:40,paddingVertical:4}}>
    <View style={{width:32,height:32,borderRadius:16,backgroundColor:p.raised,alignItems:'center',justifyContent:'center'}}><Glyph name="user" size={18} color={p.accent}/></View>
    <Copy style={{flex:1,minWidth:0,fontSize:16,fontWeight:'500',textAlign:'left'}}>{name}</Copy>
   </View>
  </React.Fragment>)}
 </Surface>
 <Section>GitHub</Section><Surface><Row title="Source code" subtitle="Star us on GitHub to support QTools" icon="code" onPress={()=>open(repositoryPage)}/></Surface>
 <Section>Community</Section><Surface><Row title="Support group" subtitle="Join our Telegram community" icon="send" onPress={()=>open(communityLinks.support)}/><Divider/><Row title="Telegram channel" subtitle="Updates and announcements" icon="send" onPress={()=>open(communityLinks.channel)}/><Divider/><Row title="Support development" subtitle="Donate to support us" icon="heart" onPress={()=>open(communityLinks.donate)}/></Surface><ErrorText text={error}/>
 <Copy muted style={{textAlign:'center',fontSize:13,paddingVertical:12}}>Built with passion for the OriginOS community.</Copy>
 </PageScroll>;
}
export function DiagnosticsPage(){
 useVisible('Diagnostics');const q=useQ(),{p}=useUI(),s=q.snapshot;
 const [resources,setResources]=useState<Record<string,unknown>|null>(null),[resourceBusy,setResourceBusy]=useState(false),[resourceError,setResourceError]=useState('');
 async function resourceRead(){if(resourceBusy)return;setResourceBusy(true);setResourceError('');try{setResources(JSON.parse(await bridge.resourceDiagnostics()));}catch(e){setResources(null);setResourceError(String(e));}finally{setResourceBusy(false);}}
 return <PageScroll><ScreenContext icon="cpu">Inspect sampler status and resource usage when troubleshooting.</ScreenContext><Surface><Section>QTools resource snapshot</Section><Action title={resourceBusy?'Measuring…':'Measure resource usage'} disabled={resourceBusy} onPress={()=>void resourceRead()}/>{resources?<>{[['UI PSS (MB)',(typeof resources.appPssMiB==='number'?resources.appPssMiB*1.048576:null)],['UI CPU time (s)',resources.appCpuSeconds],['Engine PSS (MB)',(typeof resources.enginePssMiB==='number'?resources.enginePssMiB*1.048576:null)],['Engine CPU time (s)',resources.engineCpuSeconds],['Domain PSS (MB)',(typeof resources.daemonPssMiB==='number'?resources.daemonPssMiB*1.048576:null)],['Domain CPU time (s)',resources.daemonCpuSeconds]].map(([label,value])=><Row key={String(label)} title={String(label)} tail={<Copy>{numberText(typeof value==='number'?value:null)}</Copy>}/>)}<Copy muted>CPU time is cumulative, not utilization. PSS excludes child processes. No battery estimate.</Copy></>:null}<ErrorText text={resourceError}/></Surface><Surface><Section>Sampler</Section>{[
 ['State',s.state],['Target',s.packageName??'-'],['Primary window',s.foregroundPackage??'-'],['Focused window',s.focusedPackage??'-'],['App switches',s.gameSwitches??0],['Latency reads',s.readCount??0],['Mean read',numberText(s.meanReadMs)+' ms'],['Slowest read',numberText(s.maxReadMs)+' ms'],['Buffer span',numberText(s.bufferSpanMs)+' ms'],['Next delay',numberText(s.nextDelayMs)+' ms'],['Slow reads',s.slowReads??0],['Idle samples',s.idleSamples??0],['Frame intervals',s.frames??0],['Discontinuities',s.gaps??0],['Overlap losses',s.overlapLosses??0],['Layer/reset gaps',s.layerChanges??0],['Largest buffer',s.bufferFrames??0],['Elapsed monitor time',duration(s.elapsedMs)],['Observed current app',duration(s.observedMs)],['Engine CPU',numberText(s.appCpuMs==null?null:s.appCpuMs/1000)+' s'],['Service CPU',numberText(s.serviceCpuMs==null?null:s.serviceCpuMs/1000)+' s']
 ].map(([label,value],i)=><React.Fragment key={label}>{i>0?<Divider/>:null}<Row title={String(label)} tail={<Copy muted style={{maxWidth:'50%',textAlign:'right'}}>{value}</Copy>}/></React.Fragment>)}
 <Copy muted>CPU counters exclude dumpsys child processes. Missing frame intervals are excluded from statistics.</Copy>{s.layer||s.lastRenderingLayer?<Copy muted>{s.layer??s.lastRenderingLayer}</Copy>:null}</Surface>
 <Section>Debug tools</Section><Action title="List rendering layers" disabled={q.running||q.busy} onPress={()=>void q.run(n=>n.layers())}/>
 <TextInput value={q.gamePackage} onChangeText={q.setGamePackage} placeholder="com.example.app" accessibilityLabel="Target package" placeholderTextColor={p.muted} style={{color:p.ink,backgroundColor:p.surface,padding:14,borderRadius:10,minHeight:48}} autoCapitalize="none" autoCorrect={false}/>
 <Action title="Inspect OS TimeStats" disabled={q.running||q.busy||!(s.packageName||q.gamePackage.trim())} onPress={()=>void q.run(n=>n.timeStats(s.packageName||q.gamePackage.trim()))}/>
 <Copy muted>Stop monitoring before debug commands. TimeStats contains OS history, not an independent reference.</Copy>
 <ErrorText text={s.error||s.historyError||s.overlayError}/>{q.diagnosticOutput?<Surface><Copy style={{fontFamily:'monospace',fontSize:12}}>{q.diagnosticOutput}</Copy></Surface>:null}</PageScroll>;
}
// The stationary header stays opaque; scrolling rows disappear gradually beneath it.
export function RootHeaderFade({tab,color}:{tab:string;color:string}){
 const id='root-header-fade-'+tab;
 return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',left:0,right:0,top:0,height:ROOT_HEADER_FADE_HEIGHT,zIndex:2}}>
  <Svg width="100%" height="100%">
   <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
    <Stop offset="0%" stopColor={color} stopOpacity={1}/>
    <Stop offset="30%" stopColor={color} stopOpacity={0.8}/>
    <Stop offset="70%" stopColor={color} stopOpacity={0.25}/>
    <Stop offset="100%" stopColor={color} stopOpacity={0}/>
   </LinearGradient></Defs>
   <Rect width="100%" height="100%" fill={'url(#'+id+')'}/>
  </Svg>
 </View>;
}
export function RootPage({navigation}:NativeStackScreenProps<Routes,'Root'>){
 const {p,tap,reduce}=useUI(),{setTab,refreshProviderStatus}=useQ(),focused=useIsFocused();
 const {ready:providerReady,status:providerStatus}=useHomePrivilege();
 const providerLabel=providerReady?'Active':providerStatus==='Checking'?'Checking':providerStatus==='Unverified'?'Unverified':'Inactive';
 const providerColor=providerReady?p.good:providerStatus==='Checking'?p.muted:p.danger;
 const pager=useRootTabPager(focused,reduce,tap),{tab,choose}=pager;
 useEffect(()=>{if(focused)diagnosticRoute(tab==='FPS'?'FPS':undefined);},[focused,tab]);
 useEffect(()=>{if(focused){setTab(tab);void refreshProviderStatus();}},[focused,tab,setTab,refreshProviderStatus]);
 return <SafeAreaView edges={['top','bottom','left','right']} style={{flex:1,backgroundColor:p.bg}}>
 <TabSwipeGuardContext.Provider value={pager.block}>
 <View onLayout={e=>pager.onLayout(e)} style={{flex:1,overflow:'hidden'}} {...pager.panHandlers}>{pager.mounted.map(t=><Animated.View key={t} pointerEvents={tab===t&&pager.interactive?'auto':'none'} style={[StyleSheet.absoluteFillObject,{backgroundColor:p.bg,opacity:pager.visible.includes(t)?1:0,zIndex:pager.visible.includes(t)?1:0,transform:[{translateX:pager.transforms[tabs.indexOf(t)]}]}]} accessibilityElementsHidden={tab!==t||!pager.interactive} importantForAccessibility={tab===t&&pager.interactive?'auto':'no-hide-descendants'}>
  <View style={{backgroundColor:p.bg,paddingHorizontal:18,paddingTop:5,paddingBottom:7,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,minHeight:55}}>
   {t==='Home'?<View style={{flexDirection:'row',alignItems:'center',gap:10,flexShrink:1,minWidth:0}}>
    <Image source={require('./assets/qtools_icon.webp')} accessibilityLabel="QTools logo" resizeMode="contain" style={{width:43,height:43,borderRadius:12,flexShrink:0}}/>
    <Copy style={{fontSize:32,lineHeight:38,fontWeight:'700',flexShrink:1,minWidth:0}}>QTools</Copy>
   </View>:t==='Tools'?<View style={{flexDirection:'row',alignItems:'center',gap:10,flexShrink:1,minWidth:0}}>
    <View style={{width:40,height:40,borderRadius:20,backgroundColor:p.accent+'20',alignItems:'center',justifyContent:'center'}}><Glyph name="grid_view" color={p.accent} size={22}/></View>
    <Copy style={{fontSize:32,lineHeight:38,fontWeight:'700',flexShrink:1,minWidth:0}}>Tools</Copy>
   </View>:<Copy style={{fontSize:30,lineHeight:36,fontWeight:'700',flexShrink:1,minWidth:0}}>{t==='FPS'?'FPS Monitor':t}</Copy>}
   <View accessible accessibilityLabel={'Access '+providerLabel.toLowerCase()} style={{flexShrink:0,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:7,borderRadius:999,backgroundColor:providerReady?'#123C32':providerStatus==='Checking'?p.raised:'#B30012'}}>
    <View accessible={false} style={{width:8,height:8,borderRadius:4,backgroundColor:providerReady?'#64E6B7':providerStatus==='Checking'?'#B9B9BE':'#FF7887'}}/>
    <Copy style={{fontSize:12,fontWeight:'700',color:'#FFFFFF'}}>{providerLabel}</Copy>
   </View>
  </View>
  <View style={{flex:1,overflow:'hidden'}}>
   {t==='Home'?<Home nav={navigation} openFps={()=>choose('FPS')} openTools={()=>choose('Tools')}/>:t==='Tools'?<Tools nav={navigation}/>:t==='FPS'?<FPS nav={navigation} enabled={focused&&tab==='FPS'}/>:<Settings nav={navigation} enabled={focused&&tab==='Settings'}/>}
   <RootHeaderFade tab={t} color={p.bg}/>
  </View>
 </Animated.View>)}</View>
 </TabSwipeGuardContext.Provider>
 <FloatingNav selected={tab} onSelect={choose} position={pager.position} gesture={pager.dock}/></SafeAreaView>;
}

