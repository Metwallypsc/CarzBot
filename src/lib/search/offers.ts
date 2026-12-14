import 'server-only';
import {sqlClient} from '@/db';
import {previewProducts} from './local-preview';
import {sameProduct} from './connections';
import {CATEGORY} from './intent';
import {hiddenResearchCategory,type SearchHit} from './research-preview';

export async function listOfferProducts(){
 const active=await sqlClient`SELECT DISTINCT product_id,manufacturer,mpn,category FROM carzbot_catalog.claims JOIN carzbot_catalog.active_release USING(sha) WHERE slot=1 AND kind='fitment' ORDER BY product_id LIMIT 500`;
 const records=active.map(p=>({product_id:p.product_id,category:String(p.category),mpn:String(p.mpn),manufacturer:p.manufacturer?String(p.manufacturer):null}));
 const published=records.map(p=>({id:String(p.product_id),name:[p.manufacturer,p.mpn,CATEGORY[String(p.category)]?.label].join(' · ')}));
 return [...published,...previewProducts().filter(p=>p.fitments.length&&!records.some(r=>sameProduct(r,p))&&!hiddenResearchCategory(p.category)&&CATEGORY[p.category])
  .map(p=>({id:'research:'+p.id,name:[p.manufacturer??p.supplier,p.mpn,CATEGORY[p.category].label,'بحثي'].join(' · ')}))];
}

// Join only to existing search results. Stock and sponsorship cannot affect ranking or verification.
export async function attachOffers(hits:SearchHit[]){
 const ids=hits.filter(h=>h.status==='published'||h.id.startsWith('research:')).map(h=>h.id);
 if(!ids.length)return;
 try{
  const rows=await sqlClient`WITH offers AS (
     SELECT o.result_id,s.name,o.district,o.stock,o.sponsored,o.public_phone,o.price_egp,o.expires_at,
       row_number() OVER(PARTITION BY result_id ORDER BY (stock='available') DESC,price_egp,o.id) AS position
     FROM carzbot_supplier_offers o JOIN suppliers s ON s.id=o.supplier_id
     WHERE active AND stock<>'sold_out' AND expires_at>now()
       AND result_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::text::jsonb))
   ) SELECT * FROM offers WHERE position<=20 ORDER BY position`;
  const byId=new Map(hits.map(h=>[h.id,h]));
  for(const r of rows){
    const hit=byId.get(String(r.result_id));
    if(hit)(hit.offers??=[]).push({name:String(r.name),district:String(r.district),price:Number(r.price_egp),sponsored:Boolean(r.sponsored),available:r.stock==='available',phone:r.public_phone?String(r.public_phone):null,expiresAt:new Date(String(r.expires_at)).toISOString()});
  }
 }catch{console.warn('Supplier listings unavailable');}
}
