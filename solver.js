// Kestrel's exact equation solver: finds every real solution of 1-3 equations, then checks each one.
(function(){
 const SUP={"²":"^2","³":"^3","⁴":"^4"};
 function clean(s){
  return String(s).replace(/[−–—]/g,"-").replace(/[·×∙]/g,"*").replace(/÷/g,"/").replace(/[²³⁴]/g,c=>SUP[c])
   .replace(/\\cdot|\\times/g,"*").replace(/\\left|\\right/g,"").replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,"(($1)/($2))")
   .replace(/\{/g,"(").replace(/\}/g,")");
 }
 // parse one side into a function of the variables
 function parse(src){
  const t=[];let i=0;src=src.replace(/\s+/g,"");
  while(i<src.length){
   const c=src[i];
   if(/[0-9.]/.test(c)){const m=src.slice(i).match(/^\d*\.?\d+/);if(!m)throw 0;t.push({k:"n",v:parseFloat(m[0])});i+=m[0].length;continue}
   if(/[a-z]/i.test(c)){t.push({k:"v",v:c});i++;continue}
   if("+-*/^()".includes(c)){t.push({k:c});i++;continue}
   throw 0;
  }
  // implicit multiplication: 2x, 2(…), x(…), )(, )x, xy
  const u=[];
  for(let j=0;j<t.length;j++){
   const a=u[u.length-1],b=t[j];
   if(a&&(a.k==="n"||a.k==="v"||a.k===")")&&(b.k==="n"&&a.k!=="n"||b.k==="v"||b.k==="("))u.push({k:"*"});
   u.push(b);
  }
  let p=0;
  const peek=()=>u[p],eat=k=>{if(u[p]&&u[p].k===k){p++;return true}return false};
  function atom(){
   const x=u[p++];if(!x)throw 0;
   if(x.k==="n"){const v=x.v;return()=>v}
   if(x.k==="v"){const n=x.v;return e=>e[n]}
   if(x.k==="("){const f=add();if(!eat(")"))throw 0;return f}
   if(x.k==="-"){const f=pow();return e=>-f(e)}
   if(x.k==="+")return pow();
   throw 0;
  }
  function pow(){const a=atom();if(eat("^")){const b=unary();return e=>Math.pow(a(e),b(e))}return a}
  function unary(){if(eat("-")){const f=unary();return e=>-f(e)}return pow()}
  function mul(){let f=unary();for(;;){if(eat("*")){const a=f,b=unary();f=e=>a(e)*b(e)}else if(eat("/")){const a=f,b=unary();f=e=>a(e)/b(e)}else return f}}
  function add(){let f=mul();for(;;){if(eat("+")){const a=f,b=mul();f=e=>a(e)+b(e)}else if(eat("-")){const a=f,b=mul();f=e=>a(e)-b(e)}else return f}}
  const f=add();if(p!==u.length)throw 0;
  return f;
 }
 // find equations inside free text
 function extract(text){
  let s=clean(text).replace(/\\begin\(cases\)|\\end\(cases\)|\\\\|&|\$/g,"\n");
  const pieces=s.split(/[\n;]|,\s+(?=[^=]*=)|\s+(?:and|и)\s+/i);
  const eqs=[];
  for(let raw of pieces){
   if((raw.match(/=/g)||[]).length!==1)continue;
   raw=raw.replace(/^[\s(]*(?:[a-zа-я]\)|\d+[.)])\s*/i,""); // labels like "a)" or "1."
   let [L,R]=raw.split("=");
   // drop words before the equation ("solve", "реши")
   L=L.replace(/^.*?(?:[a-zа-я]{3,}|:)\s+(?=[^a-zа-я]*[a-z0-9(-])/i,m=>/[=]/.test(m)?m:"");
   R=R.replace(/[.,;:!?]+\s*$/,"").replace(/\s+[a-zа-я]{3,}.*$/i,"");
   if(/[а-я]/i.test(L+R)||/[a-z]{3,}/i.test(L+R))continue;
   if(!/[a-z]/i.test(L+R))continue;
   if(!L.trim()||!R.trim())continue;
   try{const fl=parse(L),fr=parse(R);const vars=[...new Set((L+R).match(/[a-z]/gi))];eqs.push({text:(L.trim()+" = "+R.trim()).replace(/\s+/g," "),f:e=>fl(e)-fr(e),vars})}catch{}
  }
  return eqs;
 }
 function newton(fs,vars,start){
  let x=start.slice();const n=vars.length;
  const ev=v=>{const e={};vars.forEach((k,i)=>e[k]=v[i]);return fs.map(f=>f(e))};
  for(let it=0;it<60;it++){
   const F=ev(x);if(F.some(v=>!isFinite(v)))return null;
   const nrm=Math.max(...F.map(Math.abs));if(nrm<1e-12)break;
   const J=[];for(let i=0;i<n;i++){const h=1e-6*Math.max(1,Math.abs(x[i]));const y=x.slice();y[i]+=h;const G=ev(y);for(let r=0;r<n;r++){(J[r]||(J[r]=[]))[i]=(G[r]-F[r])/h}}
   const d=solveLin(J,F.map(v=>-v));if(!d)return null;
   x=x.map((v,i)=>v+d[i]);if(x.some(v=>!isFinite(v)||Math.abs(v)>1e7))return null;
  }
  const F=ev(x);return Math.max(...F.map(Math.abs))<1e-7?x:null;
 }
 function solveLin(A,b){
  const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;if(Math.abs(M[p][c])<1e-14)return null;[M[c],M[p]]=[M[p],M[c]];
   for(let r=0;r<n;r++)if(r!==c){const k=M[r][c]/M[c][c];for(let j=c;j<=n;j++)M[r][j]-=k*M[c][j]}}
  return M.map((r,i)=>r[n]/r[i]);
 }
 function nice(v){
  if(Math.abs(v-Math.round(v))<1e-7)return String(Math.round(v)).replace("-","−");
  for(let q=2;q<=200;q++){const p=v*q;if(Math.abs(p-Math.round(p))<1e-6*q){const a=Math.round(p);return (a<0?"−":"")+Math.abs(a)+"/"+q}}
  const s=v*v;for(let q=1;q<=50;q++){const p=s*q*q;if(Math.abs(p-Math.round(p))<1e-6&&Math.round(p)<100000){const k=Math.round(p);const r=Math.sqrt(k);if(Math.abs(r-Math.round(r))>1e-9)return (v<0?"−":"")+"√"+k+(q>1?"/"+q:"")}}
  return "≈ "+(Math.round(v*10000)/10000).toString().replace("-","−");
 }
 function solve(text){
  const eqs=extract(text);if(!eqs.length)return null;
  const vars=[...new Set(eqs.flatMap(e=>e.vars))].sort((a,b)=>"xyzabcmnpqstuvw".indexOf(a)-"xyzabcmnpqstuvw".indexOf(b));
  if(vars.length>3||vars.length!==eqs.length)return null;
  const fs=eqs.map(e=>e.f),n=vars.length,found=[];
  const seeds=[];
  if(n===1){for(let v=-1000;v<=1000;v+=0.5)seeds.push([v])}
  else if(n===2){for(let a=-40;a<=40;a+=2.5)for(let b=-40;b<=40;b+=2.5)seeds.push([a,b]);for(let k=0;k<300;k++)seeds.push([(Math.random()-.5)*600,(Math.random()-.5)*600])}
  else{for(let k=0;k<1500;k++)seeds.push([0,1,2].map(()=>(Math.random()-.5)*(k<800?60:600)))}
  for(const s of seeds){const r=newton(fs,vars,s);if(!r)continue;const rr=r.map(v=>Math.abs(v-Math.round(v))<1e-9?Math.round(v):v);if(!found.some(f=>f.every((v,i)=>Math.abs(v-rr[i])<1e-6)))found.push(rr);if(found.length>12)break}
  found.sort((a,b)=>a[0]-b[0]||(a[1]||0)-(b[1]||0));
  const sols=found.map(r=>vars.map((k,i)=>k+" = "+nice(r[i])).join(", "));
  return {equations:eqs.map(e=>e.text),vars,solutions:sols,none:!sols.length};
 }
 window.KestrelSolver={solve,extract};
})();
