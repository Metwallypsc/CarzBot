const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carz-external-parts-'));

async function main() {
  const local = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  const args = ['--target','ES2022','--module','commonjs','--strict','--skipLibCheck','--outDir',tmp,'src/lib/search/intent.ts','src/lib/search/normalize.ts','src/lib/search/external-parts.ts'];
  if (fs.existsSync(local)) execFileSync(process.execPath,[local,...args],{cwd:root,stdio:'inherit'});
  else execFileSync('tsc',args,{cwd:root,stdio:'inherit',shell:process.platform==='win32'});

  const {searchExternalParts} = require(path.join(tmp,'external-parts.js'));
  const intent = {brand:'Jetour',model:'dashing',year:2024,engineCode:null,engineHint:null,category:'radiator',exactNumber:null,mode:'part',unresolvedVehicle:false,alternatives:false,clarification:null,vehicleOptions:[]};
  assert.deepEqual(await searchExternalParts('radiator Dashing',intent,[]),[]);

  let firstCalls=0,secondCalls=0;
  const candidate=(recordId,name)=>({recordId,name,category:'radiator',manufacturer:null,identifier:'F20-1301110',sourceUrl:`https://example.org/${recordId}`});
  const providers=[
    {id:'provider-one',async search(){firstCalls++;return [candidate('a','Radiator')];}},
    {id:'provider-two',async search(){secondCalls++;return [candidate('b','Radiator assembly')];}},
  ];
  const found=await searchExternalParts('radiator Dashing',intent,providers);
  assert.equal(found.length,1);
  assert.equal(found[0].provenance.length,2);
  assert.ok(found[0].provenance.every(item=>item.sourceUrl.startsWith('https://')));
  const cached=await searchExternalParts('radiator Dashing',intent,providers);
  assert.equal(cached.length,1);
  assert.equal(firstCalls,1);
  assert.equal(secondCalls,1);

  const timeout=await searchExternalParts('slow query',intent,[{id:'timeout-provider',search:()=>new Promise(()=>{})}]);
  assert.deepEqual(timeout,[]);
  console.log('PASS missing provider, caching, deduplication, provenance, and bounded timeout');
}

main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
