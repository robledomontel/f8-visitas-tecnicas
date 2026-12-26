import './painel.css';
import {OWNER, esc, money, today} from './f8-utils.js';

const icons={
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  home:'<path d="m3 10 9-7 9 7v10H3zM9 20v-7h6v7"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  wallet:'<path d="M20 8V5a2 2 0 0 0-2-2H6a3 3 0 1 0 0 6h14v11H6a3 3 0 0 1-3-3V6"/><path d="M21 12h-5a1 1 0 0 0 0 5h5z"/>',
  people:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-5h2a6 6 0 0 1 6 5v2m0-18a4 4 0 0 1 0 8m2 4a5 5 0 0 1 4 5"/>',
  file:'<path d="M6 3h9l4 4v14H5V3zM14 3v5h5M9 12h6m-6 4h4"/>',
  key:'<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 2-2"/>',
  project:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6zm6-3v15m6-12v15"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2"/>',
  check:'<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m9 13 2 2 4-5"/>',
  alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.1"/>',
  pen:'<path d="m15 5 4 4m-16 12 5-1L21 7l-4-4L4 16zM13 21h8"/>',
  next:'<path d="m9 6 6 6-6 6"/>',
  add:'<path d="M12 5v14M5 12h14"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  refresh:'<path d="M20 10a8.5 8.5 0 0 0-15-4L3 9m0-6v6h6m-5 5a8.5 8.5 0 0 0 15 4l2-3m0 6v-6h-6"/>',
  exit:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
  eye:'<path d="M2 12c6-10 14-10 20 0-6 10-14 10-20 0z"/><circle cx="12" cy="12" r="2.7"/>',
  hidden:'<path d="m3 3 18 18M5 8a20 20 0 0 0-3 4c4 6 9 9 15 5M9 5c5-1 9 1 13 7l-2 3"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>'
};
const icon=key=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
const modules=[
  ['openVisits','controle','check','Ficha de Controle'],['openQuotes','orcamentos','file','Orçamentos'],
  ['openFinance','financeiro','wallet','Controle financeiro'],['hubClients','clientes','people','Clientes'],
  ['hubAgenda','agenda','calendar','Agenda e preventivas'],['openProjects','projetos','project','Projetos'],
  ['openSystems','sistemas','key','Senhas'],['hubRecovery','recuperacao','history','Histórico e recuperação']
];
const contracts=[
  ['patio-norte','Pátio Norte','patio-norte-shopping.png'],['shopping-ilha','Shopping da Ilha','shopping-da-ilha.png'],
  ['mirante-peninsula','Mirante da Península','mirante-da-peninsula.webp'],
  ['executive-lake-center','Executive Lake Center','executive-lake-center.jpg']
];
const groups=[
  ['cliente','Clientes','people'],['orcamento','Orçamentos','file'],['agenda','Agenda','calendar'],
  ['visita','Visitas','check'],['contrato','Atendimentos','check']
];
const zone='America/Fortaleza';
const time=()=>new Intl.DateTimeFormat('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
const shortDate=v=>v?.split('-').reverse().join('/');
const count=(n,one,many)=>n+' '+(n===1?one:many);
const join=arr=>arr.filter(Boolean).join(' · ');
const dateLine=day=>new Intl.DateTimeFormat('pt-BR',{timeZone:zone,weekday:'long',day:'numeric',month:'long'}).format(new Date(day+'T12:00:00Z'));
function contractButton([key,label,file]){
  return `<button data-contract="${key}" aria-label="Novo atendimento em ${label}"><img src="/logos/${file}" alt="" width="44" height="26"><span>${label}</span>${icon('add')}</button>`;
}
function frame(){
  return `<header class="mg-head"><div class="mg-row">
    <img class="mg-logo" src="/f8-logo.svg" alt="F8 Soluções em Tecnologia" width="90" height="54">
    <div class="mg-title"><strong>Painel inteligente</strong><span id="mgStamp" role="status">Carregando…</span></div>
    <button id="mgRefresh" aria-label="Atualizar painel" title="Atualizar painel">${icon('refresh')}</button>
    <button class="mg-desktop" data-jump="mgAreas">${icon('grid')}Áreas</button>
    <button id="hubOut">${icon('exit')}Sair</button>
  </div></header>
  <main class="mg-body">
    <section class="mg-banner" id="mgHome">
      <div class="mg-intro"><div><p id="mgDate"></p><h1></h1></div>
        <div class="mg-search" role="search">${icon('search')}<input type="search" id="mgSearch" autocomplete="off" spellcheck="false" maxlength="80" aria-label="Buscar cliente, número ou serviço" placeholder="Buscar cliente, nº ou serviço" aria-controls="mgResults"><button id="mgClear" aria-label="Limpar pesquisa" hidden>${icon('close')}</button></div>
      </div>
      <div class="mg-actions"><button id="mgWork">${icon('add')}Atendimento</button><button id="mgNewQuote">${icon('add')}Orçamento</button><button id="mgBook">${icon('calendar')}Agendar</button></div>
    </section>
    <section id="mgResults" aria-label="Resultados da pesquisa" hidden></section>
    <div id="mgOverview">
      <div class="mg-favs" aria-label="Atendimento rápido"><strong>Atendimento rápido</strong>${contracts.slice(0,2).map(contractButton).join('')}</div>
      <div id="mgError" role="alert" hidden></div>
      <div class="mg-section"><h2>Visão geral</h2><button id="mgPrivacy"></button></div>
      <div class="mg-stats">
        ${[['late','alert','A receber em atraso'],['sent','file','Orçamentos enviados'],['draft','pen','Rascunhos'],['visits','check','Visitas de hoje']].map(([key,i,label])=>`
          <button class="mg-stat" data-stat="${key}"><span><i>${icon(i)}</i>${icon('next')}</span><span>${label}</span><b>—</b><small>Carregando…</small></button>`).join('')}
      </div>
      <div class="mg-panels">
        <section class="mg-panel"><div class="mg-section"><h2>Agenda de hoje</h2><button id="mgToday">Ver agenda ${icon('next')}</button></div>
          <div id="mgDay"><p>Carregando programação…</p></div>
        </section>
        <section class="mg-panel"><div class="mg-section"><h2>Vencimentos</h2><button data-go="financeiro">Financeiro ${icon('next')}</button></div>
          <div class="mg-toggle" role="group" aria-label="Tipo de lançamento"><button data-kind="entrada" aria-pressed="true">A receber</button><button data-kind="saida" aria-pressed="false">A pagar</button></div>
          <div id="mgCash">${[['atrasado','Em atraso'],['hoje','Vencem hoje'],['semana','Próximos 7 dias']].map(([period,label])=>`<button data-period="${period}"><span>${label}<small></small></span><strong>—</strong>${icon('next')}</button>`).join('')}</div>
        </section>
      </div>
    </div>
    <section id="mgAreas" tabindex="-1" aria-label="Áreas do sistema">
      <h2>Áreas do sistema</h2><div class="mg-links">${modules.map(([id,name,i,label])=>`<button id="${id}" data-go="${name}">${icon(i)}<span>${label}</span>${icon('next')}</button>`).join('')}</div>
    </section>
    <dialog id="mgChoose" aria-labelledby="mgChooseTitle"><div class="mg-section"><h2 id="mgChooseTitle">Novo atendimento</h2><button id="mgClose" aria-label="Fechar">${icon('close')}</button></div>
       <div class="mg-contracts"><button data-go="nova"><img src="/logos/arklok.png" alt="" width="44" height="26"><span>Arklok · Nova visita</span>${icon('add')}</button>${contracts.map(contractButton).join('')}</div>
    </dialog>
    <div class="mg-bar" role="navigation" aria-label="Acesso rápido">
      <button data-jump="mgHome">${icon('home')}Início</button><button data-go="agenda">${icon('calendar')}Agenda</button><button data-go="clientes">${icon('people')}Clientes</button><button data-go="financeiro">${icon('wallet')}Financeiro</button><button data-jump="mgAreas">${icon('grid')}Áreas</button>
    </div>
  </main>`;
}

export async function managerPage({el,db,profile,navigate,logout}){
  if(profile?.id!==OWNER||!profile.ativo){el.textContent='Acesso restrito.';return;}
  el.dispose?.();
  el.className='mg';
  el.innerHTML=frame();
  const $=sel=>el.querySelector(sel),all=sel=>el.querySelectorAll(sel);
  const doc=el.ownerDocument,w=doc.defaultView;
  const privacyKey='f8:ocultar-valores:'+profile.id;
  let hidden=false, kind='entrada', data=null, stop=false, pending=false, updated=0;
  let debounce,searchId=0,reader,loader;
  try{hidden=w.localStorage.getItem(privacyKey)==='1';}catch{}
  const active=()=>!stop&&el.isConnected;
  const cancelSearch=()=>{w.clearTimeout(debounce);reader?.abort();searchId++;};
  el.dispose=()=>{
    stop=true;cancelSearch();loader?.abort();
    w.clearInterval(tick);doc.removeEventListener('visibilitychange',resume);
    w.removeEventListener('online',refresh);
  };
  const go=(route,options)=>{
    if(!active())return;
    if($('#mgChoose').open)$('#mgChoose').close();
    el.dispose();
    return navigate(route,options);
  };
  const jump=target=>{
    const section=$(target);
    section?.scrollIntoView?.({block:'start'});
    if(target==='#mgAreas')section.focus({preventScroll:true});
  };
  all('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
  all('[data-jump]').forEach(b=>b.onclick=()=>{resetSearch();jump('#'+b.dataset.jump);});
  all('[data-contract]').forEach(b=>b.onclick=()=>go('contrato',{category:b.dataset.contract,newRecord:true}));
  $('#mgWork').onclick=()=>$('#mgChoose').showModal();
  $('#mgClose').onclick=()=>$('#mgChoose').close();
  $('#mgNewQuote').onclick=()=>go('orcamentos',{newRecord:true});
  $('#mgBook').onclick=()=>go('agenda',{newRecord:true});
  $('#mgToday').onclick=()=>go('agenda',{scope:'hoje'});
  $('#hubOut').onclick=async()=>{el.dispose();await logout();};
  $('#mgRefresh').onclick=()=>refresh();
  $('#mgPrivacy').onclick=()=>{
    hidden=!hidden;
    try{w.localStorage.setItem(privacyKey,hidden?'1':'0');}catch{}
    showMoney();
  };
  all('[data-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;showMoney();});
  all('[data-period]').forEach(b=>b.onclick=()=>go('financeiro',{type:kind,scope:b.dataset.period}));
  $('[data-stat=late]').onclick=()=>go('financeiro',{type:'entrada',scope:'atrasado'});
  for(const [key,status] of [['sent','Enviado'],['draft','Rascunho']]){
    $('[data-stat='+key+']').onclick=()=>go('orcamentos',{status});
  }
  $('[data-stat=visits]').onclick=()=>go('visitasHoje');

  function headline(){
    const h=Number(time().slice(0,2));
    const name=profile.nome?.trim().split(/\s+/)[0];
    $('h1').textContent=(h<12?'Bom dia':h<18?'Boa tarde':'Boa noite')+(name?', '+name:'');
    $('#mgDate').textContent=dateLine(data?.dia||today());
  }
  function stat(key,value,hint){
    const node=$('[data-stat='+key+']');
    node.querySelector('b').textContent=value;
    node.querySelector('small').textContent=hint;
  }
  function showMoney(){
    $('#mgPrivacy').setAttribute('aria-label',hidden?'Mostrar valores no painel':'Ocultar valores no painel');
    $('#mgPrivacy').innerHTML=icon(hidden?'hidden':'eye')+(hidden?'Mostrar valores':'Ocultar valores');
    all('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
    if(!data)return;
    const amount=v=>hidden?'••••':money(v);
    const total=(type,period)=>data.caixa.find(x=>x.tipo===type&&x.periodo===period)||{quantidade:0,valor:0};
    const overdue=total('entrada','atrasado');
    stat('late',amount(overdue.valor),count(overdue.quantidade,'recebimento','recebimentos'));
    all('[data-period]').forEach(b=>{
      const item=total(kind,b.dataset.period);
      b.querySelector('small').textContent=count(item.quantidade,'lançamento','lançamentos');
      b.querySelector('strong').textContent=amount(item.valor);
    });
  }
  function openItem(r){
    if(r.destino==='contrato'&&contracts.some(([key])=>key===r.categoria))return go('contrato',{category:r.categoria,id:r.id});
    const target={cliente:'clientes',orcamento:'orcamentos',visita:'nova',agenda:'agenda'}[r.destino];
    if(target)return go(target,{id:r.id});
  }
  function showDay(){
    const day=$('#mgDay');
    const expanded=day.querySelector('details')?.open;
    const current=JSON.stringify([data.atrasadas,data.hoje,data.proxima]);
    if(day.lastSchedule===current)return;
    day.lastSchedule=current;
    const task=(t,index)=>{
      const name=t.nome||contracts.find(([key])=>key===t.categoria)?.[1];
      return `<button class="mg-task" data-task="${index}"><time>${esc(t.hora?.slice(0,5)||'—')}</time><span><strong>${esc(t.titulo)}</strong><small>${esc(name)}</small></span>${icon('next')}</button>`;
    };
    const tasks=data.hoje;
    day.innerHTML=(data.atrasadas?`<button id="mgOverdue">${icon('alert')}${count(data.atrasadas,'agendamento em atraso','agendamentos em atraso')}${icon('next')}</button>`:'')+
      (tasks.length?tasks.slice(0,4).map(task).join(''):'<p class="mg-empty">Nenhuma atividade para hoje.</p>')+
      (tasks.length>4?`<details ${expanded?'open':''}><summary>Mais ${count(tasks.length-4,'atividade','atividades')}</summary>${tasks.slice(4).map((r,i)=>task(r,i+4)).join('')}</details>`:'')+
      (data.proxima?`<p class="mg-upcoming">Próximo compromisso · ${esc(shortDate(data.proxima.data))}</p>${task(data.proxima,-1)}`:'');
    if(data.atrasadas)$('#mgOverdue').onclick=()=>go('agenda',{scope:'atrasadas'});
    day.querySelectorAll('[data-task]').forEach(b=>{
      const entry=b.dataset.task==='-1'?data.proxima:tasks[Number(b.dataset.task)];
      b.onclick=()=>openItem(entry);
    });
  }
  function render(){
    headline();showMoney();
    const q=data.propostas;
    stat('sent',q.enviados,q.vencidos?q.vencidos+' com validade vencida':'Aguardando resposta');
    stat('draft',q.rascunhos,q.rascunhos?'Continuar edição':'Ver orçamentos');
    stat('visits',data.visitas,'Arklok · '+count(data.concluidas,'concluída','concluídas'));
    showDay();
  }

  async function read(fn,args,ctrl){
    const request=db.rpc(fn,args);
    const {data,error}=await (request.abortSignal?request.abortSignal(ctrl.signal):request);
    if(error?.code==='42501'&&active()){
      el.dispose();
      el.innerHTML='<main class="mg-body"><p role="alert">Acesso restrito. Entre novamente.</p><button>Sair</button></main>';
      $('button').onclick=logout;
    }
    if(error||!data)throw new Error('Falha na consulta');
    return data;
  }
  async function refresh(){
    if(pending||!active()||doc.hidden)return;
    pending=true;
    loader=new AbortController();
    $('#mgRefresh').disabled=true;
    const deadline=w.setTimeout(()=>loader.abort(),15000);
    try{
      const next=await read('f8_painel_gestor',{},loader);
      if(!active())return;
      data=next;updated=Date.now();render();
      $('#mgError').hidden=true;
      $('#mgStamp').textContent='Atualizado às '+time();
    }catch{
      if(!active())return;
      $('#mgStamp').textContent=data?'Dados anteriores':'Sem atualização';
      if(!data){
        all('.mg-stat small').forEach(s=>s.textContent='Ver lista');
        $('#mgDay').innerHTML='<p>Abra a agenda para consultar.</p>';
      }
      const box=$('#mgError');box.hidden=false;
      box.innerHTML='<span>'+(data?'Sem atualização. Mantive os dados das '+new Intl.DateTimeFormat('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(updated)+'.':'Não foi possível carregar os indicadores. Os atalhos continuam disponíveis.')+'</span><button>Tentar novamente</button>';
      box.querySelector('button').onclick=()=>refresh();
    }finally{
      w.clearTimeout(deadline);pending=false;
      if(active())$('#mgRefresh').disabled=false;
    }
  }

  const input=$('#mgSearch'),results=$('#mgResults');
  function resetSearch(){
    cancelSearch();input.value='';results.hidden=true;results.replaceChildren();
    $('#mgOverview').hidden=false;$('#mgClear').hidden=true;
  }
  $('#mgClear').onclick=()=>{resetSearch();input.focus();};
  input.onkeydown=e=>{
    if(e.key==='Escape'){resetSearch();return;}
    if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.focus();}
  };
  input.oninput=()=>{
    cancelSearch();
    const term=input.value.trim(),id=searchId;
    if(!term)return resetSearch();
    results.hidden=false;$('#mgClear').hidden=false;$('#mgOverview').hidden=true;
    if(term.length<2&&!/^\d$/.test(term)){
      results.innerHTML='<p role="status">Digite pelo menos duas letras ou um número.</p>';return;
    }
    results.innerHTML='<p role="status">Buscando…</p>';
    debounce=w.setTimeout(async()=>{
      const ctrl=reader=new AbortController();
      const deadline=w.setTimeout(()=>ctrl.abort(),12000);
      try{
        const records=await read('f8_busca_painel',{p_termo:term},ctrl);
        if(!active()||searchId!==id)return;
        results.innerHTML=records.length?'<p role="status">Até cinco resultados por área</p>':'<p role="status">Nenhum resultado. Tente outro nome, número ou serviço.</p>';
        for(const [kind,label,i] of groups){
          const matches=records.filter(x=>x.destino===kind);
          if(!matches.length)continue;
          const list=doc.createElement('section');
          list.innerHTML=`<h2>${label}</h2>`+matches.map(r=>`<button>${icon(i)}<span><strong>${esc(r.titulo)}</strong><small>${esc(join([r.detalhe,shortDate(r.data)]))}</small></span>${icon('next')}</button>`).join('');
          list.querySelectorAll('button').forEach((b,n)=>b.onclick=()=>openItem(matches[n]));
          results.append(list);
        }
      }catch{
        if(active()&&searchId===id){
          results.innerHTML='<p role="alert">Não foi possível pesquisar.</p><button>Tentar novamente</button>';
          results.querySelector('button').onclick=()=>input.oninput();
        }
      }finally{w.clearTimeout(deadline);}
    },260);
  };
  function resume(){if(!doc.hidden&&(Date.now()-updated>30000||data?.dia!==today()))void refresh();}
  const tick=w.setInterval(refresh,60000);
  doc.addEventListener('visibilitychange',resume);
  w.addEventListener('online',refresh);
  headline();showMoney();
  await refresh();
}
