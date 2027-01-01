import React,{useMemo,useState} from 'react';
import {View,useWindowDimensions} from 'react-native';
import Svg,{Circle} from 'react-native-svg';
import {FontSvgText as SvgText} from './Fonts';
import {Copy,Surface,useUI} from './Design';
import {GameIcon} from './GameIcon';
import {ReportSession,sessionSummary,SummaryCircle as CircleMetric,summaryStatusColor,summaryCircleColors,reportColor,reportColors} from './ReportModel';
import {sessionHeading} from './ReportPresentation';

type Metric={label:string;value:string;unit:string};

function SummaryCircle({metric,size}:{metric:CircleMetric;size:number}){
 const {p}=useUI(),color=summaryCircleColors(metric,p.light,p.muted);
 const meaning=metric.status==='green'?'Good':metric.status==='orange'?'Moderate':metric.status==='red'?'Poor':'Not rated';
 const radius=43,circumference=2*Math.PI*radius,progress=Math.max(0,Math.min(1,metric.progress??0));
 return <View accessible accessibilityLabel={metric.label+' '+metric.value+', '+metric.unit+', '+meaning} style={{flex:1,minWidth:0,alignItems:'center',gap:6}}>
   <Svg width={size} height={size} viewBox="0 0 100 100">
     <Circle cx={50} cy={50} r={radius} stroke={p.raised} strokeWidth={6} fill="none"/>
     {progress>0?<Circle cx={50} cy={50} r={radius} stroke={color.ring} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference*(1-progress)} transform="rotate(-90 50 50)"/>:null}
     <SvgText x={50} y={57} fill={color.value} fontSize={metric.value.length>6?16:metric.value.length>5?19:23} fontWeight="600" textAnchor="middle">{metric.value}</SvgText>
   </Svg>
   <Copy muted style={{fontSize:12,textAlign:'center',fontWeight:'500'}}>{metric.label}</Copy>
 </View>;
}

function MetricGrid({title,items,colors={},inlineUnits=false}:{title:string;items:Metric[];colors?:Record<string,string>;inlineUnits?:boolean}){
 const {p}=useUI();
 return <View style={{gap:14}}>
   <Copy muted style={{fontSize:11,fontWeight:'700',letterSpacing:1}}>{title.toUpperCase()}</Copy>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
     {items.map(metric=><View key={metric.label} style={{flexBasis:'28%',flexGrow:1,minWidth:0,gap:4}}>
       <Copy muted style={{fontSize:11,lineHeight:15}}>{metric.label}</Copy>
       <View style={{flexDirection:'row',alignItems:'baseline',gap:4}}>
         <Copy style={{fontSize:16,fontWeight:'600',fontVariant:['tabular-nums'],color:colors[metric.label]??p.ink}}>{metric.value}</Copy>
         {inlineUnits&&metric.unit?<Copy muted style={{fontSize:11,fontVariant:['tabular-nums']}}>{metric.unit}</Copy>:null}
       </View>
     </View>)}
   </View>
 </View>;
}

export const SessionSummary=React.memo(function SessionSummary({item,game,label,customName}:{item:ReportSession;game:string;label:string;customName:string}){
 const {p}=useUI(),{width}=useWindowDimensions();
 const summary=useMemo(()=>sessionSummary(item),[item]);
 const heading=sessionHeading(item,game,label,customName,summary);
 const [measuredWidth,setMeasuredWidth]=useState(0);
 const available=measuredWidth||Math.max(0,width-32);
 const ring=Math.max(1,Math.min(92,Math.floor((available-36)/3)));
 const statusColor=summaryStatusColor(summary.status,p.light,p.muted);
 const pacingColors={
  '1% Low':reportColor(reportColors.gpu,p.light,p.ink),
  '0.1% Low':reportColor(reportColors.magenta,p.light,p.ink),
  Stability:statusColor,
  'Long frames':reportColor(reportColors.orange,p.light,p.ink)
 };

 return <View style={{gap:12}} onLayout={e=>{const w=e.nativeEvent.layout.width;setMeasuredWidth(old=>old===w?old:w);}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:4,paddingVertical:2}}>
     <GameIcon pkg={item.packageName} label={game}/>
     <View style={{flex:1,minWidth:0,gap:4}}>
       <Copy style={{fontSize:19,fontWeight:'600'}}>{heading.title}</Copy>
       {customName?<Copy muted style={{fontSize:12}}>{heading.subtitle}</Copy>:null}
       <Copy muted style={{fontSize:12,lineHeight:17}}>{heading.details}</Copy>
       <Copy muted style={{fontSize:11,lineHeight:16}}>{heading.status} · {heading.cap}</Copy>
     </View>
   </View>

   <Surface style={{padding:16,borderRadius:20,gap:14}}>
     <View style={{flexDirection:'row',gap:8,alignItems:'flex-start'}}>
       {summary.circles.map(metric=><SummaryCircle key={metric.label} metric={metric} size={ring}/>)}
     </View>
     <View style={{height:1,backgroundColor:p.line}}/>
     <View style={{gap:10,alignItems:'stretch'}}>
       <Copy style={{fontSize:17,fontWeight:'700',color:statusColor,textAlign:'center'}}>{summary.title}</Copy>
       <View style={{backgroundColor:p.raised,borderRadius:12,paddingHorizontal:12,paddingVertical:10}}>
         <Copy muted style={{fontSize:12,lineHeight:19,textAlign:'left'}}>{summary.description}</Copy>
       </View>
     </View>
   </Surface>

   <Surface style={{padding:16,borderRadius:20,gap:18}}>
     <MetricGrid title="Frame Pacing" items={summary.framePacing} colors={pacingColors}/>
     <View style={{height:1,backgroundColor:p.line}}/>
     <MetricGrid title="System & Power" items={summary.systemPower} inlineUnits/>
   </Surface>
 </View>;
});
