import test from "node:test";
import assert from "node:assert/strict";
import {solveExact,mathReply} from "../v40/exact-math.mjs";
const eq=(q,roots)=>assert.deepEqual(solveExact(q).roots.slice().sort(),roots.slice().sort());
test("original Ultra 5.9 failure",()=>{const q="Solve the equation over all real numbers:\n(x² − 5x + 5)² − 5(x² − 5x + 5) + 5 = x\nFind every real solution exactly.";eq(q,["1","5","2 - √3","2 + √3"]);assert.match(mathReply(q),/completeness/)});
test("linear, decimals, fractions",()=>{eq("3(x+2)=2(x-1)",["-8"]);eq("0.5x=1.5",["3"]);eq("x/3+1/2=5/6",["1"])});
test("quadratic roots, repeated roots, no real roots",()=>{eq("2x²-5x-3=0",["-1/2","3"]);eq("x^2-2=0",["-√2","√2"]);eq("x^2-6x+9=0",["3"]);assert.equal(solveExact("x^2+2x+3=0").kind,"none")});
test("higher degrees, identities and contradictions",()=>{eq("x^4-5x^2+4=0",["1","-1","2","-2"]);eq("(x-3)^4=0",["3"]);assert.equal(solveExact("x^4+5x^2+4=0").kind,"none");assert.equal(solveExact("x^2=x^2").kind,"all");assert.equal(solveExact("x+1=x+2").kind,"none")});
test("unsupported input does not invent roots",()=>{assert.equal(solveExact("x/(x-1)=2"),null);assert.equal(solveExact("x+y=3"),null);assert.equal(solveExact("x^5-x+1=0").kind,"unsupported")});

test("inline English prompt with trailing instructions",()=>{const q="Solve x^6 - 7x^4 + 7x^2 - 1 = 0 over the real numbers. Find all real solutions exactly. Show every step, verify the solutions, and prove that there are no other real roots. Do not use numerical approximations.";eq(q,["1","-1","1 - √2","1 + √2","-1 - √2","-1 + √2"]);assert.match(mathReply(q),/completeness/)});
test("inline instructions and restrictions",()=>{eq("Solve x^2-5x+6=0. Find all real roots.",["2","3"]);eq("Реши x^2-4=0 в действительных числах.",["-2","2"]);assert.equal(solveExact("x^2=4; x>0"),null);assert.equal(solveExact("x^2=4 and x=2"),null)});
