import React,{useRef,useEffect} from 'react';
import {Animated,LayoutAnimation,Platform,Pressable,UIManager,View} from 'react-native';
import {Copy,Glyph,useUI} from './Design';
export const tabs=['Home','Tools','FPS','Settings'] as const;
export type Tab=typeof tabs[number];
export const DOCK_BOTTOM_GAP=20,DOCK_BASE_HEIGHT=68,DOCK_CONTENT_PADDING=122;
type DockGesture={canDrag:()=>boolean;begin:(span:number)=>boolean;move:(dx:number)=>void;finish:(dx:number,vx:number,cancelled?:boolean)=>void};
type DockControl<T extends string>={selected:T;onSelect:(tab:T)=>void;position:Animated.Value;gesture:DockGesture};
export type BottomNavStyle='classic-m3-pill'|'docked-m3-bar';
const COLORS={surfaceContainer:"#121212",surfaceContainerHigh:"#1C1C1C",outlineVariant:"#262626",primary:"#ABEBFF",onPrimary:"#003641",secondaryContainer:"#1B2A30",onSurfaceVariant:"#A1A1AA"};
const NAV_ICONS:Record<Tab,string>={Home:"space_dashboard",Tools:"widgets",FPS:"monitoring",Settings:"tune"};
if(Platform.OS==="android"&&UIManager.setLayoutAnimationEnabledExperimental)UIManager.setLayoutAnimationEnabledExperimental(true);
function SpringTabIcon({name,active,color,size=20}:{name:string;active:boolean;color:string;size?:number}) {
 const {reduce}=useUI(),scale=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
  scale.stopAnimation();
  if(active&&!reduce){scale.setValue(.82);Animated.spring(scale,{toValue:1,friction:5,tension:180,useNativeDriver:true}).start();}
  else scale.setValue(1);
 },[active,reduce,scale]);
 return <Animated.View style={{transform:[{scale}]}}><Glyph name={name} size={size} color={color}/></Animated.View>;
}
export function FloatingNav(props:DockControl<Tab>&{variant?:BottomNavStyle;onHeightChange?:(height:number)=>void;onTopChange?:(top:number)=>void}) {
 const {tap}=useUI(),docked=props.variant==="docked-m3-bar";
 const select=(tab:Tab)=>{tap();LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);props.onSelect(tab);};
 return <View style={{position:"absolute",left:docked?0:16,right:docked?0:16,bottom:docked?0:DOCK_BOTTOM_GAP,zIndex:10,backgroundColor:docked?COLORS.surfaceContainer:COLORS.surfaceContainerHigh,borderColor:COLORS.outlineVariant,borderWidth:docked?0:1,borderTopWidth:1,borderRadius:docked?0:9999,padding:docked?8:4,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
  {tabs.map(tab=>{
   const active=props.selected===tab,color=active?COLORS.primary:COLORS.onSurfaceVariant;
   return <Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:active}} onPress={()=>select(tab)} style={{flex:1,minWidth:0,minHeight:docked?60:54,alignItems:"center",justifyContent:"center",gap:docked?4:0,paddingVertical:docked?2:0}}>
    {docked?<View style={{width:56,height:28,borderRadius:9999,backgroundColor:active?COLORS.secondaryContainer:"transparent",alignItems:"center",justifyContent:"center"}}><SpringTabIcon name={NAV_ICONS[tab]} active={active} color={color}/></View>:<View style={{flex:1,width:"100%",minHeight:46,borderRadius:9999,backgroundColor:active?COLORS.secondaryContainer:"transparent",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:5,paddingHorizontal:4}}><SpringTabIcon name={NAV_ICONS[tab]} active={active} color={color}/><Copy style={{fontSize:12,fontWeight:"600",color}}>{tab}</Copy></View>}
    {docked?<Copy style={{fontSize:12,fontWeight:"600",color}}>{tab}</Copy>:null}
   </Pressable>;
  })}
 </View>;
}
