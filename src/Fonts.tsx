import React,{createContext,useContext,useEffect,useState,useCallback} from 'react';
import {NativeModules,StyleSheet,Text as NativeText,TextInput as NativeTextInput,type TextProps,type TextInputProps,type TextStyle} from 'react-native';
import {Text as NativeSvgText} from 'react-native-svg';

export type AppFont={id:string;label:string;pdfAllowed:boolean;builtIn:boolean};
export type FontSelection={id:string;label:string;pdfAllowed:boolean};
const system:FontSelection={id:'system',label:'System Default',pdfAllowed:true};
const DEFAULT_STACK='qtf_geist',HEADING='qtf_spacegrotesk',BODY='qtf_geist',MONO='qtf_spacemono',MONO_BOLD='qtf_spacemono_bold';
type FontContextValue={ready:boolean;selected:FontSelection;fontFamily:string|undefined;selectFont:(id:string)=>Promise<void>};
const FontContext=createContext<FontContextValue>({ready:true,selected:system,fontFamily:undefined,selectFont:async()=>{}});
const native=NativeModules.QToolsFonts as {restore():Promise<string>;catalog():Promise<string>;select(id:string):Promise<string>;importFonts():Promise<string|null>};
export const fontApi=native;
export function useAppFont(){return useContext(FontContext);}
export function FontProvider({children}:{children:React.ReactNode}){
 const [selected,setSelected]=useState<FontSelection>(system),[ready,setReady]=useState(false);
 useEffect(()=>{let active=true;void Promise.resolve().then(()=>native.restore()).then(raw=>{if(active)setSelected(JSON.parse(raw) as FontSelection);}).catch(()=>{}).finally(()=>{if(active)setReady(true);});return()=>{active=false;};},[]);
 const selectFont=useCallback(async(id:string)=>{const result=JSON.parse(await native.select(id)) as FontSelection;setSelected(result);},[]);
 const value=React.useMemo(()=>({ready,selected,fontFamily:selected.id==='system'?undefined:selected.id===DEFAULT_STACK?HEADING:selected.id,selectFont}),[ready,selected,selectFont]);
 return <FontContext.Provider value={value}>{children}</FontContext.Provider>;
}
// The default stack assigns faces by semantic role; an explicit user font selection remains global.
function defaultFace(style:TextStyle|undefined){
 const weight=style?.fontWeight==='bold'?700:Number(style?.fontWeight??400),size=Number(style?.fontSize??15);
 if(style?.fontVariant?.includes('tabular-nums'))return weight>=600?MONO_BOLD:MONO;
 if(size>=16&&weight>=600)return HEADING;
 return BODY;
}
export const Text=React.forwardRef<React.ElementRef<typeof NativeText>,TextProps>(function AppText({style,...props},ref){
 const {fontFamily,selected}=useAppFont(),flat=StyleSheet.flatten(style);
 const family=flat?.fontFamily??(selected.id===DEFAULT_STACK?defaultFace(flat):fontFamily);
 return <NativeText {...props} ref={ref} style={[family?{fontFamily:family}:undefined,style]}/>;
});
export const TextInput=React.forwardRef<React.ElementRef<typeof NativeTextInput>,TextInputProps>(function AppTextInput({style,...props},ref){
 const {fontFamily,selected}=useAppFont();
 const family=StyleSheet.flatten(style)?.fontFamily??(selected.id===DEFAULT_STACK?BODY:fontFamily);
 return <NativeTextInput {...props} ref={ref} style={[family?{fontFamily:family}:undefined,style]}/>;
});
export function FontSvgText(props:React.ComponentProps<typeof NativeSvgText>){
 const {fontFamily,selected}=useAppFont();
 return <NativeSvgText {...props} fontFamily={props.fontFamily??(selected.id===DEFAULT_STACK?MONO:fontFamily)}/>;
}
