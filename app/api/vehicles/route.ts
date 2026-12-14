import {sqlClient} from '@/db';
import {vehicleDirectory,vehicleInfo} from '@/lib/search/discovery';
import {activeCatalog} from '@/lib/search/release-search';
import {canonicalBrand,norm,type VehicleName} from '@/lib/search/intent';
import {registry,identityKey,enrichVehicle} from '@/lib/search/registry';

export async function GET(request:Request){
  const params=new URL(request.url).searchParams;
  const brand=params.get('brand')?.trim(),model=params.get('model')?.trim(),year=params.get('year');
  const offset=Number(params.get('offset')??0);
  if(!brand||!norm(brand)||brand.length>64||(model!==undefined&&(!model||model.length>150))||
    !Number.isSafeInteger(offset)||offset<0||(year!==null&&(!model||!/^(19|20)\d{2}$/.test(year)))){
    return Response.json({error:'Invalid vehicle query'},{status:400});
  }
  const headers={'Cache-Control':'private, no-store',Link:'<https://vehiclesdb.com>; rel="author", <https://creativecommons.org/licenses/by/4.0/>; rel="license"','X-Attribution':'Vehicle data by VehiclesDB, normalized by CarzBot'};
  try{
    const [directory,catalog]=await Promise.all([registry(),activeCatalog(sqlClient)]);
    const published=new Set(catalog.vehicles.map(identityKey));
    const make=norm(canonicalBrand(brand));
    const matches=new Map<string,VehicleName>();
    for(const v of [...catalog.vehicles,...directory.models,...catalog.registered,...vehicleDirectory(brand)]){
      if(norm(canonicalBrand(v.brand))!==make)continue;
      const key=identityKey(v);
      if(!matches.has(key))matches.set(key,{brand:v.brand,model:v.model});
    }
    if(!model){
      const items=[...matches].slice(offset,offset+100).map(([key,v])=>({
        ...v,providers:directory.find(v)?.providers??[],hasCatalogListings:published.has(key)
      }));
      return Response.json(items,{headers:{...headers,'X-Total-Count':String(matches.size)}});
    }
    const key=identityKey({brand,model});
    const v=matches.get(key);
    if(!v)return Response.json(null,{status:404,headers});
    const info=vehicleInfo(v.brand,v.model,year?Number(year):null)??{...v,parent:null,years:[],filterYears:[],generations:[]};
    return Response.json({...enrichVehicle(info,directory.find(v)),hasCatalogListings:published.has(key)},{headers});
  }catch{
    return Response.json({error:'Vehicle directory unavailable'},{status:503,headers});
  }
}
