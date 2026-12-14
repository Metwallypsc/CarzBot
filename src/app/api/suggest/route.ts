import {boundedJson} from '@/lib/bounded-json';
import { isSameOrigin } from '@/lib/guest-session';
import { suggestions } from '@/lib/search/suggest';
export async function POST(request:Request){
 if(!isSameOrigin(request)||!request.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:403});
 if(Number(request.headers.get('content-length'))>1024)return new Response(null,{status:413});
 const data=await boundedJson(request,1024);
 if(typeof data?.q!=='string'||data.q.length>120)return new Response(null,{status:400});
 return Response.json({items:await suggestions(data.q,data.language==='en')},{headers:{'Cache-Control':'private, no-store'}});
}
