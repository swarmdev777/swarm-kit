// Match payments to invoices in four passes, the safest first. Amounts are in cents.
import {random} from '../random.mjs'

const firms = ['Alder Works','Blue Kiln','Corvid Press','Dovetail','East Quay','Fennel & Co','Gantry','Harbour Tea']
export const money = cents => (cents/100).toFixed(2)
export function makeBooks(seed) {
  const r = random(seed), invoices = [], payments = [], order = [...firms].sort(() => r()-.5)
  let ref = 1040+Math.floor(r()*400)
  const invoice = firm => { const i = {id:'INV-'+ref,firm,cents:Math.round(r.between(4000,98000)),day:Math.floor(r.between(1,12))}; ref += 1+Math.floor(r()*4); invoices.push(i); return i }
  const pay = (i, more={}) => payments.push({day:i.day+Math.floor(r.between(2,9)),text:i.firm+' '+i.id,cents:i.cents,...more})
  pay(invoice(order[0])); pay(invoice(order[1]))
  const quiet = invoice(order[2]); pay(quiet,{text:quiet.firm+' thank you'})
  const parts = invoice(order[3]), first = Math.round(parts.cents*r.between(.3,.7)); pay(parts,{cents:first,text:parts.firm+' part 1'}); pay(parts,{cents:parts.cents-first,text:parts.firm+' part 2'})
  const short = invoice(order[4]); pay(short,{cents:short.cents-Math.round(r.between(500,2500))})
  invoice(order[5])
  payments.push({day:14,text:'Card terminal fee',cents:Math.round(r.between(900,2900))})
  payments.sort((a,b) => a.day-b.day || a.cents-b.cents).forEach((p,i) => { p.id = 'P'+(i+1) })
  return {invoices,payments}
}
export function reconcile({invoices,payments}) {
  const open = new Map(invoices.map(i => [i.id,i])), left = new Map(payments.map(p => [p.id,p])), found = []
  const settle = (invoice, used, kind, difference=0) => { open.delete(invoice.id); used.forEach(p => left.delete(p.id)); found.push({invoice:invoice.id,payments:used.map(p => p.id),kind,difference}) }
  const each = act => [...open.values()].forEach(i => act(i,[...left.values()]))
  each((i,all) => { const p = all.find(p => p.text.includes(i.id) && p.cents === i.cents); if (p) settle(i,[p],'reference') })
  each((i,all) => { const p = all.filter(p => p.cents === i.cents && p.text.includes(i.firm)); if (p.length === 1) settle(i,p,'amount') })
  each((i,all) => {
    const near = all.filter(p => p.text.includes(i.firm))
    for (const [n,a] of near.entries()) for (const b of near.slice(n+1)) if (a.cents+b.cents === i.cents && open.has(i.id)) settle(i,[a,b],'parts')
  })
  each((i,all) => { const p = all.find(p => p.text.includes(i.id)); if (p) settle(i,[p],'short',p.cents-i.cents) })
  return {found,unpaid:[...open.keys()],unknown:[...left.keys()]}
}
