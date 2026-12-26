/* Browser UI for Box Buddies. All calculation is in engine.js. */
(() => {
  "use strict";
  const E=window.BoxEngine, $=id=>document.getElementById(id);
  const selectAnd=(id,values)=>{for(const k of values){const o=document.createElement("option");o.value=k;o.textContent=k+" · "+E.HEURISTICS[k].name;$(id).append(o);}};
  selectAnd("heuristic1",[...E.IDS,"B0"]);selectAnd("heuristic2",[...E.IDS,"B0"]);
  $("heuristic1").value="H1";$("heuristic2").value="H4";
  let game, settings, history=[],last=null,trace=null,arenaRunning=false,timer=null,matchId=0,logged=false,recordIndex=0,records=[],benchmarkJob=null;
  let humanRows=[];
  try{const stored=JSON.parse(localStorage.getItem("box-buddies-human-v1")||"[]");if(Array.isArray(stored))humanRows=stored;}catch{}
  function saveHuman(){try{localStorage.setItem("box-buddies-human-v1",JSON.stringify(humanRows));}catch{}}
  function playerName(p){if(settings.mode==="human")return p===1?"You":E.HEURISTICS[settings.h2].name+" AI";if(settings.mode==="friend")return "Player "+p;return E.HEURISTICS[p===1?settings.h1:settings.h2].name+" AI";}
  function isAI(p){return settings.mode==="arena"||(settings.mode==="human"&&p===2);}
  function edgeName(i){const e=game.layout.edges[i];return (e.kind==="h"?"Horizontal":"Vertical")+" ("+(e.r+1)+", "+(e.c+1)+")";}
  function syncSettings(){
    const mode=$("mode").value;$("first-heuristic-wrap").hidden=mode!=="arena";$("second-heuristic-wrap").hidden=mode==="friend";$("depth-wrap").hidden=mode==="friend";
    $("heuristic-label").textContent=mode==="arena"?"Player 2 heuristic":"AI strategy";
    $("heuristic-help").textContent=E.HEURISTICS[$("heuristic2").value].description;
  }
  function navigate(page){
    if(page==="arena"){
      if(settings.mode!=="arena"){$("mode").value="arena";syncSettings();newGame();}
      page="play";
      document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page==="arena"));
    }else{
      if(page==="play"&&settings.mode==="arena"){$("mode").value="human";syncSettings();newGame();}
      document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
    }
    for(const s of document.querySelectorAll(".page"))s.hidden=s.id!=="page-"+page;
    if(page==="lab")renderLab();if(page!=="play")pauseArena();
    window.scrollTo({top:0,behavior:"auto"});
  }
  document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
  document.querySelector(".brand").addEventListener("click",e=>{e.preventDefault();navigate("play");});
  function cancelTimer(){if(timer!==null){clearTimeout(timer);timer=null;}}
  function pauseArena(){if(settings?.mode==="arena"){arenaRunning=false;cancelTimer();updateArenaControls();}}
  function newGame(){
    cancelTimer();matchId++;arenaRunning=false;logged=false;last=null;trace=null;history=[];
    settings={mode:$("mode").value,size:+$("size").value,h1:$("heuristic1").value,h2:$("heuristic2").value,depth:+$("depth").value,first:+$("first").value};
    game=E.create(settings.size);game.turn=settings.first;
    $("arena-controls").hidden=settings.mode!=="arena";
    document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===(settings.mode==="arena"?"arena":"play")));
    render();scheduleAI();
  }
  function render(){
    const n=settings.size,done=E.over(game),board=$("board");board.innerHTML="";
    const tracks=Array.from({length:2*n+1},(_,i)=>i%2===0?"var(--track)":"minmax(0,1fr)").join(" ");
    board.style.gridTemplateRows=tracks;board.style.gridTemplateColumns=tracks;
    board.style.setProperty("--track",n===4?"19px":"23px");
    const edgeMap=new Map(game.layout.edges.map((e,i)=>[e.kind+":"+e.r+":"+e.c,i]));
    for(let r=0;r<=2*n;r++)for(let c=0;c<=2*n;c++){
      let el;
      if(r%2===0&&c%2===0){el=document.createElement("i");el.className="dot";el.setAttribute("aria-hidden","true");}
      else if(r%2===1&&c%2===1){
        const b=Math.floor(r/2)*n+Math.floor(c/2),owner=game.owners[b];
        el=document.createElement("div");el.className="box-cell"+(owner?" p"+owner:"")+(last?.claimed.includes(b)?" claimed":"");
        el.textContent=owner===1?"★":owner===2?"♥":"";el.setAttribute("aria-label",owner?"Box owned by "+playerName(owner):"Unclaimed box");
      }else{
        const kind=r%2===0?"h":"v",id=edgeMap.get(kind+":"+Math.floor(r/2)+":"+Math.floor(c/2)),p=game.edges[id];
        el=document.createElement("button");el.className="edge "+kind+(p?" drawn p"+p:" available")+(last?.edge===id?" last":"");
        el.dataset.edge=id;el.title=edgeName(id);el.setAttribute("aria-label",edgeName(id)+(p?" drawn by "+playerName(p):" available"));
        el.disabled=!!p||done||isAI(game.turn);
        el.addEventListener("click",()=>{if(isAI(game.turn)||E.over(game))return;perform(id,null);});
      }
      board.append(el);
    }
    $("board-description").textContent=n+" × "+n+" boxes · "+(n+1)+" × "+(n+1)+" dots";
    $("score1").textContent=game.scores[1];$("score2").textContent=game.scores[2];
    $("player1-name").textContent=playerName(1);$("player2-name").textContent=playerName(2);
    $("score-card-1").querySelector(".avatar").textContent=settings.mode==="arena"?"🤖":"🐱";
    $("score-card-2").querySelector(".avatar").textContent=settings.mode==="friend"?"🐰":"🤖";
    $("score-card-1").classList.toggle("current",!done&&game.turn===1);
    $("score-card-2").classList.toggle("current",!done&&game.turn===2);
    const s=$("status");s.className="turn-status "+(done?"winner":game.turn===1?"blue-turn":"pink-turn");
    if(done){
      const win=E.winner(game);s.textContent=win===0?"It's a draw! Play again?":(settings.mode==="human"&&win===1?"You win! Great job!":playerName(win)+" wins!");
      $("celebration").hidden=false;$("celebration").textContent=win===0?"🤝 A friendly tie!":"🏆  "+(settings.mode==="human"&&win===1?"Excellent!":playerName(win)+" wins!");
    }else{
      $("celebration").hidden=true;
      const p=game.turn,again=last?.claimed.length>0;
      s.textContent=playerName(p)+(p===1&&settings.mode==="human"? (again?" captured a box — your turn again!":"'re up — choose a line!"):(again?" captured a box — plays again!":isAI(p)?(settings.mode==="arena"&&!arenaRunning?" — ready to think":" is thinking…"):" — choose a line!"));
      if(settings.mode==="human"&&p===1&&!again)s.textContent="Your turn — choose a line!";
      if(settings.mode==="human"&&p===1&&again)s.textContent="You captured "+last.claimed.length+" box"+(last.claimed.length===1?"":"es")+" — play again!";
    }
    $("move-count").textContent=game.moves+" / "+game.edges.length+" lines";
    $("history-total").textContent=history.length+" moves";
    $("history").innerHTML=history.length?"":'<p class="empty">Your moves will appear here.</p>';
    history.slice().reverse().forEach((m,i)=>{
      const row=document.createElement("div");row.className="history-row";
      row.innerHTML='<span class="history-index">'+(history.length-i)+'</span><span class="legend-dot '+(m.player===1?"blue-dot":"pink-dot")+'"></span><strong>'+playerName(m.player)+'</strong><span>'+edgeName(m.edge)+'</span>'+(m.claimed.length?'<span class="capture">+'+m.claimed.length+' box'+(m.claimed.length>1?'es':'')+'</span>':'');
      $("history").append(row);
    });
    renderTrace();updateArenaControls();
  }
  function updateArenaControls(){
    if(!game||!settings)return;
    $("arena-toggle").textContent=arenaRunning?"Ⅱ Pause AI match":"▶ Start AI match";
    $("arena-toggle").disabled=E.over(game);$("arena-step").disabled=E.over(game)||arenaRunning;
  }
  function renderTrace(){
    const host=$("trace-content");if(!trace){host.innerHTML='<p class="empty">Play a line to see the AI’s decision.</p>';return;}
    host.innerHTML='<p><strong>'+E.HEURISTICS[trace.id].name+' · depth '+settings.depth+'</strong></p><p>Chosen: '+edgeName(trace.edge)+'</p><div class="trace-metrics"><div class="metric"><span>Score</span><strong>'+trace.score+'</strong></div><div class="metric"><span>Search nodes</span><strong>'+trace.nodes+'</strong></div><div class="metric"><span>Cutoffs</span><strong>'+trace.cutoffs+'</strong></div><div class="metric"><span>Time (ms)</span><strong>'+trace.ms.toFixed(2)+'</strong></div></div><p>Top candidate lines</p><div class="candidate-list"></div>';
    const list=host.querySelector(".candidate-list");
    trace.candidates.slice().sort((a,b)=>b.value-a.value).slice(0,5).forEach(x=>{const c=document.createElement("div");c.className="candidate";c.innerHTML='<span>'+edgeName(x.edge)+'</span><strong>'+x.value+'</strong>';list.append(c);});
  }
  function completeMatch(){
    if(logged||!E.over(game))return;logged=true;arenaRunning=false;
    if(settings.mode==="human"){
      const w=E.winner(game);
      humanRows.push({timestamp:new Date().toISOString(),heuristic:settings.h2,board:settings.size,depth:settings.depth,first:settings.first,result:w===0?"Draw":w===1?"Win":"Loss",human_score:game.scores[1],ai_score:game.scores[2],moves:game.moves,sequence:history.map(m=>m.edge).join("-")});saveHuman();
    }
  }
  function perform(edge,decision){
    const move=E.make(game,edge);if(!move)return;
    last=move;history.push(move);if(decision)trace=decision;
    completeMatch();render();scheduleAI();
  }
  function aiOnce(){
    if(E.over(game)||!isAI(game.turn))return;
    const id=game.turn===1?settings.h1:settings.h2;
    const d=E.choose(game,id,settings.depth);
    if(d.edge!==null)perform(d.edge,{...d,id});
  }
  function scheduleAI(){
    cancelTimer();if(E.over(game)||!isAI(game.turn)||(settings.mode==="arena"&&!arenaRunning))return;
    const token=matchId;timer=setTimeout(()=>{timer=null;if(token===matchId)aiOnce();},settings.mode==="arena"?+$("arena-speed").value:250);
  }
  $("arena-toggle").addEventListener("click",()=>{if(E.over(game))return;arenaRunning=!arenaRunning;render();scheduleAI();});
  $("arena-step").addEventListener("click",()=>{if(!arenaRunning)aiOnce();});
  $("arena-speed").addEventListener("change",()=>{if(arenaRunning)scheduleAI();});
  $("mode").addEventListener("change",syncSettings);$("heuristic2").addEventListener("change",syncSettings);
  $("apply-settings").addEventListener("click",newGame);$("new-match").addEventListener("click",newGame);

  /* Benchmark UI. A small batch is processed per event-loop tick. */
  function outcomeClass(s){return s==="Win"?"win":s==="Loss"?"loss":"";}
  function renderLab(){
    const summary=E.summarize(records),complete=records.length===400;
    const ranked=summary.filter(x=>x.games>0).sort((a,b)=>{const ratio=x=>x.losses?x.wins/x.losses:(x.wins?Infinity:0);return ratio(b)-ratio(a)||b.win_rate-a.win_rate;});
    const best=ranked[0];
    $("lab-stats").innerHTML='<div class="stat-card"><span>AI matches</span><strong>'+records.length+' / 400</strong></div><div class="stat-card"><span>Best win-loss ratio'+(complete?'':' (partial)')+'</span><strong>'+(best?best.heuristic:"—")+'</strong></div><div class="stat-card"><span>Recorded human games</span><strong>'+humanRows.length+'</strong></div>';
    $("summary-body").innerHTML=summary.map(r=>'<tr '+(best?.heuristic===r.heuristic?'class="best"':'')+'><td><strong>'+r.heuristic+' · '+r.name+'</strong></td><td>'+r.games+'</td><td>'+r.wins+'</td><td>'+r.losses+'</td><td>'+r.draws+'</td><td>'+r.ratio+'</td><td>'+r.avg_ms.toFixed(3)+'</td><td>'+r.avg_nodes.toFixed(1)+'</td></tr>').join("");
    $("comparison").innerHTML=summary.map(r=>'<div class="bar-row"><span>'+r.heuristic+' win rate</span><div class="bar-track"><div class="bar-fill" style="width:'+r.win_rate+'%"></div></div><span>'+r.win_rate.toFixed(0)+'%</span></div>').join("");
    $("lab-finding").textContent=best?(complete?"In this benchmark, ":"Among the completed games, ")+best.heuristic+" ("+best.name+") has the highest win-loss ratio of "+best.ratio+". This result is specific to the board, baseline, depth and opening seeds.": "Run the experiment to compare the strategies.";
    recordIndex=Math.min(recordIndex,Math.max(0,Math.ceil(records.length/12)-1));
    const shown=records.slice(recordIndex*12,recordIndex*12+12);
    $("record-body").innerHTML=shown.length?shown.map(r=>'<tr><td>'+r.heuristic+'</td><td>'+r.seed+'</td><td>'+r.first+'</td><td><span class="'+outcomeClass(r.result)+'">'+r.result+'</span></td><td>'+r.h_score+' – '+r.b_score+'</td><td>'+r.moves+'</td></tr>').join(""):'<tr><td colspan="6">No simulated matches yet.</td></tr>';
    $("record-page").textContent=records.length?(recordIndex*12+1)+"–"+Math.min(records.length,(recordIndex+1)*12)+" of "+records.length:"0 records";
    $("prev-record").disabled=recordIndex===0;$("next-record").disabled=(recordIndex+1)*12>=records.length;
    $("progress-bar").style.width=100*records.length/400+"%";
    $("export-ai").disabled=!records.length;$("export-summary").disabled=!records.length;
    $("export-human").disabled=!humanRows.length;$("clear-human").disabled=!humanRows.length;
    // Stored history could contain arbitrary text, so use textContent rather than HTML interpolation.
    $("human-body").innerHTML="";
    if(!humanRows.length){$("human-body").innerHTML='<tr><td colspan="6">No human matches yet. Complete a Human vs AI game first.</td></tr>';}
    else humanRows.slice().reverse().forEach(r=>{
      const tr=document.createElement("tr");[String(r.timestamp||"").slice(0,10),r.heuristic,r.board+" × "+r.board,r.depth,r.result,r.human_score+" – "+r.ai_score].forEach(value=>{const td=document.createElement("td");td.textContent=value;tr.append(td);});$("human-body").append(tr);
    });
  }
  function benchmarkState(active){
    $("run-benchmark").disabled=active;$("load-sample").disabled=active;$("cancel-benchmark").hidden=!active;
  }
  function loadReference(){
    records=Array.isArray(window.BENCHMARK_DATA)?window.BENCHMARK_DATA.slice():[];
    recordIndex=0;$("experiment-status").textContent=records.length?"Reference results loaded from a real local simulation. Timing may differ on your computer.":"Reference results not found. Run the benchmark.";
    renderLab();
  }
  function runBenchmark(){
    if(benchmarkJob!==null)return;records=[];recordIndex=0;benchmarkState(true);
    const job={stopped:false,index:0};benchmarkJob=job;
    const batch=()=>{
      if(job.stopped||benchmarkJob!==job)return;
      const end=Math.min(400,job.index+4);
      while(job.index<end){
        const i=job.index%100,h=E.IDS[Math.floor(job.index/100)];
        records.push(E.simulate(h,{size:3,depth:2,seed:438300+Math.floor(i/2),first:i%2===0}));job.index++;
      }
      $("experiment-status").textContent="Running: "+job.index+" / 400 matches";renderLab();
      if(job.index<400)setTimeout(batch,0);
      else{benchmarkJob=null;benchmarkState(false);$("experiment-status").textContent="Complete — 400 actual AI games simulated in this browser.";}
    };
    setTimeout(batch,0);
  }
  $("run-benchmark").addEventListener("click",runBenchmark);
  $("cancel-benchmark").addEventListener("click",()=>{if(benchmarkJob){benchmarkJob.stopped=true;benchmarkJob=null;benchmarkState(false);$("experiment-status").textContent="Stopped at "+records.length+" matches. Results are partial.";renderLab();}});
  $("load-sample").addEventListener("click",loadReference);
  $("prev-record").addEventListener("click",()=>{recordIndex--;renderLab();});
  $("next-record").addEventListener("click",()=>{recordIndex++;renderLab();});
  function download(name,rows){if(!rows.length)return;const blob=new Blob(["\uFEFF"+E.csv(rows)],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $("export-summary").addEventListener("click",()=>download("box-buddies-ai-summary.csv",E.summarize(records)));
  $("export-ai").addEventListener("click",()=>download("box-buddies-ai-results.csv",records));
  $("export-human").addEventListener("click",()=>download("box-buddies-human-results.csv",humanRows));
  $("clear-human").addEventListener("click",()=>{if(confirm("Delete all recorded human matches from this browser?")){humanRows=[];saveHuman();renderLab();}});
  for(const id of E.IDS){const el=document.createElement("article");el.innerHTML="<h3>"+id+" · "+E.HEURISTICS[id].name+"</h3><p>"+E.HEURISTICS[id].description+"</p>";$("heuristic-cards").append(el);}
  syncSettings();newGame();loadReference();
})();
