import React from 'react';
import {View} from 'react-native';
import {Glyph} from './Design';
export type ToolIconKey='toolsHeader'|'search'|'ultraMonsterMode'|'coreSync'|'batteryMonitor'|'ramMonitor'|'forceRefreshRate'|'gameModeEditor'|'frameInterpolation'|'appManager'|'appCompiler'|'adbShell'|'networkLock'|'fileManager'|'apkEditor'|'systemTweaks'|'qSpoof'|'navHome'|'navToolsActive'|'navFps'|'navSettings'|'fabAdbShell';
type Spec={glyph:string;color:string;backgroundColor:string};
export const TOOLS_ICONS:Record<ToolIconKey,Spec>={
 toolsHeader:{glyph:"grid_view",color:"#ABEBFF",backgroundColor:"#1B2A30"},
 search:{glyph:"search",color:"#ABEBFF",backgroundColor:"transparent"},
 ultraMonsterMode:{glyph:"local_fire_department",color:"#003641",backgroundColor:"rgba(0,54,65,0.10)"},
 coreSync:{glyph:"memory",color:"#ABEBFF",backgroundColor:"#1B2A30"},
 batteryMonitor:{glyph:"battery_charging_full",color:"#4ADE80",backgroundColor:"#1C1C1C"},
 ramMonitor:{glyph:"developer_board",color:"#ABEBFF",backgroundColor:"#1C1C1C"},
 forceRefreshRate:{glyph:"speed",color:"#ABEBFF",backgroundColor:"#1B2A30"},
 gameModeEditor:{glyph:"sports_esports",color:"#86EFAC",backgroundColor:"#1C1C1C"},
 frameInterpolation:{glyph:"auto_awesome",color:"#C4B5FD",backgroundColor:"#1C1C1C"},
 appManager:{glyph:"apps",color:"#C4B5FD",backgroundColor:"#1C1C1C"},
 appCompiler:{glyph:"layers",color:"#ABEBFF",backgroundColor:"#1C1C1C"},
 adbShell:{glyph:"terminal",color:"#ABEBFF",backgroundColor:"#1B2A30"},
 networkLock:{glyph:"cell_tower",color:"#06B6D4",backgroundColor:"#1C1C1C"},
 fileManager:{glyph:"folder",color:"#86EFAC",backgroundColor:"#1C1C1C"},
 apkEditor:{glyph:"code",color:"#F4A7B9",backgroundColor:"#1C1C1C"},
 systemTweaks:{glyph:"tune",color:"#F4A7B9",backgroundColor:"#1C1C1C"},
 qSpoof:{glyph:"verified_user",color:"#4ADE80",backgroundColor:"#1C1C1C"},
 navHome:{glyph:"space_dashboard",color:"#A1A1AA",backgroundColor:"transparent"},
 navToolsActive:{glyph:"widgets",color:"#003641",backgroundColor:"#ABEBFF"},
 navFps:{glyph:"monitoring",color:"#A1A1AA",backgroundColor:"transparent"},
 navSettings:{glyph:"tune",color:"#A1A1AA",backgroundColor:"transparent"},
 fabAdbShell:{glyph:"terminal",color:"#003641",backgroundColor:"#ABEBFF"}
};
export function ToolsIcon({name,layout="grid"}:{name:ToolIconKey;layout?:"featured"|"row"|"tile"|"grid"}) {
 const spec=TOOLS_ICONS[name],size=layout==="grid"?28:layout==="featured"?24:22;
 if(layout==="grid")return <View style={{width:32,height:32,alignItems:"flex-start",justifyContent:"center"}}><Glyph name={spec.glyph} size={size} color={spec.color}/></View>;
 const featured=layout==="featured",diameter=featured?44:40;
 return <View style={{width:diameter,height:diameter,borderRadius:featured?10:8,backgroundColor:spec.backgroundColor,alignItems:"center",justifyContent:"center",flexShrink:0}}><Glyph name={spec.glyph} size={size} color={spec.color}/></View>;
}
