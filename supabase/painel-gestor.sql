-- Consulta inicial do gestor. Os totais e a programação são lidos no mesmo instante.
-- As duas funções usam as permissões e as políticas de linha de quem fez a chamada.
create function public.f8_painel_gestor() returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  dia date := (now() at time zone 'America/Fortaleza')::date;
begin
  if auth.uid() is distinct from '922c325a-19c7-45fc-958a-8c7e561a9a73'::uuid
     or not exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo)
  then raise exception 'Acesso restrito' using errcode = '42501'; end if;
  return (
    with pendentes as (
      select f.tipo, f.vencimento, f.valor - coalesce((
        select sum(b.valor) from public.financeiro_baixas b where b.lancamento_id = f.id
      ),0) as saldo
      from public.financeiro_f8 f
      where f.status = 'pendente' and f.excluido_em is null and f.vencimento <= dia+7
    ), caixa as (
      select tipo, case when vencimento < dia then 'atrasado'
                        when vencimento = dia then 'hoje' else 'semana' end as periodo,
             count(*) as quantidade, sum(saldo) as valor
      from pendentes where saldo > 0 group by 1,2
    ), visitas as (
      select v.id, v.hora_chegada as hora, v.status, v.numero, v.sistema, c.nome
      from public.visitas v left join public.clientes c on c.id=v.cliente_id
      where v.excluido_em is null and v.ficha_categoria='arklok' and v.data_visita=dia
    ), agenda as (
      select a.id, a.data, a.hora, a.titulo, a.visita_id, c.nome
      from public.agenda_f8 a left join public.clientes c on c.id=a.cliente_id
      where a.excluido_em is null and a.status='agendado' and a.ficha_categoria='arklok'
    ), contratos as (
      select 'patio-norte' as categoria, id, hora_chegada, numero, tipo, sistema from public.patio_atendimentos where data=dia
      union all select 'shopping-ilha', id, hora_chegada, numero, tipo, sistema from public.ilha_atendimentos where data=dia
      union all select 'mirante-peninsula', id, hora_chegada, numero, tipo, sistema from public.mirante_atendimentos where data=dia
      union all select 'executive-lake-center', id, hora_chegada, numero, tipo, sistema from public.executive_atendimentos where data=dia
    ), tarefas as (
      -- Um compromisso já convertido em visita de hoje aparece apenas uma vez.
      select 'agenda' as destino, a.id, a.hora, a.titulo, a.nome, null::text as categoria
      from agenda a where a.data=dia and not exists(select 1 from visitas v where v.id=a.visita_id)
      union all
      select 'visita', v.id, coalesce(v.hora, a.hora), concat('Visita #',v.numero,' · ',v.sistema), v.nome, null
      from visitas v left join lateral (
        select min(x.hora) as hora from agenda x where x.visita_id=v.id and x.data=dia
      ) a on true
      union all
      select 'contrato', t.id, t.hora_chegada, concat(t.tipo,' · ',t.sistema,' #',t.numero), null, t.categoria
      from contratos t
      union all
      select 'cliente', c.id, null, concat('Manutenção · ',e.nome), c.nome, null
      from public.equipamentos_f8 e join public.clientes c on c.id=e.cliente_id
      where e.excluido_em is null and c.excluido_em is null and e.proxima_manutencao=dia
    )
    select jsonb_build_object(
      'dia',dia,
      'caixa', coalesce((select jsonb_agg(to_jsonb(x)) from caixa x),'[]'::jsonb),
      'propostas',(select jsonb_build_object(
         'enviados', count(*) filter (where status='Enviado'),
         'vencidos', count(*) filter (where status='Enviado' and validade<dia),
         'rascunhos', count(*) filter (where status='Rascunho'))
        from public.orcamentos_f8 where excluido_em is null and status in ('Rascunho','Enviado')),
      'visitas', (select count(*) from visitas),
      'concluidas', (select count(*) from visitas where status='concluida'),
      'atrasadas', (select count(*) from agenda where data<dia),
      'hoje', coalesce((select jsonb_agg(to_jsonb(t) order by t.hora nulls last,t.titulo,t.id) from tarefas t),'[]'::jsonb),
      'proxima', (select jsonb_build_object('destino','agenda','id',a.id,'data',a.data,'hora',a.hora,
          'titulo',a.titulo,'nome',a.nome) from agenda a where a.data>dia order by a.data,a.hora nulls last,a.id limit 1)
    )
  );
end;
$$;
revoke all on function public.f8_painel_gestor() from public, anon, authenticated;
grant execute on function public.f8_painel_gestor() to authenticated;

-- Pesquisa literal, sem SQL dinâmico. Retorna apenas o resumo necessário para abrir a ficha.
create function public.f8_busca_painel(p_termo text) returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  acentos constant text := 'áàâãäéèêëíìîïóòôõöúùûüçñ';
  simples constant text := 'aaaaaeeeeiiiiooooouuuucn';
  termo text := translate(lower(left(btrim(coalesce(p_termo,'')),80)),acentos,simples);
  numero_buscado text := nullif(ltrim(termo,'#'),'');
begin
  if auth.uid() is distinct from '922c325a-19c7-45fc-958a-8c7e561a9a73'::uuid
     or not exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo)
  then raise exception 'Acesso restrito' using errcode = '42501'; end if;
  if length(termo)<2 and termo !~ '^[0-9]$' then return '[]'::jsonb; end if;
  return (
    with contratos as (
      select 'patio-norte' as categoria, 'Pátio Norte' as nome, id, data, numero as num, tipo, sistema, servico
      from public.patio_atendimentos
      union all select 'shopping-ilha','Shopping da Ilha',id,data,numero,tipo,sistema,servico from public.ilha_atendimentos
      union all select 'mirante-peninsula','Mirante da Península',id,data,numero,tipo,sistema,servico from public.mirante_atendimentos
      union all select 'executive-lake-center','Executive Lake Center',id,data,numero,tipo,sistema,servico from public.executive_atendimentos
    ), fontes as (
      select 'cliente' as destino,c.id,c.nome as titulo,concat_ws(' · ',c.cidade,c.estado) as detalhe,
        null::date as data,null::text as categoria, null::text as num, c.nome as busca
        from public.clientes c where c.excluido_em is null
      union all
      select 'orcamento',q.id,concat('#',q.numero,' · ',q.cliente),concat_ws(' · ',q.status,nullif(q.projeto,'')),
        q.data,null,q.numero,concat_ws(' ',q.cliente,c.nome,q.projeto,
          (select string_agg(i->>'descricao',' ') from jsonb_array_elements(q.itens) i))
        from public.orcamentos_f8 q left join public.clientes c on c.id=q.cliente_id where q.excluido_em is null
      union all
      select 'visita',v.id,concat('#',v.numero,' · ',c.nome),concat_ws(' · ',v.tipo,v.sistema),
        v.data_visita,null,v.numero::text,concat_ws(' ',c.nome,v.sistema,v.tipo,v.solicitacao,v.servico_executado,v.numero_chamado)
        from public.visitas v left join public.clientes c on c.id=v.cliente_id
        where v.excluido_em is null and v.ficha_categoria='arklok'
      union all
      select 'agenda',a.id,a.titulo,c.nome,a.data,null,null,concat_ws(' ',a.titulo,c.nome)
        from public.agenda_f8 a left join public.clientes c on c.id=a.cliente_id
        where a.excluido_em is null and a.ficha_categoria='arklok' and a.status='agendado'
      union all
      select 'contrato',t.id,concat('#',t.num,' · ',t.nome),concat_ws(' · ',t.tipo,t.sistema),
        t.data,t.categoria,t.num::text,concat_ws(' ',t.nome,t.sistema,t.tipo,t.servico)
        from contratos t
    ), encontrados as (
      select destino,id,titulo,detalhe,data,categoria,row_number() over (
        partition by destino order by
          (numero_buscado ~ '^[0-9]+$' and ltrim(num,'0')=ltrim(numero_buscado,'0')) desc nulls last,
          case when destino='agenda' and data >= (now() at time zone 'America/Fortaleza')::date
               then data end asc nulls last, data desc nulls last,titulo,id
      ) as posicao
      from fontes where strpos(translate(lower(busca),acentos,simples),termo)>0
         or (numero_buscado ~ '^[0-9]+$' and (strpos(num,numero_buscado)>0 or ltrim(num,'0')=ltrim(numero_buscado,'0')))
    )
    select coalesce(jsonb_agg(to_jsonb(e)-'posicao' order by destino,posicao),'[]'::jsonb)
      from encontrados e where posicao<=5
  );
end;
$$;
revoke all on function public.f8_busca_painel(text) from public, anon, authenticated;
grant execute on function public.f8_busca_painel(text) to authenticated;
