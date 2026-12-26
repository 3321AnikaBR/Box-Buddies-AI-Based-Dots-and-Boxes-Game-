/* Box Buddies — Dots and Boxes. Pure game logic, also usable from Node.js.
   An edge is drawn once. Closing one or two boxes gives another turn. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.BoxEngine=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const HEURISTICS={
    H1:{name:"Box Hunter",description:"Rewards completed boxes and possible captures.",score:10,capture:4,safe:0,chain:0},
    H2:{name:"Careful Fox",description:"Avoids giving three-sided boxes to the opponent.",score:10,capture:7,safe:3,chain:4},
    H3:{name:"Safe Builder",description:"Values safe edges and keeps future options open.",score:10,capture:3,safe:7,chain:1},
    H4:{name:"Smart Mix",description:"Combines captures, safe options and chain risk.",score:12,capture:8,safe:3,chain:5},
    B0:{name:"Baseline",description:"Uses only the current box score.",score:10,capture:0,safe:0,chain:0}
  };
  const IDS=["H1","H2","H3","H4"];
  const layouts=new Map();
  function layout(size){
    if(!Number.isInteger(size)||size<2||size>4)throw Error("Board size must be 2, 3 or 4.");
    if(layouts.has(size))return layouts.get(size);
    const edges=[],boxes=[],adj=[];
    const h=(r,c)=>r*size+c, v=(r,c)=>(size+1)*size+r*(size+1)+c;
    for(let r=0;r<=size;r++)for(let c=0;c<size;c++)edges.push({r,c,kind:"h"});
    for(let r=0;r<size;r++)for(let c=0;c<=size;c++)edges.push({r,c,kind:"v"});
    edges.forEach(()=>adj.push([]));
    for(let r=0;r<size;r++)for(let c=0;c<size;c++){
      const e=[h(r,c),h(r+1,c),v(r,c),v(r,c+1)];const id=boxes.length;boxes.push({r,c,edges:e});e.forEach(x=>adj[x].push(id));
    }
    const result={size,edges,boxes,adj};layouts.set(size,result);return result;
  }
  function create(size=3){const l=layout(size);return{layout:l,edges:new Int8Array(l.edges.length),owners:new Int8Array(l.boxes.length),sides:new Int8Array(l.boxes.length),scores:[0,0,0],turn:1,moves:0};}
  function clone(s){return{layout:s.layout,edges:s.edges.slice(),owners:s.owners.slice(),sides:s.sides.slice(),scores:s.scores.slice(),turn:s.turn,moves:s.moves};}
  function legal(s){const a=[];for(let i=0;i<s.edges.length;i++)if(!s.edges[i])a.push(i);return a;}
  function nextPlayer(p){return 3-p;}
  function over(s){return s.moves===s.edges.length;}
  function winner(s){if(!over(s))return null;return s.scores[1]===s.scores[2]?0:(s.scores[1]>s.scores[2]?1:2);}
  // Mutate temporarily during minimax to avoid copying every search node.
  function make(s,e){
    if(!Number.isInteger(e)||e<0||e>=s.edges.length||s.edges[e]||over(s))return null;
    const p=s.turn, claimed=[];
    s.edges[e]=p;s.moves++;
    for(const b of s.layout.adj[e]){
      s.sides[b]++;
      if(s.sides[b]===4){s.owners[b]=p;s.scores[p]++;claimed.push(b);}
    }
    if(!claimed.length)s.turn=nextPlayer(p);
    return{edge:e,player:p,claimed};
  }
  function undo(s,m){
    s.turn=m.player;s.edges[m.edge]=0;s.moves--;
    for(const b of s.layout.adj[m.edge])s.sides[b]--;
    for(const b of m.claimed){s.owners[b]=0;s.scores[m.player]--;}
  }
  function play(s,e){const a=clone(s),move=make(a,e);return move?{state:a,move}:null;}
  function edgeInfo(s,e){
    let captures=0,risky=0;
    for(const b of s.layout.adj[e]){if(s.sides[b]===3)captures++;else if(s.sides[b]===2)risky++;}
    return{captures,risky};
  }
  function features(s){
    let two=0,three=0,safe=0;
    for(const n of s.sides){if(n===2)two++;else if(n===3)three++;}
    for(let i=0;i<s.edges.length;i++){if(s.edges[i])continue;const q=edgeInfo(s,i);if(q.captures===0&&q.risky===0)safe++;}
    return{two,three,safe};
  }
  function evaluate(s,p,id){
    const h=HEURISTICS[id];if(!h)throw Error("Unknown heuristic.");
    const diff=s.scores[p]-s.scores[nextPlayer(p)];
    if(over(s))return diff===0?0:(diff>0?10000+diff*100:-10000+diff*100);
    if(id==="B0")return diff*h.score;
    const f=features(s),sign=s.turn===p?1:-1;
    // Initiative belongs to the player whose actual turn it is, even after a capture.
    const safeBonus=f.safe>0?Math.min(f.safe,6):0;
    const chainRisk=f.safe===0?f.two:0;
    return diff*h.score+sign*(h.capture*f.three+h.safe*safeBonus-h.chain*chainRisk);
  }
  function ordered(s,seedOrder){
    let moves=legal(s).map(e=>{const q=edgeInfo(s,e);return{e,key:q.captures*100-q.risky*10,tie:seedOrder?seedOrder[e]:-e};});
    moves.sort((a,b)=>b.key-a.key||b.tie-a.tie);return moves.map(x=>x.e);
  }
  function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
  function choose(state,id="H4",depth=3,random=null){
    if(!HEURISTICS[id]||!Number.isInteger(depth)||depth<1||depth>4)throw Error("Invalid search settings.");
    const s=clone(state),p=s.turn,elapsedStart=performance.now();
    const stats={nodes:0,cutoffs:0};
    const tie=random?Array.from(s.edges,()=>random()):null;
    function search(d,alpha,beta){
      stats.nodes++;
      if(d===0||over(s))return evaluate(s,p,id);
      const max=s.turn===p;
      let best=max?-Infinity:Infinity;
      for(const e of ordered(s,tie)){
        const m=make(s,e),v=search(d-1,alpha,beta);undo(s,m);
        if(max){best=Math.max(best,v);alpha=Math.max(alpha,best);}
        else {best=Math.min(best,v);beta=Math.min(beta,best);}
        if(alpha>=beta){stats.cutoffs++;break;}
      }return best;
    }
    let best=-Infinity,edge=null,candidates=[];
    for(const e of ordered(s,tie)){
      const m=make(s,e),value=search(depth-1,-Infinity,Infinity);undo(s,m);
      candidates.push({edge:e,value});if(value>best){best=value;edge=e;}
    }
    return{edge,score:edge===null?0:best,candidates,nodes:stats.nodes,cutoffs:stats.cutoffs,ms:performance.now()-elapsedStart};
  }
  // Fixed seed, 2 randomized opening strokes and alternating heuristic seats.
  // All searches use the same depth. The baseline evaluates only box score.
  function simulate(id,{size=3,depth=2,seed=1,first=true,opponent="B0"}={}){
    const s=create(size),random=rng(seed),a=first?1:2,opening=[],sequence=[];
    for(let i=0;i<2&&!over(s);i++){const moves=legal(s),e=moves[Math.floor(random()*moves.length)];make(s,e);opening.push(e);sequence.push(e);}
    const stat=[null,{ms:0,nodes:0,cutoffs:0,decisions:0},{ms:0,nodes:0,cutoffs:0,decisions:0}];
    while(!over(s)){
      const p=s.turn,d=choose(s,p===a?id:opponent,depth,random);
      if(d.edge===null)throw Error("Search returned no legal edge.");
      const z=stat[p];z.ms+=d.ms;z.nodes+=d.nodes;z.cutoffs+=d.cutoffs;z.decisions++;
      make(s,d.edge);sequence.push(d.edge);
    }
    const b=nextPlayer(a),w=winner(s);
    return{heuristic:id,opponent,board:size,depth,seed,first:first?"H":"B",result:w===0?"Draw":w===a?"Win":"Loss",h_score:s.scores[a],b_score:s.scores[b],moves:s.moves,h_ms:stat[a].ms,b_ms:stat[b].ms,h_nodes:stat[a].nodes,b_nodes:stat[b].nodes,h_cutoffs:stat[a].cutoffs,b_cutoffs:stat[b].cutoffs,h_decisions:stat[a].decisions,b_decisions:stat[b].decisions,opening:opening.join("-"),sequence:sequence.join("-")};
  }
  function summarize(records){
    return IDS.map(id=>{
      const r=records.filter(x=>x.heuristic===id),n=r.length,w=r.filter(x=>x.result==="Win").length,l=r.filter(x=>x.result==="Loss").length,d=n-w-l;
      const total=k=>r.reduce((sum,x)=>sum+Number(x[k]||0),0),decisions=total("h_decisions");
      return{heuristic:id,name:HEURISTICS[id].name,games:n,wins:w,losses:l,draws:d,win_rate:n?100*w/n:0,ratio:l?(w/l).toFixed(2):w?"No losses":"N/A",avg_ms:decisions?total("h_ms")/decisions:0,avg_nodes:decisions?total("h_nodes")/decisions:0};
    });
  }
  function csv(rows){if(!rows.length)return"";const keys=Object.keys(rows[0]),escape=x=>'"'+String(x??"").replace(/"/g,'""')+'"';return keys.join(",")+"\n"+rows.map(r=>keys.map(k=>escape(r[k])).join(",")).join("\n")+"\n";}
  return{HEURISTICS,IDS,layout,create,clone,legal,over,winner,make,undo,play,edgeInfo,features,evaluate,choose,rng,simulate,summarize,csv};
});
