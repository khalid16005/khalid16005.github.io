import test from 'node:test';
import assert from 'node:assert/strict';
import {project,createFingers} from '../hand/typing.js';
const hand=(x,z=0,pinch=false)=>{
 const h=Array.from({length:21},()=>({x,y:.5,z:0}));
 h[9].y=.4;h[8]={x,y:.3,z};if(pinch)h[4]=h[8];return h;
};
test('mirror and centered portrait crop',()=>{
 assert.deepEqual(project({x:.5,y:.5},390,844,640,480),{x:195,y:422});
 assert.ok(project({x:.6,y:.5},390,844,640,480).x<195);
});
test('independent taps survive swapped detections and reset on loss',()=>{
 const f=createFingers();
 const frame=(time,...hands)=>f.frame(hands,time,'tap',.2).map(s=>s?.hit);
 frame(0,hand(.3),hand(.7));frame(100,hand(.7),hand(.3));
 assert.deepEqual(frame(150,hand(.7),hand(.3,-.05)),[true,false]);
 assert.deepEqual(frame(220,hand(.3,-.05),hand(.7,-.05)),[false,true]);
 assert.deepEqual(frame(260,hand(.3,-.05),hand(.7,-.05)),[false,false]);
 frame(320);assert.deepEqual(frame(400,hand(.3,-.05)),[false,undefined]);
});
test('pinch requires release before repeating',()=>{
 const f=createFingers();
 const hit=(t,p=false)=>f.frame([hand(.4,0,p)],t,'pinch',.2)[0].hit;
 hit(0);hit(120);assert.ok(hit(160,true));assert.ok(!hit(360,true));
 hit(450);hit(570);assert.ok(hit(620,true));
});
