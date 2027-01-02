import {accessMessage} from './UIModel';
import {modernIcon} from './ModernIcons';
import {Text} from './Fonts';
import React,{createContext,useContext,useEffect,useState,useRef,useCallback} from 'react';
import {AccessibilityInfo,NativeModules,Pressable,View,StyleSheet,useColorScheme,ActivityIndicator,StyleProp,ViewStyle,TextStyle,Modal,ScrollView,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Path} from 'react-native-svg';
import {defaults,preferences,palette,Preferences} from './UIModel';
import {qualityDefaults,qualityPreferences,QualityPreferences} from './QualityModel';
type Palette=ReturnType<typeof palette>;
const native=NativeModules.QTools;
type DialogAction={text:string;style?:'cancel'|'destructive'|'default';icon?:string;onPress?:()=>void};
type DialogRequest={title:string;message:string;actions:DialogAction[];layout:'confirm'|'menu'|'file-menu'};
type ShowDialog=(title:string,message?:string,actions?:DialogAction[],layout?:'confirm'|'menu'|'file-menu')=>void;
type ThemeState={showDialog:ShowDialog;quality:QualityPreferences;saveQuality:(patch:Partial<QualityPreferences>|((current:QualityPreferences)=>Partial<QualityPreferences>))=>void;p:Palette;prefs:Preferences;ready:boolean;reduce:boolean;error:string;save:(patch:Partial<Preferences>)=>void;tap:()=>void};
const ThemeContext=createContext<ThemeState|null>(null);
export function useUI(){const value=useContext(ThemeContext);if(!value)throw Error('Missing theme');return value;}
export function DesignProvider({children}:{children:React.ReactNode}){
 const [prefs,setPrefs]=useState(defaults),[ready,setReady]=useState(false),[reduce,setReduce]=useState(true),[error,setError]=useState('');
 const [quality,setQuality]=useState(qualityDefaults),qualityRef=useRef(qualityDefaults);
 const qualityQueue=useRef<Promise<void>>(Promise.resolve());
 const [dialog,setDialog]=useState<DialogRequest|null>(null);
 const dialogRef=useRef<DialogRequest|null>(null),afterDialog=useRef<(()=>void)|null>(null);
 const showDialog=useCallback<ShowDialog>((title,message='',actions=[{text:'OK'}],layout='confirm')=>{const next={title,message,actions,layout};dialogRef.current=next;setDialog(next);},[]);
 function closeDialog(request:DialogRequest,action?:DialogAction){if(dialogRef.current!==request)return;dialogRef.current=null;afterDialog.current=action?.onPress??null;setDialog(null);}
 // Unmount the modal before its action opens another sheet or navigates.
 useEffect(()=>{if(!dialog&&afterDialog.current){const run=afterDialog.current;afterDialog.current=null;run();}},[dialog]);
 const scheme=useColorScheme();
 const ref=useRef(defaults);
 const queue=useRef<Promise<void>>(Promise.resolve());
 useEffect(()=>{let alive=true;Promise.all([Promise.resolve().then(()=>native.getUiPreferences()).then((raw:string)=>{if(alive){ref.current=preferences(JSON.parse(raw));setPrefs(ref.current);}}).catch(()=>{if(alive)setError('Could not load appearance preferences.');}),Promise.resolve().then(()=>native.getQualityPreferences()).then((raw:string)=>{if(alive){qualityRef.current=qualityPreferences(JSON.parse(raw));setQuality(qualityRef.current);}}).catch(()=>{if(alive)setError('Could not load quality preferences.');})]).finally(()=>{if(alive)setReady(true);});
 AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setReduce(v);}).catch(()=>{});
 const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);return()=>{alive=false;sub.remove();};},[]);
 function save(patch:Partial<Preferences>){const next=preferences({...ref.current,...patch});ref.current=next;setPrefs(next);setError('');
 queue.current=queue.current.catch(()=>{}).then(async()=>{try{await native.saveUiPreferences(JSON.stringify(next));}catch{setError('Appearance changed, but could not be saved.');}});}
 const saveQuality=useCallback((patch:Partial<QualityPreferences>|((current:QualityPreferences)=>Partial<QualityPreferences>))=>{const current=qualityRef.current,next=qualityPreferences({...current,...(typeof patch==='function'?patch(current):patch)});qualityRef.current=next;setQuality(next);setError('');qualityQueue.current=qualityQueue.current.catch(()=>{}).then(async()=>{try{await native.saveQualityPreferences(JSON.stringify(next));}catch{setError('Could not save preferences.');}});},[]);
 function tap(){if(ref.current.haptics)native?.uiHaptic?.();}
 const p=React.useMemo(()=>palette(prefs,scheme==='light'),[prefs,scheme]);
 return <ThemeContext.Provider value={{p,prefs,quality,saveQuality,ready,reduce,error,save,tap,showDialog}}>{children}{dialog?<ThemedDialog request={dialog} onClose={action=>closeDialog(dialog,action)}/>:null}</ThemeContext.Provider>;
}
const paths:Record<string,string>={
 history:'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5 M12 7v5l4 2',
 doubleRight:'M5 6l6 6-6 6 M13 6l6 6-6 6',
 clock:'M12 8v4l3 2 M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18',
 reset:'M3 7 V12 H8 M3 12 A9 9 0 1 1 6 19',
 wrench:'M14 6 A5 5 0 0 0 8 12 L3 17 A2.8 2.8 0 0 0 7 21 L12 16 A5 5 0 0 0 18 10 L15 13 L11 9 L14 6 Z',
 refresh:'M20 7v5h-5 M20 12a8 8 0 1 0-2 6 M20 12l-3-3',
 more:'M12 5 H12.1 M12 12 H12.1 M12 19 H12.1',
 About:'M12 2 A10 10 0 1 0 12 22 A10 10 0 1 0 12 2 M12 11 V17 M12 7 H12.1',
 code:'M8 6 L2 12 L8 18 M16 6 L22 12 L16 18 M14 3 L10 21',
 user:'M12 3 A4 4 0 1 0 12 11 A4 4 0 1 0 12 3 M4 21 V18 Q4 14 12 14 Q20 14 20 18 V21',
 users:'M16 21 V18 Q16 14 10 14 Q4 14 4 18 V21 M10 3 A4 4 0 1 0 10 11 A4 4 0 1 0 10 3 M17 4 Q22 5 20 10 M18 14 Q22 15 22 19 V21',
 send:'M22 2 L9 15 M22 2 L15 22 L9 15 L2 9 Z',
 heart:'M12 21 L3 12 Q-1 5 5 3 Q9 1 12 6 Q15 1 19 3 Q25 5 21 12 Z',
 flame:'M12 22 C5 22 3 17 6 12 C7 15 9 15 9 11 C9 7 13 5 13 2 C19 7 21 12 20 16 C19 20 16 22 12 22 Z M12 22 C8 19 10 16 13 13 C13 17 17 18 12 22',
 leaf:'M20 4 C5 4 2 10 6 17 C12 22 20 14 20 4 Z M5 20 L16 9',balance:'M12 3 V20 M5 20 H19 M3 7 H21 M6 7 L2 15 H10 Z M18 7 L14 15 H22 Z',
 gauge:'M4 18 A9 9 0 1 1 20 18 M4 18 H20 M12 14 L17 8 M12 14 H12.1 M6 12 H7 M12 6 V7 M17 12 H18',
 zap:'M13 2 L4 14 H11 L10 22 L20 10 H13 Z',
 Home:'M3 10 L12 3 L21 10 V21 H15 V14 H9 V21 H3 Z',
 Tools:'M3 3 H10 V10 H3 Z M14 3 H21 V10 H14 Z M3 14 H10 V21 H3 Z M14 14 H21 V21 H14 Z',
 FPS:'M2 12 H6 L9 5 L14 19 L17 12 H22',
 Settings:'M10 2 H14 L14.6 5.1 L16.5 6.2 L19.5 5.2 L21.5 8.7 L19.2 10.8 V13.2 L21.5 15.3 L19.5 18.8 L16.5 17.8 L14.6 18.9 L14 22 H10 L9.4 18.9 L7.5 17.8 L4.5 18.8 L2.5 15.3 L4.8 13.2 V10.8 L2.5 8.7 L4.5 5.2 L7.5 6.2 L9.4 5.1 Z M12 9 A3 3 0 1 0 12 15 A3 3 0 1 0 12 9',
 close:'M6 6 L18 18 M18 6 L6 18',
 selectall:'M3 3 H7 M3 3 V7 M17 3 H21 V7 M3 17 V21 H7 M17 21 H21 V17 M7 7 H17 V17 H7 Z',
 cut:'M6 3 A3 3 0 1 0 6 9 A3 3 0 1 0 6 3 M6 15 A3 3 0 1 0 6 21 A3 3 0 1 0 6 15 M8 8 L21 21 M8 16 L21 3',
 paste:'M9 4 H6 A2 2 0 0 0 4 6 V20 H20 V6 A2 2 0 0 0 18 4 H15 M9 2 H15 V6 H9 Z',
 video:'M3 5 H21 V19 H3 Z M3 9 H21 M7 5 L10 9 M14 5 L17 9 M10 12 L15 15 L10 18 Z',
 audio:'M9 18 V5 L20 3 V15 M9 8 L20 6 M9 18 A3 2 0 1 1 3 18 A3 2 0 1 1 9 18 M20 15 A3 2 0 1 1 14 15 A3 2 0 1 1 20 15',
 font:'M3 5 H17 M10 5 V20 M6 20 H14 M15 12 H22 M18.5 12 V20',
 up:'M12 19 V5 M5 12 L12 5 L19 12',down:'M12 5 V19 M5 12 L12 19 L19 12',
 back:'M19 12 H5 M5 12 L12 5 M5 12 L12 19',next:'M9 5 L16 12 L9 19',
 battery:'M3 6 H19 V18 H3 Z M21 10 V14 M6 9 H15 V15 H6',
 memory:'M4 5 H20 V19 H4 Z M8 9 H16 V15 H8 M2 8 H4 M2 12 H4 M2 16 H4 M20 8 H22 M20 12 H22 M20 16 H22',
 storage:'M3 4 H21 V20 H3 Z M3 15 H21 M7 17 H9',
 thermal:'M10 4 A2 2 0 0 1 14 4 V14 A5 5 0 1 1 10 14 Z M12 9 V17',
 cpu:'M5 5 H19 V19 H5 Z M9 9 H15 V15 H9 Z M8 2 V5 M16 2 V5 M8 19 V22 M16 19 V22 M2 8 H5 M2 16 H5 M19 8 H22 M19 16 H22',
 display:'M3 3 H21 V17 H3 Z M12 17 V21 M7 21 H17',
 hz:'M3 5 V19 M10 5 V19 M3 12 H10 M13 10 H21 L13 19 H21',
 frameGraph:'M3 4 V20 H22 M6 15 L10 10 L14 13 L20 5 M16 5 H20 V9',
 layers:'M12 3 L22 8 L12 13 L2 8 Z M2 12 L12 17 L22 12 M2 16 L12 21 L22 16',
 wifi:'M2 8 Q12 0 22 8 M5 12 Q12 6 19 12 M8 16 Q12 13 16 16 M12 20 H12.1',
 network:'M2 8 Q12 0 22 8 M5 12 Q12 6 19 12 M9 16 Q12 13 15 16 M12 20 H12.1',
 package:'M3 7 L12 2 L21 7 V17 L12 22 L3 17 Z M3 7 L12 12 L21 7 M12 12 V22 M7 4.5 L16 9.5',
 folder:'M3 5 H10 L12 8 H21 V20 H3 Z',file:'M5 3 H14 L20 9 V21 H5 Z M14 3 V9 H20',image:'M3 4 H21 V20 H3 Z M3 17 L9 11 L14 16 L17 13 L21 17 M15 8 H16',archive:'M3 4 H21 V8 H3 Z M5 8 V21 H19 V8 M10 12 H14',transfer:'M3 7 H21 L17 3 M21 7 L17 11 M21 17 H3 L7 13 M3 17 L7 21',search:'M15 15 L21 21 M17 10 A7 7 0 1 1 3 10 A7 7 0 1 1 17 10',
 terminal:'M3 4 H21 V20 H3 Z M6 8 L10 12 L6 16 M12 16 H18',
 bookmark:'M6 3 H18 V21 L12 17 L6 21 Z',
 games:'M7 7 H17 Q21 7 22 16 Q22 20 18 17 L15 14 H9 L6 17 Q2 20 2 16 Q3 7 7 7 Z M6 11 H10 M8 9 V13 M16 10 H16.1 M19 12 H19.1',
 sliders:'M4 6 H20 M4 12 H20 M4 18 H20 M9 3 V9 M15 9 V15 M7 15 V21',
 shield:'M12 2 L21 6 V12 Q21 18 12 22 Q3 18 3 12 V6 Z M8 12 L11 15 L16 9',
 palette:'M12 3 A9 9 0 1 0 12 21 H14 Q17 21 15 17 Q14 14 18 14 H20 Q22 12 20 8 Q18 3 12 3 Z M7 9 H7.1 M12 7 H12.1 M17 9 H17.1',
 info:'M12 2 A10 10 0 1 0 12 22 A10 10 0 1 0 12 2 M12 11 V17 M12 7 H12.1',
 expand:'M8 3 H3 V8 M16 3 H21 V8 M3 16 V21 H8 M21 16 V21 H16',
 compare:'M4 5 H10 V19 H4 Z M14 5 H20 V19 H14 Z',
 share:'M6 12 L18 5 M6 12 L18 19 M4 12 A2 2 0 1 0 8 12 A2 2 0 1 0 4 12 M16 5 A2 2 0 1 0 20 5 A2 2 0 1 0 16 5 M16 19 A2 2 0 1 0 20 19 A2 2 0 1 0 16 19',
 download:'M12 3 V15 M7 10 L12 15 L17 10 M4 16 V21 H20 V16',
 copy:'M8 8 H21 V21 H8 Z M16 8 V3 H3 V16 H8',
 trash:'M3 6 H21 M9 6 V3 H15 V6 M5 6 L6 21 H18 L19 6 M10 10 V17 M14 10 V17',
 note:'M4 20 L5 15 L16 4 L20 8 L9 19 Z M14 6 L18 10',
 menu:'M5 12 H5.1 M12 12 H12.1 M19 12 H19.1',
 play:'M7 4 L20 12 L7 20 Z',stop:'M6 6 H18 V18 H6 Z',
 check:'M5 12 L10 17 L20 7',plus:'M12 5 V19 M5 12 H19',
};
const materialAliases:Record<string,string>={
 Home:'home',Tools:'grid_view',FPS:'show_chart',Settings:'tune',cpu:'memory',battery:'battery_charging_full',
 games:'sports_esports','terminal-window':'terminal',terminal:'terminal',package:'apps',network:'cell_tower',
 'folder-open':'folder',sliders:'tune',shield:'verified_user',storage:'hard_drive',next:'chevron_right',
 edit:'edit',search:'search',memory:'memory',code:'code',layers:'layers',flame:'flame',plus:'add',bolt:'bolt'
};
const materialPaths:Record<string,string>={
 smartphone:'M17 1H7C5.9 1 5 1.9 5 3v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-2-2-2zm-1 18H8V5h8v14zm-2.5 2h-3v-1h3v1z',
 chevron_right:'M9.29 6.71 13.88 11.3a1 1 0 0 1 0 1.4l-4.59 4.59L7.88 15.9 11.17 12 7.88 8.1z',
 memory:'M19 7h-1V4h-2v3h-2V4h-2v3H9V4H7v3H6c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h1v3h2v-3h2v3h2v-3h2v3h2v-3h1c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zm0 10H6V9h13v8z',
 developer_board:'M20 8h-2V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v2H4v2h2v4H4v2h2v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2h2v-2h-2v-4h2V8zm-4 10H8V6h8v12zm-6-9h4v6h-4z',
 battery_charging_full:'M16 4h-1V2H9v2H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H8V6h8v14zm-4.2-1.2 1.1-4.3H10l2.2-5.3-.9 4h2.8l-2.3 5.6z',
 hard_drive:'M4 6c0-1.1.9-2 2-2h12c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V6zm2 0v9h12V6H6zm0 11v1h12v-1H6zm2-2h2v-2H8v2zm6 0h2v-2h-2v2z',
 edit:'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.04a1 1 0 0 0 0-1.41l-2.51-2.51a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 2-1.66z',
 sports_esports:'M21 6H3a2 2 0 0 0-2 2v8.5a2.5 2.5 0 0 0 4.27 1.77L8.5 15h7l3.23 3.27A2.5 2.5 0 0 0 23 16.5V8a2 2 0 0 0-2-2zM7 13H5v-2H3v-2h2V7h2v2h2v2H7v2zm9-2a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm3 2a1 1 0 1 1 0-2 1 1 0 0 1 0 2z',
 apps:'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z',
 terminal:'M3 4h18v16H3V4zm2 2v12h14V6H5zm2.4 2.1 4 3.9-4 3.9-1.4-1.4 2.6-2.5-2.6-2.5 1.4-1.4zm5.6 6.9h4v2h-4v-2z',
 home:'M10 20v-6h4v6h5v-9h3L12 3 2 11h3v9h5z',
 grid_view:'M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z',
 show_chart:'M3 17.5 8.5 12l4 4L21 7.5V11h2V4h-7v2h3.6l-7.1 7.1-4-4L2 16.1z',
 settings:'M19.14 12.94c.04-.31.06-.62.06-.94s-.02-.63-.07-.94l2.03-1.58-2-3.46-2.39.96a7.3 7.3 0 0 0-1.63-.95L14.78 3h-4l-.36 3.03c-.59.22-1.14.54-1.63.95L6.4 6.02l-2 3.46 2.03 1.58a6.5 6.5 0 0 0 0 1.88L4.4 14.52l2 3.46 2.39-.96c.49.4 1.04.73 1.63.95L10.78 21h4l.36-3.03c.59-.22 1.14-.54 1.63-.95l2.39.96 2-3.46-2.02-1.58zM12.78 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z',
 tune:'M3 17h6v-2H3v2zm0-10v2h10V7H3zm14 12v-2h4v-2h-4v-2h-2v6h2zm-4-8h2V5h-2v2H3v2h10v2zm8-4V5h-6v2h6z',
 search:'M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.71.71l.27.28v.78l5 5L20.49 19l-4.99-5zm-5 0A4.5 4.5 0 1 1 10.5 5a4.5 4.5 0 0 1 0 9z',
 speed:'M12 4a9 9 0 0 0-9 9c0 2.1.72 4.03 1.93 5.56.38.48.97.75 1.58.75h11c.61 0 1.2-.27 1.58-.75A8.95 8.95 0 0 0 21 13a9 9 0 0 0-9-9zm0 2a7 7 0 0 1 6.92 6H5.08A7 7 0 0 1 12 6zm0 11a1.5 1.5 0 1 1 .01-3.01A1.5 1.5 0 0 1 12 17zm1-3 4.5-4.5-3.1 5.4a1.8 1.8 0 0 1-1.4-.9z',
 auto_awesome:'M19 9.5 20.5 13 24 14.5 20.5 16 19 19.5 17.5 16 14 14.5 17.5 13 19 9.5zM9 2l2.2 5.3L16.5 9.5l-5.3 2.2L9 17l-2.2-5.3-5.3-2.2 5.3-2.2L9 2zm8 14 1.3 3.2L21.5 20.5l-3.2 1.3L17 25l-1.3-3.2-3.2-1.3 3.2-1.3L17 16z',
 layers:'M12 2 1 8l11 6 9-4.91V16h2V8L12 2zm0 9.72L5.04 8 12 4.2 18.96 8 12 11.72zM3 12l9 5 9-5v2l-9 5-9-5v-2zm0 5 9 5 9-5v2l-9 5-9-5v-2z',
 cell_tower:'M12 2 9 5h2v5.17a5.99 5.99 0 0 0-3.46 2.2l1.42 1.42A4 4 0 0 1 12 12a4 4 0 0 1 3.04 1.4l1.42-1.42A5.99 5.99 0 0 0 13 10.17V5h2l-3-3zm-7.07 8.07-1.41 1.41a12 12 0 0 0 0 16.97l1.41-1.41a10 10 0 0 1 0-14.14zm14.14 0a10 10 0 0 1 0 14.14l1.41 1.41a12 12 0 0 0 0-16.97l-1.41 1.42zM8 16l-1.41 1.41a8 8 0 0 0 0 11.31L8 27.3a6 6 0 0 1 0-8.49zm8 0v2.83a6 6 0 0 1 0 8.49l1.41 1.41a8 8 0 0 0 0-11.31L16 16zm-5-1h2v7h-2z',
 folder:'M10 4H2v16h20V6H12l-2-2zm10 14H4V6h5.17l2 2H20v10z',
 code:'m9.4 16.6-4.2-4.6 4.2-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0 4.2-4.6-4.2-4.6L16 6l6 6-6 6-1.4-1.4z',
 verified_user:'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 19.9c-4-1.3-7-5.7-7-9.9V6.3l7-3.1 7 3.1V11c0 4.2-3 8.6-7 9.9zM10.6 14.6 7.8 11.8l-1.4 1.4 4.2 4.2 7.5-7.5-1.4-1.4z',
 flame:'M12 23c4.97 0 8-3.58 8-8.22 0-3.1-1.55-5.92-4.5-8.78-.24 2.2-1.08 3.92-2.5 5.12C12.8 7.3 10.9 4.55 8 2 8.2 6.7 5 9.5 5 14.55 5 19.3 8.12 23 12 23zm0-2c-2.1 0-4-2-4-4.65 0-1.7.8-3.4 2.35-5.1.1 2.2.9 3.45 2.15 4.35.95-.83 1.6-1.95 1.9-3.3 1.1 1.5 1.6 3.05 1.6 4.55 0 2.55-1.7 4.15-4 4.15z',
 bolt:'M13 2 3 14h7l-1 8 10-12h-7l1-8z',
 add:'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
};
export function Glyph({name,size=20,color}:{name:string;size?:number;color?:string}){
 const {p}=useUI();
 const prefixedAliases:Record<string,string>={'phosphor:sliders-horizontal':'tune','phosphor:game-controller':'sports_esports','phosphor:battery-charging':'battery_charging_full','phosphor:memory':'developer_board','phosphor:lightning':'bolt','phosphor:terminal-window':'terminal','phosphor:fire':'flame','phosphor:cell-signal-full':'cell_tower','phosphor:folder-open':'folder','phosphor:package':'apps','phosphor:gauge':'speed','phosphor:chart-line-up':'show_chart','phosphor:file-code':'code','phosphor:pulse':'show_chart','phosphor:cpu':'memory','phosphor:shield-check':'verified_user','phosphor:search':'search','phosphor:info':'info','phosphor:wifi-high':'wifi'};
 const key=materialAliases[name]??prefixedAliases[name]??(name.startsWith('material:')?name.slice(9):undefined);
 const material=key?materialPaths[key]:undefined;
 if(material){const tint=color??p.accent;return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={material} fill={tint} fillRule="evenodd"/></Svg>;}
 const modern=modernIcon(name);
 if(modern){const tint=color??p.accent;return <Svg width={size} height={size} viewBox="0 0 256 256"><Path d={modern[0]} fill={tint} opacity={0.2}/><Path d={modern[1]} fill={tint}/></Svg>;}
 return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={paths[name]??paths.info} fill="none" stroke={color??p.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
}
export function Copy({children,muted=false,style,numberOfLines}:{children:React.ReactNode;muted?:boolean;style?:StyleProp<TextStyle>;numberOfLines?:number}){const {p}=useUI();return <Text numberOfLines={numberOfLines} style={[{fontSize:15,color:muted?p.muted:p.ink},style]}>{children}</Text>;}
export function Section({children}:{children:React.ReactNode}){return <Copy style={{fontSize:16,fontWeight:'600',letterSpacing:-0.2,marginTop:8}}>{children}</Copy>;}
export function Surface({children,style}:{children:React.ReactNode;style?:StyleProp<ViewStyle>}){const {p}=useUI();return <View style={[{backgroundColor:p.surface,borderRadius:24,padding:16,gap:14},style]}>{children}</View>;}
export function Action({title,onPress,disabled=false,primary=false,icon,iconColor}:{title:string;onPress:()=>void;disabled?:boolean;primary?:boolean;icon?:string;iconColor?:string}){const {p,tap}=useUI();return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={()=>{tap();onPress();}} style={({pressed})=>({minHeight:48,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:8,paddingHorizontal:16,paddingVertical:12,borderRadius:999,backgroundColor:primary?p.accent:p.raised,borderWidth:primary?0:StyleSheet.hairlineWidth,borderColor:p.line,opacity:disabled ? .45 : pressed ? .75 : 1})}>{icon?<Glyph name={icon} color={iconColor??(primary?p.onAccent:p.muted)}/>:null}<Copy style={{fontWeight:'600',color:primary?p.onAccent:p.ink,flexShrink:1,textAlign:'center'}}>{title}</Copy></Pressable>;}
export function Row({title,subtitle,icon,iconColor,onPress,tail,disabled=false,accessibilityLabel}:{title:string;subtitle?:string;icon?:string;iconColor?:string;onPress?:()=>void;tail?:React.ReactNode;disabled?:boolean;accessibilityLabel?:string}){const {p,tap}=useUI();const content=<>{icon?<Glyph name={icon} color={iconColor}/>:null}<View style={{flex:1,minWidth:0,gap:4}}><Copy style={{fontWeight:'500'}}>{title}</Copy>{subtitle?<Copy muted style={{fontSize:13,lineHeight:18}}>{subtitle}</Copy>:null}</View>{tail}{onPress?<Glyph name="next" size={18} color={p.muted}/>:null}</>;return onPress?<Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{disabled}} disabled={disabled} onPress={()=>{tap();onPress();}} style={({pressed})=>[styles.row,{minHeight:58,borderRadius:14,paddingHorizontal:4,opacity:disabled ? .45 : pressed ? .65 : 1}]}>{content}</Pressable>:<View style={styles.row}>{content}</View>;}
/** Compact context for a tool, without repeating the navigation title. */
export function ScreenContext({icon,children}:{icon:string;children:React.ReactNode}){
 const {p}=useUI();return <View style={{flexDirection:'row',alignItems:'flex-start',gap:12,paddingVertical:4}}><View style={{width:36,height:36,borderRadius:10,backgroundColor:p.raised,alignItems:'center',justifyContent:'center'}}><Glyph name={icon} size={18}/></View><Copy muted style={{flex:1,fontSize:13,lineHeight:20}}>{children}</Copy></View>;
}
/** Shared frame for app-owned dialogs and sheets. Android system screens stay native. */
export function ModalFrame({children,sheet=false,onDismiss}:{children:React.ReactNode;sheet?:boolean;onDismiss?:()=>void}){
 const inset=useSafeAreaInsets(),screen=useWindowDimensions();
 return <View style={{flex:1,justifyContent:sheet?'flex-end':'center',alignItems:'center',paddingHorizontal:16,paddingTop:inset.top+12,paddingBottom:inset.bottom+16,backgroundColor:'#0009'}}>{onDismiss?<Pressable accessibilityRole="button" accessibilityLabel="Dismiss dialog" onPress={onDismiss} style={StyleSheet.absoluteFillObject}/>:null}<View accessibilityViewIsModal style={{width:'100%',maxWidth:480,maxHeight:Math.max(120,screen.height-inset.top-inset.bottom-40),flexShrink:1}}>{children}</View></View>;
}
/** Translucent action panel; navigation dock uses an opaque surface. */
export function FloatingPanel({title,children,onDismiss}:{title:string;children:React.ReactNode;onDismiss:()=>void}){
 const {p,reduce}=useUI(),inset=useSafeAreaInsets(),screen=useWindowDimensions();
 const tint=p.light?'rgba(255,255,255,0.92)':p.bg==='#000000'?'rgba(20,20,20,0.86)':'rgba(34,34,34,0.90)';
 return <Modal transparent visible animationType={reduce?'none':'fade'} statusBarTranslucent onRequestClose={onDismiss}>
  <View style={{flex:1,justifyContent:'flex-end',alignItems:'center',paddingHorizontal:16,paddingTop:inset.top+12,paddingBottom:inset.bottom+20}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Dismiss panel" onPress={onDismiss} style={[StyleSheet.absoluteFillObject,{backgroundColor:p.light?'#0002':'#0003'}]}/>
   <View accessibilityViewIsModal style={{width:'100%',maxWidth:480,maxHeight:Math.max(160,screen.height-inset.top-inset.bottom-52),flexShrink:1,backgroundColor:tint,borderRadius:32,overflow:'hidden'}}>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{padding:16,gap:12}}>
     <Copy style={{fontSize:19,fontWeight:'600',textAlign:'center'}}>{title}</Copy>{children}
    </ScrollView>
   </View>
  </View>
 </Modal>;
}
export function Divider(){const {p}=useUI();return <View style={{height:StyleSheet.hairlineWidth,backgroundColor:p.line}}/>;}
export function Loading({text='Loading…'}:{text?:string}){const {p}=useUI();return <View style={{padding:24,gap:10,alignItems:'center'}}><ActivityIndicator color={p.accent}/><Copy muted>{text}</Copy></View>;}
export function ErrorText({text}:{text?:string|null}){const {p}=useUI();return text?<Copy style={{color:p.danger}}>{accessMessage(text)}</Copy>:null;}
const styles=StyleSheet.create({row:{minHeight:52,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}});

/** A shared app-owned dialog. Android permission and file-picker screens remain system-owned. */
function ThemedDialog({request,onClose}:{request:DialogRequest;onClose:(action?:DialogAction)=>void}){
 const {p,tap,reduce}=useUI(),inset=useSafeAreaInsets(),screen=useWindowDimensions();
 const menu=request.layout==='menu'||request.layout==='file-menu',cancel=request.actions.find(a=>a.style==='cancel'),options=request.actions.filter(a=>a.style!=='cancel');
 const fileMenu=request.layout==='file-menu',quickOrder=['Copy','Move','Rename','Delete'];
 const quick=fileMenu?options.filter(a=>quickOrder.includes(a.text)).sort((a,b)=>quickOrder.indexOf(a.text)-quickOrder.indexOf(b.text)):[],remaining=fileMenu?options.filter(a=>!quick.includes(a)):options;
 const red=p.danger;
 const choose=(action?:DialogAction)=>{tap();onClose(action);};
 const dismiss=()=>onClose(cancel);
 return <Modal transparent visible animationType={reduce?'none':'fade'} onRequestClose={dismiss} statusBarTranslucent>
   <View style={{flex:1,justifyContent:menu?'flex-end':'center',alignItems:'center',paddingHorizontal:18,paddingTop:inset.top+12,paddingBottom:inset.bottom+16}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss dialog" onPress={dismiss} style={[StyleSheet.absoluteFillObject,{backgroundColor:'#0009'}]}/>
    <View accessibilityViewIsModal style={{width:'100%',maxWidth:480,maxHeight:Math.max(120,screen.height-inset.top-inset.bottom-40),backgroundColor:p.surface,borderRadius:16,padding:20,gap:16}}>
     {menu?<View style={{width:34,height:4,borderRadius:4,backgroundColor:p.line,alignSelf:'center'}}/>:null}
     <Copy style={{fontSize:20,fontWeight:'600'}}>{request.title}</Copy>
     <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={{flexGrow:0,flexShrink:1}} contentContainerStyle={{gap:10}}>
      {request.message?<Copy muted style={{fontSize:14,lineHeight:21}}>{request.message}</Copy>:null}
      {fileMenu&&quick.length?<View style={{flexDirection:'row',gap:6}}>{quick.map(a=><Pressable key={a.text} accessibilityRole="button" onPress={()=>choose(a)} style={({pressed})=>({flex:1,minWidth:0,minHeight:62,alignItems:'center',justifyContent:'center',gap:4,paddingVertical:8,borderRadius:10,backgroundColor:p.raised,opacity:pressed ? .72 : 1})}>{a.icon?<Glyph name={a.icon} color={a.style==='destructive'?red:p.accent}/>:null}<Copy style={{fontSize:12,fontWeight:'600',textAlign:'center',color:a.style==='destructive'?red:p.ink}}>{a.text}</Copy></Pressable>)}</View>:null}
      {menu?<View style={{gap:4}}>{remaining.map((a,i)=><Pressable key={i} accessibilityRole="button" onPress={()=>choose(a)} style={({pressed})=>({minHeight:fileMenu?48:52,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:12,paddingVertical:fileMenu?6:10,borderRadius:14,backgroundColor:fileMenu?'transparent':p.raised,opacity:pressed ? .72 : 1})}>
       {a.icon?<Glyph name={a.icon} size={20} color={a.style==='destructive'?p.danger:p.accent}/>:null}<Copy style={{flex:1,fontWeight:'600',color:a.style==='destructive'?p.danger:p.ink}}>{a.text}</Copy>{!fileMenu?<Glyph name="next" size={16} color={a.style==='destructive'?p.danger:p.muted}/>:null}
      </Pressable>)}</View>:null}
     </ScrollView>
     {menu?<Action title={cancel?.text??'Cancel'} onPress={()=>choose(cancel)}/>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
      {request.actions.map((a,i)=>{const destructive=a.style==='destructive',primary=a.style!=='cancel';return <Pressable key={i} accessibilityRole="button" onPress={()=>choose(a)} style={({pressed})=>({flexGrow:1,flexBasis:100,minHeight:48,borderRadius:10,paddingHorizontal:16,paddingVertical:12,justifyContent:'center',alignItems:'center',backgroundColor:destructive?p.raised:primary?p.accent:p.raised,borderWidth:destructive?1:0,borderColor:p.danger,opacity:pressed ? .72 : 1})}><Copy style={{textAlign:'center',fontWeight:'600',color:destructive?p.danger:primary?p.onAccent:p.ink}}>{a.text}</Copy></Pressable>;})}
     </View>}
    </View>
   </View>
 </Modal>;
}
export function ThemedSwitch({value,onValueChange,disabled=false,accessibilityLabel}:{value:boolean;onValueChange:(next:boolean)=>void;disabled?:boolean;accessibilityLabel:string}){
 const {p,tap}=useUI();
 return <Pressable accessibilityRole="switch" accessibilityLabel={accessibilityLabel} accessibilityState={{checked:value,disabled}} disabled={disabled} onPress={()=>{tap();onValueChange(!value);}} style={({pressed})=>({minWidth:52,minHeight:48,justifyContent:'center',alignItems:'center',opacity:disabled ? .45 : pressed ? .72 : 1})}>
  <View style={{width:44,height:26,borderRadius:13,padding:3,backgroundColor:value?p.accent:p.raised,borderWidth:value?0:1,borderColor:p.line,justifyContent:'center',alignItems:value?'flex-end':'flex-start'}}>
   <View style={{width:20,height:20,borderRadius:10,backgroundColor:value?p.onAccent:p.muted}}/>
  </View>
 </Pressable>;
}
