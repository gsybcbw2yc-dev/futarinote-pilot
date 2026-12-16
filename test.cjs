const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync(__dirname+"/index.html","utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const document={getElementById(){return {addEventListener(){}}}};
const ctx=vm.createContext({document});
vm.runInContext(script.slice(0,script.indexOf('reset.addEventListener("click"')),ctx);
vm.runInContext(`
if(Q.length!==18)throw Error("Expected 18 questions");
for(const [a] of OPTIONS)for(const [b] of OPTIONS){
 const A={v:a,i:false},B={v:b,i:false};
 const g=classify(A,B);
 if(g!==classify(B,A))throw Error("Non-symmetric classification");
 if((a==='x'||b==='x')!==(g==='skip'))throw Error('Wrong skip');
 if(a==='4'&&b==='0'&&g!=='talk')throw Error("Wrong opposition");
 if(a==='4'&&b==='4'&&g!=='both')throw Error("Wrong common wish");
 if(a==='0'&&b==='0'&&g!=='avoid')throw Error("Wrong common avoid");
}
const a=Q.map((_,i)=>({v:OPTIONS[i%6][0],i:i%6!==5&&i%2===0}));
if(JSON.stringify(decode(encode(a)))!==JSON.stringify(a))throw Error("Code roundtrip");
for(const bad of ['bad','FN02-'+'40'.repeat(18),'FN01-'+'40'.repeat(17),'FN01-'+'x1'.repeat(18),'FN01-'+'91'.repeat(18)]){let rejected=false;try{decode(bad)}catch{rejected=true}if(!rejected)throw Error('Accepted invalid code')}
if(E('<&>')!=='&lt;&amp;&gt;')throw Error("Escaping mismatch");
`,ctx);
assert(html.includes("connect-src 'none'"));
assert(!/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB)\b/.test(script));
console.log("PASS: question count, 36 symmetric classifications, skip, code roundtrip/rejections, escaping, no network/storage APIs, CSP");
