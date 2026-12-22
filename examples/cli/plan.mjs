// swarm-kit run examples/cli/plan.mjs
// A plan is data. It can only use the tools listed here.
export const tools = {
  words:{requires:['text'],run:({text}) => text.toLowerCase().match(/\p{L}+/gu) ?? []},
  count:{requires:['list'],run:({list}) => list.length},
  top:{requires:['list'],run:({list,n=3}) => Object.entries(Object.groupBy ? Object.groupBy(list,w => w) : list.reduce((all,w) => ((all[w] ??= []).push(w),all),{}))
    .sort((a,b) => b[1].length-a[1].length || (a[0] < b[0] ? -1 : 1)).slice(0,n).map(([w]) => w).join(', ')},
  write:{requires:['text'],run:({text}) => text}
}
export const plan = {steps:[
  {id:'split',tool:'words',with:{text:'The moth circles the lamp. The lamp hums. The moth rests.'}},
  {id:'total',tool:'count',with:{list:'${split}'}},
  {id:'common',tool:'top',with:{list:'${split}',n:2}},
  {id:'report',tool:'write',with:{text:'${total} words, mostly: ${common}'}}
]}
