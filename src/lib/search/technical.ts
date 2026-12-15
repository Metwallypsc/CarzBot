import records from './technical-data.json';
import {matchesDisplacement,modelForMake,numberKey,type Intent} from './intent';
import type {SearchHit} from './research-preview';

import type {Measurement,SupplierRow} from './technical-types';
type Target=NonNullable<Intent['compareWith']>;
const dimensions=new Map<string,Measurement>(Object.entries(records.dimensions));
export function attachDimensions(hits:SearchHit[]){
 for(const hit of hits){
  const spec=dimensions.get(hit.id);
  if(spec && hit.status==='published' && spec.maker===hit.manufacturer &&
    spec.category===hit.category && numberKey(spec.mpn)===numberKey(hit.mpn))hit.measurement=spec;
 }
}

export const technicalNames=records.suppliers.flatMap(row=>row.others.map(({brand,model})=>({brand,model})));
const earliest:Record<string,number>={u70:2019,'u70 pro':2021,u75:2021,'u75 plus':2021,vx7:2022,'u70 plus':2025,'u70 pro plus':2025,
 'bolden s6':2024,'bolden s7':2024,'bolden s9':2024,'bolden commercial':2024,'bolden passenger':2024,'bolden off road':2024};
function allowsTarget(t:Target){
 return !t.generation&&!t.side&&!t.positions?.length&&
    (!t.year||t.brand!=='VGV'||t.year>=(earliest[t.model]??Infinity));
}
function supplierScope(row:SupplierRow,t:Target){
 // A supplier heading cannot answer an engine-code, power or year-specific fit question.
 if(!allowsTarget(t)||t.engineCode||t.powerKw!=null)return false;
 if(t.brand==='VGV')return row.models.some(m=>modelForMake('VGV',m)===t.model)&&matchesDisplacement(row.engine,t.engineHint);
 return row.others.some(o=>o.brand===t.brand&&modelForMake(o.brand,o.model)===t.model&&matchesDisplacement(o.variant,t.engineHint));
}

export function supplierReferences(intent:Intent){
 if(intent.unresolvedVehicle||intent.oeIssuer||intent.mode==='unknown'||intent.chooseFilter)return [];
 if(!intent.exactNumber&&intent.brand!=='VGV'&&intent.compareWith?.brand!=='VGV')return [];
 const targets:Target[]=[];
 if(intent.model&&intent.brand)targets.push({...intent,brand:intent.brand,model:intent.model});
 if(intent.compareWith)targets.push(intent.compareWith);
 if(!targets.length&&!intent.exactNumber)return [];
 return records.suppliers.filter(r=>
   (!intent.category||r.category===intent.category)&&
   (!intent.exactNumber||[numberKey(r.mpn),numberKey(r.maker+r.mpn)].includes(intent.exactNumber))&&
   targets.every(t=>supplierScope(r,t)));
}

export function engineRecords(intent:Intent){
 if(intent.unresolvedVehicle||intent.exactNumber||(intent.category!=='engine_assembly'&&intent.mode!=='vehicle')||intent.hasUnknownTerms||
    intent.brand!=='VGV'||!intent.model)return [];
 const targets:Target[]=[{...intent,brand:intent.brand,model:intent.model}];
 if(intent.compareWith)targets.push(intent.compareWith);
 const groups=targets.map(t=>records.engines.filter(r=>t.brand==='VGV'&&allowsTarget(t)
   &&modelForMake(t.brand,r.model)===t.model&&(!t.engineCode||numberKey(r.code)===numberKey(t.engineCode))
   &&(t.powerKw==null||t.powerKw===r.kw)
   &&matchesDisplacement(r.cc?(r.cc/1000).toFixed(1)+'T':r.extra,t.engineHint)
   &&(!t.year||!r.start||Number(r.start.slice(0,4))<=t.year)));
 return groups.every(group=>group.length)?Array.from(new Set(groups.flat())):[];
}
