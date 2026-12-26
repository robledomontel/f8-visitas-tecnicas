import {OWNER} from './f8-utils.js';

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
export const icon=key=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
export const modules=[
  ['openVisits','controle','check','Ficha de Controle'],['openQuotes','orcamentos','file','Orçamentos'],
  ['openFinance','financeiro','wallet','Controle financeiro'],['hubClients','clientes','people','Clientes'],
  ['hubAgenda','agenda','calendar','Agenda e preventivas'],['openProjects','projetos','project','Projetos'],
  ['openSystems','sistemas','key','Senhas'],['hubRecovery','recuperacao','history','Histórico e recuperação']
];

const managementTabs=[
  ['hub','home','Início'],['agenda','calendar','Agenda'],['clientes','people','Clientes'],
  ['financeiro','wallet','Financeiro'],['areas','grid','Áreas']
];
const teamTabs=[
  ['controle','home','Início'],['gerenciar','check','Visitas'],['nova','add','Nova visita'],
  ['clientes','people','Clientes'],['areas','grid','Áreas']
];
const visitLinks=[
  ['home','home','Painel Arklok'],['nova','add','Nova visita'],['gerenciar','pen','Gerenciar visitas'],
  ['visitas','file','Relatórios'],['pendencias','alert','Pendências']
];

const link=([route,symbol,label])=>
  `<button type="button" data-route="${route}">${icon(symbol)}<span>${label}</span></button>`;

// A single set of controls for the mobile dashboard, the modules and all their subpages.
export function mountMobileMenu(host,profile,initial,navigate){
  if(!profile?.id||profile.ativo===false)return;
  const owner=profile.id===OWNER;
  const tabs=owner?managementTabs:teamTabs;
  const areas=modules.filter(([,route])=>owner||['controle','clientes'].includes(route))
    .map(([,route,symbol,label])=>[route,symbol,label]);
  const root=host.ownerDocument.createElement('div');
  root.id='f8Mobile';
  root.innerHTML=`
    <div class="mg-bar" role="navigation" aria-label="Acesso rápido">${tabs.map(link).join('')}</div>
    <div class="mobileLayers" hidden>
      <div class="mobileShade" aria-hidden="true"></div>
      <section class="mobileAreas" id="mobileAreas" aria-label="Áreas do sistema">
        <div class="mobileTitle"><strong>Áreas do sistema</strong><button type="button" aria-label="Fechar áreas">${icon('close')}</button></div>
        <div class="mobileLinks">${areas.map(link).join('')}</div>
        <strong>Visitas · Arklok</strong>
        <div class="mobileLinks">${visitLinks.map(link).join('')}</div>
      </section>
    </div>`;
  const bar=root.querySelector('.mg-bar');
  const toggle=bar.querySelector('[data-route="areas"]');
  const layers=root.querySelector('.mobileLayers');
  const sheet=root.querySelector('.mobileAreas');
  const closeButton=sheet.querySelector('.mobileTitle button');
  let route=initial;
  toggle.setAttribute('aria-controls',sheet.id);
  function highlight(){
    const parent=route==='contrato'?'controle':route;
    const primary=layers.hidden&&tabs.some(([id])=>id===route)?route:'areas';
    toggle.setAttribute('aria-expanded',String(!layers.hidden));
    for(const b of bar.querySelectorAll('button')){
      if(b.dataset.route===primary)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
    for(const b of sheet.querySelectorAll('[data-route]')){
      if(b.dataset.route===parent)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
  }
  function close(focus=false){
    layers.hidden=true;
    highlight();
    if(focus)toggle.focus({preventScroll:true});
  }
  root.setRoute=name=>{route=name;close();};
  toggle.onclick=()=>{
    if(!layers.hidden)return close(true);
    layers.hidden=false;
    highlight();
    const current=sheet.querySelector('[aria-current]');
    sheet.scrollTop=0;
    (current||closeButton).focus({preventScroll:true});
    current?.scrollIntoView?.({block:'nearest'});
  };
  closeButton.onclick=()=>close(true);
  root.querySelector('.mobileShade').onclick=()=>close(true);
  root.onkeydown=e=>{
    if(e.key==='Escape'&&!layers.hidden){e.preventDefault();close(true);}
  };
  root.onfocusout=e=>{
    if(e.relatedTarget&&!root.contains(e.relatedTarget)&&!layers.hidden)close();
  };
  for(const button of root.querySelectorAll('[data-route]')){
    if(button===toggle)continue;
    button.onclick=()=>{
      const target=button.dataset.route;
      if(!root.isConnected)return;
      if(!layers.hidden)close(true);
      // Re-selecting a tab must not replace a form or reset its filters.
      if(target===route&&route!=='hub')return;
      return navigate(target);
    };
  }
  highlight();
  host.querySelector('#f8Mobile')?.remove();
  host.append(root);
  return root;
}
