import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,View,useWindowDimensions} from 'react-native';
import {Copy,Glyph,useUI} from './Design';
import {ReportChart} from './ReportCharts';
import {chartTitles,compactSeries,clusterReportKind,elapsed,fmt,finite,normalizeWindow} from './ReportModel';
import type {ReportSession,ReportKind,Window} from './ReportModel';

type MetricOption={kind:ReportKind;label:string;title:string};
const METRICS:MetricOption[]=[
 {kind:'fps',label:'FPS',title:'Presentation FPS'},
 {kind:'interval',label:'Frame time',title:'Frame time (ms)'},
 {kind:'cpuUsage',label:'CPU %',title:'CPU usage (%)'},
 {kind:'cpuFrequency',label:'CPU MHz',title:'CPU frequency (MHz)'},
 {kind:'temperature',label:'Temp',title:'CPU temperature (°C)'},
 {kind:'power',label:'Power',title:'Power draw (W)'}
];

type Props={
 item:ReportSession;
 kind:ReportKind;
 onDrag:(active:boolean)=>void;
 initialCursor?:number|null;
 initialWindow?:Window;
 onKindChange:(kind:ReportKind)=>void;
 onExit:()=>void;
};

/**
 * Landscape fullscreen graph UI, adapted from the supplied Stitch React Native
 * screen. All plotted values are taken from the recorded QTools session model;
 * this component deliberately has no demonstration/default telemetry samples.
 */
export function SessionGraphLandscapeScreen({item,kind,onDrag,initialCursor,initialWindow,onKindChange,onExit}:Props){
 kind=clusterReportKind(kind);
 const {p,tap}=useUI(),screen=useWindowDimensions();
 const landscape=screen.width>=screen.height&&screen.width>=640;
 const total=kind==='recent'?Math.max(1,item.frameTimes?.length??0):elapsed(item);
 const series=useMemo(()=>compactSeries(item,kind),[item,kind]);
 const [cursor,setCursor]=useState<number|null>(initialCursor??null);
 const [window,setWindow]=useState<Window>(()=>initialWindow?
  normalizeWindow(initialWindow,total,kind==='recent'?1:item.detailVersion===2?250:1000):
  {start:0,end:total});
 const summaryUnit=series[0]?.unit??'';
 // Do not combine unlike units (for example battery watts and battery charge).
 const summarySeries=summaryUnit?series.filter(s=>s.unit===summaryUnit):series;
 const samples=summarySeries.flatMap(s=>s.points.filter(point=>finite(point.avg)&&point.count>0));
 const weight=samples.reduce((sum,point)=>sum+Math.max(1,point.count),0);
 const average=weight?samples.reduce((sum,point)=>sum+point.avg*Math.max(1,point.count),0)/weight:null;
 const peak=samples.length?Math.max(...samples.map(point=>point.max??point.avg)):null;
 const appLabel=item.customName||(item.packageName==='android'?'System UI':item.packageName);
 const elapsedLabel=kind==='recent'?Math.max(1,item.frameTimes?.length??0)+' samples':Math.round(total/1000)+'s';
 const title=METRICS.find(metric=>metric.kind===kind)?.title??chartTitles[kind];
 const displayValue=(value:number)=>{
  if(summaryUnit==='MHz')return fmt(value/1000,2)+' GHz';
  const digits=summaryUnit==='W'||summaryUnit==='V'||summaryUnit==='mA'?2:1;
  return fmt(value,digits)+(summaryUnit?' '+summaryUnit:'');
 };
 const subtitle=[appLabel,'0s–'+elapsedLabel,average!==null?'AVG '+displayValue(average):null,peak!==null?'PEAK '+displayValue(peak):null].filter(Boolean).join(' · ');
 const metricTabs=<ScrollView
   horizontal
   showsHorizontalScrollIndicator={false}
   style={landscape?{flex:1,minWidth:0}:{width:'100%'}}
   contentContainerStyle={{alignItems:'center',justifyContent:'flex-end',gap:4,padding:4,backgroundColor:p.surface,borderRadius:9999}}
  >
   {METRICS.map(metric=>{
    const active=metric.kind===kind;
    return <Pressable key={metric.kind} accessibilityRole="button"
     accessibilityState={{selected:active}}
     onPress={()=>{tap();if(!active){setCursor(null);onKindChange(metric.kind);}}}
     style={{paddingHorizontal:13,paddingVertical:9,borderRadius:9999,backgroundColor:active?p.accent:'transparent'}}
    >
     <Copy style={{fontSize:12,fontWeight:'600',color:active?p.onAccent:p.muted}}>{metric.label}</Copy>
    </Pressable>;
   })}
  </ScrollView>;
 return <View style={{flex:1,minHeight:0,gap:12,backgroundColor:p.bg}}>
  <View style={{flexDirection:landscape?'row':'column',alignItems:landscape?'center':'stretch',gap:14,minHeight:landscape?54:0}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:14,flexShrink:1,minWidth:landscape?250:0,maxWidth:landscape?'44%':'100%'}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Exit fullscreen graph" onPress={()=>{tap();onExit();}}
     style={{width:48,height:48,borderRadius:9999,backgroundColor:p.surface,alignItems:'center',justifyContent:'center',flexShrink:0}}>
     <Glyph name="close" size={20} color={p.ink}/>
    </Pressable>
    <View style={{flex:1,minWidth:0,gap:2}}>
     <Copy style={{fontSize:18,lineHeight:22,fontWeight:'600',letterSpacing:-.35}} numberOfLines={1}>{title}</Copy>
     <Copy muted style={{fontSize:10,lineHeight:13,fontVariant:['tabular-nums']}} numberOfLines={1}>{subtitle}</Copy>
    </View>
   </View>
   {metricTabs}
  </View>
  <ReportChart
   title={title}
   tall
   fullscreen
   series={series}
   total={total}
   cursor={cursor}
   setCursor={setCursor}
   window={window}
   setWindow={setWindow}
   onDrag={onDrag}
   indices={kind==='recent'}
   preferenceKey={kind}
   spikes={kind==='interval'}
   bucketPeak={Boolean(item.fpsDetail?.length||item.points?.some(point=>finite(point.peakMs)&&point.peakMs>0))}
   exclusiveOverlay={kind==='overview'}
  />
 </View>;
}
