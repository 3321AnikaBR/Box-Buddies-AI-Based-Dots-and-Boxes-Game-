/* Minimal DOM test harness. Tests controller state and events without needing an installed browser. */
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),E=require("./engine.js");
const html=fs.readFileSync(__dirname+"/index.html","utf8"),nodes=new Map(),all=[],timers=[],saved=new Map(),downloads=[];
class Element{
 constructor(tag="div",id=""){this.tag=tag;this.id=id;this.children=[];this.dataset={};this.events={};this.style={setProperty:(k,v)=>{this.style[k]=v}};this._html="";this._text="";this.className="";this.disabled=false;this.hidden=false;this.value="";this.classList={toggle:(c,v)=>{let s=new Set(this.className.split(/\s+/).filter(Boolean));const yes=v===undefined?!s.has(c):v;yes?s.add(c):s.delete(c);this.className=[...s].join(" ");}};}
 addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
 fire(k){for(const fn of this.events[k]||[])fn({preventDefault(){}});}
 click(){if(!this.disabled)this.fire("click");if(this.tag==="a"&&this.download)downloads.push(this.download);}
 append(...els){this.children.push(...els);if(this.tag==="select"&&!this.value&&els[0])this.value=els[0].value;}
 remove(){}
 setAttribute(k,v){this[k]=v;}
 set innerHTML(v){this._html=v;this.children=[];} get innerHTML(){return this._html;}
 set textContent(v){this._text=String(v);} get textContent(){return this._text;}
 querySelector(s){return this._query??=new Element();}
}
for(const m of html.matchAll(/<([a-z]+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){
 const el=new Element(m[1],m[3]);const cls=m[2].match(/class="([^"]+)"/);if(cls)el.className=cls[1];el.hidden=/\bhidden\b/.test(m[2]);nodes.set(el.id,el);all.push(el);
}
for(const m of html.matchAll(/<select id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)){
 const el=nodes.get(m[1]);const options=[...m[2].matchAll(/<option value="([^"]+)"([^>]*)>/g)];el.value=(options.find(x=>x[2].includes("selected"))||options[0]||[])[1]||"";
}
const navs=[...html.matchAll(/<button class="nav[^"]*" data-page="([^"]+)"/g)].map(m=>{const n=new Element("button");n.dataset.page=m[1];n.className="nav";return n;});
const brand=new Element("a"),buttons=[...navs];const $=id=>nodes.get(id);
const doc={getElementById:$,createElement:t=>new Element(t),body:new Element(),querySelector:s=>brand,querySelectorAll:s=>s===".page"?all.filter(x=>x.className.split(" ").includes("page")):s===".nav"?navs:s==="[data-page]"?buttons:[]};
const win={BoxEngine:E,BENCHMARK_DATA:[],scrollTo(){}};
const ctx={window:win,document:doc,localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},performance,Date,console,Blob,URL:{createObjectURL:()=>"blob:test",revokeObjectURL(){}},setTimeout:fn=>{const t={fn,active:true};timers.push(t);return t;},clearTimeout:t=>{if(t)t.active=false;},confirm:()=>true};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+"/sample-results.js","utf8"),ctx);vm.runInContext(fs.readFileSync(__dirname+"/app.js","utf8"),ctx);
const drain=(limit=1000)=>{let n=0;while(timers.length){const t=timers.shift();if(t.active)t.fn();if(++n>limit)throw Error("Timer loop");}};
const edges=()=> $("board").children.filter(x=>x.className.startsWith("edge "));
const drawn=()=>edges().filter(x=>x.className.includes("drawn")).length;
assert.equal(edges().length,24);assert.equal(edges().filter(x=>!x.disabled).length,24);
edges().find(x=>!x.disabled).click();drain();assert(drawn()>=2);assert.match($("trace-content").innerHTML,/Search nodes/);
$("mode").value="friend";$("size").value="2";$("apply-settings").click();
assert.equal(edges().length,12);while(drawn()<12)edges().find(x=>!x.disabled).click();
assert.equal(+$("score1").textContent + +$("score2").textContent,4);assert(edges().every(x=>x.disabled));
$("mode").value="human";$("depth").value="1";$("apply-settings").click();
for(let n=0;n<24&&drawn()<12;n++){drain();if(drawn()<12)edges().find(x=>!x.disabled).click();}
drain();assert.equal(drawn(),12);const human=JSON.parse(saved.get("box-buddies-human-v1"));assert.equal(human.length,1);assert.equal(human[0].human_score+human[0].ai_score,4);
navs.find(x=>x.dataset.page==="lab").click();assert.match($("lab-stats").innerHTML,/400 \/ 400/);
$("export-human").click();assert(downloads.includes("box-buddies-human-results.csv"));
$("run-benchmark").click();drain();assert.match($("experiment-status").textContent,/Complete/);assert.match($("summary-body").innerHTML,/<td>63<\/td><td>37<\/td>/);
$("export-ai").click();assert(downloads.includes("box-buddies-ai-results.csv"));
navs.find(x=>x.dataset.page==="arena").click();$("arena-step").click();assert.equal(drawn(),1);$("arena-toggle").click();$("arena-toggle").click();drain();assert.equal(drawn(),1);
$("size").value="4";$("apply-settings").click();assert.equal(edges().length,40);
console.log("PASS: controller event handling, AI decisions, match scoring, recorded human history, CSV actions, 400-match benchmark, AI arena step/pause and board sizes (mock DOM).");
