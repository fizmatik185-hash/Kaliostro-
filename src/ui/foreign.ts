import { country,person,tactics } from '../content/catalog'
import { allies,lands,owns,season,sign,wars } from '../sim/core'
import { nations,type Nation,type State,type Tactic } from '../sim/model'
import { enemy,matchup,strength } from '../sim/war'
import { act,card,drawer,head,kicker,link,nav,pair,ready,row,statusBar,sub,tab,tag,text,tip } from './components'
import { art,button,icon,meter,portrait,stamp } from './shared'
import { edictCard } from './government'

const marks:Record<Nation|'capital',[number,number,string,string]>={
  capital:[42,49,'crown','#dfb15b'],north:[25,20,'mountain','#81b6e9'],east:[80,23,'sun','#ed9662'],coast:[76,71,'ship','#7bdecc']
}
const diplomatic={war:'Война',peace:'Мир',ally:'Союз',annexed:'В составе королевства'}
const flag=(s:State,id:Nation)=>{
 const n=s.nations[id]
 return tag(n.status==='peace'&&n.truce>s.week?'Перемирие':diplomatic[n.status],n.status==='war'?'red':owns(s,id)?'green':'')
}
const front=(s:State,id:Nation)=>{
 const n=s.nations[id]
 const until=n.invasion-s.week
 return tip('Вторжение через '+until+' нед. Шанс удержать рубеж · '+matchup(s,id,'defend').chance+'%.','warn','warning')
}
export function politicalMap(s:State){
 return '<div class="political-map">'+(['capital',...nations] as const).map(id=>{
  const [x,y,glyph,color]=marks[id]
  const caption=id==='capital'?'Калиостро':country[id].name
  const cls=id==='capital'?'home':s.nations[id].status
  return button(id==='capital'?'district':'nation:'+id,'<span class="sigil">'+icon(glyph)+'</span><b>'+caption+'</b>'+(id!=='capital'&&cls!=='peace'?'<small>'+diplomatic[s.nations[id].status]+'</small>':''),'map-name '+cls,caption,false,'style="--ax:'+x+'%;--ay:'+y+'%;--banner:'+color+'"')
 }).join('')+'</div>'
}
export function world(s:State){
 const power=strength(s)
 return drawer('world',politicalMap(s)+
    '<div class="figures">'+[['Земли',lands(s)],['Союзы и вассалы',allies(s).length],['Сила',power.power]].map(([k,v])=>'<span><b>'+v+'</b>'+k+'</span>').join('')+'</div>'+
    nations.map(id=>{
     const n=s.nations[id]
     return button('nation:'+id,portrait(person[id].portrait)+'<span><strong>'+country[id].name+'</strong><small>'+country[id].citadel+' · сила '+enemy(s,id)+'<br/>Расположение '+n.favor+' / 100</small></span>'+flag(s,id)+icon('next'),'pick-row nation-row')
    }).join('')+
    tip('Посещайте соседей лично. При расположении 70 и авторитете 50 возможен союз. С 6-й недели при расположении 12 или ниже сосед может объявить войну.','ally')+row(nav('army','Гарнизон','shield'),nav('travel:capital','В столицу','home')),
    {wide:true})
}
export function nationPage(s:State,id:Nation){
 const n=s.nations[id]
 const c=country[id]
 const war=n.status==='war',annexed=n.status==='annexed'
 const resident=person[id]
 const captured=n.lands>0?n.lands===1?c.land:'Обе провинции':n.lands<0?'Утрачено областей · '+Math.abs(n.lands):'Прежняя граница'
 return drawer('diplomacy',
  '<div class="profile">'+portrait(resident.portrait)+'<div>'+kicker(resident.role)+'<h2>'+resident.name+'</h2>'+sub(c.citadel)+'</div></div>'+
  card(head(c.name,flag(s,id))+
    (!annexed?pair('Расположение',n.favor+' / 100')+meter(n.favor,n.favor<18?'ember':'honey')+pair('Сила противника',enemy(s,id)):'')+
    pair('Граница',captured)+(n.truce>s.week?pair('Перемирие',n.truce-s.week+' нед.'):'')+
    (n.trade?ready('Торговля · +7 в неделю'):'')+
    (owns(s,id)?ready(c.perk+' и даёт +5 силы'):sub('При союзе или присоединении · '+c.perk.toLowerCase()+' и даёт +5 силы.')))+
  (war?front(s,id)+nav('battle:'+id,'План похода','war','main'):nav('travel:'+id,'Посетить · '+c.citadel,'compass','main'))+
  (n.agent?ready(resident.name+' на вашей службе'):war?'':link('talk:'+id,'Личная встреча · '+resident.name,'talk'))+
  (!annexed?head('Переговоры')+sub('Одно дипломатическое решение с каждой державой за неделю.')+
    (war?act(s,{type:'diplomacy',nation:id,action:'peace'},{glyph:'ally',details:true}):
      act(s,{type:'diplomacy',nation:id,action:'gift'},{glyph:'flag',details:true})+
      (!n.trade?act(s,{type:'diplomacy',nation:id,action:'treaty'},{glyph:'market',details:true}):'')+
      (n.status!=='ally'?act(s,{type:'diplomacy',nation:id,action:'alliance'},{glyph:'ally',details:true}):'')+
      (n.status==='ally'?act(s,{type:'diplomacy',nation:id,action:'rupture'},{cls:'danger',ask:true,glyph:'alert'}):
       act(s,{type:'diplomacy',nation:id,action:'declare'},{cls:'danger',ask:true,glyph:'war'}))):''),
  {heading:c.name,back:'world',top:statusBar(s)})
}
export function army(s:State,page:string){
 const {power,defence,armed,alliesPower}=strength(s)
 const war=wars(s)
 const body=page==='army'?art(5)+
  '<div class="figures"><span><b>'+s.army+'</b>Солдаты</span><span><b>'+power+'</b>Сила</span><span><b>'+defence+'</b>Оборона</span></div>'+
  card(pair(stamp('rifles')+' Стрелки',armed+' из '+s.army)+meter(armed,'honey',Math.max(1,s.army))+
    pair(stamp('cannons')+' Пушки',s.stock.cannons)+pair('Дополнительные караулы',s.guards+' из 4')+pair('Поддержка союзников','+'+alliesPower)+
    sub('Ружья со склада автоматически выдаются солдатам. Каждые 4 бойца могут обслуживать одну пушку. Форты действуют только в обороне.'))+
    (war.length?war.map(id=>nav('battle:'+id,'Поход · '+country[id].name,'war','danger')).join(''):'')+
    edictCard(s,'levy')+edictCard(s,'fortify')+row(nav('production','Оружейные','factory'),nav('market','На рынок','market')):
    head('Границы',tag(lands(s)+' обл.'))+
    tip('Две наступательные победы с исходной границы присоединяют державу. Поражение стоит области, людей и припасов. После потери последней области под ударом столица.','flag')+
    nations.map(id=>{
      const n=s.nations[id]
      return card(head(country[id].name,flag(s,id))+
        (n.status==='annexed'?ready('Обе провинции под вашим знаменем'):
        pair('Сила соседа',enemy(s,id))+pair('Изменение границы',sign(n.lands))+
        (n.status==='war'?front(s,id)+nav('battle:'+id,'План похода','war','main'):'')+
        link('nation:'+id,'Дипломатия','ally')))
    }).join('')+nav('world','Карта держав','map')
 return drawer('army',body,{tabs:tab(page,[['army','Войско'],['borders','Границы']]),top:statusBar(s)})
}
export function battle(s:State,id:Nation){
 const n=s.nations[id]
 if(n.status!=='war')return nationPage(s,id)
 return drawer('army',
   art(5)+head('Поход на '+country[id].name)+front(s,id)+
   text((n.lands<0?'Первым делом нужно вернуть утраченные области.':n.lands===1?'Ещё одна победа присоединит державу.':'За победу вы займёте область «'+country[id].land+'».')+' Поражение приведёт к потере территории и перемирию.')+
   (season(s)===3?tip('Зимний поход требует двойного пайка.','winter'):'')+
   (Object.keys(tactics) as Tactic[]).map(t=>{
    const a=matchup(s,id,t)
    return card(head(tactics[t].name,tag(a.chance+'% на победу',a.chance>=65?'green':a.chance<45?'red':''))+
    meter(a.chance,a.chance<45?'ember':'honey')+text(tactics[t].desc)+
    sub('Силы · '+a.ours+' против '+a.theirs+'. Бонус тактики '+sign(a.bonus)+'.')+
    act(s,{type:'battle',nation:id,tactic:t},{label:'Начать поход',glyph:'war',ask:true,cls:'main'}))
   }).join('')+
   link('nation:'+id,'Вернуться к переговорам','ally'),{heading:'Военный совет',top:statusBar(s),back:'nation:'+id})
}
