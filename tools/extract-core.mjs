import * as acorn from 'acorn'; import * as walk from 'acorn-walk'; import fs from 'fs';
const src=fs.readFileSync(process.argv[2],'utf8'); const roots=process.argv[3].split(',');
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script'});
const decls=new Map(); // name -> node
for(const n of ast.body){
  if(n.type==='FunctionDeclaration')decls.set(n.id.name,n);
  else if(n.type==='VariableDeclaration'){for(const d of n.declarations){if(d.id.type==='Identifier')decls.set(d.id.name,{...n,_one:d})}}
}
function refs(node){const s=new Set();walk.full(node._one||node,(x)=>{if(x.type==='Identifier')s.add(x.name)});return s}
const need=new Set(),q=[...roots],missing=new Set();
while(q.length){const k=q.pop();if(need.has(k))continue;if(!decls.has(k)){missing.add(k);continue}need.add(k);for(const r of refs(decls.get(k)))if(decls.has(r)&&!need.has(r))q.push(r);else if(!decls.has(r))missing.add(r)}
// output in source order
const out=[];const seen=new Set();
for(const n of ast.body){
  if(n.type==='FunctionDeclaration'&&need.has(n.id.name))out.push(src.slice(n.start,n.end));
  else if(n.type==='VariableDeclaration'){for(const d of n.declarations)if(d.id.type==='Identifier'&&need.has(d.id.name)&&!seen.has(d.id.name)){seen.add(d.id.name);out.push(n.kind+' '+src.slice(d.start,d.end)+';')}}
}
fs.writeFileSync(process.argv[4],out.join('\n'));
console.error('need',[...need].join(' '));
console.error('size',out.join('\n').length);
fs.writeFileSync(process.argv[4]+'.missing',[...missing].sort().join('\n'));
