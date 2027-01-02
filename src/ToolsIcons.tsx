import React from 'react';
import {View} from 'react-native';
import {Copy,Glyph} from './Design';

export type ToolIconKey='toolsHeader'|'search'|'ultraMonsterMode'|'coreSync'|'batteryMonitor'|'ramMonitor'|'forceRefreshRate'|'gameModeEditor'|'frameInterpolation'|'appManager'|'appCompiler'|'adbShell'|'networkLock'|'fileManager'|'apkEditor'|'systemTweaks'|'qSpoof'|'navHome'|'navToolsActive'|'navFps'|'navSettings'|'fabAdbShell';
type Spec={glyph:string;color:string;backgroundColor:string;size:number;containerSize:number;borderRadius:number;badge?:boolean};
export const TOOLS_ICONS:Record<ToolIconKey,Spec>={
 toolsHeader:{glyph:'grid-view',color:'#ABEBFF',backgroundColor:'#1B2A30',size:16,containerSize:36,borderRadius:9999},
 search:{glyph:'search',color:'#ABEBFF',backgroundColor:'transparent',size:16,containerSize:24,borderRadius:9999},
 ultraMonsterMode:{glyph:'flame',color:'#003641',backgroundColor:'rgba(0, 54, 65, 0.10)',size:22,containerSize:44,borderRadius:9999},
 coreSync:{glyph:'memory',color:'#ABEBFF',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 batteryMonitor:{glyph:'battery',color:'#4ADE80',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 ramMonitor:{glyph:'memory',color:'#ABEBFF',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 forceRefreshRate:{glyph:'hz',color:'#ABEBFF',backgroundColor:'#1B2A30',size:16,containerSize:44,borderRadius:9999,badge:true},
 gameModeEditor:{glyph:'games',color:'#86EFAC',backgroundColor:'#1C1C1C',size:16,containerSize:44,borderRadius:9999},
 frameInterpolation:{glyph:'frameGraph',color:'#C4B5FD',backgroundColor:'#1C1C1C',size:16,containerSize:44,borderRadius:9999},
 appManager:{glyph:'package',color:'#C4B5FD',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 appCompiler:{glyph:'layers',color:'#ABEBFF',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 adbShell:{glyph:'terminal',color:'#ABEBFF',backgroundColor:'#1B2A30',size:16,containerSize:40,borderRadius:9999},
 networkLock:{glyph:'network',color:'#06B6D4',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 fileManager:{glyph:'folder',color:'#86EFAC',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 apkEditor:{glyph:'code',color:'#F4A7B9',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 systemTweaks:{glyph:'sliders',color:'#F4A7B9',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 qSpoof:{glyph:'speed',color:'#4ADE80',backgroundColor:'#1C1C1C',size:16,containerSize:40,borderRadius:9999},
 navHome:{glyph:'Home',color:'#A1A1AA',backgroundColor:'transparent',size:16,containerSize:32,borderRadius:9999},
 navToolsActive:{glyph:'Tools',color:'#003641',backgroundColor:'#ABEBFF',size:16,containerSize:32,borderRadius:9999},
 navFps:{glyph:'FPS',color:'#A1A1AA',backgroundColor:'transparent',size:16,containerSize:32,borderRadius:9999},
 navSettings:{glyph:'Settings',color:'#A1A1AA',backgroundColor:'transparent',size:16,containerSize:32,borderRadius:9999},
 fabAdbShell:{glyph:'terminal',color:'#003641',backgroundColor:'#ABEBFF',size:22,containerSize:48,borderRadius:16}
};
export function ToolsIcon({name,featured=false}:{name:ToolIconKey;featured?:boolean}){
 const spec=TOOLS_ICONS[name];
 return <View style={{width:featured?32:spec.containerSize,height:featured?32:spec.containerSize,borderRadius:featured?9999:spec.borderRadius,backgroundColor:featured?'transparent':spec.backgroundColor,alignItems:'center',justifyContent:'center',flexShrink:0}}>
  {spec.badge?<Copy style={{fontSize:spec.size,fontWeight:'600',color:spec.color}}>Hz</Copy>:<Glyph name={spec.glyph} size={featured?30:spec.size} color={spec.color}/>}
 </View>;
}
