import {sqlClient} from '@/db';
import groups from '@/lib/search/vehicle-groups.json';
import {vehicleDirectory,vehicleInfo,vehicleFamily,localPhoto} from '@/lib/search/discovery';
import {activeCatalog} from '@/lib/search/release-search';
import {canonicalBrand,groupIncludes,modelForMake,norm,type VehicleName} from '@/lib/search/intent';
import {registry,identityKey,enrichVehicle} from '@/lib/search/registry';

export async function GET(request:Request){
  const params=new URL(request.url).searchParams;
  const brand=params.get('brand')?.trim(),model=params.get('model')?.trim(),year=params.get('year');
  const offset=Number(params.get('offset')??0);
  const grouped=params.get('groups')==='1'&&!brand&&!model&&!year;
  if(!grouped&&(!brand||!norm(brand)||brand.length>64||(model!==undefined&&(!model||model.length>150))||
    !Number.isSafeInteger(offset)||offset<0||(year!==null&&(!model||!/^(19|20)\d{2}$/.test(year))))){
    return Response.json({error:'Invalid vehicle query'},{status:400});
  }
  const headers={'Cache-Control':'private, no-store',Link:'<https://vehiclesdb.com>; rel="author", <https://creativecommons.org/licenses/by/4.0/>; rel="license"','X-Attribution':'Vehicle data by VehiclesDB, normalized by CarzBot'};
  try{
    const [directory,catalog]=await Promise.all([registry(),activeCatalog(sqlClient)]);
    const published=new Set(catalog.vehicles.map(identityKey));
    const headings=catalog.vehicles.filter(v=>v.model.includes('/')||/ (?:III|IV)$/i.test(v.model));
    const listed=(v:VehicleName)=>published.has(identityKey(v))||headings.some(h=>
      canonicalBrand(h.brand)===canonicalBrand(v.brand)&&groupIncludes(h,modelForMake(v.brand,v.model)));
    if(grouped){
      const counts=new Map<string,{models:number,photos:number,listed:number}>();
      for(const v of directory.models){
        const name=norm(canonicalBrand(v.brand));
        const n=counts.get(name)??{models:0,photos:0,listed:0};
        n.models++;
        if(v.photo||localPhoto(v.brand,v.model))n.photos++;
        if(listed(v))n.listed++;
        counts.set(name,n);
      }
      return Response.json(Object.entries(groups).map(([parent,brands])=>({
        parent,brands:brands.map(brand=>({brand,...counts.get(norm(brand))})).filter(v=>v.models)
      })).filter(g=>g.brands.length),{headers});
    }
    if(!brand)return Response.json({error:'Missing brand'},{status:400});
    const make=norm(canonicalBrand(brand));
    const matches=new Map<string,VehicleName>();
    for(const v of [...catalog.vehicles,...directory.models,...catalog.registered,...vehicleDirectory(brand)]){
      if(norm(canonicalBrand(v.brand))!==make)continue;
      const key=identityKey(v);
      if(!matches.has(key))matches.set(key,{brand:v.brand,model:v.model});
    }
    if(!model){
      const items=[...matches].slice(offset,offset+100).map(([,v])=>({
        ...v,parent:vehicleFamily(v.brand).parent,providers:directory.find(v)?.providers??[],photo:localPhoto(v.brand,v.model)??directory.find(v)?.photo,hasCatalogListings:listed(v)
      }));
      return Response.json(items,{headers:{...headers,'X-Total-Count':String(matches.size)}});
    }
    const key=identityKey({brand,model});
    const v=matches.get(key);
    if(!v)return Response.json(null,{status:404,headers});
    const info=vehicleInfo(v.brand,v.model,year?Number(year):null)??{...v,parent:null,years:[],filterYears:[],generations:[]};
    return Response.json({...enrichVehicle(info,directory.find(v)),hasCatalogListings:listed(v)},{headers});
  }catch{
    return Response.json({error:'Vehicle directory unavailable'},{status:503,headers});
  }
}
