import {loginScreen} from './login-ui.js';
import {allRows} from './f8-utils.js';
import {draftScope} from './drafts.js';
import {enhanceNavigation,connectivity} from './navigation.js';
import {visitDashboardCards, applyVisitDashboardFilter} from './visit-dashboard.js';
import {manageVisits, visitForm, leaveVisit} from './visit-ui.js';
import {createClient} from '@supabase/supabase-js';import './style.css';
const URL='https://glemfgdayisfxfmrdzph.supabase.co',KEY='sb_publishable_EA4YqvXGxMggOprVfmeK9A_W0zEbB5N';
const supabase=createClient(URL,KEY);const app=document.querySelector('#app');
const logo='<div class="brand"><img src="/f8-logo.svg" alt="F8 Soluções em Tecnologia"></div>';
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
// Keep the login and visit editor small. A late download must not reopen an old page.
function lazyPage(load, name) {
  return async function open(options) {
    const {el, back}=options;
    el.innerHTML='<p role="status">Carregando…</p>';
    let mod;
    try { mod=await load(); }
    catch {
      if (!el.isConnected) return;
      el.innerHTML='<p role="alert">Não foi possível carregar esta área. Confira a conexão. Se o problema persistir, recarregue o sistema.</p><div class="actions"><button data-retry>Tentar novamente</button><button data-reload>Recarregar</button></div>';
      el.querySelector('[data-retry]').onclick=()=>open(options);
      el.querySelector('[data-reload]').onclick=()=>window.location.reload();
      if(back){
        const button=document.createElement('button');
        button.textContent='Voltar';button.onclick=back;
        el.querySelector('.actions').append(button);
      }
      return;
    }
    if (el.isConnected) return mod[name](options);
  };
}
const patioPage=lazyPage(()=>import('./patio-ui.js'),'patioPage');
const projectsPage=lazyPage(()=>import('./projetos-ui.js'),'projectsPage');
const agendaPage=lazyPage(()=>import('./agenda-ui.js'),'agendaPage');
const recoveryPage=lazyPage(()=>import('./recuperacao-ui.js'),'recoveryPage');
const alarmePage=lazyPage(()=>import('./alarme-ui.js'),'alarmePage');
const cftvPage=lazyPage(()=>import('./cftv-ui.js'),'cftvPage');
const financePage=lazyPage(()=>import('./financeiro-ui.js'),'financePage');
const clientsPage=lazyPage(()=>import('./clientes-ui.js'),'clientsPage');
const quotesPage=lazyPage(()=>import('./orcamentos-ui.js'),'quotesPage');
const visitPdfFile=async (...args)=>(await import('./visit-pdf.js')).visitPdfFile(...args);

async function loginView(msg=''){
 app.innerHTML=loginScreen(msg);
 const form=document.querySelector('#login');
 document.querySelector('#togglePassword').onclick=()=>{
  const input=form.elements.pass,button=document.querySelector('#togglePassword');
  const visible=input.type==='password';input.type=visible?'text':'password';
  button.setAttribute('aria-pressed',String(visible));button.setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha');
 };
 form.onsubmit=async e=>{
  e.preventDefault();const button=form.querySelector('[type="submit"]'),message=form.querySelector('.error');
  button.disabled=true;button.textContent='Entrando…';message.textContent='';
  try{
   const f=new FormData(form),u=f.get('user').trim().toLowerCase(),p=f.get('pass');
   const {error}=await supabase.auth.signInWithPassword({email:u+'@f8.local',password:p});
   if(error){message.textContent='Usuário ou senha inválidos.';form.elements.pass.focus();}
   else await boot();
  }catch{message.textContent='Não foi possível conectar. Verifique sua internet e tente novamente.';}
  finally{button.disabled=false;button.innerHTML='Entrar no Sistema F8 <span aria-hidden="true">→</span>';}
 };
}
async function boot(){let {data:{session}}=await supabase.auth.getSession();if(!session)return loginView();let {data:profile}=await supabase.from('perfis').select('*').eq('id',session.user.id).maybeSingle();if(!profile || !profile.ativo){await supabase.auth.signOut();return loginView('Usuário sem permissão no sistema.')}draftScope(profile.id);if(profile.id==='922c325a-19c7-45fc-958a-8c7e561a9a73'){if(new URLSearchParams(window.location.search).get('agenda')==='hoje'){return dashboard(profile,'arklok','agenda')}return hub(profile);}controlCategories(profile)}
async function hub(profile){if(profile.id!=='922c325a-19c7-45fc-958a-8c7e561a9a73')return dashboard(profile);app.innerHTML=`<header>${logo}<div class="userbox"><span>${esc(profile.nome)}</span><button class="ghost" id="hubOut">Sair</button></div></header><style>.hubMenu [data-area="sistemas"] i{background:#ffd18b}@media(max-width:720px){.hubMenu{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 8px}.hubMenu button{width:100%}}</style><main class="hub"><div class="systemTitle"><h1>Sistema F8</h1><p class="muted">Olá, ${esc(profile.nome)}. Escolha a área que deseja acessar.</p></div><div class="hubOptions animatedNav hubMenu" aria-label="Áreas do Sistema F8"><button id="openVisits" data-area="gerenciar"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8 11 1 1 2-2M13 11h3M8 16h8"/></svg></i><strong>Ficha de Controle</strong><span>Clientes, visitas, relatórios e pendências</span></button><button id="openQuotes" data-area="orcamentos"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h3M14 11h2M8 15h3M14 15h2M8 18h3M14 18h2"/></svg></i><strong>Orçamentos</strong><span>Propostas, valores e acompanhamento</span></button><button id="openFinance" data-area="financeiro"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M18 6H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H6"/></svg></i><strong>Controle financeiro</strong><span>Entradas, saídas, contas e dashboard</span></button><button id="openSystems" data-area="sistemas"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5"/><path d="m11.5 11.5 9 9M16 16l3-3M19 19l3-3"/></svg></i><strong>Senhas</strong><span>CFTV e Sistema Alarme</span></button><button id="openProjects" data-area="projetos"><i aria-hidden="true">📐</i><strong>Projetos</strong><span>CFTV e Alarme · Plantas e posicionamento</span></button></div><div class="actions hubTools"><button id="hubClients" class="ghost">Ficha de clientes</button><button id="hubAgenda" class="ghost">Agenda e preventivas</button><button id="hubRecovery" class="ghost">Histórico e recuperação</button></div></main>`;for(const [id,name] of [['hubClients','clientes'],['hubAgenda','agenda'],['hubRecovery','recuperacao']])document.querySelector('#'+id).onclick=()=>dashboard(profile,'arklok',name);document.querySelector('#openProjects').onclick=()=>projectsView(profile);document.querySelector('#openSystems').onclick=()=>systems(profile);document.querySelector('#openVisits').onclick=()=>controlCategories(profile);document.querySelector('#openQuotes').onclick=()=>dashboard(profile,'arklok','orcamentos');document.querySelector('#openFinance').onclick=()=>dashboard(profile,'arklok','financeiro');document.querySelector('#hubOut').onclick=async()=>{await supabase.auth.signOut();loginView()}}


function controlCategories(profile){
 app.innerHTML=`<header>${logo}<div class="userbox"><span>${esc(profile.nome)}</span><button class="ghost" id="controlOut">Sair</button></div></header><main class="hub">${profile.id==='922c325a-19c7-45fc-958a-8c7e561a9a73'?'<button class="ghost" id="controlAreas">← Voltar para as áreas</button>':''}<div class="systemTitle"><h1>Ficha de Controle</h1></div><div class="hubMenu controlCategoryGrid" aria-label="Subcategorias de Ficha de Controle"><button id="openArklok" data-area="arklok"><i class="controlCategoryBrand" aria-hidden="true"><img src="/logos/arklok.png" alt="" width="68" height="28"></i><strong>Arklok</strong></button><button data-control-category="patio-norte" aria-label="Pátio Norte Shopping"><i class="controlCategoryBrand" aria-hidden="true"><img src="/logos/patio-norte-shopping.png" alt="" width="68" height="28"></i><strong>Pátio Norte</strong></button><button data-control-category="shopping-ilha"><i class="controlCategoryBrand" aria-hidden="true"><img src="/logos/shopping-da-ilha.png" alt="" width="68" height="28"></i><strong>Shopping da Ilha</strong></button><button data-control-category="mirante-peninsula" aria-label="Mirante da Península"><i class="controlCategoryBrand" aria-hidden="true"><img src="/logos/mirante-da-peninsula.webp" alt="" width="68" height="28"></i><strong>Mirante</strong></button><button data-control-category="executive-lake-center" aria-label="Executive Lake Center"><i class="controlCategoryBrand" aria-hidden="true"><img class="controlCategoryLakeLogo" src="/logos/executive-lake-center.jpg" alt="" width="38" height="28"></i><strong>Executive Lake</strong></button></div></main>`;
 document.querySelector('#openArklok').onclick=()=>dashboard(profile);
 document.querySelectorAll('[data-control-category]').forEach(button=>button.onclick=()=>openControlCategory(profile,button.dataset.controlCategory));
 const back=document.querySelector('#controlAreas');if(back)back.onclick=()=>hub(profile);
 document.querySelector('#controlOut').onclick=async()=>{await supabase.auth.signOut();loginView()};
}

function openControlCategory(profile,key){
 if(key==='mega-midia')return dashboard(profile,key);
 if(!document.querySelector('[data-control-category="'+key+'"]'))return controlCategories(profile);
 app.innerHTML=`<header>${logo}<div class="userbox"><span>${esc(profile.nome)}</span></div></header><main id="patioContent"></main>`;
 return patioPage({db:supabase,category:key,el:document.querySelector('#patioContent'),back:()=>controlCategories(profile)});
}

function projectsView(profile){if(profile.id!=='922c325a-19c7-45fc-958a-8c7e561a9a73')return dashboard(profile);app.innerHTML=`<header>${logo}<div class="userbox"><span>${esc(profile.nome)}</span></div></header><main id="projectsContent"></main>`;return projectsPage({db:supabase,el:document.querySelector('#projectsContent'),profile,back:()=>hub(profile)});}

function systems(profile,group=null){
  if(profile.id!=='922c325a-19c7-45fc-958a-8c7e561a9a73')return dashboard(profile);
  const groups={cftv:{name:'CFTV',description:'Câmeras e sistemas de videomonitoramento',icon:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>'},alarme:{name:'Sistema Alarme',description:'Centrais, sensores e sistemas de alarme',icon:'<path d="m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7zM12 8v5M12 16h.01"/>'}};
  const current=groups[group];
  app.innerHTML=`<header>${logo}<div class="userbox"><span>${esc(profile.nome)}</span><button class="ghost" id="systemsOut">Sair</button></div></header><main class="hub"><button class="ghost" id="systemsBack">${current?'← Voltar para Senhas':'← Voltar para as áreas'}</button><div class="systemTitle"><h1>${current?current.name:'Senhas'}</h1><p class="muted">${current?current.description:'Escolha o grupo que deseja acessar.'}</p></div>${current?'<section id="systemContent"></section>':`<div class="hubOptions animatedNav hubMenu" aria-label="Grupos de Senhas">${Object.entries(groups).map(([key,item])=>`<button data-system-group="${key}"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg></i><strong>${item.name}</strong><span>${item.description}</span></button>`).join('')}</div>`}</main>`;
  document.querySelector('#systemsBack').onclick=()=>current?systems(profile):hub(profile);
  document.querySelector('#systemsOut').onclick=async()=>{await supabase.auth.signOut();loginView()};
  document.querySelectorAll('[data-system-group]').forEach(button=>button.onclick=()=>systems(profile,button.dataset.systemGroup));
  if(group==='alarme')return alarmePage({db:supabase,el:document.querySelector('#systemContent'),profile});
  if(group==='cftv')return cftvPage({db:supabase,el:document.querySelector('#systemContent'),profile});
}

async function dashboard(profile,category='arklok',target='home'){
 app.innerHTML=`<header>${logo}<div class="userbox"><button class="ghost" id="controlCategoriesBack">← Ficha de Controle</button><span>${esc(profile.nome)}</span><button class="ghost" id="out">Sair</button></div></header><div class="layout"><nav class="animatedNav" aria-label="Menu do Sistema F8">${profile.id==='922c325a-19c7-45fc-958a-8c7e561a9a73'?'<button data-page="hub"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg></i><span>Áreas</span></button>':''}<button data-page="home" class="active" aria-current="page"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/></svg></i><span>Painel</span></button><button data-page="nova"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg></i><span>Nova visita</span></button><button data-page="gerenciar"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 4 5 5-11 11H4v-5zM13 6l5 5"/></svg></i><span>Gerenciar visitas</span></button><button data-page="visitas"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/></svg></i><span>Relatórios</span></button><button data-page="clientes"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/></svg></i><span>Clientes</span></button><button data-page="pendencias"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 10 18H2zM12 9v5M12 17v1"/></svg></i><span>Pendências</span></button>${profile.id==='922c325a-19c7-45fc-958a-8c7e561a9a73'?'<button data-page="orcamentos"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h3M14 11h2M8 15h3M14 15h2M8 18h3M14 18h2"/></svg></i><span>Orçamentos</span></button><button data-page="financeiro"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M18 6H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H6"/></svg></i><span>Controle financeiro</span></button><button data-page="sistemas"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5"/><path d="m11.5 11.5 9 9M16 16l3-3M19 19l3-3"/></svg></i><span>Senhas</span></button>':''}</nav><main id="page"></main></div>`;
 const panel=document.querySelector('#page');
 document.querySelector('#controlCategoriesBack').onclick=()=>{
   if(!leaveVisit())return;
   document.querySelector('#page')?.dispose?.();
   controlCategories(profile);
 };
 document.querySelector('#out').onclick=async()=>{
   if(!leaveVisit())return;
   document.querySelector('#page')?.dispose?.();
   await supabase.auth.signOut();
   loginView();
 };
 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page,profile,null,category));
 enhanceNavigation(profile,name=>page(name,profile,null,category));
 // Shortcuts reuse the navigation, but only the visit dashboard needs its six counts.
 if(target!=='home')return page(target,profile,null,category);
 panel.innerHTML='<p role="status">Carregando painel…</p>';
 const indicators=visitDashboardCards();const counts=await Promise.all(indicators.map(filter=>applyVisitDashboardFilter(supabase.from(filter.table).select(filter.table==='pendencias'?'*,visitas!inner(excluido_em,ficha_categoria)':'*',{count:'exact',head:true}).eq(filter.table==='pendencias'?'visitas.ficha_categoria':'ficha_categoria',category),filter)));
 if(!panel.isConnected)return;
 panel.innerHTML=`<div class="welcome"><div><h1>Olá, ${esc(profile.nome)}</h1><p class="muted">Ficha de Controle · ${category==='mega-midia'?'Mega Mídia':'Arklok'}</p></div><button class="primary" data-go="nova">+ Nova visita</button></div><div class="cards">${indicators.map((filter,index)=>`<button type="button" class="visitIndicator" data-visit-filter="${filter.id}" aria-label="${esc(filter.label)}: ${counts[index].count||0}. Ver registros"><b>${counts[index].count||0}</b><span>${esc(filter.label)}</span></button>`).join('')}</div>`;
 document.querySelector('[data-go]').onclick=()=>page('nova',profile,null,category);document.querySelectorAll('[data-visit-filter]').forEach(button=>button.onclick=()=>{const filter=indicators.find(item=>item.id===button.dataset.visitFilter);return filter.table==='pendencias'?page('pendencias',profile,null,category):page('gerenciar',profile,filter,category)});
}
async function abrirRelatorio(id,category){if(document.querySelector('#reportPreview'))return;const previousScroll=window.scrollY;const preview=document.createElement('section');preview.id='reportPreview';preview.className='visitReport';const scrollStyle='<style>body:has(> #reportPreview.visitReport) #app{display:none}#reportPreview.visitReport{position:relative;inset:auto;overflow:visible;min-height:100vh;min-height:100dvh;touch-action:pan-y pinch-zoom}#reportPreview.visitReport .photos>div{min-width:0;break-inside:avoid}#reportPreview.visitReport .photos img{display:block;height:300px;user-select:none;-webkit-user-drag:none}@media print{#reportPreview.visitReport{min-height:0}}</style>';const closeReport=()=>{preview.remove();window.scrollTo(0,previousScroll)};preview.setAttribute('role','dialog');preview.setAttribute('aria-label','Relatório de visita técnica');preview.innerHTML=scrollStyle+'<div class="reportActions"><button type="button" id="closeReportButton">Voltar</button></div><p role="status">Carregando relatório…</p>';document.body.append(preview);window.scrollTo(0,0);preview.querySelector('#closeReportButton').onclick=closeReport;try{const [visitResult,photoResult]=await Promise.all([supabase.from('visitas').select('*,clientes(nome,telefone,email),equipamentos_visita(*),materiais_utilizados(*),pendencias(*),assinaturas(*)').eq('id',id).eq('ficha_categoria',category).single(),allRows(()=>supabase.from('fotos_visita').select('*').eq('visita_id',id).order('id'))]);if(visitResult.error)throw visitResult.error;const v=visitResult.data,fotos=photoResult;if(!v)throw new Error('Relatório não encontrado.');const signed=[];for(const f of fotos||[]){const {data}=await supabase.storage.from('visitas-fotos').createSignedUrl(f.arquivo_path,3600);if(data?.signedUrl)signed.push({...f,url:data.signedUrl})}if(!preview.isConnected)return;preview.innerHTML=`${scrollStyle}<style>#reportPreview{font-family:Arial;color:#1d2c3a}#reportPreview header{display:flex;align-items:center;border-bottom:2px solid #145b91;padding-bottom:15px}#reportPreview header img{width:190px}#reportPreview h1{font-size:22px;color:#145b91}#reportPreview .box{border:1px solid #d8e0e7;border-radius:8px;padding:12px;margin:10px 0}#reportPreview .photos{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}#reportPreview .photos img{width:100%;max-height:300px;object-fit:contain;border:1px solid #ddd}*{box-sizing:border-box}#reportPreview{overflow-wrap:anywhere}#reportPreview img{max-width:100%}@media(max-width:600px){#reportPreview{padding:16px}#reportPreview .photos{grid-template-columns:minmax(0,1fr)}}@media print{#app{display:none!important}#reportPreview{position:static!important;padding:0!important;overflow:visible!important}#reportPreview .photos{grid-template-columns:repeat(2,minmax(0,1fr))}.reportActions{display:none!important}}</style><div class="reportActions"><button id="closeReportButton" type="button">Voltar</button><button id="shareReportButton" type="button" disabled>Preparando PDF…</button></div><p id="reportShareMessage" class="shareMessage" role="status"></p><header><img src="/f8-logo.svg"></header><h1>Relatório de Visita Técnica #${v.numero}</h1><div class="box"><b>Cliente:</b> ${esc(v.clientes?.nome)}<br><b>Data:</b> ${esc(v.data_visita)} &nbsp; <b>Tipo:</b> ${esc(v.tipo)}<br><b>Sistema:</b> ${esc(v.sistema||'')} &nbsp; <b>Status:</b> ${esc(v.status)}</div><div class="box"><b>Solicitação do cliente</b><p>${esc(v.solicitacao||'-')}</p><b>Situação encontrada</b><p>${esc(v.situacao_encontrada||'-')}</p><b>Diagnóstico</b><p>${esc(v.diagnostico||'-')}</p><b>Serviço executado</b><p>${esc(v.servico_executado||'-')}</p><b>Testes realizados</b><p>${esc(v.testes_realizados||'-')}</p><b>Recomendações</b><p>${esc(v.recomendacoes||'-')}</p><b>Observações</b><p>${esc(v.observacoes||'-')}</p></div><h2>Registro fotográfico</h2><div class="photos">${signed.map(x=>`<div><img src="${esc(x.url)}" alt="${esc(x.legenda||x.categoria||'Foto da visita')}" width="600" height="300" loading="lazy" decoding="async" draggable="false"><small>${esc(x.categoria)}</small></div>`).join('')||'Sem fotos.'}</div>${v.assinatura_cliente ? `<section class="box reportSignature"><h2>Assinatura do cliente</h2><img src="${esc(v.assinatura_cliente)}" alt="Assinatura do cliente"></section>` : ''}`;const shareButton=preview.querySelector('#shareReportButton'),notice=preview.querySelector('#reportShareMessage');let pdfFile;
const preparePdf=async()=>{shareButton.disabled=true;shareButton.textContent='Preparando PDF…';notice.textContent='Gerando o relatório com as fotos. Aguarde…';try{pdfFile=await visitPdfFile(v,signed,(current,total)=>{if(preview.isConnected)notice.textContent=`Preparando foto ${current} de ${total}…`});if(!preview.isConnected)return;shareButton.textContent='Compartilhar PDF';notice.textContent='PDF pronto para enviar.'}catch(error){if(!preview.isConnected)return;notice.textContent=`Não foi possível gerar o PDF: ${error.message}`;shareButton.textContent='Tentar gerar PDF novamente'}finally{shareButton.disabled=false}};
shareButton.onclick=async()=>{if(!pdfFile){await preparePdf();return}notice.textContent='';try{if(navigator.share&&navigator.canShare?.({files:[pdfFile]})){await navigator.share({files:[pdfFile],title:`Relatório F8 #${v.numero}`,text:`Relatório de visita técnica para ${v.clientes?.nome||'cliente'}`})}else{const url=window.URL.createObjectURL(pdfFile),link=document.createElement('a');link.href=url;link.download=pdfFile.name;document.body.append(link);link.click();link.remove();window.setTimeout(()=>window.URL.revokeObjectURL(url),60000);notice.textContent='O PDF foi salvo para você enviar. Este navegador não oferece compartilhamento de arquivos.'}}catch(error){if(error.name!=='AbortError')notice.textContent='Não foi possível compartilhar o PDF. Toque em Compartilhar PDF para tentar novamente.'}};
preview.querySelector('#closeReportButton').onclick=closeReport;await preparePdf()}catch(error){if(!preview.isConnected)return;preview.innerHTML=`${scrollStyle}<div class="reportActions"><button id="closeReportButton" type="button">Voltar</button></div><p role="alert">Não foi possível gerar o relatório: ${esc(error.message)}</p>`;preview.querySelector('#closeReportButton').onclick=closeReport}}
async function page(name,profile,filter=null,category='arklok'){if(!leaveVisit())return;document.querySelectorAll('[data-page]').forEach(button=>{const active=button.dataset.page===name;button.classList.toggle('active',active);if(active){button.setAttribute('aria-current','page');if(window.matchMedia?.('(max-width:720px)').matches)button.scrollIntoView?.({behavior:window.matchMedia?.('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'nearest',inline:'center'})}else button.removeAttribute('aria-current')});
 const previous=document.querySelector('#page');
 if(!previous)return;
 previous.dispose?.();
 // Isolate in-flight queries from the new screen, including fast switches in the bottom menu.
 const el=previous.cloneNode(false);
 previous.replaceWith(el);
 if(name==='agenda')return agendaPage({db:supabase,category,el,profile,onVisit:id=>visitForm({db:supabase,category,el,id,back:()=>page('agenda',profile,null,category)})});
 if(name==='recuperacao')return recoveryPage({db:supabase,el,profile});
 if(name==='home')return dashboard(profile,category);
 if(name==='hub')return hub(profile);
 if(name==='sistemas')return systems(profile);
 if(name==='financeiro')return financePage({db:supabase,el,profile,back:()=>hub(profile)});
 if(name==='orcamentos')return quotesPage({db:supabase,el,profile,back:()=>dashboard(profile),onVisit:id=>{if(el.isConnected){el.dispose?.();return visitForm({db:supabase,el,id,back:()=>page('orcamentos',profile)})}},onFinance:()=>el.isConnected&&page('financeiro',profile)});
 if(name==='nova')return visitForm({db:supabase,category,el,back:()=>page('gerenciar',profile,null,category)});
 if(name==='gerenciar')return manageVisits({db:supabase,category,el,profile,filter,clearFilter:()=>page('gerenciar',profile,null,category),report:id=>abrirRelatorio(id,category),edit:id=>{if(leaveVisit())visitForm({db:supabase,category,el,id,back:()=>page('gerenciar',profile,null,category)})}});
 if(name==='clientes')return clientsPage({db:supabase,category,el,profile,onVisit:id=>visitForm({db:supabase,category,el,id,back:()=>page('clientes',profile,null,category)})});
 if(name==='visitas'){let data=await allRows(()=>supabase.from('visitas').select('id,numero,data_visita,tipo,sistema,status,excluido_em,clientes(nome)').eq('ficha_categoria',category).order('numero',{ascending:false}).order('id'));el.innerHTML=`<h1>Relatórios</h1>${(data||[]).map(x=>`<article class="row reportRow"><div><b>#${x.numero} · ${esc(x.clientes?.nome)}</b><span>${esc(x.data_visita)} · ${esc(x.tipo)} · ${esc(x.sistema||'')} · ${esc(x.status)}</span></div><button class="reportBtn" data-report="${x.id}">Gerar relatório</button></article>`).join('')||'<p>Nenhuma visita registrada.</p>'}`;el.querySelectorAll('[data-report]').forEach(b=>b.onclick=()=>abrirRelatorio(b.dataset.report,category));return}if(name==='pendencias'){let data=await allRows(()=>supabase.from('pendencias').select('*,visitas!inner(numero,excluido_em,ficha_categoria)').eq('status','aberta').eq('visitas.ficha_categoria',category).order('id'));data=data.filter(x=>!x.visitas?.excluido_em);el.innerHTML=`<h1>Pendências abertas</h1>${(data||[]).map(x=>`<article class="row"><b>Visita #${x.visitas?.numero}</b><span>${esc(x.descricao)}</span></article>`).join('')||'<p>Nenhuma pendência aberta.</p>'}`}}
connectivity();
boot();

if (import.meta.env?.PROD && 'serviceWorker' in navigator) {
  const registerWorker = () => {
    navigator.serviceWorker.register('/agenda-sw.js', {scope:'/', updateViaCache:'none'}).catch(() => {});
  };
  if (document.readyState === 'complete') registerWorker();
  else window.addEventListener('load', registerWorker, {once:true});
}
