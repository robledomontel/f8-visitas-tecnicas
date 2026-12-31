const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function annotationSvg(plan,temporary=[]){
 const routes=[...(plan.routes||[]),...(temporary.length?[{points:temporary}]:[])];
 return routes.map(r=>`<polyline points="${r.points.map(p=>p.x+','+p.y).join(' ')}" fill="none" stroke="#b45309" stroke-width="4" stroke-dasharray="9 5" pointer-events="none"/>`).join('')+
 (plan.equipment||[]).map(e=>`<g transform="translate(${e.x} ${e.y})" pointer-events="none"><rect x="-17" y="-13" width="34" height="26" rx="4" fill="#fff" stroke="#0f766e" stroke-width="3"/><path d="M-10 -5 H10 M-10 2 H10 M-10 8 H10" stroke="#0f766e" stroke-width="2"/><text y="32" font-size="17" text-anchor="middle" fill="#134e4a" stroke="#fff" stroke-width="4" paint-order="stroke">${esc(e.name)}</text></g>`).join('');
}
export function drawAnnotations(ctx,plan){
 if(!plan.equipment?.length&&!plan.routes?.length)return;
 ctx.save();ctx.strokeStyle='#b45309';ctx.lineWidth=4;ctx.setLineDash([9,5]);
 for(const r of plan.routes||[]){if(r.points.length<2)continue;ctx.beginPath();ctx.moveTo(r.points[0].x,r.points[0].y);for(const p of r.points.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke();}
 ctx.setLineDash([]);ctx.font='17px Arial';ctx.textAlign='center';
 for(const e of plan.equipment||[]){ctx.fillStyle='#fff';ctx.strokeStyle='#0f766e';ctx.lineWidth=3;ctx.fillRect(e.x-17,e.y-13,34,26);ctx.strokeRect(e.x-17,e.y-13,34,26);for(const y of [-5,2,8]){ctx.beginPath();ctx.moveTo(e.x-10,e.y+y);ctx.lineTo(e.x+10,e.y+y);ctx.stroke();}ctx.lineWidth=4;ctx.strokeStyle='#fff';ctx.strokeText(e.name,e.x,e.y+32);ctx.fillStyle='#134e4a';ctx.fillText(e.name,e.x,e.y+32);}
 ctx.restore();
}
