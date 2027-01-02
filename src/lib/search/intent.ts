// Deterministic intent extraction: identifiers are internal, ordinary queries need no OEM.
import { normalizeArabic } from './normalize';
export const CATEGORY: Record<string, {label:string; aliases:string[]}> = {
  engine_assembly:{label:'محرك كامل',aliases:['complete engine','engine assembly','engine swap','replacement engine','engine specs','engine specifications','محرك كامل','موتور كامل','الموتور','المحرك','موتور','محرك','مواصفات الموتور','مواصفات المحرك','كود الموتور','كود المحرك']},
  brake_fluid:{label:'سائل الفرامل',aliases:['brake fluid','زيت فرامل','زيت الفرامل','سائل الفرامل']},
  coolant_fluid:{label:'سائل التبريد',aliases:['coolant','engine coolant','سائل التبريد','مياه الردياتير','مياه ردياتير']},
  transmission_fluid:{label:'زيت / فلتر فتيس',aliases:['زيت فتيس','زيت الفتيس','زيت فتيس اوتوماتيك','زيت فتيس أوتوماتيك','زيت فتيس cvt','زيت فتيس dsg','زيت ناقل الحركة','فلتر زيت فتيس','فلتر فتيس','فلتر فتيس اوتوماتيك','فلتر فتيس dsg','فلتر فتيس cvt','transmission fluid','transmission oil','transmission filter','dsg filter','cvt filter','atf']},
  catalytic_converter:{label:'علبة البيئة',aliases:['علبة بيئة','علبة البيئة','علبه البيئه','محول حفاز','كتاليست','catalyst','catalytic converter','catalytic converters']},
  catalyst_bracket:{label:'حامل علبة البيئة',aliases:['حامل علبة بيئة','حامل علبة البيئة','catalyst bracket','catalytic converter bracket']},
  gpr_assembly:{label:'مجموعة GPR',aliases:['gpr','gpr assembly','مجموعة gpr']},
  copper_gasket:{label:'جوان نحاس',aliases:['جوان نحاس','copper gasket']},
  filter_element:{label:'عنصر فلترة غير محدد',aliases:['عنصر فلترة غير محدد','unspecified filter element']},
  drive_belt_tensioner:{label:'شداد سير',aliases:['شداد سير','شداد السير','شداد سير المجموعة','drive belt tensioner','belt tensioner']},
  drain_plug_seal:{label:'وردة طبة الزيت',aliases:['وردة طبة الزيت','وردة طبة زيت','جوان طبة الزيت','واشر طبة الزيت','drain plug washer','drain plug seal','drain bolt washer']},
  drain_plug:{label:'طبة زيت',aliases:['طبة زيت','طبة الزيت','مسمار تصريف الزيت','oil drain plug','drain plug','drain bolt']},
  clutch_disc:{label:'ديسك دبرياج',aliases:['ديسك دبرياج','اسطوانة دبرياج','clutch disc','clutch plate']},
  air_filter:{label:'فلتر هواء',aliases:['فلتر هوا','فلتر هواء','فلتر الهواء','air filter','air cleaner','engine air filter','airfilter','فلتر هواء المحرك','فلتر هواء موتور','filter هوا','filter هواء','فلتر الهوا','فلتر الهواء للموتور','فلتر هوا موتور']},
  oil_filter:{label:'فلتر زيت',aliases:['فلتر زيت','فلتر الزيت','oil filter','oilfilter','فلتر زيت موتور','فلتر زيت المحرك','filter زيت']},
  cabin_filter:{label:'فلتر تكييف',aliases:['فلتر تكييف','فلتر التكييف','فلتر مكيف','فلتر صالون','cabin filter','cabin air filter','ac filter','فلتر الكابينة','فلتر كابينه','filter تكييف','فلتر تكييف الصالون','فلتر التكيف','فلتر تكيف','pollen filter']},
  fuel_filter:{label:'فلتر بنزين',aliases:['فلتر بنزين','فلتر البنزين','فلتر وقود','fuel filter']},
  fuel_pump:{label:'طرمبة بنزين',aliases:['طرمبة بنزين','طرمبة البنزين','طلمبة بنزين','طلمبة البنزين','طلمبة وقود','مضخة بنزين','مضخة الوقود','fuel pump']},
  spark_plug:{label:'بوجيهات',aliases:['بوجيه','بوجيهات','بوجي','بواجي','شمعة احتراق','spark plug','spark plugs']},
  wiper:{label:'مساحات',aliases:['مساحة','مساحات','مساحات زجاج','wiper','wiper blade','wiper blades','wipers','مساحات الزجاج','مساحه الزجاج']},
  airbag_cover:{label:'غطاء إيرباج',aliases:['غطاء ايربا','غطاء ايرباج','غطاء ايرباق','غطا ايرباج','غطا ايربا','غطاء وسادة هوائية','airbag cover','air bag cover','غطاء اير باغ']},
  airbag_module:{label:'وحدة إيرباج',aliases:['وحدة ايرباج','وحدة الايرباج','كمبيوتر ايرباج','وحدة وسادة هوائية','airbag module','air bag module']},
  brake_pad:{label:'تيل فرامل',aliases:['تيل فرامل','تيل الفرامل','تيل','brake pads','brake pad']},
  brake_disc:{label:'طنابير',aliases:['طنابير','طنبورة','طنبوره','brake disc','brake rotor','brake rotors','brake discs','طنابير فرامل','طنابير الفرامل']},
  brake_master_cylinder:{label:'ماستر فرامل عمومي',aliases:['ماستر فرامل عمومي','ماستر فرامل','ماستر الفرامل','ماستر عمومي','brake master cylinder','master cylinder']},
  shock_absorber:{label:'مساعدين',aliases:['مساعدين','مساعد','مساعد امامي','مساعد خلفي','مساعدين امامي','مساعدين خلفي','بطاحات','بطاحة','بطاحه','shock absorber','shock absorbers','strut','struts']},
  coil_spring:{label:'يايات (سوست)',aliases:['يايات','ياي','يايات امامي','يايات خلفي','سوست','سوستة','سوسته','سوست امامي','سوست خلفي','coil spring','coil springs']},
  control_arm:{label:'مقصات',aliases:['مقص امامي','مقصات امامية','مقصات امامي','مقص سفلي','مقصات سفلية','مقصات','مقص','جلب مقصات','جلد مقصات','جلبة مقص','بيضة مقص','بيض مقص','front control arm','lower control arm','control arm','control arm bushing']},
  stabilizer_link:{label:'تيش ميزان',aliases:['تيش ميزان','تياش ميزان','تيش','تياش','مسمار ميزان','stabilizer link','sway bar link']},
  cv_joint:{label:'كبالن',aliases:['كبالن','كوبلن','كوبلين','كوبلن خارجي','كوبلن خارجية','كوبلن داخلي','كوبلن داخلية','كوبلن امامي','كبالن امامية','كبالن خارجية','outer cv joint','inner cv joint','cv joint','drive axle','driveshaft']},
  steering_rack:{label:'علبة دركسيون (إسكاترا)',aliases:['اسكاترا','اسكترا','علبة دركسيون','علبه دركسيون','steering rack']},
  engine_mount:{label:'قواعد الموتور والفتيس',aliases:['قاعدة موتور','قواعد موتور','قواعد الموتور','قاعدة فتيس','قواعد فتيس','شداد فتيس','engine mount','gearbox mount','transmission mount']},
  wheel_bearing:{label:'رمان بلي عجل',aliases:['رمان بلي','رومان بلي','رولمان بلي','بلي عجل','بلية عجل','بليه عجل','بلية عجل امامي','بلية عجل خلفي','بليه عجل امامي','بليه عجل خلفي','رمان بلي امامي','رمان بلي خلفي','صرة عجل','wheel bearing','wheel hub']},
  turbocharger:{label:'تربو',aliases:['تربو','تيربو','شاحن تربو','شاحن تيربو','طقم اصلاح تربو','طقم اصلاح تيربو','turbo','turbocharger','turbo kit']},
  crank_cam_sensor:{label:'حساس الكرنك والكامة',aliases:['حساس كرنك','حساس الكرنك','حساس كامة','حساس الكامة','حساسات الموتور','حساسات','crankshaft sensor','camshaft sensor','crank sensor','cam sensor']},
  engine_valves:{label:'صبابات',aliases:['صبابات','صباب','engine valves','intake valve','exhaust valve']},
  tie_rod:{label:'طرف دركسيون',aliases:['طرف دركسيون','تي رود','تي رود امامي','tie rod','track rod']},
  timing_chain:{label:'سير / جنزير كاتينة',aliases:['سير كاتينة','سير كاتينه','سير الكاتينة','سير الكاتينه','طقم كاتينة','طقم كاتينه','جنزير كاتينة','جنزير كاتينه','كاتينة','كاتينه','timing belt','timing chain','timing kit']},
  belt:{label:'سير',aliases:['سير مجموعة','سير المجموعه','سير دينامو','سير تكييف','سير','drive belt','serpentine belt']},
  expansion_tank:{label:'قربة مياه الردياتير',aliases:['قربة مياه الردياتير','قربة ميه','قربه ميه','قربة مياه','قربه مياه','قربة التبريد','قربه التبريد','قربة ردياتير','خزان مياه التبريد','expansion tank','coolant tank','coolant reservoir']},
  throttle_body:{label:'بوابة الهواء (الثروتل)',aliases:['بوابة هواء','بوابة الهواء','بوابة هوا','بوابه هوا','بوابة الهوا','بوابه الهوا','بوابة الموتور','بوابة البنزين','بوابه هواء','بوابه الموتور','بوابة','بوابه','ثروتل','throttle body']},
  radiator:{label:'ردياتير',aliases:['ردياتير مية','ردياتير مياه','ردياتير ميه','رادياتير مية','رادياتير مياه','رادياتير ميه','ردياتير الماء','ردياتير المية','ردياتير الميه','ردياتير','ردياتر','رادياتير','رديتر','radiator']},
  intercooler:{label:'مبرد هواء الشحن',aliases:['انتركولر','انتر كولر','مبرد هواء الشحن','مبرد هواء التيربو','intercooler']},
  cooling_fan:{label:'مروحة تبريد',aliases:['مروحة تبريد','مروحة الردياتير','مروحة ردياتير','cooling fan','radiator fan']},
  headlamp:{label:'فانوس أمامي',aliases:['فانوس','فانوس امامي','فانوس قدامي','فانوس قدام','كشاف امامي','headlight','headlamp']},
  tail_lamp:{label:'فانوس خلفي',aliases:['فانوس خلفي','فانوس ورا','كشاف خلفي','tail lamp','tail light']},
  bumper:{label:'إكصدام',aliases:['اكصدام','اكصدام امامي','اكصدام خلفي','حامل اكصدام','دعامة اكصدام','حمالة اكصدام','bumper','bumper bracket']},
  door_assembly:{label:'باب سيارة',aliases:['باب امامي','باب خلفي','باب عربيه','تجميعة باب','door assembly','car door']},
  oil_pump:{label:'طرمبة زيت',aliases:['طرمبة زيت','طرمبة الزيت','طلمبة زيت','طلمبة الزيت','مضخة الزيت','مضخة زيت','oil pump']},
  auxiliary_water_pump:{label:'طرمبة مياه إضافية',aliases:['طرمبة مياه اضافية','طرمبة مياه كهرباء','طلمبة مياه اضافية','auxiliary water pump','electric water pump']},
  daytime_running_light:{label:'إضاءة نهارية',aliases:['نور نهاري','ليد نهاري','اضاءة نهارية','daytime running light','drl']},
  fender:{label:'رفرف',aliases:['رفرف','رفرف امامي','رفرف خلفي','fender']},
  water_pump:{label:'طرمبة مياه',aliases:['طرمبة مياه','طرمبة ميه','طلمبة مياه','طلمبة مية','طرمبة مية','طلمبة الميه','طرمبة الميه','مضخة مياه','water pump']},
  oxygen_sensor:{label:'حساس أكسجين',aliases:['حساس اكسجين','حساس شكمان','oxygen sensor','o2 sensor']},
  alternator:{label:'دينامو',aliases:['دينامو','مولد شحن','alternator']},
  starter:{label:'مارش',aliases:['مارش','بادئ حركة','starter motor','starter']},
  ignition_coil:{label:'موبينة / بوبينة',aliases:['موبينة','موبينه','موبينات','مباين','بوبينة','بوبينه','كويل','كويلات','ignition coil']},
  condenser:{label:'مكثف تكييف',aliases:['مكثف تكييف','كوندنسر','كندينسر','ac condenser','condenser']},
  ac_compressor:{label:'كمبروسر تكييف',aliases:['كمبروسر تكييف','ضاغط تكييف','ac compressor','air conditioning compressor']},
  clutch_kit:{label:'طقم دبرياج',aliases:['طقم دبرياج','دبرياج','clutch kit','clutch assembly']},
  key_battery:{label:'بطارية الريموت',aliases:['key fob battery','key battery','remote battery','بطارية الريموت','بطارية ريموت','بطارية المفتاح','بطارية مفتاح','حجر الريموت','حجر ريموت']},
  tyre:{label:'مقاس الكاوتش',aliases:['tire size','tyre size','tyres','tires','tire','tyre','كاوتش','الكاوتش','كاوتشات','الكوتش','كوتش','اطارات','الاطارات','اطار','مقاس الكاوتش','مقاس الاطارات']},
  tpms_sensor:{label:'حساس ضغط الكاوتش',aliases:['tpms','tpms sensor','tire pressure sensor','tyre pressure sensor','حساس الكاوتش','حساس ضغط الكاوتش','حساس ضغط الاطارات','حساس الكوتش','حساس ضغط الكوتش']},
  rear_indicator_bulb:{label:'لمبة الإشارة الخلفية',aliases:["rear turn signal bulb","rear indicator bulb","rear indicator","لمبة اشارة خلفية","لمبة الاشارة الخلفية"]},
  reverse_bulb:{label:'لمبة الرجوع للخلف',aliases:["reverse lamp","reverse light","reverse light bulb","reversing bulb","لمبة المارشدير","لمبة مارشدير","لمبة الرجوع للخلف"]},
  rear_fog_bulb:{label:'لمبة الشبورة الخلفية',aliases:["rear fog lamp","rear fog light","rear fog light bulb","rear fog lamp bulb","لمبة الشبورة الخلفية","لمبة شبورة خلفية"]},
  plate_bulb:{label:'لمبة اللوحة',aliases:["license plate bulb","license plate light","number plate light","number plate bulb","لمبة النمر","لمبة اللوحة","لمبة نمرة"]},
  upper_stop_bulb:{label:'نور الفرامل العلوي',aliases:["third brake light","high mounted stop light","third brake lamp","نور الفرامل العلوي","لمبة الفرامل الثالثة","لمبة الاستوب العلوي"]},
  headlamp_bulb:{label:'لمبة الفانوس الأمامي',aliases:['headlight bulb','headlamp bulb','headlight bulbs','low beam bulb','high beam bulb','لمبة الفانوس الامامي','لمبة النور الامامي','لمبة نور امامي','لمبة العالي','لمبة الواطي','لمبات امامية']},
  fog_bulb:{label:'لمبة الشبورة الأمامية',aliases:['front fog light bulb','front fog lamp bulb','fog light bulb','fog lamp bulb','لمبة شبورة','لمبة الشبورة','لمبة الشبورة الامامية','لمبات الشبورة']},
  indicator_bulb:{label:'لمبة الإشارة الأمامية',aliases:['front turn signal bulb','front indicator bulb','لمبة الاشارة الامامية','لمبة اشارة امامية']},
  boot_bulb:{label:'لمبة الشنطة',aliases:['boot lamp bulb','boot light bulb','trunk light bulb','لمبة الشنطة','لمبة شنطة']},
  gearbox:{label:'ناقل الحركة',aliases:['gearbox','transmission','gearbox code','transmission code','فتيس','الفتيس','كود الفتيس','ناقل الحركة']},
  battery:{label:'بطارية',aliases:['بطارية','battery','starter battery']},
  thermostat:{label:'ثرموستات',aliases:['ثرموستات','ترموستات','كوعة ميه','كوعه ميه','كوعة مياه','كوعه مياه','كوعة المياه','كوعه المياه','كوعة','كوعه','ثرموستات الكوعة','ترموستات الكوعة','thermostat']},
  head_gasket:{label:'جوان وش',aliases:['جوان وش','جوان وش سلندر','جوان وش السلندر','طقم جوان وش سلندر','جوان راس','جوان الوش','head gasket','cylinder head gasket']},
  piston_ring:{label:'شنابر',aliases:['شنابر','شنبر','طقم شنبر','طقم شنابر','سيجمان','piston ring','piston rings']},
  ev_dc_adapter:{label:'أدابتور شحن سريع DC',aliases:['ادابتور شحن سريع','ادابتور dc','تحويلة شحن سريع','تحويله شحن سريع','وصلة شحن سريع','شحن سريع ccs2','ccs2 to gbt','ccs to gbt','dc fast adapter','dc adapter','chademo adapter','nacs adapter']},
  ev_ac_cable:{label:'كابل / تحويلة شحن AC أو V2L',aliases:['كابل شحن','كابل شحن كهرباء','سلك شحن','وصلة شحن','تحويلة شحن','تحويله شحن','ادابتور شحن','ادابتور شحن ac','تحويلة تفريغ','تحويلة v2l','ادابتور v2l','v2l','v2l adapter','type 2 to gbt','type 2 to type 1','type 2 cable','ev charging cable','ac charging cable','charging adapter']},
  ev_home_charger:{label:'شاحن منزلي للسيارات الكهربائية',aliases:['شاحن منزلي','شاحن بيت','شاحن محمول','شاحن عربية كهرباء','شاحن سيارة كهرباء','wallbox','home ev charger','portable ev charger','home charger']},
  hv_battery_filter:{label:'فلتر تبريد بطارية الهايبرد',aliases:['فلتر بطارية الهايبرد','فلتر تبريد البطارية','فلتر تهوية البطارية','فلتر بطارية','hv battery filter','hybrid battery filter']},
};
const brands:Record<string,string[]>={
 Roewe:['رووي','روى','روي'],Dacia:['داسيا'],'Citroën':['citroen','ستروين','سيتروين'],Acura:['اكورا'],Genesis:['جينيسيس'],Daewoo:['دايو'],'Alfa Romeo':['الفا روميو','ألفا روميو','alfa'],
 Changan:['شانجان'],BAIC:['بايك'],JAC:['جاك'],GAC:['جي ايه سي','جي ايه سي ايون','gac aion'],DFSK:['دي اف اس كي'],
 'Great Wall':['جريت وول','جريت وال'],Hongqi:['هونشي'],Maxus:['ماكسوس'],Wuling:['وولينج'],
 ORA:['اورا'],Buick:['بويك'],BMW:['بي ام دبليو','بي ام','بي إم دبليو','bmw'],MINI:['ميني','ميني كوبر','mini'],Lexus:['لكزس'],Opel:['اوبل'],'Mercedes-Benz':['مرسيدس','مرسيدس بنز','بنز','mercedes','mercedes benz'],Mazda:['مازدا','mazda'],Subaru:['سوبارو','subaru'],Mitsubishi:['ميتسوبيشي','متسوبيشي'],Suzuki:['سوزوكي'],Fiat:['فيات'],Jeep:['جيب'],Jetour:['جيتور','جيتور مصر','جي تور','jetour'],Chery:['شيري','شيري مصر','chery','sherry','اسبيرانزا','اسبرانزا','speranza'],VGV:['فيجي في','في جي في','ڤي جي ڤي','vgv'],Volkswagen:['فولكس فاجن','فولكس واجن','فولكس','volkswagen','vw'],Skoda:['سكودا','skoda','škoda'],Audi:['اودي','audi'],SEAT:['سيات','seat'],Ford:['فورد','ford'],MG:['ام جي','mg','امجي'],OMODA:['اومودا','omoda'],JAECOO:['جايكو','جيكو','jaecoo'],EXEED:['اكسيد','exeed'],CUPRA:['كوبرا','cupra'],Toyota:['تويوتا','toyota'],Hyundai:['هيونداي','hyundai'],Kia:['كيا','kia'],Nissan:['نيسان','nissan'],Renault:['رينو','renault'],Chevrolet:['شيفروليه','chevrolet'],BYD:['بي واي دي','byd'],Geely:['جيلي','geely'],Haval:['هافال','haval'],Peugeot:['بيجو','peugeot'],Honda:['هوندا','honda'],
 Tesla:['تسلا','تيسلا','tesla'],Zeekr:['زيكر','zeekr'],XPeng:['اكس بنج','xpeng'],Volvo:['فولفو','volvo'],Leapmotor:['ليب موتور','leapmotor'],NIO:['نيو','nio'],Xiaomi:['شاومي','xiaomi'],Dongfeng:['دونج فينج','dongfeng']};
const modelAliases:Record<string,string[]>={
 'id 4':['id4','id 4','id.4','id 4 crozz','id 4 x','اي دي 4','اي دي ٤'],'id 6':['id6','id 6','id.6','id 6 crozz','id 6 x','اي دي 6','اي دي ٦'],'id 3':['id3','id 3','id.3','اي دي 3','اي دي ٣'],'id 5':['id5','id 5','id.5'],
 'atto 3':['atto3','atto 3','yuan plus','اتو 3','اتو ٣','يوان بلس'],dolphin:['دولفين','dolphin'],'dolphin mini':['seagull','سيجال','دولفين ميني'],'song plus':['سونج بلس','song plus','song plus dmi','song plus ev'],'qin plus':['تشين بلس','كين بلس','qin plus','qin plus dmi'],'destroyer 05':['ديستروير 05','شازور','destroyer 05','chazor'],'seal u':['سيل u','سيليون 6','seal u','seal u dmi','sealion 6'],seal:['سيل','seal'],
 'model 3':['موديل 3','موديل ٣','model 3'],'model y':['موديل y','موديل واي','model y'],'ioniq 5':['ايونيك 5','ioniq 5'],'ev6':['ev6','ev 6','اي في 6'],leaf:['ليف','leaf'],bz4x:['bz4x','بي زد 4 اكس'],'q4 e tron':['q4 etron','q4 e tron','كيو 4'],enyaq:['انياك','enyaq','enyaq iv'],su7:['su7','اس يو 7'],'deepal s07':['ديبال s07','deepal s07','ديبال'],'outlander phev':['اوتلاندر هايبرد','اوتلاندر phev','outlander phev'],'330e':['330e','x5 45e'],'c300e':['c300e','e300e','glc300e'],
 'corolla hybrid':['كورولا هايبرد','corolla hybrid'],'corolla cross hybrid':['كورولا كروس هايبرد','corolla cross hybrid'],'rav4 hybrid':['راف 4 هايبرد','rav4 hybrid'],'camry hybrid':['كامري هايبرد','camry hybrid'],'tucson hybrid':['توسان هايبرد','tucson hybrid'],'sportage hybrid':['سبورتاج هايبرد','sportage hybrid'],
 'u70 plus':['يو 70 بلس','u70 بلس','u70plus'],'u70p plus':['يو 70 بي بلس','u70p بلس','u70pplus'],
 'bj40':['bj 40','بي جي 40'],'bj40l':['bj 40 l'],'bj40l plus':['bj 40 l plus'],
 'cs55 plus':['cs 55 plus','سي اس 55 بلس','cs55 بلس'],'cs75 plus':['cs 75 plus','سي اس 75 بلس','cs75 بلس'],'cs35 plus':['cs 35 plus','سي اس 35 بلس','cs35 بلس'],'uni t':['يوني تي'],'uni v':['يوني في'],
 alsvin:['السفن','ألسفن'],eado:['ايدو','إيدو'],'eado plus':['ايدو بلس','إيدو بلس'],jolion:['جوليون'],h6:['اتش 6','هافال اتش 6'],h9:['اتش 9','هافال اتش 9'],x55:['اكس 55','بايك اكس 55'],x7:['اكس 7','بايك اكس 7'],'u5 plus':['يو 5 بلس','u5 بلس'],
 f3:['اف 3','f 3'],l3:['ال 3','l 3'],
 'c elysee':['سي اليزيه','سي إليزيه','سى اليزيه','سي اليزي','سي إليزي','سى اليزي','اليزيه','إليزيه','اليزي','إليزي','c-elysee','c elysee'],'c5 aircross':['سي 5 ايركروس','c5 aircross','سي 5 اير كروس'],c4:['سي 4'],c3:['سي 3'],grandland:['جراند لاند','جراندلاند'],crossland:['كروسلاند','كروس لاند'],mokka:['موكا'],corsa:['كورسا'],astra:['استرا','أسترا'],
 xpander:['اكسباندر','إكسباندر'],'eclipse cross':['اكليبس كروس','إكليبس كروس','اكليبس'],attrage:['اتراج','أتراج'],'outlander sport':['اوتلاندر سبورت'],
 dzire:['ديزاير','دزاير'],baleno:['بالينو'],ciaz:['سياز'],ertiga:['ارتيجا','إرتيجا'],fronx:['فرونكس'],'grand vitara':['جراند فيتارا'],jimny:['جيمني'],
 city:['سيتي'],'hr v':['اتش ار في','hrv'],'zr v':['زد ار في','zrv'],jazz:['جاز'],odyssey:['اوديسي'],
 lanos:['لانوس'],aveo:['افيو','أفيو'],optra:['اوبترا','أوبترا'],'new optra':['نيو اوبترا','نيو أوبترا'],captiva:['كابتيفا'],equinox:['اكوينوكس','إكوينوكس'],sonic:['سونيك'],spark:['سبارك'],n300:['ان 300','n 300'],nubira:['نوبيرا'],
 tipo:['تيبو'],punto:['بونتو','جراند بونتو','grande punto'],linea:['لينيا'],'500x':['500 x','فيات 500x'],doblo:['دوبلو'],fiorino:['فيورينو'],panda:['باندا'],bravo:['برافو'],giulietta:['جولييتا'],giulia:['جوليا'],
 'bolden s6':['بولدن اس 6','بولدن s6','بولدين s6','bolden s 6'],
 'bolden s7':['بولدن اس 7','بولدن s7','بولدين s7','bolden s 7'],
 'bolden s9':['بولدن اس 9','بولدن s9','بولدين s9','bolden s 9'],
 'bolden passenger':['بولدن ركاب'],'bolden commercial':['بولدن تجاري'],
 'bolden off road':['بولدن اوف رود','bolden offroad'],f16:['اف 16','pioneer f16'],
 'cerato iii':['سيراتو 3','سيراتو iii','cerato 3'],'cerato iv':['سيراتو 4','cerato 4','سيراتو iv'],
 'octavia iv':['اوكتافيا a8','اوكتافيا 4','octavia a8'],octavia:['اوكتافيا'],'golf viii':['جولف 8','golf 8'],
 'i5':['اي 5'],leon:['ليون'],ibiza:['ابيزا'],ateca:['اتيكا'],creta:['كريتا'],picanto:['بيكانتو'],juke:['جوك'],qashqai:['قشقاي','كاشكاي'],micra:['ميكرا'],fluence:['فلوانس'],logan:['لوجان'],duster:['داستر'],megane:['ميجان'],fabia:['فابيا'],
 r1:['ار 1','black cat'],r2:['ار 2','white cat'],
 'mg 3':['mg3','ام جي 3','امجي 3'],'mg 4':['mg4','mg 4','mg4 ev','ام جي 4','امجي 4'],
 hs:['اتش اس','إتش إس'],gt:['جي تي'],rx9:['rx 9','ار اكس 9'],'g50 plus':['g50 بلس','جي 50 بلس'],cyberster:['سايبرستر'],'zs ev':['زد اس اي في'],
 'mg 5':['mg5','ام جي 5','امجي 5'],'mg 6':['mg6','ام جي 6','امجي 6'],rx5:['rx 5','ار اكس 5','ار اكس٥'],'rx5 plus':['ار اكس 5 بلس','rx5 بلس'],
 kodiaq:['كودياك'],karoq:['كاروك'],scala:['سكالا'],superb:['سوبيرب'],verso:['فيرسو'],'tiguan allspace':['تيجوان اول سبيس'],j2:['جي 2'],
 'arrizo 6 pro':['اريزو 6 برو','اريزو6 برو','arrizo6 pro'],coolray:['كول راي','كولراي'],okavango:['اوكافانجو'],
 'emgrand 7':['امجراند 7','إمجراند 7','امجراند7','ec7'],'new emgrand':['امجراند الجديدة','إمجراند الجديدة'],'gx3 pro':['gx3 pro','جي اكس 3 برو','gx3'],starray:['ستار راي','ستارراي'],monjaro:['مونجارو'],azkarra:['ازكارا'],
 verna:['فيرنا'],'accent rb':['اكسنت rb','اكسنت ار بي'],bayon:['بايون'],venue:['فينيو'],seltos:['سيلتوس'],sorento:['سورينتو'],carens:['كارينز'],xceed:['xceed','كيا اكسيد'],
 fortuner:['فورتشنر'],hilux:['هايلكس'],prado:['برادو'],hiace:['هاي ايس'],belta:['بيلتا'],rush:['راش'],
 sandero:['سانديرو'],stepway:['ستيب واي'],kadjar:['كادجار'],austral:['اوسترال'],arkana:['اركانا'],tiida:['تيدا'],'x trail':['اكس تريل','xtrail'],
 arona:['ارونا'],tarraco:['تاراكو'],formentor:['فورمينتور'],'t roc':['تي روك','troc'],envy:['انفي','إنفي'],'a516':['اسبيرانزا a516','a516'],'a113':['اسبيرانزا a113','a113'],
 'arrizo 7':['اريزو 7','اريزو7','arrizo7'],'arrizo 8':['اريزو 8','اريزو8','arrizo8'],'arrizo 6':['اريزو 6','اريزو6','arrizo6'],
 'tiggo 4 pro':['تيجو 4 برو'],'tiggo 7 pro max':['تيجو 7 برو ماكس'],'tiggo 8 pro max':['تيجو 8 برو ماكس'],'tiggo 8 pro':['تيجو 8 برو'],
 'x90 plus':['اكس 90 بلس','x90 بلس','x90plus'],x90:['اكس 90'],zs:['زد اس','زي اس','زد إس'],routan:['روتان'],one:['وان'],
 'c max ii grand c max':['c max ii','c max 2','سي ماكس 2'], 'fiesta mx':['fiesta mx'],
 corolla:['كورولا','كورلا','كرولا','كورولا جمل','كورولا الجمل','تويوتا جمل','تويوتا الجمل'],'corolla cross':['كورولا كروس'],camry:['كامري'],rav4:['راف 4','راف فور'],yaris:['يارس'],prius:['بريوس'],
 tucson:['توسان'],elantra:['النترا','الينترا','النترا جمل','النترا الجمل','هيونداي جمل'],accent:['اكسنت'],sonata:['سوناتا'],sportage:['سبورتاج'],rio:['ريو'],cerato:['سيراتو'],optima:['اوبتيما'],
 civic:['سيفيك'],accord:['اكورد'],'cr v':['سي ار في','crv'],sentra:['سنترا'],sunny:['صني'],altima:['التيما'],focus:['فوكس'],fusion:['فيوجن'],mustang:['موستانج'],kuga:['كوجا'],ecosport:['ايكوسبورت','إيكوسبورت'],fiesta:['فييستا','فيستا'],
 '3 series':['318i','320i','330i','340i','318','320','3 series','الفئة الثالثة','الفئه الثالثه'],'1 series':['118i','120i','118','1 series','الفئة الأولى','الفئه الاولى'],'5 series':['520i','530i','520','5 series','الفئة الخامسة','الفئه الخامسه'],
 x1:['اكس 1','x 1'],x3:['اكس 3','x 3'],x5:['اكس 5','x 5'],cooper:['ميني كوبر','كوبر'],
 'c class':['c180','c200','c 180','c 200','سي 180','سي 200','c-class','c class'],
 'e class':['e180','e200','e 180','e 200','اي 200','اي 180','e-class','e class'],
 'a class':['a180','a200','a 180','ايه 180','a-class','a class'],
 cla:['cla 180','cla180','cla 200','سي ال ايه'],gla:['gla 200','gla200'],glc:['glc 200','glc200'],
 'cx 3':['سي اكس 3','cx3','cx-3'],'cx 5':['سي اكس 5','cx5','cx-5'],
 xv:['اكس في','crosstrek','كروستريك'],impreza:['امبريزا','إمبريزا'],forester:['فورستر'],
 jetta:['جيتا'],passat:['باسات'],tiguan:['تيجوان'],polo:['بولو'],cruze:['كروز'],malibu:['ماليبو'],lancer:['لانسر'],swift:['سويفت'],
 dashing:['داشينج','داشينغ','داشينچ','dasheng','dashing'], 'arrizo 5':['اريزو 5','اريزو5','ارزو 5','arrizo 5','arrizo5'], 'arrizo 6 gt':['اريزو 6 gt','اريزو 6 جي تي','arrizo 6 gt'], 'x70 plus':['اكس 70 بلس','x70 بلس','اكس70 بلس','x 70 plus','x70 plus','x70plus'], 'x70 pro':['اكس 70 برو','x70 برو','اكس70 برو','x70 pro','x70pro'],x70:['اكس 70','اكس70','x 70','x70'], 'u70 pro plus':['u70pro plus','u70 pro plus','يو 70 برو بلس'], 'u70 pro':['u70pro','u70 pro','u70 برو','يو 70 برو'],u70:['u70','يو 70'], 'u75 plus':['u75 plus','u75plus','u75 بلس','يو 75 بلس'],u75:['u75','يو 75'],tx7:['tx7','tx 7','تي اكس 7','تي اكس7'],vx7:['vx7','في اكس 7'], 'octavia iii':['اوكتافيا a7','اوكتافيا ايه 7','octavia a7','octavia iii'], 'golf vii':['جولف 7','جولف vii','جولف','golf 7','golf vii','golf'], 'tiggo 7 plus':['تيجو 7 بلس','tiggo 7 plus'],'tiggo 7 pro':['تيجو 7 برو','tiggo 7 pro'],'tiggo 7':['تيجو 7','تيجو7','tiggo 7'], 'tiggo 8 plus':['تيجو 8 بلس','tiggo 8 plus'],'tiggo 8':['تيجو 8','تيجو8','tiggo 8'],c5:['c5','سي 5'], 'fiesta vi':['fiesta vi','fiesta mk vii','فيستا 6','فيستا vi']};
export const norm=(s:string)=>normalizeArabic(s.normalize('NFKC').replace(/[éèêë]/gi,'e').replace(/[áàâä]/gi,'a').replace(/[íìîï]/gi,'i').replace(/[óòôö]/gi,'o').replace(/[úùûü]/gi,'u').replace(/[ç]/gi,'c').replace(/[š]/gi,'s')).replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
const has=(s:string,p:string)=>` ${s} `.includes(` ${p} `);
const best=(s:string,items:{key:string;phrase:string}[])=>items.filter(x=>has(s,x.phrase)).sort((a,b)=>b.phrase.length-a.phrase.length)[0];
export type RegionalManual={model:string;codes:string[];source:string};
export type RegionalReference={manuals?:RegionalManual[];id:string;mpn:string;category:string;qualifier:string;models:string[]};
export type VehicleName={brand:string;model:string;windows?:[string,string,string|null][];firstListing?:number;datedParts?:number;regionalParts?:number;engines?:string[]};
export type ServiceSpec={model:string;category:string;value:string;source:string;note:string;noteAr:string};
export type VinSearchSummary={vin:string;make:string|null;model:string|null;year:number|null;originCountry:string|null;engine:string|null;fuelType:string|null;transmission:string|null;bodyStyle:string|null;source:'automotive_dataset'|'nhtsa_vpic'|'offline_wmi';carzbotSearchQuery:string|null;carzbotFamilySlug:string|null};
export type ExtraAliasBundle={brandAliases?:Record<string,string[]>;modelAliases?:Record<string,string[]>};
export type Intent={correctedFrom?:string;correctedTo?:string;symptomHint?:{labelAr:string;labelEn:string;category:string};diagnostic?:import('./diagnostics').DiagnosticAdvice;vinDecoded?:VinSearchSummary;supplierReferences?:import("./technical-types").SupplierRow[];engineRecords?:import("./technical-types").EngineRecord[];oeIssuer?:string;serviceSpecs?:ServiceSpec[];family?:{model:string;dated:number;regional:number}[];powerKw?:number|null;positions?:string[];regional?:RegionalReference[];comparisonPhotos?:(import('./vehicle-types').VehicleInfo['photo']|null)[];chooseFilter?:boolean;needsVehicle?:boolean;catalogEmpty?:boolean;undatedCount?:number;requestedYears?:number[];side?:'left'|'right'|null;generation?:string|null;vehicleInfo?:import('./vehicle-types').VehicleInfo;compareWith?: {powerKw?:number|null;positions?:string[];side?:'left'|'right'|null;generation?:string|null;brand:string;model:string;year:number|null;engineCode:string|null;engineHint:string|null};brand:string|null;model:string|null;year:number|null;engineCode:string|null;engineHint:string|null;category:string|null;categories?:string[];exactNumber:string|null;mode:'part'|'vehicle'|'identifier'|'unknown';unresolvedVehicle:boolean;alternatives:boolean;hasUnknownTerms?:boolean;clarification:'model'|'variant'|'engine'|null;vehicleOptions:string[]};
export const knownModels=new Map(Object.entries(modelAliases).flatMap(([key,v])=>[key,...v].map(a=>[norm(a),key] as const)));
export const knownBrands=new Map(Object.entries(brands).flatMap(([key,v])=>[key,...v].map(a=>[norm(a),key] as const)));
export function canonicalModel(value:string){if(/^fiesta \(mx\)$/i.test(value))return 'fiesta mx';const t=norm(value.replace(/\s*\([^)]*\)\s*$/u,''));const key=knownModels.get(t);if(t==='dasheng dashing')return 'dashing';if(t==='fiesta vi fiesta mk vii')return 'fiesta vi';return key??t;}
export function canonicalBrand(value:string){const t=norm(value);return knownBrands.get(t)??value;}
// Filter the larger vehicle index before expanding aliases and scoring matches.
// The registry may store a full label ("VGV U75 PLUS") where the catalog
// stores only the model. Strip the matching make only at a word boundary.
export function modelForMake(brand:string, raw:string){
 const make=canonicalBrand(brand);
 const rawClean=/^fiesta \(mx\)$/i.test(raw.trim())?raw:raw.replace(/\s*\([^)]*\)\s*$/u,'');
 const model=norm(rawClean);
 const prefix=[make,...(brands[make]??[])].map(norm)
   .filter(label=>label && model.startsWith(label+' '))
   .sort((a,b)=>b.length-a.length)[0];
 const value=prefix?model.slice(prefix.length+1):rawClean;
 if(make==='MG'&&/^[3456]$/.test(value))return 'mg '+value;
 return canonicalModel(value);
}

export function nameSelector(vehicles:VehicleName[]){
 const index=vehicles.map(v=>{
   const brand=canonicalBrand(v.brand), model=modelForMake(v.brand,v.model);
   return {v,brand,brandText:norm(brand),terms:[v.model,model,...(modelAliases[model]??[])].map(norm)};
 });
 return (raw:string)=>{
   const text=queryText(raw);
   const active=new Set(Array.from(knownBrands).filter(([term])=>has(text,term)).map(([,brand])=>brand));
   return index.filter(({brand,brandText,terms})=>active.has(brand)||has(text,brandText)||
     terms.some(t=>t.length>=2&&!/^\d+$/.test(t)&&has(text,t))).map(x=>x.v);
 };
}
export function queryText(raw:string){
 return norm(raw.replace(/^big\s*filter\s+(?=gb)/i,'').replace(/^mann[ -]?filter\s+(?=[a-z]{1,4}\s*\d)/i,'').replace(/((?:x|اكس)\s*(?:70|90|٧٠|٩٠))\s*\+(?=\s|$)/giu,'$1 plus').replace(/((?:u|يو)\s*(?:75|٧٥|70|٧٠)(?:\s*(?:pro|p|برو|بي))?)\s*\+(?=\s|$)/giu,'$1 plus'))
 // Keep the full suffix. A U70 Pro Plus is a separate directory identity.
 .replace(/(^| )(?:(?:ال|لل|ل)?(?:[فڤ]ي\s*جي\s*[فڤ]ي|vgv|v g v))(?= |u|7|يو|vx|tx|$)/gu,'$1vgv ')
 .replace(/(^| )vgv\s*(?:يو|u)?\s*(70|75)(?= |pro|plus|p|بلس|برو|$)/gu,'$1vgv u$2')
 .replace(/(^| )(?:يو|u)\s*(70|75)\s*(pro|برو|p|بي)?\s*(plus|بلس)(?= |$)/gu,(_,start,n,suffix)=>start+'u'+n+(!suffix?'':suffix==='p'||suffix==='بي'?'p':' pro')+' plus')
 .replace(/(^| )(?:يو|u)\s*(70|75)(?= |$)/gu,'$1u$2')
 .replace(/(^| )(?:يو|u)\s*70\s*(?:pro|برو)(?= |$)/gu,'$1u70 pro')
 .replace(/(^| )(front|rear|back) (?:brakes? )?pads?(?= |$)/gu,'$1$2 brake pads')
 .replace(/(^| )(?:t\s*x|تي\s*اكس)\s*7(?= |$)/gu,'$1tx7')
 .replace(/(^| )(?:v\s*x|[فڤ]ي\s*اكس)\s*7(?= |$)/gu,'$1vx7')
 .replace(/(^| )ال(?=بوجيهات|مساحات|طنابير|تيل|بواجي|تربو|تيربو|مساعدين|بطاحات|يايات|سوست|مقصات|موبينة|موبينه|بوبينة|بوبينه|كبالن|اسكاترا|اسكترا|بطارية|ثرموستات|ترموستات|كوعة|قواعد|تياش|حساسات|جوان|شنابر|صبابات)/gu,'$1')
 // Prevent "نيو أوبترا" (Chevrolet New Optra) from being hijacked by Chinese EV brand "NIO" ("نيو")
 .replace(/(^| )نيو\s+اوبترا(?= |$)/gu,'$1chevrolet new optra')
 // Egypt street badge equivalence: Daewoo Lanos / Nubira / Aveo are catalogued under Chevrolet in Egypt
 .replace(/(^| )(?:daewoo|دايو)\s+(lanos|لانوس|nubira|نوبيرا|aveo|افيو)(?= |$)/giu,'$1chevrolet $2')
 // Normalize Arabic Citroën C-Elysée variants with or without final ه/ة (include brand so bare "سي اليزيه" resolves cleanly)
 .replace(/(^| )سي\s+اليزي(?:ه|ة)?(?= |$)/gu,'$1citroen c elysee')
 // Separate attached Arabic conjunction "و" before common part words for multi-part queries (e.g., "فلتر زيت وفلتر هواء وتيل فرامل")
 .replace(/(^| )و(?=فلتر|فيلتر|تيل|بوجيهات|بواجي|مساعدين|مساعد|طنابير|طنبور|موبين[ةه]|سير|مساحات|بطاري[ةه]|طرمب[ةه]|طلمب[ةه]|قرب[ةه]|كبالن|كوبلن|مقصات|مقص|بلي|بليه|بلية|رمان|دبرياج|ثرموستات|ترموستات|ردياتير|رادياتير|تيش|تياش|بواب[ةه]|ماستر|زيت)/gu,'$1و ')
 // Fix common Arabic spelling typos & Arabic-spelled generation codes
 .replace(/(^| )زييت(?= |$)/gu,'$1زيت')
 .replace(/(^| )(elantra|النترا|الينترا)\s+سي\s+ان\s*7(?= |$)/giu,'$1elantra cn7')
 .replace(/(^| )سي\s+ان\s*7(?= |$)/giu,'$1cn7')
 // Normalize Egyptian Franco-Arabic part phrases & digit-chat words BEFORE exactNumber/isCode checks
 .replace(/(^| )(?:mosa3deen|mosa3din|mosa3den|mosaadeen|mosaadin)(?= |$)/giu,'$1مساعدين')
 .replace(/(^| )(?:ma2asat|ma2as|ma2assat|maasat)(?= |$)/giu,'$1مقصات')
 .replace(/(^| )(?:masa7at|masahat)(?= |$)/giu,'$1مساحات')
 .replace(/(^| )sha7n(?= |$)/giu,'$1شحن')
 .replace(/(^| )(?:trmbet|tormbet|tolombet|trmbt)\s+(?:mayya|maya|mayah|miah|maya2|maia)(?= |$)/giu,'$1طرمبه مياه')
 .replace(/(^| )(?:trmbet|tormbet|tolombet|trmbt)\s+(?:banzeen|benzin|benzeen|banzin)(?= |$)/giu,'$1طرمبه بنزين')
 .replace(/(^| )(?:beliet|belyet|biliet|belya|belia)\s+(?:3agal|agal|3agl|agl)(?= |$)/giu,'$1بليه عجل')
 .replace(/(^| )(?:roman|ruman|rolman)\s+(?:beli|bely|bili|bily)(?= |$)/giu,'$1رمان بلي')
 .replace(/(^| )(?:ser|seir|sair)\s+(?:katena|kateena|katina|kateina)(?= |$)/giu,'$1سير كاتينه')
 .replace(/(^| )(?:til|teel)\s+(?:faramel|framel|faraamel)(?= |$)/giu,'$1تيل فرامل')
 .replace(/(^| )(?:filter|felter|flter|falater)\s+(?:zet|zait|zeet|zit)(?= |$)/giu,'$1oil filter')
 .replace(/(^| )(?:filter|felter|flter|falater)\s+(?:hawa|hawa2|hawaa|hawa3)(?= |$)/giu,'$1air filter')
 .replace(/(^| )(?:filter|felter|flter|falater)\s+(?:takyeef|takeef|takyef|takief|takyf)(?= |$)/giu,'$1cabin filter')
 .replace(/(^| )(?:filter|felter|flter|falater)\s+(?:banzeen|benzin|benzeen|banzin)(?= |$)/giu,'$1fuel filter')
 .replace(/(^| )(?:bogehat|bojyhat|bogeehat|bojihat|bojehet|boghat)(?= |$)/giu,'$1بوجيهات')
 .replace(/(^| )(?:tanabeer|tanabir)(?= |$)/giu,'$1طنابير')
 .replace(/(^| )(?:kobaln|kobalen|koblen|kobln|kobl)(?= |$)/giu,'$1كبالن')
 .replace(/(^| )(?:debreyaj|debryaj|debriag|debryag|dabryaj)(?= |$)/giu,'$1طقم دبرياج')
 .replace(/(^| )(?:batarya|bateria)(?= |$)/giu,'$1بطاريه')
 .replace(/(^| )(?:mobina|mobena|mobinat|mobeena)(?= |$)/giu,'$1موبينه')
 .replace(/(^| )(?:dinamo)(?= |$)/giu,'$1دينامو')
 .replace(/(^| )(?:tirmostat|termostat|thermostate)(?= |$)/giu,'$1ثرموستات')
 .replace(/(^| )(?:raditor|raditer|radyater|radiater)(?= |$)/giu,'$1ردياتير')
 // Avoid interpreting AC as the vehicle make inside a part name.
 .replace(/(^| )a ?c compressor(?= |$)/gu,'$1air conditioning compressor')
 .replace(/(^| )(?:فلتر|فيلتر|الفلتر|فلاتر|الفلاتر|filter|filters|fliter|filtre)\s+(?:air|هوا|هواء|الهوا|الهواء)(?:\s+(?:الموتور|المحرك|موتور))?(?= |$)/gu,'$1air filter')
 .replace(/(^| )(?:فلتر|فيلتر|الفلتر|فلاتر|الفلاتر|filter|filters|fliter|filtre)\s+(?:oil|زيت|الزيت)(?:\s+(?:موتور|المحرك))?(?= |$)/gu,'$1oil filter')
 .replace(/(^| )(?:فلتر|فيلتر|الفلتر|فلاتر|الفلاتر|filter|filters|fliter|filtre)\s+(?:cabin|ac|تكييف|التكييف|تكيف|مكيف|صالون)(?:\s+الصالون)?(?= |$)/gu,'$1cabin filter')
 .replace(/(^| )(?:فلتر|فيلتر|الفلتر|فلاتر|الفلاتر|filter|filters|fliter|filtre)\s+(?:fuel|بنزين|البنزين|وقود|الوقود)(?= |$)/gu,'$1fuel filter')
 .replace(/(^| )(oil|air|cabin|fuel) (?:fliter|filters|filtre|filer|فلتر)(?= |$)/gu,'$1$2 filter')
 .replace(/(^| )(?:فيلتر|الفلتر|فلاتر|الفلاتر|filters|fliter|filtre)(?= |$)/gu,'$1filter')
 .replace(/(^| )a ?c filter(?= |$)/gu,'$1cabin filter')
 .replace(/(^| )(?:mgone|امجي وان|ام جي وان)(?= |$)/gu,'$1mg one')
 .replace(/(^| )(?:vgv|في جي في|ڤي جي ڤي)\s*(?:يو|u)?\s*75\s*(?:بلس|plus)(?= |$)/gu,'$1vgv u75 plus')
 .replace(/(^| )(?:jetour|جيتور|جتور)\s*(?:اكس|x)\s*(70|90)(?= |$|plus|pro|بلس)/gu,'$1jetour x$2 ')
 .replace(/(^| )(?:x|اكس)\s*(70|90)\s*(?:plus|بلس)(?= |$)/gu,'$1x$2 plus')
 .replace(/(^| )(?:x|اكس)\s*(70|90)\s*(?:pro|برو)(?= |$)/gu,'$1x$2 pro')
 .replace(/(^| )(?:v g v|في جي في|ڤي جي ڤي)(?= |$)/gu,'$1vgv')
 .replace(/(^| )(?:mg|ام جي|امجي)\s*([3456])(?! \d(?:l|t)?(?: |$))(?= |$)/gu,'$1mg $2')
 .replace(/(^| )mg350(?= |$)/gu,'$1mg 350')
 .replace(/(^| )(?:mg|ام جي|امجي)\s*1(?! \d(?:l|t)?(?: |$))(?= |$)/gu,'$1mg one')
 .replace(/(^| )(?:يو|u)\s*75(?:\s*(?:plus|بلس))(?= |$)/gu,'$1u75 plus')
 .replace(/(^| )vgv\s*u75(plus)?(?= |$)/gu,(_,prefix,plus)=>prefix+'vgv u75'+(plus?' plus':''))
 .replace(/(^| )(?:جيتورر|جتور|چيتور|jetor|jetuor)(?= |$)/gu,'$1jetour')
 .replace(/(^| )(?:داشنج|داشينق|داشينجج|داشينح|dashign)(?= |$)/gu,'$1dashing')
 .replace(/(^| )(?:كرولا|كورلا|corola|corrolla)(?= |$)/gu,'$1corolla')
 .replace(/(^| )فلتر(?:الهوا|هوا)(?= |$)/gu,'$1فلتر هوا')
 .replace(/(^| )ل(?:ل)?(?=جيتور|شيري|سكودا|فولكس|داشينج|عربيه|vgv|jetour|chery|تويوتا|كورولا|هيونداي|كيا|فورد|هوندا|ام جي|نيسان|رينو|جيلي|سيات|اودي|توسان|النترا|جولف|صني|في جي في|ڤي جي ڤي|امجي|mg|بيجو|سيتروين|ستروين|اوبل|ميتسوبيشي|سوزوكي|شانجان|هافال|بايك|بي واي دي|سيفيك|لانسر|سويفت|شيفروليه|فيات|لانوس|افيو|اوبترا|كروز|كابتيفا|تيبو|بونتو|بي ام|مرسيدس|مازدا|سوبارو|فوكس|كوجا)/gu,'$1').trim().replace(/\s+/g,' ');
}
// Consume explicit displacements before identifying numeric model names.
// A bare four-digit token remains a possible year or part number.
function engineInput(raw:string){
 const normalized=normalizeArabic(raw).replace(/[?؟]+$/u,'');
 const cc=normalized.match(/(?:^|\s)(?:(?:(?:موتور|محرك|engine)\s+)?([1-6]\d{3})\s*(?:cc|سي\s*سي)|(?:موتور|محرك|engine)\s+([1-6]\d00))(\s*(?:turbo|t|تيربو))?(?=\s|$)/iu);
 if(cc){
   const size=(Number(cc[1]??cc[2])/1000).toFixed(1);
   return {query:normalized.replace(cc[0],' '),hint:size+(cc[3]?'t':'')};
 }
 const litres=normalized.match(/(?:^|\s)(?:(?:موتور|محرك|engine)\s+)?(\d[.,٫]\d(?:\s*(?:turbo|tsi|tfsi|tdi|t|l|لتر|تيربو))?)(?=\s|$)/i);
 return litres?{query:normalized.replace(litres[0],' '),hint:litres[1]}:{query:raw,hint:null};
}

export function parseIntent(raw:string,vehicles:VehicleName[],extraAliases?:ExtraAliasBundle):Intent {
 const {query,hint:engineHint}=engineInput(raw);
 const power=normalizeArabic(query).match(/(?:^|\s)(\d{2,3})\s*(?:kw|كيلو\s*وات)(?=\s|$)/i);
 const powerKw=power?Number(power[1]):null;
 const original=queryText(power?normalizeArabic(query).replace(power[0],' '):query)
   .replace(/(^| )(lancer|لانسر) (?:shark|شارك|x|اكس|10)(?= |$)/gu,'$1$2 cy');
 // Dodge also sold a Lancer. Only a Mitsubishi-specific generation or Egyptian Lancer nickname resolves the bare name.
 const lancerCY=/(?:^| )(?:lancer|لانسر) cy(?= |$)/u.test(original)||/(?:^| )شارك(?= |$)/u.test(original);
 const lancerCS=/(?:^| )(?:بومه|بومة|puma)(?= |$)/u.test(original)||/(?:^| )(?:lancer|لانسر) cs(?= |$)/u.test(original);
 const lancerCK=/(?:^| )(?:كريستاله|كريستالة)(?= |$)/u.test(original)||/(?:^| )(?:lancer|لانسر) ck(?= |$)/u.test(original);
 const lancerEgyptNickname=lancerCS||lancerCK;
 // The catalogued engine can disambiguate a make without inventing a generation.
 const mitsubishiLancer=lancerCY||lancerEgyptNickname||(/(?:^| )(?:lancer|لانسر)(?= |$)/u.test(original)&&
   vehicles.some(v=>v.brand==='Mitsubishi'&&norm(v.model)==='lancer'&&v.engines?.some(code=>code.length>=4&&has(original,norm(code)))));
 const elantraHD=/(?:^| )(?:elantra|النترا) (?:hd|جمل|الجمل)(?= |$)/u.test(original);
 const elantraCN7=/(?:^| )(?:elantra|النترا) cn7(?= |$)/u.test(original);
 const octaviaA4=/(?:^| )(?:octavia|اوكتافيا) (?:a4|1u)(?= |$)/u.test(original);
 const octaviaA5=/(?:^| )(?:فانتازيا|fantasia)(?= |$)/u.test(original)||/(?:^| )(?:octavia|اوكتافيا) (?:a5|ii|1z)(?= |$)/u.test(original);
 const octaviaA7=/(?:^| )(?:octavia|اوكتافيا) (?:a7|ايه 7|iii|5e)(?= |$)/u.test(original);
 const octaviaA8=/(?:^| )(?:octavia|اوكتافيا) (?:a8|iv|nx)(?= |$)/u.test(original);
 const accentRBMatch=original.match(/(?:^| )(?:accent|اكسنت) (rb|ار بي|اربي|iv)(?= |$)/iu);
 const accentHCMatch=original.match(/(?:^| )(?:accent|اكسنت) (hc|hci|اتش سي اي|v)(?= |$)/iu);
 const accentMCMatch=original.match(/(?:^| )(?:accent|اكسنت) (mc|iii)(?= |$)/iu);
 const accentLCMatch=original.match(/(?:^| )(?:accent|اكسنت) (lc|ii)(?= |$)/iu);
 const sportageGen=original.match(/(?:^| )(?:sportage|سبورتاج|سبورتيج) (km|sl|ql|nq5)(?= |$)/iu)?.[1]?.toLowerCase()??null;
 const tucsonGen=original.match(/(?:^| )(?:tucson|توسان) (jm|lm|tl|nx4)(?= |$)/iu)?.[1]?.toLowerCase()??null;
 const ceratoGenRaw=original.match(/(?:^| )(?:cerato|سيراتو) (ld|td|yd|k3|bd)(?= |$)/iu)?.[1]?.toLowerCase()??null;
 const ceratoGen=/(?:^| )(?:grand cerato|جراند سيراتو)(?= |$)/u.test(original)?'bd':ceratoGenRaw;
 const corollaExplicitGen=original.match(/(?:^| )(?:corolla|كورولا) (e110|e120|e140|e150|e170|e180|e210)(?= |$)/iu)?.[1]?.toLowerCase()??null;
 const corollaGamal=!corollaExplicitGen&&/(?:^| )(?:corolla|كورولا) (?:جمل|الجمل)(?= |$)/u.test(original);
 const corollaOyoon=!corollaExplicitGen&&!corollaGamal&&/(?:^| )(?:corolla|كورولا) (?:عيون|العيون)(?= |$)/u.test(original);
 const corollaGen=corollaExplicitGen??(corollaGamal?'e120':corollaOyoon?'e110':null);
 const sunnyExplicitGen=original.match(/(?:^| )(?:sunny|صني) (n16|n17)(?= |$)/iu)?.[1]?.toLowerCase()??null;
 const sunnyOldShape=!sunnyExplicitGen&&/(?:^| )(?:sunny|صني)(?: |$)/u.test(original)&&/(?:^| )(?:الشكل القديم|شكل قديم|القديمه|القديمة)(?= |$)/u.test(original);
 const sunnyNewShape=!sunnyExplicitGen&&!sunnyOldShape&&/(?:^| )(?:sunny|صني)(?: |$)/u.test(original)&&/(?:^| )(?:الشكل الجديد|شكل جديد|الجديده|الجديدة)(?= |$)/u.test(original);
 const sunnyGen=sunnyExplicitGen??(sunnyOldShape?'n16':sunnyNewShape?'n17':null);
 const aveoGen=original.match(/(?:^| )(?:aveo|افيو) (t200|t250|t255|t300)(?= |$)/iu)?.[1]?.toLowerCase()??null;
 const sentraGen=original.match(/(?:^| )(?:sentra|سنترا) (b17|b18)(?= |$)/iu)?.[1]?.toLowerCase()??null;
 const strippedGen=lancerCY&&/(?:^| )cy(?= |$)/u.test(original)?'cy':elantraHD&&/(?:^| )hd(?= |$)/u.test(original)?'hd':original.match(/\b(?:e210|e18|e14|e15|md|ad|5n|ad1|ax1|bd)\b/i)?.[0]??null;
 const generation=lancerCY?'cy':lancerCS?'cs':lancerCK?'ck':elantraHD?'hd':octaviaA4?'a4':octaviaA5?'a5':octaviaA7?'a7':octaviaA8?'a8':elantraCN7?'cn7':accentRBMatch?'rb':accentHCMatch?'hc':accentMCMatch?'mc':accentLCMatch?'lc':sportageGen??tucsonGen??ceratoGen??corollaGen??sunnyGen??sentraGen??aveoGen??strippedGen;
 const genResidualTokens=[
   elantraHD?'جمل':null,elantraHD?'الجمل':null,
   corollaGamal?'جمل':null,corollaGamal?'الجمل':null,
   corollaOyoon?'عيون':null,corollaOyoon?'العيون':null,
   octaviaA4?'a4':null,octaviaA4?'1u':null,octaviaA5?'a5':null,octaviaA5?'ii':null,octaviaA5?'1z':null,
   octaviaA7?'a7':null,octaviaA7?'ايه 7':null,octaviaA7?'iii':null,octaviaA7?'5e':null,
   octaviaA8?'a8':null,octaviaA8?'iv':null,octaviaA8?'nx':null,
   elantraCN7?'cn7':null,accentRBMatch?.[1],accentHCMatch?.[1],accentMCMatch?.[1],accentLCMatch?.[1],
   sportageGen,tucsonGen,ceratoGenRaw,corollaExplicitGen,sunnyExplicitGen,sentraGen,aveoGen,lancerCS?'cs':null,lancerCK?'ck':null,
 ].filter((t):t is string=>!!t).map(norm);
 // Only strip standalone generation codes (cy/hd/e210/md/ad...) so phrase aliases like "octavia a7" or "اوكتافيا فانتازيا" remain intact for model matching.
 const text=strippedGen?original.split(' ').filter(word=>word!==strippedGen).join(' '):original;
 const brandHints=Object.entries(brands).flatMap(([key,v])=>[key,...v].map(a=>({key,phrase:norm(a)})));
 if(extraAliases?.brandAliases){
   for(const [bKey,bList] of Object.entries(extraAliases.brandAliases)){
     const canonB=canonicalBrand(bKey);
     for(const a of bList){
       const phrase=norm(a);
       if(phrase.length>=2&&!brandHints.some(h=>h.key===canonB&&h.phrase===phrase))brandHints.push({key:canonB,phrase});
     }
   }
 }
 for(const brand of new Set(vehicles.map(v=>v.brand))) {
   const phrase=norm(brand);
   if(!knownBrands.has(phrase)&&phrase.length>1&&has(text,phrase))brandHints.push({key:brand,phrase});
 }
 const multipleBrands=new Set(brandHints.filter(b=>has(text,b.phrase)).map(b=>b.key)).size>1;
 const allCatPhrases=Object.entries(CATEGORY).flatMap(([key,v])=>v.aliases.map(a=>({key,phrase:norm(a)})));
 const detected=best(text,allCatPhrases);
 const asksEngine=/(?:^| )(?:engine|محرك|موتور)(?: |$)/u.test(queryText(raw));
 const cat=detected??(asksEngine&&/(?:^| )(?:vgv|u70|u75|vx7)(?: |$)/.test(text)?{key:'engine_assembly',phrase:'engine'}:undefined);
 // Support multi-part single-vehicle queries up to 5 distinct categories (e.g. "فلتر زيت وفلتر هواء وتيل فرامل نيسان صني 2022")
 const matchedCats: Array<{key:string;phrase:string}> = [];
 if(cat){
   matchedCats.push(cat);
   if(/(?:^| )(?:و|and)(?: |$)|[,،]/u.test(raw) || /(?:^| )(?:و|and)(?: |$)/u.test(text)){
     let scanText = ` ${text} `.replace(` ${cat.phrase} `,' ').trim().replace(/\s+/g,' ');
     const usedKeys = new Set([cat.key]);
     while(matchedCats.length < 5){
       const nextCat = best(scanText, allCatPhrases.filter(p=>!usedKeys.has(p.key)&&p.key!=='engine_assembly'));
       if(!nextCat) break;
       usedKeys.add(nextCat.key);
       matchedCats.push(nextCat);
       scanText = ` ${scanText} `.replace(` ${nextCat.phrase} `,' ').trim().replace(/\s+/g,' ');
     }
   }
 }
 const categories=matchedCats.length?matchedCats.map(c=>c.key):undefined;
 const sides=[['left','شمال','يسار','الشمال','اليسار','ايسر','الايسر','ناحيه الشمال'],['right','يمين','اليمين','ايمن','الايمن','ناحيه اليمين']].map(group=>best(text,group.map(phrase=>({key:group[0],phrase})))) .filter(Boolean);
 const POSITION_CATS = new Set(['brake_pad','brake_disc','wiper','catalytic_converter','catalyst_bracket','shock_absorber','coil_spring','cv_joint','control_arm','wheel_bearing','tie_rod','stabilizer_link','engine_mount']);
 const positions=matchedCats.some(c=>POSITION_CATS.has(c.key))?
   [['front','امامي','الامامي','اماميه','الاماميه','اماميين','قدام','قدامي','القدامي','قداميه'],
    ['rear','خلفي','الخلفي','خلفيه','الخلفيه','خلفيين','ورا','وراء','back'],
    ['inner','داخلي','الداخلي','داخليه','الداخليه','داخليين'],
    ['outer','خارجي','الخارجي','خارجيه','الخارجيه','خارجيين'],
    ['driver','السائق','السواق','سواق'],['passenger','الراكب','راكب']]
    .map(group=>best(text,group.map(phrase=>({key:group[0],phrase})))).filter(x=>!!x):[];
 const side=sides[0]?.key as 'left'|'right'|undefined;
 const brandMatch=best(text,brandHints);
 let modelText=text;
 for(const mc of matchedCats){
   modelText=` ${modelText} `.replace(` ${mc.phrase} `,' ').trim().replace(/\s+/g,' ');
 }
 const options=vehicles.filter(v=>(!brandMatch||canonicalBrand(v.brand)===brandMatch.key)&&
   (!mitsubishiLancer||canonicalBrand(v.brand)==='Mitsubishi'));
 const matches=options.flatMap(v=>{
   const key=modelForMake(v.brand,v.model);
   const dynAliases=extraAliases?.modelAliases?.[key]??[];
   return [v.model,key,...(modelAliases[key]??[]),...dynAliases].map(a=>({key,phrase:norm(a),brand:canonicalBrand(v.brand)}));
 }).filter(x=>(x.phrase.length>=2||brandMatch&&/^[a-z0-9]$/.test(x.phrase)&&has(modelText,brandMatch.phrase+' '+x.phrase))&&(brandMatch||!/^\d+$/.test(x.phrase))&&has(modelText,x.phrase)).sort((a,b)=>b.phrase.length-a.phrase.length);
 const winner=matches[0];
 const ambiguous=multipleBrands||!!winner&&matches.some(x=>x.brand!==winner.brand || (x.key!==winner.key&&!has(winner.phrase,x.phrase)));
 const unclearG2=winner?.brand==='Jetour'&&has(text,'g2');
 const genericGolf=winner?.key==='golf vii'&&['golf','جولف'].includes(winner.phrase)&&!has(text,'golf 7')&&!has(text,'golf vii')&&!has(text,'جولف 7')&&!has(text,'جولف vii');
 const years=winner||brandMatch||(cat&&text.split(' ').filter(w=>!cat.phrase.split(' ').includes(w)).length===1)?[...new Set(text.split(' ').filter(t=>/^(?:19|20)\d{2}$/.test(t)))]:[];
 const listedCode=winner?options.flatMap(v=>v.engines??[]).filter(c=>c.length>=3&&/[a-z]/i.test(c)&&has(text,norm(c))).sort((a,b)=>b.length-a.length)[0]:undefined;
 const engineCode=listedCode??(winner?text.match(/\b(?:1[zn]r fae|1[zn]r fe|2zr fe|2zr fxe|3zz fe|a25a fks|g4nb b)\b/i)?.[0]?.replace(' ','-').toUpperCase():null)??text.match(/\b(?:sqr[a-z0-9]{4,}|tz180xs(?:62bz|002|007)|wp2h ?q190e61|jl473zq7|hy4c20b|tle4g15d|4j15t|15c4e|10e4e|15s4c|15fcd|15e4e|16s4c|15fde|20a4e|g4fg|g4na|g4nh|g4kd|d4fb|gw4g15|czda|czea|chpb|djva|cgva|f4j16|m8db|m8df|m9db|l3g|lfv)\b/i)?.[0].toUpperCase()
   ?? (winner ? text.match(/\b(?:g4fc|hr15de|f15s3|a15sms|f16d3|r16a1|r18a[12]|4g18|4a92|k12[mb]|czca|cmba|cjza|cyvb|czpc|dkzc|dnnd|clha|cjsa|cjsb|chha|chhb|dgtd|dgta|crvc|crga|ddya|hxja|hxjb|cntc|cjxe|cpva|cxsa|cpvb)\b/i)?.[0].toUpperCase() : null) ?? null;

 const brand=brandMatch?.key??(!ambiguous&&!unclearG2?winner?.brand:null)??null;
 const model=!ambiguous&&!unclearG2?winner?.key??null:null;
 // Reject unrecognized residual terms rather than returning unrelated parts or a full vehicle list.
 let residual=` ${text} `;
 for(const p of [...positions.map(x=>x.phrase),sides[0]?.phrase,...matchedCats.map(c=>c.phrase),brandMatch?.phrase,...matches.map(x=>x.phrase),...genResidualTokens,...years,engineCode?norm(engineCode):null].filter((p):p is string=>!!p).sort((a,b)=>b.length-a.length)){residual=residual.replace(` ${p} `,' ');}
 const filler=new Set('اوتوماتيك أوتوماتيك اتوماتيك مانيوال مانوال cvt dsg ميه مية مياه ماء كامل كاملة علوي علويه علويين سفلي سفليه اماميه خلفيه خارجيه داخليه خارجي داخلي امامي خلفي يمين شمال بنزين تيربو تربو سيدان هاتشباك مصر القاهرة الاسكندرية توكيل وكيل ضمان مضمون بكم كم تمن ثمن سعره سعرها انضف ارخص كويس حلو عادي الشكل شكل القديم قديم القديمه القديمة الجديد جديد الجديده الجديدة جوز فردة فرده فردتين ايريديوم إيريديوم بلاتينيوم كوري خليجي اوروبي أوروبي صيني ياباني الماني ألماني اصلي أصلي استيراد جديد جديدة جديده بكام سعر اسعار تغيير اغير تبديل ابدل لسيارتي لعربيتي فيش فيشة طقم all replacements replace numbers compatible list كل جميع الغيار القطع البدائل غيارات هو هي فيه ده دي اية تانيه كده برضو from a an مناسب المناسب ينفعوا بيشتغل بتشتغل تشتغل بيمشي يمشي بيستخدم بتستخدم يستخدم موديلات تانيين برضه زيه زي نفسها عربيتي عاوزين اوي للسياره للموديل اجيب نوع انواع بتاعتي best my uses using used by another will work works are there any is listed number numbers part crossref قطع غيار قطعه قطع الغيار عربيه العربيه سياره السياره موديل الموديل سنه انتاج صنع رقم ممكن ينفع بتوع يركب للسياره للسيارة بتاعها ليه اللي عندكم عندك اشتري عايزه عاوزه محتاجه مشترك مشتركه مشتركين بديل بدايل بدائل البديل البدائل لها ليها بتاع بتاعه بتاعت بتاعتها ممكن اعرف عايز عاوز محتاج فين الاقي ابحث عن اريد ايه هل من فضلك لو سمحت معايا عندي ل لل في و او اوه مع ال parts spare for model year car vehicle related common shared alternative alternatives replacement please find i need want looking for engine code oem oe mpn original what which fits fit cars vehicles the as else go goes too same compatible with other interchangeable matches match cross reference is does can i use also share shares do between and to on بديله نفس بيركب تركب بتركب علي تاني تانيه كمان اي عربيات بتناسب يركبوا كده انهو ممكنه العربيات يناسب تنفع بين مشابهه متوافق متوافقه'.split(' ').map(norm));
 if(cat?.key.endsWith('_filter')||cat?.key==='engine_assembly'){
   for(const word of ['size','dimensions','dimension','measurements','specs','length','height','width','exact','مقاس','مقاسات','ابعاد','طول','عرض','ارتفاع','كام','كود','ما','احسن','افضل','البديل','بديله','بديلها','فلترها','اسم','اسماء','اديني'])filler.add(norm(word));
 }
 if(cat&&['ev_dc_adapter','ev_ac_cable','ev_home_charger','hv_battery_filter'].includes(cat.key)){
   for(const word of ['ccs','ccs2','gb','gbt','t','type','type2','type1','chademo','nacs','ac','dc','v2l','kw','2','1','to','adapter','cable','charger','سريع','بطيء','منزلي','كهرباء','شحن','تحويلة','تحويله','ادابتور','كابل'])filler.add(norm(word));
 }
 if(cat?.key==='tyre'||cat?.key==='key_battery'||cat?.key==='gearbox'){
   for(const word of ['size','type','ما','هو','هي','مقاس','مقاسات','مقاسه','كام','نوع','نوعها','نوعه','كود'])filler.add(norm(word));
 }
 const remaining=residual.trim().split(/\s+/).filter(w=>w&&!filler.has(w));
 const hasUnknownTerms=remaining.length>0;
 const chooseFilter=sides.length===0&&!cat&&remaining.length===1&&['filter','فلتر'].includes(remaining[0])&&!ambiguous&&!unclearG2&&!genericGolf&&years.length<=1;
 // Do not treat a misspelled alphabetic model + 4-digit year (e.g. "Corollla 2016") as an OEM part number; let fuzzy recovery fix it.
 const looksLikeModelWithYear=remaining.length>=2&&remaining.some(w=>/^(?:199\d|20[0-3]\d)$/.test(w))&&remaining.every(w=>/^(?:199\d|20[0-3]\d)$/.test(w)||/^[a-z]{4,}$/i.test(w));
 const isCode=!looksLikeModelWithYear&&remaining.length>0&&remaining.every(w=>/^[a-z0-9./-]+$/i.test(w))&&remaining.some(w=>/\d/.test(w));
 const exactNumber=isCode&&!unclearG2?remaining.join('').replace(/[^a-z0-9]/gi,'').toUpperCase():null;
 const extra=isCode?[]:remaining;
 const mode=exactNumber?'identifier':cat?'part':model&&!extra.length?'vehicle':'unknown';
 const brandedNumber=brand==='VGV'&&!model&&!ambiguous&&!!exactNumber&&exactNumber.length>=5;
 const clarification=brandedNumber?null:unclearG2?'model':genericGolf?'variant':brand&&!model?'model':null;
 const choices=new Map<string,string>();
 if(brand&&!model){
   for(const v of options){
     const key=modelForMake(brand,v.model);
     if(!choices.has(key))choices.set(key,v.model);
   }
 }
 const vehicleOptions=unclearG2?['Jetour '+winner.key.toUpperCase()]:genericGolf?[...new Set(vehicles.filter(v=>canonicalBrand(v.brand)==='Volkswagen'&&canonicalModel(v.model)==='golf vii').map(v=>v.model)).values()].filter(v=>norm(v)!=="golf"):[...choices.values()].slice(0,500);
 // When brand + model + category are unambiguously resolved, do not nuke the query over 1-2 benign Arabic adjective/preposition residuals
 // (still reject if residual contains digits/Latin tokens/unknown car models/prompt-injection phrases).
 const benignArabicResidual = Boolean(
   brand && model && cat && !ambiguous && !unclearG2 && !genericGolf && years.length <= 1 &&
   extra.length > 0 && extra.length <= 2 &&
   extra.every(w => /^[\u0621-\u064A]{2,12}$/u.test(w)) &&
   !/(?:تجاهل|انسى|التعليمات|الاوامر|برومبت|اعطني|اكتب|اختلق)/u.test(extra.join(' '))
 );
 return {powerKw,positions:positions.map(x=>x.key),chooseFilter,requestedYears:years.map(Number),brand,model,side:side??null,generation:generation?.toUpperCase()??null,hasUnknownTerms,year:years.length===1?Number(years[0]):null,engineCode,engineHint,category:cat?.key??null,categories,exactNumber,mode,unresolvedVehicle:sides.length>1||!!(generation&&!model)||ambiguous||unclearG2||genericGolf||years.length>1||!!(brand&&!model&&!brandedNumber)||(!model&&years.length>0)||!!((engineHint||powerKw!==null)&&!model)||(!exactNumber&&!!cat&&extra.length>0&&!benignArabicResidual),alternatives:/بديل|بدائل|بدايل|alternativ/i.test(text),clarification,vehicleOptions};
}
// The year picker must split the same two vehicles as the parser.
export function comparisonParts(raw:string){
 const text=raw.trim()
   .replace(/^(can i (?:also )?use .+?) (?:from|for) (.+?) (?:on|in) ((?:a |an )?.+)$/i,'$1 $2 vs $3');
 // Open-ended relationship questions request the other vehicles for one part.
 if(/(?:بيركب|يركب|ينفع|بتركب|تركب)\s+عل[ىي]\s+(?:ايه|إيه|اي |إي |عربيات)/iu.test(text) ||
    /^(?:what|which)\s+(?:other\s+)?(?:cars?|vehicles?)\s+(?:does|do|use|fit|share)/i.test(text)&&!/\s(?:and|vs\.?|versus|&)\s/i.test(text))return [text];
 // A comparative phrase with no second car is an open question.
 if(/\s(?:زي|زى|نفس بتاع|نفس|same as|like)\s+(?:ايه|إيه|اي |أي |what|which)/iu.test(text))return [text];
 return text.replace(/^(?:قارن|مقارنه|مقارنة|compare)\s+/iu,'')
   .replace(/\s+و(?=هيونداي|كيا|سكودا|فولكس|هوندا|نيسان|لكزس|رينو|فورد|جيتور|شيري|ام جي|امجي|في جي في|تويوتا|mg\b|mg1\b|jetour|vgv|chery)/giu,' و ')
   .split(/\s+(?:the same as|same as|like|زي بتاع|زى بتاع|نفس بتاع|زي|زى|vs\.?|versus|مقابل|مع|and|&|و|ينفع يركب على|ينفع علي|ينفع على|يركب على|يركب علي|بيركب على|بيركب علي|يمشي على|يمشي علي|will fit|fit on|fit|fits|compatible with)\s+/iu);
}
// Explicit comparison only. Parse both sides independently to prevent crossing model/engine/year evidence.
export function parseSearch(raw:string, vehicles:VehicleName[], extraAliases?:ExtraAliasBundle): Intent {
 // Explicit OE lookup is separate from a vehicle query. A maker prefix
 // must constrain the issuer, never imply a fitment to any of its cars.
 const oe=raw.trim().match(/^(?:oem?|رقم المصنع|رقم الوكيل)\s*[:#]?\s+([\p{L}][\p{L} ().,\/-]*?)\s+([a-z0-9][a-z0-9.\/-]*\d[a-z0-9 .\/-]*|\d[a-z0-9 .\/-]+)$/iu);
 if(oe&&numberKey(oe[2]).length>=5){
   const label=oe[1].trim().replace(/\s+/g,' ');
   const issuer=/^[\p{L} ]+$/u.test(label)?knownBrands.get(norm(label))??label:label;
   const known:Record<string,string>={'Kia':'KIA MOTORS'};
   const value=Object.hasOwn(known,issuer)?known[issuer]:issuer.toUpperCase();
   if(/^[A-Z ().,\/-]+$/.test(value)&&!['UNKNOWN','UNRESOLVED'].includes(value)){
     return {...parseIntent('',[]),mode:'identifier',oeIssuer:value,exactNumber:numberKey(oe[2]),unresolvedVehicle:false};
   }
 }
 const sides=comparisonParts(raw);
 if(sides.length===1) return parseIntent(raw,vehicles,extraAliases);
 // Detect 2..5 multi-part queries for ONE vehicle (e.g. "فلتر زيت وفلتر هواء وتيل فرامل نيسان صني 2022")
 // BEFORE treating `و` / `and` as a two-car comparison!
 if(sides.length>=2 && /(?:\s(?:and|&|و)\s|\sو(?=فلتر|فيلتر|تيل|بوجيهات|مساعدين|طنابير|موبين|سير|طرمب|طلمب|كبالن|مقصات|بلي|دبرياج)|[,،])/iu.test(raw)){
   const parsedSides=sides.map(s=>parseIntent(s,vehicles,extraAliases));
   const vehSides=parsedSides.filter(p=>Boolean(p.model||p.brand));
   const catSides=parsedSides.filter(p=>Boolean(p.category));
   if(vehSides.length<=1 && catSides.length>=2){
     return parseIntent(raw,vehicles,extraAliases);
   }
 }
 // Questions such as "what fits ..." have no vehicle on the left.
 const left=parseIntent(sides[0],vehicles,extraAliases);
 if(sides.length===2 && !left.model && !/\s(?:vs\.?|versus|مقابل|مع|and|&|و)\s/iu.test(raw))return parseIntent(raw,vehicles,extraAliases);
 const right=parseIntent(sides[1],vehicles,extraAliases);
 // Multi-part single-vehicle query (e.g. "فلتر زيت و فلتر هواء نيسان صني 2022") — NOT a two-car comparison!
 if(sides.length===2 && !left.model && !left.brand && left.category && right.model && right.category && left.category!==right.category && /\s(?:and|&|و)\s/iu.test(raw))return parseIntent(raw,vehicles,extraAliases);
 const invalid={...left,unresolvedVehicle:true,clarification:null,vehicleOptions:[]};
 // A bare second model after "and" could be a list. Require its make for implicit comparisons.
 if(/\s(?:and|&|و)\s/iu.test(raw) && right.brand &&
    ![right.brand,...(brands[right.brand]??[])].some(b=>has(queryText(sides[1]),norm(b))))return invalid;
 if(sides.length!==2 || !left.model || !right.model || !right.brand || !left.brand ||
   left.unresolvedVehicle || right.unresolvedVehicle || left.mode==='unknown' || right.mode==='unknown' ||
   left.exactNumber || right.exactNumber ||
   (left.positions?.length&&right.positions?.length&&left.positions.join()!==right.positions.join()) ||
   (left.side&&right.side&&left.side!==right.side) ||
   (left.category && right.category && left.category!==right.category)) return invalid;
 return {...left,mode:left.category||right.category?'part':'vehicle',category:left.category??right.category,
   positions:left.positions?.length?left.positions:right.positions,
   compareWith:{powerKw:right.powerKw,positions:right.positions?.length?right.positions:left.positions,side:right.side??left.side,generation:right.generation,brand:right.brand,model:right.model,year:right.year,engineCode:right.engineCode,engineHint:right.engineHint}};
}

export type Scope={model_codes?:string[];evidence_level?:string;position?:string|null;model_year?:number|null;generation?:string|null;brand?:unknown;model?:unknown;production_from?:unknown;production_to?:unknown;engine_code?:unknown;qualifier?:unknown};
export function matchesDisplacement(description:string,hint:string|null){
 if(!hint)return true;
 const size=hint.replace(/[,٫]/g,'.').slice(0,3);
 const listed=description.match(/(?:^|\s)(\d\.\d)(?=\s|$|l\b|t\b|tgdi\b)/i)?.[1];
 const technology=hint.match(/(?:tsi|tfsi|tdi)$/i)?.[0];
 if(technology&&!description.toLowerCase().split(/\s+/).includes(technology.toLowerCase()))return false;
 const forced=/\b(?:turbo|t-gdi|tgdi|tsi|tfsi|tdi)\b|\d\s*t(?:gdi)?\b/i.test(description);
 if(/(?:t|تيربو)/i.test(hint)&&!forced)return false;
 // Litres alone describe displacement and do not rule out a turbo engine.
 return listed===size;
}
// Match only names explicitly listed in these source headings. Retain the full
// heading on the application. Never generalize by prefix to a Pro or Max trim.
const groupedModels:Record<string,string[]>={
 'Kia:cerato iii':['cerato'],'Kia:cerato iv':['cerato'],
 'Skoda:octavia iii':['octavia'],'Skoda:octavia iv':['octavia'],
 'Chery:tiggo 7 tiggo 7 plus pro':['tiggo 7','tiggo 7 plus','tiggo 7 pro'],
 'Chery:tiggo 8 tiggo 8 plus':['tiggo 8','tiggo 8 plus'],
 'Chery:arrizo 5 ex':['arrizo 5'],
 'Chery:arrizo 7 7e':['arrizo 7'],
 'OMODA:5 c5 5 pro':['5','c5','5 pro'],
};
export function groupMembers(scope:Scope){
 const group=canonicalBrand(String(scope.brand))+':'+modelForMake(String(scope.brand),String(scope.model));
 return groupedModels[group]??[];
}
// Parse individual names even when no separate directory row exists.
export function catalogNames(names:VehicleName[]):VehicleName[]{
 return names.flatMap(v=>[v,...groupMembers(v).map(model=>({
   brand:v.brand,model:model.replace(/\b[a-z]/g,c=>c.toUpperCase())
 }))]);
}
export function groupIncludes(scope:Scope,model:string){
 return groupMembers(scope).includes(model);
}
export function applicationPower(qualifier:unknown){
 const match=String(qualifier??'').match(/\b(\d{2,3})\s*kW\b/i);
 return match?Number(match[1]):null;
}
export function scopeMatches(scope:Scope,intent:Intent){
 if(intent.unresolvedVehicle)return false;
 if(intent.positions?.some(word=>!String(scope.position??'').split(' ').includes(word)))return false;
 if(intent.side&&!new RegExp('\\b'+intent.side+'\\b','i').test(String(scope.position??scope.qualifier??'')))return false;
 if(intent.brand&&canonicalBrand(String(scope.brand??''))!==intent.brand)return false;
 const model=modelForMake(String(scope.brand??''),String(scope.model??''));
 if(intent.model&&model!==intent.model&&!groupIncludes(scope,intent.model))return false;
 if(intent.generation&&!scope.generation?.split('/').includes(intent.generation))return false;
 if(intent.powerKw!=null&&applicationPower(scope.qualifier)!==intent.powerKw)return false;
 if(!matchesDisplacement(String(scope.qualifier??''),intent.engineHint))return false;
 if(intent.engineCode&&!String(scope.engine_code??'').toUpperCase().split(/[;,/\s]+/).includes(intent.engineCode))return false;
 if(intent.year&&scope.model_year!=null)return scope.model_year===intent.year;
 if(intent.year){const start=String(scope.production_from??'');const end=String(scope.production_to??'');if(!/^\d{4}/.test(start)||Number(start.slice(0,4))>intent.year||(/^\d{4}/.test(end)&&Number(end.slice(0,4))<intent.year))return false;}
 return true;
}
export const numberKey=(n:unknown)=>String(n??'').replace(/[^a-z0-9]/gi,'').toUpperCase();
