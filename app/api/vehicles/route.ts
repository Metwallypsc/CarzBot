import { previewEnabled } from '@/lib/search/local-preview';
import { vehicleDirectory, vehicleInfo } from '@/lib/search/discovery';
export async function GET(request:Request){
  if(!previewEnabled())return new Response(null,{status:404});
  const params=new URL(request.url).searchParams;
  const brand=params.get('brand')?.trim(),model=params.get('model')?.trim(),year=params.get('year');
  if(!brand||brand.length>64||(model&&model.length>100)||(year!==null&&(!model||!/^(19|20)\d{2}$/.test(year)))){
    return Response.json({error:'Invalid vehicle query'},{status:400});
  }
  const result=model?vehicleInfo(brand,model,year?Number(year):null):vehicleDirectory(brand);
  return Response.json(result,{status:result?200:404,headers:{'Cache-Control':'private, no-store',Link:'<https://vehiclesdb.com>; rel="author", <https://creativecommons.org/licenses/by/4.0/>; rel="license"','X-Attribution':'Vehicle data by VehiclesDB, normalized by CarzBot'}});
}
