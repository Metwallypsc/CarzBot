import type {Intent, ServiceSpec} from './intent';

// Manuals and diagnostic-tool coverage answer specification questions only.
// These records have no product IDs and cannot participate in fitment joins,
// shared references, paid offers, guest reservations or feedback votes.
type Entry = Omit<ServiceSpec,'model'>;
const manuals:Record<string,Entry[]>={};
function add(model:string,category:string,value:string,source:string,note:string,noteAr:string){
 (manuals[model]??=[]).push({category,value,source,note,noteAr});
}
function manual(model:string,page:number){
 const file=model==='u70 pro'?'u70pro':'u75plus';
 return 'https://vgvmotor.ru/upload/docs/'+file+'-user-manual.pdf#page='+page;
}
for(const model of ['u70 pro','u75 plus']){
 const pro=model==='u70 pro';
 const fluids=manual(model,pro?227:230);
 add(model,'brake_fluid','DOT 4 · GB 12981-2012',fluids,
   'Russian manual only. Check the reservoir cap and local service specification.',
   'نسخة روسيا. راجع غطاء الخزان ومواصفات الصيانة المحلية.');
 add(model,'coolant_fluid','6.5 ± 0.5 L',fluids,
   'Russian manual, system capacity. Confirm the coolant specification for your market.',
   'سعة دورة التبريد في دليل روسيا. راجع نوع السائل المناسب لنسخة عربيتك.');
 const lighting=manual(model,pro?228:231);
 for(const [category,wattage] of [
   ['rear_indicator_bulb','3 W'],
   ['reverse_bulb','3 W'],
   ['rear_fog_bulb','3 W'],
   ['plate_bulb','0.6 W'],
   ['upper_stop_bulb','2.4 W'],
 ]){
   add(model,category,'LED · '+wattage,lighting,
     'Russian manual. The rating describes the lamp assembly. No replaceable bulb code is given.',
     'دليل روسيا. القدرة دي لوحدة الإضاءة، والدليل مش محدد رقم لمبة منفصلة.');
 }
 add(model,'key_battery','CR2032 · 3 V',manual(model,pro?26:28),
   'Key fob only. Check the marking on the existing cell.',
   'للريموت فقط. طابق الكود على البطارية القديمة.');
 add(model,'tyre','225/60 R17 · 225/55 R18',manual(model,pro?222:225),
   'Russia. Match the wheel and the load and speed ratings on the vehicle placard.',
   'نسخة روسيا. طابق الجنط ومؤشر الحمولة والسرعة مع ملصق العربية.');
 add(model,'gearbox','6MT · LD626MFB06 / 6AT · LD630AFB04'+(pro?'':' / 8AT · SR-8AT380F20'),manual(model,pro?226:229),
   'Russia. Match the transmission code on your vehicle before looking up parts.',
   'نسخة روسيا. طابق كود الفتيس على عربيتك قبل اختيار القطعة.');
 add(model,'fog_bulb',pro?'H7 · 55 W':'H11 · 55 W',manual(model,pro?228:231),
   'Front fog lamps on certain Russian trims only. Check the installed socket.',
   'للشبورة الأمامية في بعض فئات روسيا بس. راجع قاعدة اللمبة.');
}
add('u70 pro','headlamp_bulb','H7 · 55 W',manual('u70 pro',228),
 'Russian halogen headlights only. Check the original lamp type.',
 'للفانوس الهالوجين في نسخة روسيا بس. طابق نوع اللمبة الأصلية.');
add('u75 plus','indicator_bulb','LED · 7 W',manual('u75 plus',231),
 'Amber front indicator in the Russian manual. No separate bulb code is listed.',
 'إشارة أمامية كهرماني في دليل روسيا، من غير كود لمبة منفصلة.');
add('u70 pro','indicator_bulb','PY21W · 21 W',manual('u70 pro',228),
 'Amber front indicator in the Russian manual. Check the socket.',
 'إشارة أمامية كهرماني في دليل روسيا. طابق القاعدة.');
add('u75 plus','headlamp_bulb','LED',manual('u75 plus',231),
 'The Russian manual describes an LED headlight and gives no replaceable bulb number.',
 'دليل روسيا بيذكر فانوس LED من غير رقم لمبة بديلة.');
add('u75 plus','boot_bulb','W5W · 5 W',manual('u75 plus',232),
 'Trunk lamp in the Russian manual. Check the original lamp.',
 'لمبة الشنطة حسب دليل روسيا. طابق اللمبة الأصلية.');
add('u70 plus','tyre','MT · 225/55 R18 / DCT · 235/50 R19','https://vgvmotor.ru/models/u70-plus/',
 'Russian specifications vary by gearbox. Verify the vehicle placard, wheel and ratings.',
 'مواصفات روسيا بتختلف حسب الفتيس. راجع مقاس الجنط ومؤشرات الحمولة والسرعة على ملصق العربية.');

const egypt='https://legion-images.hatla2ee.com/document/e52afccf-e08c-4cb6-ac01-f7e329162914/document.pdf#page=2';
for(const [category,value] of [['tyre','225/55 R18'],['gearbox','6AT · Steptronic']]){
 add('u70 pro plus',category,value,egypt,'Egypt, Topline and Flagship. Verify the vehicle label and exact trim.',
  'نسخة مصر، توب لاين وفلاج شيب. طابق الفئة والبيانات على العربية.');
}
for(const [version,trim,slug,size,gear] of [
 ['s6','commercial','commercial','245/70 R17 · 265/60 R18 AT','6MT / 8AT'],
 ['s7','passenger','passenger','265/60 R18','8AT'],
 ['s9','off road','off-road','265/65 R18 AT','8AT'],
]){
 for(const model of ['bolden '+version,'bolden '+trim]){
  for(const [category,value] of [['tyre',size],['gearbox',gear]]){
   add(model,category,value,'https://www.mysinotruk.ae/assets/brochure/bolden-'+slug+'-brochure.pdf#page=2',
    'UAE '+version.toUpperCase()+'. Options vary by trim. Verify the vehicle label.',
    'نسخة الإمارات '+version.toUpperCase()+'. الاختيارات بتختلف حسب الفئة. طابق بيانات العربية.');
  }
 }
}
const diagnostics:Record<string,[string,string]>={
 u70:['2019-11','2025-06'],'u70 plus':['2025-02','2026-06'],'u70 pro':['2022-05','2025-06'],
 u75:['2021-12','2025-06'],'u75 plus':['2023-03','2025-06'],vx7:['2022-02','2025-06']
};
const earliest:Record<string,number>={'u70 pro':2021,'u75 plus':2021,'u70 plus':2025,'u70 pro plus':2025};
export function serviceSpecs(intent:Intent):ServiceSpec[]{
 if(intent.unresolvedVehicle||intent.hasUnknownTerms||intent.exactNumber||intent.chooseFilter||
   (intent.mode!=='part'&&intent.mode!=='vehicle'))return [];
 const targets=intent.compareWith?[intent,intent.compareWith]:[intent];
 const results:ServiceSpec[]=[];
 for(const t of targets){
  if(t.brand!=='VGV'||!t.model||t.engineHint||t.engineCode||t.powerKw!=null||t.generation||
     t.side||t.positions?.length||t.year&&t.year<earliest[t.model])return [];
  const key=t.model;
  if(key.startsWith('bolden ')&&t.year&&t.year<2024)return [];
  const model=key.startsWith('bolden ')
    ?'Bolden '+key.slice(7).replace(/\boff road\b/,'Off-Road').replace(/\b([a-z])([a-z0-9]*)/g,(_,a,b)=>a.toUpperCase()+b)
    :key.toUpperCase().replace('PRO','Pro').replace('PLUS','Plus');
  const specs=(manuals[key]??[]).filter(s=>!intent.category||s.category===intent.category);
  const range=diagnostics[key];
  if(range&&(!intent.category||intent.category==='tpms_sensor')&&
      (!t.year||t.year>=Number(range[0].slice(0,4))&&t.year<=Number(range[1].slice(0,4)))){
    specs.push({category:'tpms_sensor',value:'433 MHz · '+range.join(' – '),
      source:'https://maxitpms.com/wp-content/uploads/2026/06/TS608_V8.10_FunctionList_EU.pdf#page=155',
      note:'Autel TS608 EU diagnostic coverage only. The frequency cannot identify a replacement sensor.',
      noteAr:'فترة دعم جهاز التشخيص Autel TS608 نسخة أوروبا فقط. التردد لوحده مش كفاية لاختيار حساس بديل.'});
  }
  if(!specs.length)return [];
  results.push(...specs.map(s=>({...s,model})));
 }
 return results;
}
