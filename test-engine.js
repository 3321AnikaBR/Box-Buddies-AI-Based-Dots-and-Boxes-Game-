const assert=require('node:assert/strict'),E=require('./engine.js');
// A 2 x 2 board: 9 dots, 12 edges and 4 boxes.
let s=E.create(2);assert.equal(s.edges.length,12);assert.equal(s.owners.length,4);
const b=s.layout.boxes[0].edges;
for(const e of b.slice(0,3))assert(E.make(s,e));
let p=s.turn,m=E.make(s,b[3]);assert.equal(m.claimed.length,1);assert.equal(s.scores[p],1);assert.equal(s.turn,p);
assert.equal(E.make(s,b[3]),null);
E.undo(s,m);assert.equal(s.sides[0],3);assert.equal(s.scores[p],0);assert.equal(s.turn,p);
// Shared edge closes both neighboring boxes and preserves the turn.
s=E.create(2);const left=s.layout.boxes[0].edges,right=s.layout.boxes[1].edges,shared=left.find(e=>right.includes(e));
for(const e of new Set([...left,...right]))if(e!==shared)E.make(s,e);
p=s.turn;m=E.make(s,shared);assert.equal(m.claimed.length,2);assert.equal(s.scores[p],2);assert.equal(s.turn,p);
// Compare alpha-beta to exhaustive minimax on a small partially filled board.
function reference(st,root,id,d){
 if(!d||E.over(st))return E.evaluate(st,root,id);
 let values=E.legal(st).map(e=>reference(E.play(st,e).state,root,id,d-1));
 return st.turn===root?Math.max(...values):Math.min(...values);
}
s=E.create(2);E.make(s,0);E.make(s,2);
for(const id of E.IDS){
 const snapshot=JSON.stringify(s);
 const decision=E.choose(s,id,3);
 assert(E.legal(s).includes(decision.edge));
 assert.equal(decision.score,reference(s,s.turn,id,3));
 assert.equal(JSON.stringify(s),snapshot);
}
for(const n of [2,3,4]){
 let q=E.create(n);while(!E.over(q))E.make(q,E.legal(q)[0]);
 assert.equal(q.scores[1]+q.scores[2],n*n);assert.notEqual(E.winner(q),null);assert(q.owners.every(x=>x===1||x===2));
}
const a=E.simulate('H4',{seed:12}),b2=E.simulate('H4',{seed:12});
assert.equal(a.sequence,b2.sequence);assert.equal(a.h_score+a.b_score,9);
assert.equal(a.moves,24);
console.log('PASS: board, single and double capture, extra turns, illegal move, undo, alpha-beta vs exhaustive search, game end, repeatability.');
