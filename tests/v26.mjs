// Run with Node 22+ using node tests/v26.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {corePrompt,instant,needsRepair,storageEstimate,weights} from '../ultra4.js';
import {bindOrbit,cameraPose,followHands,zoom} from '../hand/orbit.js';
import {prebuiltAppConfig} from '../web-llm.js';

test('Local conversation tools handle colloquial Russian without swallowing other questions',()=>{
 for(const q of ['Ну сколько ты считаешь себя умной?', '«Насколько ты умная?»', 'Ну, на сколько ты умна?']){
  assert.match(instant(q,'auto'),/могу ошибаться/i);
 }
 assert.equal(instant('Насколько умна собака?','auto'),undefined);
 assert.equal(instant('Расскажи, как ты считаешь проценты','auto'),undefined);
 assert.match(instant('Сколько будет 15% от 260?', 'auto',expr=>{
  assert.equal(expr,'15*260/100');return 39;
 },true),/39/);
 assert.equal(instant('15% от 260','ru',()=>39,false),undefined);
});

test('Russian prompt and recovery distinguish output errors from quotations',()=>{
 assert.match(corePrompt('Как дела?','auto','Qwen3-1.7B'),/на естественном русском/);
 assert.match(corePrompt('Как дела?','en','Qwen3-1.7B'),/Answer in English/);
 assert.equal(needsRepair('Привет','Я не понимать вопрос','auto'),true);
 assert.equal(needsRepair('Привет','Я не понимаю вопрос','auto'),false);
 assert.equal(needsRepair('Переведи на английский','Я не понимать вопрос','auto'),false);
 assert.equal(needsRepair('hello','','auto'),true);
});

test('Every local Q4 profile has weights and WebLLM entries for f16 and f32',()=>{
 for(const [name,size] of Object.entries(weights)){
  assert.ok(size>0);
  for(const format of ['f16','f32']){
   const id=name+'-q4'+format+'_1-MLC';
   assert.ok(prebuiltAppConfig.model_list.find(m=>m.model_id===id)?.vram_required_MB,id);
  }
 }
});

test('Hidden and variable quotas do not turn into RAM estimates',async()=>{
 for(const storage of [null,{}, {estimate(){throw Error()}},{estimate:()=>({quota:0,usage:0})}]){
  assert.equal(await storageEstimate(storage),null);
 }
 const quota=await storageEstimate({estimate:async()=>({quota:50,usage:8})});
 assert.deepEqual(quota,{quota:50,usage:8,free:42});
});

const view=()=>({dist:5,minD:2,maxD:10,rotX:0,rotY:0,spin:true});
const hand=(x,span)=>({px:x,py:0.4,tracked:true,pinch:true,allLandmarks:span?[{9:{x:0,y:0}},{9:{x:span,y:0}}]:[]});
test('Two hands zoom without rotation or jumping after loss',()=>{
 const v=view();
 followHands(v,hand(0.1,0.2),0,1);
 followHands(v,hand(0.2,0.4),40,1);
 assert.ok(v.dist<5&&v.dist>=2);
 assert.equal(v.rotY,0);
 followHands(v,hand(0.3),80,1);
 followHands(v,hand(0.301),120,1);
 assert.equal(v.rotY,0);
 followHands(v,hand(0.4),160,1);
 const y=v.rotY;
 assert.ok(y>0);
 followHands(v,{tracked:false},200,1);
 followHands(v,hand(0.5),240,1);
 assert.equal(v.rotY,y);
 zoom(v,Infinity);assert.ok(v.dist<=10);
});

test('Touch capture, pinch, cancellation and smooth interpolation',()=>{
 const el=new EventTarget(),v=view();
 bindOrbit(el,v);
 const pointer=(type,pointerId,clientX)=>el.dispatchEvent(Object.assign(new Event(type),{pointerId,clientX,clientY:100}));
 pointer('pointerdown',1,5);
 pointer('pointermove',1,55);
 assert.equal(v.rotY,0.5);
 assert.equal(v.spin,false);
 pointer('pointerdown',2,105);
 pointer('pointermove',2,155);
 assert.equal(v.dist,2.5);
 pointer('pointercancel',2,155);
 pointer('lostpointercapture',1,55);
 assert.equal(v.touching,false);
 cameraPose(v,0.01);v.rotY=1;
 const {rotY}=cameraPose(v,0.016);
 assert.ok(rotY>0.5&&rotY<1);
});
