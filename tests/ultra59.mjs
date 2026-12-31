import test from "node:test";
import assert from "node:assert/strict";
import {policy59,budget59,BASE_WEIGHTS,prompt59} from "../v39/ultra59.mjs";
test("light phone profile",()=>{const p=policy59("hello","auto",false,true,true);assert.equal(p.mode,"fast");assert.equal(p.think,false);assert.ok(p.output<=620);assert.equal(BASE_WEIGHTS,"Qwen3-0.6B")});
test("manual deep and solved tasks",()=>{assert.equal(policy59("solve x","auto",true,true,true).mode,"deep");assert.equal(policy59("solve x","deep",true,true,true,true).think,false);assert.equal(policy59("write a story","deep",true,true,true).review,false)});
test("budget caps and rejects oversized messages",()=>{const count=s=>s.length;assert.equal(budget59("abc","def",999,500,count),294);assert.throws(()=>budget59("a".repeat(300),"b",500,500,count));});
test("honest prompts",()=>{assert.match(prompt59(false),/Qwen3 0.6B/);assert.match(prompt59(true),/Russian/);});
