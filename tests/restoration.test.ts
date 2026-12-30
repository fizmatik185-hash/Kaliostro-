import {test} from 'node:test'
import assert from 'node:assert/strict'
import {projects,projectAt,restoration} from '../src/content/works'
import {maxSeals} from '../src/sim/core'
import {plan} from '../src/sim/economy'
import {trials} from '../src/sim/politics'
import {decode,encode} from '../src/sim/save'
import {strength} from '../src/sim/war'
import {suggest} from '../src/sim/world'
import {Run} from './harness'

test('Each district offers exactly one permanent redevelopment. Old saves start with empty lots.',()=>{
  for(const project of projects){
    const r=new Run()
    const proposal={type:'restore',project} as const
    const work=restoration[project]
    assert.equal(projectAt(decode(encode(r.s)).state,work.site),undefined)
    assert.equal(r.maybe(proposal),false,project)
    r.industry()
    Object.assign(r.s,{authority:60,seals:3,army:30,trial:'justice',techs:['crop','pump'],laws:['bread'],cells:['books','ruins','warehouse']})
    r.s.nations.coast.trade=true
    r.s.factions.nobles=51
    r.s.progress.steel=12
    Object.assign(r.s.stock,{gold:0,wood:45,steel:22})
    assert.equal(r.maybe(proposal),false,'no money')
    r.s.stock.gold=300
    const before=plan(r.s),army=strength(r.s),stock={...r.s.stock}
    r.play(proposal)
    const after=plan(r.s)
    const persisted=decode(encode(r.s)).state
    assert.deepEqual(persisted,r.s)
    assert.equal(projectAt(persisted,work.site),project)
    assert.equal(r.s.seals,2)
    for(const good of ['gold','wood','steel'] as const)assert.equal(r.s.stock[good],stock[good]-work.cost[good]!)
    for(const other of projects.filter(p=>restoration[p].site===work.site))assert.equal(r.maybe({type:'restore',project:other}),false)
    if(project==='mint')assert.ok(after.balances.some(b=>b.label===work.name&&b.delta.gold===10))
    if(project==='bakery')assert.equal(after.net.food,before.net.food+3)
    if(project==='pier'){
      assert.equal(after.net.food,before.net.food+1)
      r.s.nations.coast.trade=false
      assert.equal(plan(r.s).net.food,before.net.food)
    }
    if(project==='foundry'){
      assert.equal(after.net.rifles,before.net.rifles+1)
      r.play({type:'recipe',id:6})
      assert.equal(plan(r.s).net.steel,0)
      assert.equal(plan(r.s).net.cannons,1)
    }
    if(project==='citadel'){
      assert.equal(strength(r.s).power,army.power+8)
      assert.equal(strength(r.s).defence,army.defence+26)
      assert.equal(after.balances.find(b=>b.label===work.name)?.delta.gold,-4)
      assert.ok(after.net.gold<=before.net.gold-4,'reduced support may also lower tax receipts')
    }
    if(project==='school'){
      assert.ok(!after.balances.some(b=>b.label==='Королевские школы'))
      r.next()
      assert.equal(r.s.seals,4)
      assert.equal(r.s.seals,maxSeals(r.s))
    }
  }
})

test('Changing factory priority reroutes a contested shipment without duplicating steel',()=>{
  const r=new Run('story',552,true)
  r.industry()
  r.s.stock.wood=70
  r.s.stock.steel=20
  const {x,y}=suggest(r.s,'arsenal')!
  r.play({type:'build',kind:'arsenal',x,y})
  r.play({type:'rail',from:7,to:3})
  r.play({type:'recipe',id:7})
  const a=plan(r.s)
  assert.equal(a.net.rifles,4)
  assert.equal(a.net.cannons,0)
  assert.equal(a.shipments.filter(x=>x.good==='steel').length,1)
  assert.match(a.lines.find(x=>x.id===7)!.reason,/поставок/)
  assert.equal(r.maybe({type:'priority',id:1}),false)
  r.play({type:'priority',id:7})
  const b=plan(r.s)
  assert.equal(b.net.rifles,0)
  assert.equal(b.net.cannons,1)
  assert.equal(b.shipments.find(x=>x.good==='steel')?.to,7)
  assert.equal(r.maybe({type:'priority',id:7}),false)
  r.play({type:'toggle',id:7})
  assert.equal(plan(r.s).net.rifles,4)
  r.play({type:'priority',id:6})
  assert.deepEqual(r.s.buildings.map(b=>b.id),[1,2,3,4,5,6,7])
})

test('All three verdicts cost evidence, end the cult and preclude further trials',()=>{
  for(const method of ['justice','mercy','fire'] as const){
    const r=new Run()
    const proposal={type:'trial',method} as const
    assert.equal(r.maybe(proposal),false)
    Object.assign(r.s,{cells:['books','warehouse','ruins'],cult:trials[method].limit,clues:trials[method].clues})
    if(method!=='justice')assert.equal(r.maybe(proposal),false)
    r.s.army=24
    r.s.stock.rifles=16
    r.s.laws=['freedom']
    r.play(proposal)
    assert.equal(r.s.clues,0)
    assert.equal(r.s.trial,method)
    assert.equal(r.s.cult,0)
    r.s.clues=10
    assert.equal(r.maybe({type:'trial',method:'justice'}),false)
    r.next()
    assert.equal(r.s.cult,0)
  }
})
