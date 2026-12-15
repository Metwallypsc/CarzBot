import 'server-only';
import {readPreviewIndex} from './discovery';
import {numberKey, type Intent} from './intent';
import {researchHits, type ResearchProduct, type SearchHit} from './research-preview';

const decode = (row:unknown):ResearchProduct => JSON.parse((row as {payload:string}).payload);

export function trustarListings():ResearchProduct[]{
  return readPreviewIndex('trustar.sqlite',[],db=>
    db.prepare('SELECT payload FROM products WHERE scoped=1 ORDER BY code').all().map(decode));
}

export function trustarProduct(code:string):ResearchProduct|undefined{
  if(!/^[A-Z0-9]{6,64}$/.test(code))return;
  return readPreviewIndex('trustar.sqlite',undefined,db=>{
    const [row]=db.prepare('SELECT payload FROM products WHERE code=?').all(code);
    return row ? decode(row) : undefined;
  });
}

// A printed number can contain a model or an engine code. Only override parsing
// for a whole, known identifier. Never discard a vehicle, year or variant term.
export function trustarIdentifier(query:string){
  const token=query.trim().match(/^(?:(?:oem?|mpn)\s+)?([a-z0-9]+(?:-[a-z0-9]+)*)$/i)?.[1];
  return token && /\d/.test(token) ? trustarProduct(numberKey(token)) : undefined;
}

export function addTrustarHits(hits:SearchHit[], listings:ResearchProduct[], intent:Intent, exact?:ResearchProduct){
  if(intent.compareWith || intent.side || intent.generation || intent.engineHint || intent.engineCode)return;
  if(!intent.exactNumber && !(intent.brand && intent.model))return;
  const match=intent.exactNumber ? exact??trustarProduct(intent.exactNumber) : undefined;
  const candidates=intent.exactNumber ? (match?[match]:[]) : listings;
  for(const hit of researchHits(candidates,intent)){
    const duplicate=hits.find(h=>h.category===hit.category && numberKey(h.mpn)===numberKey(hit.mpn));
    if(!duplicate)hits.push(hit);
  }
}
