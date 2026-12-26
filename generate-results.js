const fs=require('node:fs'),E=require('./engine.js');
const rows=[];
for(const h of E.IDS){
  for(let i=0;i<100;i++)rows.push(E.simulate(h,{size:3,depth:2,seed:438300+Math.floor(i/2),first:i%2===0}));
  console.log(h,E.summarize(rows).find(x=>x.heuristic===h));
}
fs.mkdirSync('results',{recursive:true});
fs.writeFileSync('results/ai-benchmark.csv',E.csv(rows));
fs.writeFileSync('results/ai-summary.csv',E.csv(E.summarize(rows)));
fs.writeFileSync('sample-results.js','window.BENCHMARK_DATA = '+JSON.stringify(rows)+';\n');
