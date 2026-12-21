import assert from 'node:assert/strict';
import test from 'node:test';
import { quotePdf } from '../src/quote-pdf.js';

const base = {numero: 'TESTE', cliente:'Cliente de teste', itens:[{descricao:'Serviço', quantidade:2, valor:100}]};
for (const [name, data] of [
  ['without payment terms', {}],
  ['with payment terms', {pagamento:'30 dias', validade:'2027-01-10', observacoes:'Teste'}],
  ['with multiple pages', {itens:Array.from({length:45},(_,i)=>({descricao:'Item '+i, quantidade:1, valor:10})), pagamento:'30 dias'}],
]) test('PDF prints the Pix key once '+name, () => {
  const doc = quotePdf({...base, ...data});
  const output = doc.output();
  assert.equal(output.split('(Chave Pix)').length - 1, 1);
  assert.equal(output.split('(CNPJ: 43.377.342/0001-38)').length - 1, 1);
  assert.ok(output.includes('(Total:'));
  if(data.pagamento) assert.ok(output.includes('(30 dias)'));
  if(name==='with multiple pages') assert.ok(doc.getNumberOfPages()>1);
});
