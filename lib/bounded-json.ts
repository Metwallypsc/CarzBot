// Limit bytes even for chunked POSTs. Never log the request or account details.
export async function boundedJson(request:Request,max=4096) {
 const reader=request.body?.getReader();
 if(!reader)return null;
 try {
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let body='',size=0;
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>max){await reader.cancel();return null;}
   body+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(body+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}
