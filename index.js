import {timeline,stamp,analyze,defaults,guidance,endpoint,request} from './core.js'
const context=()=>SillyTavern.getContext()
function add(parent,tag,text='',cls=''){
 const e=document.createElement(tag)
 e.textContent=text
 e.className=cls
 parent.append(e)
 return e
}
function button(parent,label,fn){
 const b=add(parent,'button',label,'menu_button')
 b.type='button'
 b.onclick=fn
 return b
}
export function draw(parent,row){
 const list=row.items.filter(x=>x.value>=5)
 if(!list.length)return
 const d=add(parent,'details','','pulse-card pulse-scene')
 add(d,'summary','◈  Зависимости  ·  '+[...new Set(list.map(x=>x.person))].join(' / '))
 const body=add(d,'section')
 if(!row.error)add(body,'small','Время сцены · '+stamp(row.now))
 for(const x of list){
 const a=add(body,'article')
 a.style.setProperty('--tone',x.value>=85?'#ff8b95':x.value>=65?'#ffc38b':x.value>=40?'#b4b1ff':'#76dec9')
 const h=add(a,'div','','pulse-header')
 add(h,'b',x.person+' · '+x.name)
 add(a,'small','Тело '+x.percent+' · Тяга '+x.mind+'% · Контроль '+x.control+'%')
 if(x.event)add(a,'div',x.event.reason)
 add(a,'small','Последний раз · '+x.last)
 if(x.minutes)add(a,'small','Следующий порог · '+x.next)
 }
}
function init(){
 const root=add(document.querySelector('#extensions_settings2')||document.querySelector('#extensions_settings'),'details','', 'pulse-card')
 add(root,'summary','◈ NVL Pulse · Фоновый отыгрыш')
 const box=add(root,'details')
 add(box,'summary','Подключение к модели')
 const config=context().extensionSettings.pulseDirect??={}
 let api={url:config.url||'',model:config.model||'',key:''}
 function input(title,initial,type='text'){
 const f=add(add(box,'label',title),'input','','text_pole')
 f.type=type
 f.autocomplete='off'
 f.value=initial
 return f
 }
 const url=input('Базовый URL API',api.url)
 url.placeholder='https://openrouter.ai/api/v1'
 const model=input('Модель',api.model)
 model.placeholder='ID модели у провайдера'
 const key=input('Ключ API на эту сессию','','password')
 add(box,'small','OpenAI Chat Completions · нужен доступ из браузера (CORS). Ключ действует до перезагрузки. Для локального сервера можно оставить пустым.')
 const message=add(box,'small')
 url.oninput=()=>{key.value=''}
 function apply(){
 try{endpoint(url.value.trim())}catch{message.textContent='Укажите HTTPS или локальный URL без параметров.';return false}
 if(!model.value.trim()){message.textContent='Укажите модель';return false}
 pending?.abort()
 api={url:url.value.trim(),model:model.value.trim(),key:key.value.trim()}
 Object.assign(config,{url:api.url,model:api.model,needsKey:!!api.key})
 key.value=''
 context().saveSettingsDebounced()
 message.textContent='Настройки применены. '+(api.key?'Ключ в памяти.':'Без ключа.')
 refresh()
 return true
 }
 button(box,'Применить',apply)
 button(box,'Проверить сохранённое подключение',async()=>{
 if(!api.url||!api.model){message.textContent='Сначала примените настройки';return}
 message.textContent='Проверяю сохранённые настройки…'
 try{await request(api,[{role:'user',content:'Reply OK'}],AbortSignal.timeout(20000),12);message.textContent='Модель отвечает'}
 catch(e){message.textContent='Ошибка подключения. Проверьте адрес, CORS и ключ. '+(/^HTTP/.test(e.message)?e.message:'')}
 })
 button(box,'Забыть ключ',()=>{key.value='';api.key='';pending?.abort();message.textContent='Ключ удалён';refresh()})
 const ui=add(root,'div')
 ui.id='pulse-ui'
 let timer, pending, notice=""
 function refresh(autoId=null){
 const c=context()
 const data=c.chatMetadata.pulseV1||{rules:[],prompt:true}
 const rows=timeline(c.chat,data.rules,data.events)
 const row=rows.findLast(Boolean)
 for(const node of document.querySelectorAll('#chat .mes[mesid] .mes_text')){
 const id=Number(node.closest('.mes').getAttribute('mesid'))
 const old=node.querySelector(':scope > .pulse-card')
 const opened=old?.open
 old?.remove()
 if(data.panels&&rows[id])draw(node,rows[id])
 if(opened&&node.lastElementChild?.matches('.pulse-card'))node.lastElementChild.open=true
 }
 c.setExtensionPrompt('pulseV1',data.prompt&&row?guidance(row.items):'',1,1)
 ui.replaceChildren()
 if(!row)return add(ui,'div','Откройте чат с ответом персонажа.')
 if(row.now)add(ui,'b','Время сцены · '+stamp(row.now))
 if(row.error&&row.items.some(x=>x.minutes))add(ui,'small',row.error+'. Рост по времени приостановлен.','warning')
 function save(){
 if(context().chatId!==c.chatId)return
 c.chatMetadata.pulseV1=data
 c.saveMetadataDebounced()
 refresh()
 }
 const label=add(ui,'label')
 const check=add(label,'input')
 check.type='checkbox'
 check.checked=!!data.prompt
 label.append(' Передавать состояния модели')
 check.onchange=()=>{data.prompt=check.checked;save()}
 const show=add(ui,'label')
 const panel=add(show,'input')
 panel.type='checkbox'
 panel.checked=!!data.panels
 show.append(' Показывать карточки в чате')
 panel.onchange=()=>{data.panels=panel.checked;save()}
 const slot=JSON.stringify([c.groupId,c.characterId,c.chatId])
 const prefs=(config.chats??={})[slot]??={}
 const ready=!!api.url&&!!api.model&&(!config.needsKey||!!api.key)
 if(config.needsKey&&!api.key)add(ui,'small','Введите ключ в подключении для этой сессии.')
 const target=JSON.stringify([api.url,api.model])
 const labelAuto=add(ui,'label')
 const toggle=add(labelAuto,'input')
 toggle.type='checkbox'
 toggle.checked=prefs.auto===target&&ready
 toggle.disabled=!ready
 labelAuto.append(' Анализ после каждого нового ответа')
 toggle.onchange=()=>{
 prefs.auto=toggle.checked?target:null
 c.saveSettingsDebounced()
 refresh()
 }
 add(ui,'small','Выбранной модели отправляются последний ответ, до двух реплик игрока перед ним и список зависимостей с описаниями. Запросы могут быть платными.')
 const done=data.events?.[row.key]
 const available=!!ready&&!!row.items.length
 async function run(){
 if(pending||!available)return
 const controller=new AbortController()
 pending=controller
 const timeout=setTimeout(()=>controller.abort(),60000)
 notice='Анализ сцены…'
 const connection=api
 const version=JSON.stringify(data.rules)
 refresh()
 try{
 const result=await analyze(c,connection,row,controller.signal)
 const current=context()
 if(controller.signal.aborted||current.chatId!==c.chatId||current.chatMetadata!==c.chatMetadata||api!==connection||JSON.stringify(data.rules)!==version||timeline(current.chat,data.rules).findLast(Boolean)?.key!==row.key)return
 data.events??={}
 data.events[row.key]=result
 notice='Анализ сохранён'
 save()
 }catch{
 notice='Не удалось получить анализ. Проверьте подключение и поддержку JSON. Предыдущие значения сохранены.'
 }finally{
 clearTimeout(timeout)
 if(pending===controller){pending=null;refresh()}
 }
 }
 button(ui,done?'Пересчитать сцену':'Анализировать сцену',run).disabled=!available||!!pending
 if(done)button(ui,'Отменить анализ сцены',()=>{delete data.events[row.key];notice='';save()}).disabled=!!pending
 if(notice)add(ui,'small',notice)
 if(autoId===row.id&&toggle.checked&&!done&&available&&!pending){void run();return}
 function edit(old,use=false){
 ui.querySelector('form')?.remove()
 const form=add(ui,'form')
 function field(title,value='',type='text',max){
 const l=add(form,'label',title)
 const f=add(l,'input','','text_pole')
 f.type=type
 f.value=value
 f.required=true
 if(max){f.min=0;f.max=max;f.step=1}
 return f
 }
 const person=field('Персонаж, игрок или NPC',old?.person??c.name2)
 const name=field('Привычка или зависимость',old?.name)
 const note=field('Как персонаж это проявляет',old?.note||'')
 note.required=false
 note.placeholder='Например, при людях держится спокойно'
 const base=field('Физический дискомфорт, %',old? (Number.isInteger(old.body)?old.body:''):0,'number',100)
 const mind=field('Психологическая тяга, %',old?.mind??40,'number',100)
 const control=field('Самоконтроль, %',old?.control??70,'number',100)
 const minutes=field('Минут на +1 п. п. (0 — только события)',old?.minutes??0,'number',10080)
 const last=field('Последний раз',use?stamp(row.now):old?.last??'нет данных')
 const effects=old?.effects??defaults
 if(old)add(form,'small','Новая точка отсчёта с текущего ответа. Укажите целый уровень вручную, если прежний был дробным.')
 add(form,'button',use?'Подтвердить употребление':'Сохранить','menu_button').type='submit'
 button(form,'Отмена',()=>form.remove())
 form.onsubmit=e=>{
 e.preventDefault()
 if(!person.value.trim()||!name.value.trim())return
 if(old)data.rules[old.key].end=row.id
 data.rules.push({key:data.rules.length,id:row.id,start:row.now,person:person.value.trim(),name:name.value.trim(),base:+base.value,minutes:+minutes.value,effects,note:note.value.trim(),mind:+mind.value,control:+control.value,last:last.value})
 save()
 }
 person.focus()
 }
 for(const x of row.items){
 const line=add(ui,'div')
 add(line,'b',x.person+' · '+x.name)
 add(line,'small','Тело '+x.percent+' · Тяга '+x.mind+'% · Контроль '+x.control+'%'+(x.minutes?' · +1 п. п. за '+x.minutes+' мин.':' · только события'))
 if(x.event)add(line,'small',x.event.reason)
 {
 button(line,'Изменить',()=>edit(x))
 if(!row.error)button(line,'Последний раз сейчас',()=>edit(x,true))
 button(line,'Завершить',()=>{if(confirm('Завершить отслеживание с этого ответа?')){data.rules[x.key].end=row.id;save()}})
 }
 }
 button(ui,'＋ Добавить зависимость',()=>edit())
 }
 const c=context()
 c.eventSource.on(c.eventTypes.CHARACTER_MESSAGE_RENDERED,(id,type)=>{
 if(type!=='first_message')refresh(Number(id))
 })
 c.eventSource.on(c.eventTypes.CHAT_CHANGED,()=>{
 pending?.abort()
 pending=null
 notice=''
 refresh()
 })
 for(const key of ['MESSAGE_RECEIVED','MESSAGE_EDITED','MESSAGE_UPDATED','MESSAGE_SWIPED','MESSAGE_DELETED','MORE_MESSAGES_LOADED','GENERATION_ENDED']){
 if(c.eventTypes[key])c.eventSource.on(c.eventTypes[key],()=>{clearTimeout(timer);timer=setTimeout(refresh,100)})
 }
 refresh()
}
if(typeof SillyTavern!=='undefined')jQuery(init)
