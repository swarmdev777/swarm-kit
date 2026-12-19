import assert from 'node:assert/strict'
import test from 'node:test'
import {validateSteps} from '../src/stage.js'

const root={querySelectorAll:()=>['left','right'].map(target=>({dataset:{target}}))}
const check={actor:'kim',verb:'check',to:'left'}
const move={actor:'ana',verb:'carry',from:'left',to:'right'}
test('a handoff can reuse the same actor on a later step',()=>{
  assert.deepEqual(validateSteps(root,[[check,move],check]),[])
})
test('parallel duplicates and invalid fan targets identify the affected step',()=>{
  const issues=validateSteps(root,[move,[check,{actor:'Kim',verb:'fan',targets:['left','lost']}],{actor:'rio',verb:'warp'}])
  assert.deepEqual(issues.map(i=>[i.step,i.message]),[
    [2,'Actor used twice in parallel'],[2,'Unknown target lost'],
    [3,'Unknown verb warp'],[3,'Missing target']
  ])
})
