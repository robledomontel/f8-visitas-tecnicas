export const alarmTypes=Object.freeze({
 central:{label:'Central de alarme',code:'CA',color:'#1d4ed8'},
 presence:{label:'Sensor de presença',code:'SP',color:'#0f766e'},
 magnetic:{label:'Sensor magnético',code:'SM',color:'#a16207'},
 beam:{label:'Barreira infravermelha',code:'BI',color:'#0369a1'},
 siren:{label:'Sirene',code:'SI',color:'#b91c1c'},
 keypad:{label:'Teclado',code:'TC',color:'#6d28d9'},
 repeater:{label:'Repetidor de sinal',code:'RP',color:'#4f46e5'},
 panic:{label:'Botão de pânico',code:'BP',color:'#be123c'},
 smoke:{label:'Sensor de fumaça',code:'SF',color:'#c2410c'},
 remote:{label:'Receptor / módulo',code:'RM',color:'#334155'},
 power:{label:'Fonte / bateria',code:'FB',color:'#475569'},
 other:{label:'Outro componente',code:'OU',color:'#374151'}
});
export const alarmType=type=>Object.hasOwn(alarmTypes,type)?alarmTypes[type]:alarmTypes.other;
export const alarmConnections={undefined:'Não definido',wired:'Com fio',wireless:'Sem fio'};
export const alarmConnection=value=>Object.hasOwn(alarmConnections,value)?alarmConnections[value]:alarmConnections.undefined;
export function alarmComponent(type,number,position,range){
 const key=Object.hasOwn(alarmTypes,type)?type:'other';
 return {id:crypto.randomUUID(),type:key,name:alarmType(key).label+' '+number,...position,connection:'undefined',model:'',zone:'',direction:0,angle:90,range};
}
export function alarmCoverage(e){return e?.type==='presence'&&Number.isFinite(e.direction)&&Number.isFinite(e.angle)&&Number.isFinite(e.range)&&e.range>0&&e.angle>=10&&e.angle<=180;}
export function sectorPath(c){
 const a=(c.direction-c.angle/2)*Math.PI/180,b=(c.direction+c.angle/2)*Math.PI/180;
 return `M ${c.x} ${c.y} L ${c.x+c.range*Math.cos(a)} ${c.y+c.range*Math.sin(a)} A ${c.range} ${c.range} 0 ${c.angle>180?1:0} 1 ${c.x+c.range*Math.cos(b)} ${c.y+c.range*Math.sin(b)} Z`;
}
export function alarmSummary(components=[]){
 const counts=new Map();for(const e of components){const label=alarmType(e.type).label;counts.set(label,(counts.get(label)||0)+1);}return [...counts];
}
