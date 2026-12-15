import 'server-only';
import {sqlClient} from '@/db';
import {canonicalBrand,knownBrands,modelForMake,nameSelector,norm,queryText,type VehicleName} from './intent';
import type {VehicleInfo} from './vehicle-types';

type Model = VehicleName & {photo?:VehicleInfo['photo'];providers:string[];years:VehicleInfo['years']};
export const identityKey=(v:VehicleName)=>norm(canonicalBrand(v.brand))+'|'+modelForMake(v.brand,v.model);

function directory(models:Model[]){
  const lookup=new Map(models.map(m=>[identityKey(m),m]));
  const select=nameSelector(models);
  return {
    models,
    find:(vehicle:VehicleName)=>lookup.get(identityKey(vehicle)),
    candidates(q:string){
      const text=' '+queryText(q)+' ';
      const makes=new Set(Array.from(knownBrands).filter(([alias])=>text.includes(' '+alias+' ')).map(([,name])=>name));
      // Short and generic names require the make. A part phrase alone
      // must never select a vehicle named Air, Oil, Filter, etc.
      return select(q).filter(v=>text.includes(' '+norm(v.brand)+' ')||
        makes.has(v.brand)||
        (/\p{L}/u.test(v.model)&&norm(v.model).length>=4&&!/^(air|oil|parts|filter|filters|cabin|fuel|engine|model|plus|pro|sport|cross|one|city|car|left|right|mini|front|rear)$/i.test(v.model)));
    }
  };
}
type Directory=ReturnType<typeof directory>;
let current:Directory|undefined;
let until=0;
let pending:Promise<Directory>|undefined;
async function load(){
  const rows=await sqlClient`
    SELECT m.brand,m.model,string_agg(DISTINCT o.provider,',' ORDER BY o.provider) providers,
      jsonb_agg(DISTINCT jsonb_strip_nulls(jsonb_build_object('year',o.model_year,
        'origin',CASE o.provider WHEN 'vgv_egypt' THEN 'Egypt' WHEN 'nrcan' THEN 'NRCan' ELSE 'vPIC' END,
        'source',o.source,'powertrains',o.powertrains)))
        FILTER (WHERE o.model_year IS NOT NULL AND o.provider IN ('vpic','nrcan','vgv_egypt')) years,
      CASE WHEN p.src IS NOT NULL THEN json_build_object('src',p.src,'source',p.source,
        'author',p.author,'license',p.license,'licenseUrl',p.license_url) END photo
    FROM carzbot_catalog.vehicle_models m
    JOIN carzbot_catalog.vehicle_observations o USING(make_key,model_key)
    LEFT JOIN carzbot_catalog.model_photos p USING(make_key,model_key)
    -- Only serve independently sourced observations. Imported third-party
    -- directories stay outside the public search and suggestion index.
    WHERE o.provider <> 'vehiclesdb'
    GROUP BY m.make_key,m.model_key,p.make_key,p.model_key
    ORDER BY bool_or(o.provider='mg_egypt') DESC, m.brand, length(m.model), m.model`;
  return directory(rows.map(r=>({brand:String(r.brand),model:String(r.model),
    photo:(r.photo??undefined) as VehicleInfo['photo'],providers:String(r.providers).split(','),years:(r.years??[]) as VehicleInfo['years']})));
}

// Coalesce cold reads. A directory outage must not disable released parts.
export async function registry(){
  if(current&&Date.now()<until)return current;
  return pending??=load().then(value=>{
    until=Date.now()+300_000;
    return current=value;
  }).catch(()=>{
    console.warn('Vehicle directory unavailable');
    until=Date.now()+15_000;
    return current??=directory([]);
  }).finally(()=>{pending=undefined});
}

export function enrichVehicle(info:VehicleInfo,model?:Model){
  if(!model)return info;
  const years=new Map([...info.years,...model.years].map(y=>[y.origin+y.year,y]));
  return {...info,photo:info.photo??model.photo,model:identityKey(model)==='volkswagen|golf vii'?'Golf VII':model.model,providers:model.providers,years:[...years.values()].sort((a,b)=>b.year-a.year)};
}
