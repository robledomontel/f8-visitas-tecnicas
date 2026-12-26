import {allRows,versioned,archive,today,result,showError} from './f8-utils.js';
import {bindDraft} from './drafts.js';

const ROBLEDO_ID='922c325a-19c7-45fc-958a-8c7e561a9a73';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const numeric=v=>Math.max(0,Number(v)||0);
const total=q=>Math.max(0,(q.itens||[]).reduce((a,i)=>a+numeric(i.quantidade)*numeric(i.valor),0)-numeric(q.desconto)+numeric(q.acrescimo));
const capitalizeClient=v=>String(v??'').replace(/^(\s*)(\S)/u,(_,space,first)=>space+first.toLocaleUpperCase('pt-BR'));
const date=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';



const quoteDate=q=>String(q.data||q.criado_em||'').slice(0,10);
function periodRows(rows,period,year,month,start,end){return rows.filter(q=>{const d=quoteDate(q);if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return period==='all';if(period==='year')return d.slice(0,4)===year;if(period==='month')return d.slice(0,7)===year+'-'+month;if(period==='range')return (!start||d>=start)&&(!end||d<=end);return true;});}
function trendChart(rows,period){const buckets=new Map(),daily=period==='month';rows.forEach(q=>{const d=quoteDate(q);if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return;const k=daily?d:d.slice(0,7);buckets.set(k,(buckets.get(k)||0)+total(q));});const keys=[...buckets.keys()].sort();if(!keys.length)return '<p class="muted">Sem dados para o período selecionado.</p>';const max=Math.max(1,...buckets.values());return '<div style="display:flex;align-items:end;gap:8px;overflow-x:auto;padding:12px 0" role="img" aria-label="Evolução dos orçamentos">'+keys.map(k=>'<div style="flex:1 0 65px;text-align:center"><small>'+money(buckets.get(k))+'</small><div style="height:120px;display:flex;align-items:end;justify-content:center"><div style="width:75%;height:'+Math.max(3,buckets.get(k)/max*115)+'px;background:#2479d8;border-radius:5px 5px 0 0"></div></div><small>'+(daily?k.slice(8,10):k.slice(5)+'/'+k.slice(2,4))+'</small></div>').join('')+'</div>';}

function quoteDashboard(rows,selectedStatus="Todos",period="all",year="",month="",start="",end=""){
 const active=periodRows(rows.filter(q=>!q.excluido_em),period,year,month,start,end);
 const statuses=['Aprovado','Enviado','Rascunho','Recusado'];
 const stats=statuses.map(status=>({status,items:active.filter(q=>q.status===status)})).map(s=>({...s,count:s.items.length,value:s.items.reduce((sum,q)=>sum+total(q),0)}));
 const overall=active.reduce((sum,q)=>sum+total(q),0);
 const decided=stats.filter(s=>s.status!=='Rascunho').reduce((n,s)=>n+s.count,0);
 const approved=stats[0].count;
 const conversion=decided?approved/decided*100:0;
 const palette={'Aprovado':'#14875b','Enviado':'#2479d8','Rascunho':'#b27a18','Recusado':'#c44b4b'};
 return `<section class="box" aria-label="Dashboard comercial" style="margin:18px 0;padding:20px">
 <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h2 style="margin:0">Dashboard de orçamentos</h2><p class="muted" style="margin:5px 0">Dados ativos · atualização automática a cada 30 segundos</p></div><button type="button" class="ghost" id="refreshQuoteDashboard">Atualizar agora</button></div>
 <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:16px 0">
 <label>Período<select id="quotePeriod"><option value="all" ${period==='all'?'selected':''}>Todo o histórico</option><option value="month" ${period==='month'?'selected':''}>Mês</option><option value="year" ${period==='year'?'selected':''}>Ano</option><option value="range" ${period==='range'?'selected':''}>Intervalo de datas</option></select></label>
 ${(period==='month'||period==='year')?`<label>Ano<input id="quoteYear" type="number" min="2000" max="2100" value="${esc(year)}"></label>`:''}
 ${period==='month'?`<label>Mês<select id="quoteMonth">${Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=>`<option value="${m}" ${month===m?'selected':''}>${m}</option>`).join('')}</select></label>`:''}
 ${period==='range'?`<label>De<input id="quoteStart" type="date" value="${esc(start)}"></label><label>Até<input id="quoteEnd" type="date" value="${esc(end)}"></label>`:''}
 </div>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px;margin:18px 0">
 <button type="button" data-quote-filter="Todos" aria-pressed="${selectedStatus==='Todos'}" class="row" style="display:block;padding:14px;text-align:left;cursor:pointer;color:#172536;background:#fff;outline:${selectedStatus==='Todos'?'2px solid #2479d8':'none'}"><small>Total orçado</small><h3 style="margin:8px 0">${money(overall)}</h3><small>${active.length} orçamentos</small></button>
 ${stats.map(s=>`<button type="button" data-quote-filter="${s.status}" aria-pressed="${selectedStatus===s.status}" class="row" style="display:block;padding:14px;text-align:left;cursor:pointer;color:#172536;background:#fff;border-top:3px solid ${palette[s.status]};outline:${selectedStatus===s.status?'2px solid #2479d8':'none'}"><small>${s.status}s</small><h3 style="margin:8px 0">${money(s.value)}</h3><small>${s.count} orçamentos</small></button>`).join('')}
 <div class="row" style="display:block;padding:14px"><small>Taxa de aprovação</small><h3 style="margin:8px 0">${conversion.toLocaleString('pt-BR',{maximumFractionDigits:1})}%</h3><small>${approved} de ${decided} enviados ou decididos</small></div>
 </div>
 <h3 style="margin:8px 0">Evolução por período</h3>
 ${trendChart(selectedStatus==='Todos'?active:active.filter(q=>q.status===selectedStatus),period)}
 <h3 style="margin:8px 0">Distribuição dos valores</h3>
 ${stats.map(s=>`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:10px"><span>${s.status}</span><strong>${money(s.value)}</strong></div><div style="height:10px;background:#dfe6ed;border-radius:8px;overflow:hidden"><div style="height:100%;width:${overall?Math.min(100,s.value/overall*100):0}%;background:${palette[s.status]}"></div></div></div>`).join('')}
 <p class="muted" style="margin-bottom:0">Aprovação não significa recebimento. Valores incluem itens, descontos e acréscimos.</p></section>`;
}

export async function quotesPage({db,el,profile,back,onVisit,onFinance,onSchedule,initial}){
  if(profile.id!==ROBLEDO_ID){el.innerHTML='<p class="notice">Acesso não autorizado.</p>';return}
  el.dispose?.();
  const view=el.ownerDocument.defaultView;
  let timer=null, disposed=false;
  const stopRefresh=()=>{
    if(timer!==null)view.clearInterval(timer);
    timer=null;
  };
  el.dispose=()=>{disposed=true;stopRefresh();};
  const active=()=>!disposed&&el.isConnected;
  const columns='*,clientes(excluido_em)';
  const readQuotes=()=>allRows(()=>db.from('orcamentos_f8').select(columns)
    .is('excluido_em',null).order('criado_em',{ascending:false}).order('id'));
  let rows;
  try{rows=await readQuotes();}
  catch{
    if(!active())return;
    el.innerHTML='<p class="notice">Não foi possível carregar os orçamentos.</p><button id="retryQuotes">Tentar novamente</button>';
    el.querySelector('#retryQuotes').onclick=()=>quotesPage({db,el,profile,back,onVisit,onFinance,onSchedule,initial});
    return;
  }
  if(!active())return;
  let refreshing=false;
  let selectedStatus=['Enviado','Rascunho'].includes(initial?.status)?initial.status:'Todos';
  let searchTerm="";
  let period="all",year=String(new Date().getFullYear()),month=String(new Date().getMonth()+1).padStart(2,"0"),start="",end="";
  const filteredByPeriod=()=>periodRows(rows,period,year,month,start,end);
  const dashboardHtml=()=>quoteDashboard(rows,selectedStatus,period,year,month,start,end);
  function bindDashboard(){const panel=el.querySelector("#quoteDashboard");if(!panel)return;panel.querySelector("#refreshQuoteDashboard").onclick=refreshDashboard;panel.querySelectorAll("[data-quote-filter]").forEach(button=>button.onclick=()=>{selectedStatus=button.dataset.quoteFilter;list(searchTerm);});const change=(id,cb)=>{const input=panel.querySelector(id);if(input)input.onchange=e=>{cb(e.target.value);list(searchTerm)}};change('#quotePeriod',v=>period=v);change('#quoteYear',v=>year=v);change('#quoteMonth',v=>month=v);change('#quoteStart',v=>start=v);change('#quoteEnd',v=>end=v);}
  async function refreshDashboard(){
    const panel=el.querySelector('#quoteDashboard');
    if(refreshing||!active()||!panel)return;
    refreshing=true;
    try{
      const latest=await readQuotes();
      // A refresh started before an edit must not undo a newer save.
      if(!active()||!panel.isConnected)return;
      rows=latest;
      panel.innerHTML=dashboardHtml();
      bindDashboard();
      renderQuoteList();
    }catch{
      if(!active()||!panel.isConnected)return;
      const notice=panel.querySelector('.quoteRefreshError')||document.createElement('p');
      notice.className='quoteRefreshError notice';
      notice.textContent='Não foi possível atualizar. Os últimos valores permanecem visíveis.';
      panel.append(notice);
    }finally{refreshing=false;}
  }
  function startRefresh(){
    if(timer!==null||!active())return;
    timer=view.setInterval(()=>{
      if(!active())return stopRefresh();
      if(!el.ownerDocument.hidden)return refreshDashboard();
    },30000);
  }
  function renderQuoteList(){
    const term=searchTerm.toLowerCase().trim();
    const filtered=filteredByPeriod().filter(q=>(selectedStatus==='Todos'||q.status===selectedStatus)
      &&(q.cliente+' '+q.numero+' '+q.projeto+(q.clientes?.excluido_em?' cliente arquivado':'')).toLowerCase().includes(term));
    const day=today();
    const expired=q=>q.status==='Enviado'&&q.validade&&q.validade<day;
    if(selectedStatus==='Enviado')filtered.sort((a,b)=>Number(!!expired(b))-Number(!!expired(a)));
    const target=el.querySelector('.quoteList');if(!target)return;
    target.innerHTML=filtered.map(q=>`<article class="row quoteRow"><div><b>#${esc(q.numero)} · ${esc(q.cliente)}</b><span>${esc(q.projeto||'Sem título')} · ${date(q.data)} · ${esc(q.status)}</span>${expired(q)?`<span class="expense">Validade vencida em ${date(q.validade)}</span>`:''}${q.clientes?.excluido_em?'<span class="notice" style="display:block;width:fit-content;padding:4px 8px;margin-top:6px">Cliente arquivado</span>':''}</div><div class="actions"><strong>${money(total(q))}</strong>${onSchedule&&selectedStatus==='Enviado'&&q.cliente_id&&!q.clientes?.excluido_em?`<button data-return="${q.id}" class="ghost">Agendar retorno</button>`:''}<button data-edit="${q.id}" class="ghost">Abrir</button></div></article>`).join('')||'<p class="notice">Nenhum orçamento encontrado para o filtro selecionado.</p>';
    target.querySelectorAll('[data-return]').forEach(b=>b.onclick=()=>{
      const q=filtered.find(r=>r.id===b.dataset.return);
      if(q&&active())return onSchedule({cliente_id:q.cliente_id,titulo:'Retorno do orçamento #'+q.numero+(q.projeto?' · '+q.projeto:'')});
    });
    target.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>form(rows.find(q=>q.id===b.dataset.edit)));
  }
  function list(query=searchTerm){
    if(!active())return;
    searchTerm=query;
    
    el.innerHTML=`<div class="welcome"><div><h1>Orçamentos</h1><p class="muted">Propostas comerciais da F8</p></div><button id="newQuote" class="primary">+ Novo orçamento</button></div>
      <div id="quoteDashboard">${dashboardHtml()}</div><div class="quoteDestination" style="scroll-margin-top:95px">${selectedStatus!=='Todos'?`<div class="inline"><b>Filtro ativo · ${esc(selectedStatus)}</b><button type="button" class="ghost" id="clearQuoteStatus">Todos os orçamentos</button></div>`:''}</div><div class="quoteToolbar"><input id="quoteSearch" aria-label="Buscar orçamento" placeholder="Buscar cliente, projeto ou número" value="${esc(query)}"></div>
      <div class="quoteList"></div>`;
    bindDashboard();
    renderQuoteList();
    startRefresh();
    const reset=el.querySelector('#clearQuoteStatus');
    if(reset)reset.onclick=()=>{selectedStatus='Todos';list(searchTerm)};
    el.querySelector('#newQuote').onclick=()=>form();
    el.querySelector('#quoteSearch').oninput=e=>{searchTerm=e.target.value;renderQuoteList()};

  }
  async function form(q){
    stopRefresh();
    el.innerHTML='<p role="status">Carregando orçamento…</p>';
    const clients=[],archived=[];
    const loadError=(msg)=>{
      if(!active())return;
      el.innerHTML='<p role="alert"></p><button id="retryClients">Tentar novamente</button> <button class="ghost" id="returnQuotes">Voltar</button>';
      el.querySelector('p').textContent=msg;
      el.querySelector('#retryClients').onclick=()=>form(q);
      el.querySelector('#returnQuotes').onclick=()=>list();
    };
    try{
      for(let start=0;;start+=500){
        const data=result(await db.from('clientes').select('id,nome,documento,telefone,email,excluido_em')
          .order('nome').order('id').range(start,start+499));
        if(!active())return;
        for(const c of data)(c.excluido_em?archived:clients).push(c);
        if(data.length<500)break;
      }
    }catch{return loadError('Não foi possível carregar os clientes.');}
    const fresh=!q;
    let next=String(Math.max(0,...rows.map(r=>Number(r.numero)||0))+1).padStart(6,'0');if(fresh&&db.rpc){try{next=result(await db.rpc('f8_proximo_orcamento'));}catch{return loadError('Não foi possível reservar o número.');}}
    if(!active())return;
    q=q||{numero:next,cliente:'',documento:'',telefone:'',email:'',data:today(),validade:'',projeto:'',status:'Rascunho',itens:[{descricao:'',quantidade:'',valor:''}],desconto:0,acrescimo:0,pagamento:'',observacoes:''};
    const savedPay=String(q.pagamento||''),payType=/^Crédito/i.test(savedPay)?'Crédito':(/^Débito/i.test(savedPay)?'Débito':(/^Pix/i.test(savedPay)?'Pix':'')),savedInstallment=(savedPay.match(/(\d+)x/i)||[])[1]||'1';
    el.innerHTML=`<div class="welcome"><div><h1>${fresh?'Novo orçamento':'Orçamento #'+esc(q.numero)}</h1><p class="muted">F8 Soluções em Tecnologia</p></div><button class="ghost" id="backQuotes">Voltar</button></div>
      <form id="quoteForm" class="quoteForm">
      <section class="quoteClientPicker"><label>Buscar cliente cadastrado<input id="clientSearch" type="search" autocomplete="off" placeholder="Digite o nome ou CPF/CNPJ"></label><div id="clientMatches" class="clientMatches"></div><p class="muted">Selecione um cliente ou preencha os dados abaixo para criar um cadastro ao salvar.</p><p id="clientLinkNotice" role="status" class="notice" hidden></p></section>
      <div class="form"><label>Número<input name="numero" required readonly maxlength="50" value="${esc(q.numero)}"></label>
      <label>Status<select name="status">${['Rascunho','Enviado','Aprovado','Recusado'].map(s=>`<option ${q.status===s?'selected':''}>${s}</option>`).join('')}</select></label>
      <label>Cliente / Empresa<input name="cliente" required maxlength="200" autocapitalize="sentences" value="${esc(capitalizeClient(q.cliente))}"></label>
      <label>CPF / CNPJ<input name="documento" maxlength="100" value="${esc(q.documento)}"></label>
      <label>Telefone / WhatsApp<input name="telefone" maxlength="100" value="${esc(q.telefone)}"></label>
      <label>E-mail<input name="email" type="email" maxlength="250" value="${esc(q.email)}"></label>
      <label>Data<input name="data" type="date" required value="${esc(q.data)}"></label>
      <label>Validade<input name="validade" type="date" value="${esc(q.validade)}"></label>
      <label class="wide">Título ou projeto<input name="projeto" maxlength="250" value="${esc(q.projeto)}"></label></div>
      <section class="quoteItems"><h2>Produtos e serviços</h2><div id="quoteItems"></div><button type="button" id="addQuoteItem" class="ghost">+ Adicionar item</button></section>
      <div class="form"><label>Desconto (R$)<input name="desconto" type="number" min="0" step="0.01" value="${esc(q.desconto)}"></label>
      <label>Acréscimo (R$)<input name="acrescimo" type="number" min="0" step="0.01" value="${esc(q.acrescimo)}"></label>
      <label>Condição de pagamento<select id="paymentType" required><option value="">Selecione</option>${['Pix','Débito','Crédito'].map(p=>`<option value="${p}" ${payType===p?'selected':''}>${p}</option>`).join('')}</select></label><label id="installmentField" style="${payType==='Crédito'?'':'display:none'}">Parcelamento<select id="installments">${Array.from({length:10},(_,i)=>i+1).map(n=>`<option value="${n}" ${String(n)===savedInstallment?'selected':''}>${n}x</option>`).join('')}</select></label><input type="hidden" name="pagamento" id="paymentValue" value="${esc(savedPay)}">
      <label class="wide">Observações<textarea name="observacoes" maxlength="5000">${esc(q.observacoes)}</textarea></label></div>
      <div class="quoteSummary"><span>Total</span><strong id="quoteTotal">R$ 0,00</strong></div>
      <div class="actions quoteActions">${fresh?'':`<button type="button" id="deleteQuote" class="danger">Excluir</button><button type="button" id="printQuote" class="ghost">Compartilhar PDF</button>`}<button type="button" class="ghost" id="cancelQuote">Cancelar</button><button id="saveQuote">Salvar orçamento</button></div><p id="quoteMessage" role="alert"></p></form>`;
    const f=el.querySelector('#quoteForm'),items=el.querySelector('#quoteItems'),message=el.querySelector('#quoteMessage'),paymentType=el.querySelector('#paymentType'),installmentField=el.querySelector('#installmentField'),installments=el.querySelector('#installments'),paymentValue=el.querySelector('#paymentValue');
    let selectedClientId=q.cliente_id||null;
    const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('pt-BR');
    const digits=v=>String(v||'').replace(/\D/g,'');
    const search=el.querySelector('#clientSearch'),matches=el.querySelector('#clientMatches');
    const linkNotice=el.querySelector('#clientLinkNotice');
    const originalArchived=archived.some(c=>c.id===q.cliente_id);
    let reviewLink=false;
    function linkStatus(){
      linkNotice.textContent=reviewLink
        ?'O cadastro do rascunho mudou ou não está disponível. Selecione o cliente novamente ou revise o nome e o documento.'
        :originalArchived&&selectedClientId===q.cliente_id
          ?'Cliente arquivado. Para trocar o vínculo, confira o CPF/CNPJ e selecione o cadastro ativo. Você também pode restaurar o cadastro no Histórico.'
          :'';
      linkNotice.hidden=!linkNotice.textContent;
    }
    function sameIdentity(name,doc){
      return normalize(name)===normalize(f.elements.cliente.value)&&digits(doc)===digits(f.elements.documento.value);
    }
    linkStatus();
    function showMatches(){
      const term=normalize(search.value),doc=digits(search.value);
      if(!term){matches.replaceChildren();matches.hidden=true;return}
      matches.hidden=false;
      const found=clients.filter(c=>normalize(c.nome).includes(term)||(doc&&digits(c.documento).includes(doc)));
      matches.innerHTML=found.slice(0,20).map(c=>`<button type="button" class="ghost" data-client="${esc(c.id)}">${esc(capitalizeClient(c.nome))}${c.documento?` · ${esc(c.documento)}`:''}</button>`).join('')||'<p>Nenhum cliente encontrado. Preencha os dados abaixo para cadastrar.</p>';
      if(found.length>20)matches.insertAdjacentHTML('beforeend','<p class="muted">Digite mais detalhes para filtrar os clientes.</p>');
      matches.querySelectorAll('[data-client]').forEach(button=>button.onclick=()=>{
        const client=clients.find(c=>c.id===button.dataset.client);selectedClientId=client.id;
        for(const [field,key] of [['cliente','nome'],['documento','documento'],['telefone','telefone'],['email','email']])f.elements[field].value=field==='cliente'?capitalizeClient(client[key]):client[key]||'';
        search.value=client.nome;matches.replaceChildren();matches.hidden=true;
        reviewLink=false;linkStatus();draft.save();
      });
    }
    search.oninput=showMatches;showMatches();
    for(const field of ['cliente','documento'])f.elements[field].addEventListener('input',()=>{selectedClientId=null;reviewLink=false;linkStatus();});
    f.elements.cliente.addEventListener('input',event=>{
      const input=event.target,start=input.selectionStart,end=input.selectionEnd,value=capitalizeClient(input.value);
      if(value!==input.value){input.value=value;input.setSelectionRange(start,end)}
    });
    function syncPayment(){installmentField.style.display=paymentType.value==='Crédito'?'grid':'none';paymentValue.value=paymentType.value==='Crédito'?`Crédito - ${installments.value}x`:paymentType.value}
    paymentType.onchange=syncPayment;installments.onchange=syncPayment;syncPayment();
    function addItem(i={descricao:'',quantidade:'',valor:''}){
      const line=document.createElement('div');line.className='quoteItem';
      line.innerHTML=`<input class="itemDesc" aria-label="Descrição" placeholder="Descrição do serviço ou produto" required maxlength="1000" value="${esc(i.descricao)}"><input class="itemQty" aria-label="Quantidade" type="number" min="0.01" step="0.01" required value="${esc(i.quantidade)}"><input class="itemPrice" aria-label="Valor unitário" type="number" min="0" step="0.01" required value="${esc(i.valor)}"><button type="button" class="ghost" aria-label="Remover item">×</button>`;
      line.querySelector('button').onclick=()=>{line.remove();calculate();draft.save()};items.append(line);calculate();
    }
    function getItems(){return [...items.children].map(x=>({descricao:x.querySelector('.itemDesc').value.trim(),quantidade:Number(x.querySelector('.itemQty').value),valor:Number(x.querySelector('.itemPrice').value)}))}
    function calculate(){el.querySelector('#quoteTotal').textContent=money(total({itens:getItems(),desconto:f.elements.desconto.value,acrescimo:f.elements.acrescimo.value}))}
    q.itens.forEach(addItem);calculate();
    const draft=bindDraft(f,'orcamento:'+(q.id||'novo'),{
      collect:()=>({campos:Object.fromEntries(new FormData(f)),itens:getItems(),clienteId:selectedClientId,reviewLink}),
      apply:values=>{
        for(const [key,value] of Object.entries(values.campos||{})){
          // Keep the server reservation for this form, including when reopening an old draft.
          if(key!=='numero'&&f.elements[key])f.elements[key].value=value;
        }
        items.replaceChildren();(values.itens||[]).forEach(addItem);
        const pay=values.campos?.pagamento||'';
        paymentType.value=pay.startsWith('Crédito')?'Crédito':pay;
        installments.value=(pay.match(/(\d+)x/)||[])[1]||'1';
        syncPayment();
        const previous=sameIdentity(q.cliente,q.documento)?q.cliente_id:null;
        const id=Object.hasOwn(values,'clienteId')?values.clienteId:previous;
        const client=clients.find(c=>c.id===id);
        // Legacy drafts can keep an existing relationship, never infer a new one by name.
        const valid=client&&sameIdentity(client.nome,client.documento);
        selectedClientId=(valid||(originalArchived&&id===previous))?id:null;
        reviewLink=Boolean(values.reviewLink||id&&!selectedClientId);
        search.value=valid?client.nome:'';
        matches.replaceChildren();matches.hidden=true;
        linkStatus();calculate();
      }
    });
    f.oninput=calculate;el.querySelector('#addQuoteItem').onclick=()=>{addItem({descricao:'',quantidade:'',valor:''});const newLine=items.lastElementChild;for(const input of newLine.querySelectorAll('input')){input.value='';input.setAttribute('autocomplete','off');}calculate();newLine.querySelector('.itemDesc').focus();};
    el.querySelector('#backQuotes').onclick=()=>list();el.querySelector('#cancelQuote').onclick=()=>list();
    f.onsubmit=async e=>{
      e.preventDefault();if(!items.children.length){message.textContent='Adicione pelo menos um item.';return}
      const fields=Object.fromEntries(new FormData(f).entries());
      const doc=digits(fields.documento);
      const collision=!selectedClientId&&archived.some(c=>
        doc&&digits(c.documento)===doc ||
        normalize(c.nome)===normalize(fields.cliente)&&(!doc||!digits(c.documento)));
      if(reviewLink||collision){
        message.textContent=collision
          ?'Há um cadastro arquivado com esses dados. Selecione um cliente ativo ou restaure o cadastro antes de salvar.'
          :'Confirme o cliente do rascunho antes de salvar.';
        search.focus();return;
      }
      const payload={...fields,cliente:capitalizeClient(fields.cliente.trim()),documento:fields.documento.trim(),cliente_id:selectedClientId,itens:getItems(),desconto:numeric(fields.desconto),acrescimo:numeric(fields.acrescimo),validade:fields.validade||null};
      const button=el.querySelector('#saveQuote');button.disabled=true;message.textContent='';
      try{
      const result=fresh?await db.from('orcamentos_f8').insert(payload).select(columns).single():await versioned(db.from('orcamentos_f8').update(payload).eq('id',q.id),q).select(columns).single();
      button.disabled=false;
      if(result.error||!result.data){message.textContent=result.error?.message||'Não foi possível salvar. Confira os dados e tente novamente.';return}
      draft.clear();rows=fresh?[result.data,...rows]:rows.map(x=>x.id===q.id?result.data:x);list();
      }catch(error){message.textContent='Não foi possível salvar. Tente novamente.'}finally{button.disabled=false}
    };
    if(!fresh){
      const panel=document.createElement('section');panel.className='integrationPanel';panel.innerHTML=`<h2>Próximas etapas</h2><p>As ações usam a versão salva. Salve a aprovação e as alterações antes de continuar. Criar previsão não registra recebimento.</p><label>Data da visita / primeiro vencimento<input type="date" id="workflowDate" required value="${today()}"></label><label>Parcelas mensais<input id="workflowParts" type="number" min="1" max="120" value="1"></label><div class="actions"><button type="button" id="quoteVisit">Criar / abrir visita</button><button type="button" id="quoteReceivable">Gerar contas a receber</button></div><p role="status" id="workflowMessage"></p>`;f.after(panel);panel.querySelector('#quoteVisit').onclick=()=>runWorkflow('f8_visita_orcamento');panel.querySelector('#quoteReceivable').onclick=()=>runWorkflow('f8_faturar_orcamento');async function runWorkflow(name){const date=panel.querySelector('#workflowDate').value,parts=Number(panel.querySelector('#workflowParts').value);if(!date||!Number.isInteger(parts)||parts<1||parts>120){panel.querySelector('[role]').textContent='Confira a data e o parcelamento.';return;}panel.querySelectorAll('button').forEach(b=>b.disabled=true);try{const args=name==='f8_visita_orcamento'?{p_id:q.id,p_data:date}:{p_id:q.id,p_vencimento:date,p_parcelas:parts};const value=result(await db.rpc(name,args));panel.querySelector('[role]').textContent=name==='f8_visita_orcamento'?'Visita vinculada.':'Previsões criadas no financeiro.';if(name==='f8_visita_orcamento'&&onVisit)onVisit(value);else if(onFinance)onFinance();}catch(error){showError(panel.querySelector('[role]'),error);}finally{panel.querySelectorAll('button').forEach(b=>b.disabled=false);}}
      el.querySelector('#deleteQuote').onclick=async()=>{
        if(!confirm('Mover este orçamento para a lixeira? Os lançamentos e visitas vinculados serão preservados.'))return;
        let error;try{await archive(db,'orcamentos_f8',q);}catch(e){error=e;}
        if(error){message.textContent='Não foi possível excluir o orçamento.';return}
        rows=rows.filter(x=>x.id!==q.id);list();
      };
      const printButton=el.querySelector('#printQuote');
      printButton.onclick=async()=>{
        if(printButton.disabled||document.querySelector('#reportPreview'))return;
        printButton.disabled=true;
        printButton.textContent='Preparando PDF…';
        let quotePdf,quoteSignature;
        try{
          [{quotePdf},{quoteSignature}]=await Promise.all([import('./quote-pdf.js'),import('./quote-signature.js')]);
        }catch{
          message.textContent='Não foi possível carregar os recursos do PDF. Confira a conexão e tente novamente.';
          return;
        }finally{printButton.disabled=false;printButton.textContent='Compartilhar PDF';}
        if(!printButton.isConnected||document.querySelector('#reportPreview'))return;
        const current={...q,...Object.fromEntries(new FormData(f).entries()),itens:getItems()};
        const preview=document.createElement('section');preview.id='reportPreview';
        preview.innerHTML=`<div class="reportActions"><button type="button" id="closeQuotePrint">Voltar</button><button type="button" id="shareQuotePdf">Compartilhar PDF</button></div><p id="quoteShareMessage" class="shareMessage" role="status"></p>
        <header><img src="/f8-logo.svg" alt="F8 Soluções em Tecnologia"></header><h1>Orçamento #${esc(current.numero)}</h1><p><b>Cliente:</b> ${esc(current.cliente)}<br><b>Projeto:</b> ${esc(current.projeto)}<br><b>Data:</b> ${date(current.data)} · <b>Validade:</b> ${date(current.validade)}<br><b>Contato:</b> ${esc(current.telefone)} ${esc(current.email)}</p>
        <table class="quotePrintTable"><thead><tr><th>Descrição</th><th>Qtd.</th><th>Valor unitário</th><th>Total</th></tr></thead><tbody>${current.itens.map(i=>`<tr><td>${esc(i.descricao)}</td><td>${esc(i.quantidade)}</td><td>${money(i.valor)}</td><td>${money(numeric(i.quantidade)*numeric(i.valor))}</td></tr>`).join('')}</tbody></table>
        <p><b>Desconto:</b> ${money(current.desconto)} · <b>Acréscimo:</b> ${money(current.acrescimo)}</p><h2>Total: ${money(total(current))}</h2><p><b>Pagamento:</b> ${esc(current.pagamento)}</p><p><b>Observações:</b> ${esc(current.observacoes)}</p><div style="display:flex;gap:16px;margin-top:24px;break-inside:avoid"><div style="flex:1;min-width:0;text-align:center"><img src="${quoteSignature}" alt="Assinatura de Robledo Montel pela F8" style="display:block;width:68mm;max-width:100%;height:auto;margin:0 auto 2mm"><div style="border-top:1px solid #aab1b8;padding-top:6px">F8 Soluções em Tecnologia</div></div><div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;text-align:center"><div style="border-top:1px solid #aab1b8;padding-top:6px">${esc(current.cliente||'Cliente')}</div></div></div><p>F8 Soluções em Tecnologia · WhatsApp (98) 99223-8387</p>`;
        document.body.append(preview);preview.querySelector('#closeQuotePrint').onclick=()=>preview.remove();
        const filename=`Orcamento-F8-${String(current.numero||'sem-numero').replace(/[^a-zA-Z0-9_-]/g,'-')}.pdf`;
        const shareButton=preview.querySelector('#shareQuotePdf');
        shareButton.onclick=async()=>{
          const notice=preview.querySelector('#quoteShareMessage');notice.textContent='';
          try{
            const pdf=quotePdf(current);
            const file=new File([pdf.output('blob')],filename,{type:'application/pdf'});
            if(navigator.share && navigator.canShare?.({files:[file]})){
              await navigator.share({files:[file],title:`Orçamento F8 #${current.numero}`,text:`Orçamento F8 #${current.numero} para ${current.cliente}`});
            }else{
              pdf.save(filename);
              notice.textContent='Este navegador não oferece compartilhamento de PDF. O arquivo foi salvo para você enviar ou imprimir.';
            }
          }catch(error){if(error.name!=='AbortError')notice.textContent='Não foi possível compartilhar o PDF. Tente novamente.'}
        };
      };
    }
  }
  if(initial?.newRecord)return form();
  if(initial?.id){
    const found=rows.find(r=>r.id===initial.id);
    if(found)return form(found);
  }
  list();
  if(initial?.id){
    const notice=el.ownerDocument.createElement('p');notice.textContent='Orçamento indisponível. Confira a lista atualizada.';
    notice.setAttribute('role','status');el.prepend(notice);
  }
  if(initial?.status)el.querySelector('.quoteDestination')?.scrollIntoView?.({block:'start'});
}
