// Smart Diagnostic Symptom Layer for everyday Egyptian drivers (plain Arabic & English).
// Explains why a symptom happens (2-4 concise causes) and provides 1-click links to the likely replacement parts.
import { normalizeArabic } from './normalize';

export type DiagnosticCause = {
  titleAr: string;
  titleEn: string;
  whyAr: string;
  whyEn: string;
  category: string;
  searchAr: string;
  searchEn: string;
};

export type DiagnosticAdvice = {
  id: string;
  symptomAr: string;
  symptomEn: string;
  summaryAr: string;
  summaryEn: string;
  causes: DiagnosticCause[];
  tipAr: string;
  tipEn: string;
};

const DIAGNOSTIC_RULES: readonly {
  patterns: RegExp[];
  advice: DiagnosticAdvice;
}[] = [
  {
    patterns: [
      /(?:بتحدف|بيحدف|حدف[ةه]|بتسحب\s*(?:يمين|شمال)).*(?:فرامل|دايس|ادوس|بدوس|يمين|شمال)?/iu,
      /(?:فرامل).*(?:بتحدف|بيحدف|يمين|شمال)/iu,
      /\b(?:pull(?:s|ing)?\s*(?:to\s*)?(?:the\s*)?(?:left|right)|brake\s*pull)\b/i,
    ],
    advice: {
      id: 'brake_pulling',
      symptomAr: 'العربية بتحدف يمين أو شمال مع الفرامل',
      symptomEn: 'Car pulls left or right when braking',
      summaryAr: 'أشهر أسباب الحدف أو الطقطقة مع دوسة الفرامل:',
      summaryEn: 'Most common causes of pulling or knocking under braking:',
      causes: [
        {
          titleAr: 'تيل الفرامل / كاليبر الفرامل',
          titleEn: 'Brake pads & caliper slider pins',
          whyAr: 'لو جنب واحد بيقفل أسرع من التاني أو التيل متآكل غير متساوي.',
          whyEn: 'Uneven pad wear or a sticking brake caliper pulls the car to one side.',
          category: 'brake_pad',
          searchAr: 'تيل فرامل',
          searchEn: 'brake pads',
        },
        {
          titleAr: 'طنابير الفرامل',
          titleEn: 'Brake discs / rotors',
          whyAr: 'تآكل غير منتظم في الطنبورة يعمل رجة وحدف مع الفرامل.',
          whyEn: 'Uneven rotor wear causes pulling and pedal pulsation.',
          category: 'brake_disc',
          searchAr: 'طنابير',
          searchEn: 'brake discs',
        },
        {
          titleAr: 'مقصات وجلب المقصات',
          titleEn: 'Control arms & bushings',
          whyAr: 'جلبة مقص مقطوعة بتخلي العجلة تتحرك وتحدف مع الفرملة وتعمل طقطقة.',
          whyEn: 'Torn control arm bushings allow wheel deflection and clunking under braking.',
          category: 'control_arm',
          searchAr: 'مقصات',
          searchEn: 'control arm',
        },
        {
          titleAr: 'طرف دركسيون (تي رود)',
          titleEn: 'Tie rod end',
          whyAr: 'الفضاوة في طرف الدركسيون تسبب طقطقة وعدم ثبات مع الفرملة.',
          whyEn: 'Worn tie rod ends cause knocking and wander during braking.',
          category: 'tie_rod',
          searchAr: 'طرف دركسيون',
          searchEn: 'tie rod',
        },
      ],
      tipAr: 'اكشف فوراً على الكاليبر وتيل الفرامل وضغط الكاوتش وزوايا العجل قبل القيادة بسرعة عالية.',
      tipEn: 'Inspect brake calipers, pad wear, tire pressure, and alignment promptly before highway driving.',
    },
  },
  {
    patterns: [
      /(?:خشخش[ةه]|خربش[ةه]|شخشخ[ةه]|خروش[ةه]|كركب[ةه]|صوت\s*(?:حك[ةه]|احتكاك|حديد))/iu,
      /\b(?:rattl(?:e|ing)|scrap(?:e|ing)|grinding\s*(?:noise|sound)|metal\s*on\s*metal)\b/i,
    ],
    advice: {
      id: 'rattling_scraping',
      symptomAr: 'صوت خشخشة أو حكة في العربية',
      symptomEn: 'Rattling or scraping noise',
      summaryAr: 'أشهر أسباب صوت الخشخشة أو الاحتكاك:',
      summaryEn: 'Most common causes of a rattling or scraping sound:',
      causes: [
        {
          titleAr: 'تيل الفرامل خلصان',
          titleEn: 'Worn brake pads',
          whyAr: 'لو الصوت بيزيد مع الفرامل أو المشي البطيء، التيل بيحك في الطنبورة.',
          whyEn: 'If louder when braking or moving slowly, pad backing may be rubbing the disc.',
          category: 'brake_pad',
          searchAr: 'تيل فرامل',
          searchEn: 'brake pads',
        },
        {
          titleAr: 'بلية شداد السير',
          titleEn: 'Belt tensioner / pulley bearing',
          whyAr: 'لو الصوت طالع من الموتور وبيزيد مع دوسة البنزين.',
          whyEn: 'If coming from the engine bay and rising with engine RPM.',
          category: 'drive_belt_tensioner',
          searchAr: 'شداد سير',
          searchEn: 'belt tensioner',
        },
        {
          titleAr: 'رمان بلي العجل',
          titleEn: 'Wheel hub bearing',
          whyAr: 'لو الصوت بيزيد كل ما السرعة تزيد أو مع ميل العربية يمين وشمال.',
          whyEn: 'If it grows louder with speed or changes when turning left/right.',
          category: 'wheel_bearing',
          searchAr: 'رمان بلي',
          searchEn: 'wheel bearing',
        },
        {
          titleAr: 'تيش ميزان أو عفشة',
          titleEn: 'Stabilizer link / suspension',
          whyAr: 'لو الخشخشة بتظهر أكتر على الطريق المكسر أو المطبات.',
          whyEn: 'If noticeable mainly over rough roads or speed bumps.',
          category: 'stabilizer_link',
          searchAr: 'تيش ميزان',
          searchEn: 'stabilizer link',
        },
      ],
      tipAr: 'لو الصوت حديد في حديد مع الفرامل، اكشف على التيل فوراً قبل ما الطنابير تتجرح.',
      tipEn: 'If you hear metal-on-metal while braking, inspect pads immediately to protect the discs.',
    },
  },
  {
    patterns: [
      /(?:طقطق[ةه]|تكتك[ةه]).*(?:لف[ةه]|دركسيون|دريكسيون|كسر[ةه]|عجل|شمال|يمين)/iu,
      /(?:لف[ةه]|دركسيون|دريكسيون).*(?:طقطق[ةه]|تكتك[ةه]|تزييق|تزييء)/iu,
      /\b(?:click(?:ing)?|popping)\s*(?:when\s*)?turn(?:ing)?\b/i,
    ],
    advice: {
      id: 'clicking_turning',
      symptomAr: 'صوت طقطقة مع اللفة',
      symptomEn: 'Clicking noise when turning',
      summaryAr: 'صوت الطقطقة مع كسرة الدركسيون سببه غالباً:',
      summaryEn: 'Clicking while turning is usually caused by:',
      causes: [
        {
          titleAr: 'الكوبلن الخارجي (كبالن)',
          titleEn: 'Outer CV joint / drive shaft',
          whyAr: 'السبب الأشهر للطقطقة المتكررة مع لف الدركسيون والبنزين.',
          whyEn: 'Classic rapid clicking when accelerating through a tight turn.',
          category: 'cv_joint',
          searchAr: 'كبالن',
          searchEn: 'cv joint',
        },
        {
          titleAr: 'بطاحات المساعدين',
          titleEn: 'Front strut mount bearings',
          whyAr: 'بتعمل طقة أو تزييق وإنت بتلف الدركسيون والعربية واقفة أو بتركن.',
          whyEn: 'Causes creaking or clunking when turning the wheel while parked.',
          category: 'shock_absorber',
          searchAr: 'مساعدين',
          searchEn: 'shock absorber',
        },
        {
          titleAr: 'طرف دركسيون / بيضة مقص',
          titleEn: 'Tie rod end / ball joint',
          whyAr: 'بتظهر مع المطبات وكسرة الدركسيون ومعاها فضاوة بسيطة.',
          whyEn: 'Worn joints knock on bumps and steering inputs.',
          category: 'tie_rod',
          searchAr: 'طرف دركسيون',
          searchEn: 'tie rod',
        },
      ],
      tipAr: 'افحص كاوتشة الكوبلن — لو مقطوعة غيرها بدري عشان متضطرش تغير الكوبلن كامل.',
      tipEn: 'Check torn CV boots early before grit ruins the entire joint.',
    },
  },
  {
    patterns: [
      /(?:خبط|تخبيط|دبدب[ةه]|رزع|طقطق[ةه]).*(?:مطبات|المطبات|مطب|عفش[ةه]|العفش[ةه]|طريق)/iu,
      /(?:صوت\s*)?(?:خبط|تخبيط|دبدب[ةه]|رزع)(?:\s|$)/iu,
      /\b(?:clunk(?:ing)?|bumping\s*noise|suspension\s*noise|rough\s*ride)\b/i,
    ],
    advice: {
      id: 'bumps_clunking',
      symptomAr: 'خبط أو دبدبة مع المطبات',
      symptomEn: 'Clunking over bumps',
      summaryAr: 'أشهر قطع العفشة اللي بتعمل خبط مع المطبات:',
      summaryEn: 'Most likely suspension parts causing knocks over bumps:',
      causes: [
        {
          titleAr: 'مساعدين وبطاحات',
          titleEn: 'Shock absorbers & mounts',
          whyAr: 'لو العربية بتعوم أو بترزع جامد في المطب أو فيه رشح زيت على المساعد.',
          whyEn: 'Hard bottoming-out, bouncing, or oil weeping on the strut body.',
          category: 'shock_absorber',
          searchAr: 'مساعدين',
          searchEn: 'shock absorber',
        },
        {
          titleAr: 'تيش الميزان',
          titleEn: 'Stabilizer / sway bar links',
          whyAr: 'بيعمل خبطة خفيفة سريعة مع أي حفرة أو طريق مكسر وتكلفته بسيطة.',
          whyEn: 'Quick rattling knocks over small uneven patches — inexpensive fix.',
          category: 'stabilizer_link',
          searchAr: 'تيش ميزان',
          searchEn: 'stabilizer link',
        },
        {
          titleAr: 'مقصات وجلب المقصات',
          titleEn: 'Control arms & bushings',
          whyAr: 'لو الخبطة تقيلة مع الفرامل أو الطلعة وفيه عدم ثبات.',
          whyEn: 'Heavy thud when braking/accelerating or vague steering feel.',
          category: 'control_arm',
          searchAr: 'مقصات',
          searchEn: 'control arm',
        },
      ],
      tipAr: 'ابدأ بالكشف على تياش الميزان والبطاحات الأول قبل تغيير المساعدين الكاملة.',
      tipEn: 'Inspect sway bar links and bushings first — they are much cheaper than full struts.',
    },
  },
  {
    patterns: [
      /(?:رعش[ةه]|رج[ةه]|اهتزاز).*(?:مع\s*الفرامل|وقت\s*الفرامل|لما\s*ادوس\s*فرامل|عند\s*الفرامل)/iu,
      /(?:الفرامل|فرامل).*(?:رج[ةه]|رعش[ةه]|اهتزاز)/iu,
      /\b(?:brake\s*(?:vibration|shaking|shudder|warped))\b/i,
    ],
    advice: {
      id: 'brake_vibration',
      symptomAr: 'رجة أو رعشة مع الفرامل',
      symptomEn: 'Vibration when braking',
      summaryAr: 'الرجة وقت دوسة الفرامل سببها غالباً:',
      summaryEn: 'Steering or pedal vibration while braking points to:',
      causes: [
        {
          titleAr: 'طنابير الفرامل (ريجة / تقوّس)',
          titleEn: 'Warped brake discs / rotors',
          whyAr: 'السبب الأول للرجة في الدركسيون أو البدال على السرعات.',
          whyEn: 'Uneven disc thickness causes pulsation through the wheel and pedal.',
          category: 'brake_disc',
          searchAr: 'طنابير',
          searchEn: 'brake discs',
        },
        {
          titleAr: 'تيل الفرامل',
          titleEn: 'Brake pads',
          whyAr: 'تغيير التيل مع الطنابير الجديدة ضروري عشان الطنبورة الجديدة مترجش تاني.',
          whyEn: 'Always pair new discs with fresh pads for even bedding.',
          category: 'brake_pad',
          searchAr: 'تيل فرامل',
          searchEn: 'brake pads',
        },
      ],
      tipAr: 'تجنب غسيل العجل بمية ساقعة والعربية لسه سخنة عشان الطنابير متتقوّسش.',
      tipEn: 'Avoid spraying cold water onto hot brake rotors right after a drive.',
    },
  },
  {
    patterns: [
      /(?:صفار[ةه]|تصفير|بتصفر|بيصفر).*(?:فرامل|عجل)?/iu,
      /(?:فرامل).*(?:ضعيف|بتصفر|صفار|صوت)/iu,
      /\b(?:squeak(?:ing|y)?|screeching)\s*(?:brakes?|pads?)\b/i,
    ],
    advice: {
      id: 'brake_squeal',
      symptomAr: 'الفرامل بتصفر أو ضعيفة',
      symptomEn: 'Squeaking or weak brakes',
      summaryAr: 'صفارة الفرامل سببها عادة:',
      summaryEn: 'Brake squealing usually comes from:',
      causes: [
        {
          titleAr: 'تيل الفرامل',
          titleEn: 'Brake pads',
          whyAr: 'التيل قارب على النهاية أو ناشف ومحتاج تغيير.',
          whyEn: 'Wear indicator touching the disc or glazed pad material.',
          category: 'brake_pad',
          searchAr: 'تيل فرامل',
          searchEn: 'brake pads',
        },
        {
          titleAr: 'طنابير الفرامل',
          titleEn: 'Brake discs',
          whyAr: 'لو فيها شفة عالية أو خشونة بتخلي التيل الجديد يصفر.',
          whyEn: 'Deep grooves or a worn lip can make even new pads squeal.',
          category: 'brake_disc',
          searchAr: 'طنابير',
          searchEn: 'brake discs',
        },
      ],
      tipAr: 'تأكد من سُمك التيل الأمامي والخلفي ومستوى زيت الفرامل.',
      tipEn: 'Inspect both front and rear pad thickness and brake fluid level.',
    },
  },
  {
    patterns: [
      /(?:صوت\s*)?(?:ون[ةه]|زن[ةه]|وش)\s*(?:في\s*)?(?:العجل|الكاوتش|العجل[ةه]|العربي[ةه])/iu,
      /\b(?:wheel\s*(?:humming|roaring|droning|noise))\b/i,
    ],
    advice: {
      id: 'wheel_hum',
      symptomAr: 'صوت ونة في العجل مع السرعة',
      symptomEn: 'Humming or roaring wheel noise',
      summaryAr: 'صوت الونة اللي بيزيد مع السرعة سببه الأشهر:',
      summaryEn: 'Speed-dependent humming noise usually comes from:',
      causes: [
        {
          titleAr: 'رمان بلي وصرة العجل',
          titleEn: 'Wheel hub bearing',
          whyAr: 'الونة بتعلى بعد سرعة ٦٠ كم/س وبتتغير لما تميل العربية يمين وشمال.',
          whyEn: 'Gets louder above 60 km/h and shifts pitch when changing lanes.',
          category: 'wheel_bearing',
          searchAr: 'رمان بلي',
          searchEn: 'wheel bearing',
        },
      ],
      tipAr: 'لو الصوت بيهدى لما تكسر يمين خفيف، فالبلية التعبانة غالباً في الجنب اليمين (والعكس).',
      tipEn: 'Have a shop spin each wheel on a lift to confirm which corner is worn.',
    },
  },
  {
    patterns: [
      /(?:تزييق|تصفير|صفار[ةه]).*(?:موتور|سير|صبح|بارد|تكييف)/iu,
      /(?:السير|سير).*(?:بيزيق|بيصفر|تزييق)/iu,
      /\b(?:belt\s*(?:squeal|chirp|noise)|squealing\s*(?:under\s*hood|engine))\b/i,
    ],
    advice: {
      id: 'belt_squeal',
      symptomAr: 'صوت تزييق في الموتور أو السير',
      symptomEn: 'Engine belt squealing noise',
      summaryAr: 'التزييق الصبح أو مع تشغيل التكييف سببه غالباً:',
      summaryEn: 'Squealing on startup or with A/C on is usually:',
      causes: [
        {
          titleAr: 'سير المجموعة',
          titleEn: 'Serpentine / drive belt',
          whyAr: 'السير ناشف أو مشقق وبيزحلق على البكرات.',
          whyEn: 'Dry, glazed, or cracked belt slipping across pulleys.',
          category: 'belt',
          searchAr: 'سير مجموعة',
          searchEn: 'drive belt',
        },
        {
          titleAr: 'شداد السير',
          titleEn: 'Belt tensioner',
          whyAr: 'الشداد ضعيف أو بليته خشنة ومش شادد السير كويس.',
          whyEn: 'Weak spring tension or dry pulley bearing.',
          category: 'drive_belt_tensioner',
          searchAr: 'شداد سير',
          searchEn: 'belt tensioner',
        },
      ],
      tipAr: 'غيّر السير لو فيه تشققات ظاهرة عشان ميتقطعش فجأة ويفصل الدينامو والتبريد.',
      tipEn: 'Replace cracked belts early to avoid sudden alternator or cooling loss.',
    },
  },
  {
    patterns: [
      /(?:العربي[ةه]\s*بتسخن|الموتور\s*بيسخن|سخون[ةه]\s*(?:زايد[ةه]|عالي[ةه])?|حرار[ةه]\s*(?:عالي[ةه]|بتعلى|بترتفع|فوق\s*النص))/iu,
      /\b(?:overheat(?:ing)?|engine\s*(?:hot|overheating)|high\s*temp(?:erature)?)\b/i,
    ],
    advice: {
      id: 'overheating',
      symptomAr: 'العربية بتسخن / الحرارة بتعلى',
      symptomEn: 'Engine overheating',
      summaryAr: 'أهم أسباب ارتفاع حرارة العربية:',
      summaryEn: 'Primary causes of engine overheating:',
      causes: [
        {
          titleAr: 'ثرموستات كوعة المياه',
          titleEn: 'Coolant thermostat',
          whyAr: 'لو معلق مقفول بيمنع دورة المياه للردياتير.',
          whyEn: 'A stuck-closed thermostat blocks coolant flow to the radiator.',
          category: 'thermostat',
          searchAr: 'ثرموستات',
          searchEn: 'thermostat',
        },
        {
          titleAr: 'طرمبة المياه',
          titleEn: 'Water pump',
          whyAr: 'لو فيها تسريب أو الريش متآكلة، المياه مبتلفش في الموتور.',
          whyEn: 'Leaking seal or worn impeller stops proper coolant circulation.',
          category: 'water_pump',
          searchAr: 'طرمبة مياه',
          searchEn: 'water pump',
        },
        {
          titleAr: 'مروحة الردياتير',
          titleEn: 'Radiator cooling fan',
          whyAr: 'لو الحرارة بتعلى في الزحمة والوقوف بس وتنزل على الطريق السريع.',
          whyEn: 'Overheating in traffic that cools down at highway speed.',
          category: 'cooling_fan',
          searchAr: 'مروحة تبريد',
          searchEn: 'cooling fan',
        },
        {
          titleAr: 'الردياتير / دورة التبريد',
          titleEn: 'Radiator',
          whyAr: 'لو الردياتير مسدود أو بينقّط مية.',
          whyEn: 'Clogged cores or coolant leak reducing heat dissipation.',
          category: 'radiator',
          searchAr: 'ردياتير',
          searchEn: 'radiator',
        },
      ],
      tipAr: 'اركن العربية فوراً لو المؤشر قرب من الأحمر ومتفتحش غطا القربة والموتور سخن.',
      tipEn: 'Pull over safely if temperature climbs near red; never open a hot coolant cap.',
    },
  },
  {
    patterns: [
      /(?:تنتيش|بتنتش|تقطيع|بتقطع|سحب\s*ضعيف|مفيش\s*سحب|العربي[ةه]\s*مخنوق[ةه]|مكتوم[ةه])/iu,
      /\b(?:misfir(?:e|ing)|hesitat(?:ion|ing)|loss\s*of\s*power|sluggish\s*acceleration)\b/i,
    ],
    advice: {
      id: 'misfire_hesitation',
      symptomAr: 'تنتيش أو تقطيع أو ضعف سحب',
      symptomEn: 'Misfire, hesitation, or weak pull',
      summaryAr: 'أشهر أسباب التنتيش وضعف السحب:',
      summaryEn: 'Most common causes of misfiring or sluggish pull:',
      causes: [
        {
          titleAr: 'البوجيهات',
          titleEn: 'Spark plugs',
          whyAr: 'أول وأرخص حاجة تتراجع لو فات عليها أكتر من ٣٠–٤٠ ألف كم.',
          whyEn: 'First and cheapest item to check if overdue.',
          category: 'spark_plug',
          searchAr: 'بوجيهات',
          searchEn: 'spark plugs',
        },
        {
          titleAr: 'موبينة الإشعال',
          titleEn: 'Ignition coil',
          whyAr: 'لو فيه رعشة واضحة مع التنتيش ولمبة التشيك بتنور أو بترعش.',
          whyEn: 'Causes noticeable cylinder misfire and flashing check-engine light.',
          category: 'ignition_coil',
          searchAr: 'موبينة',
          searchEn: 'ignition coil',
        },
        {
          titleAr: 'فلتر البنزين',
          titleEn: 'Fuel filter',
          whyAr: 'لو مسدود بيخنق العربية وقت السحب وعلى السرعات العالية.',
          whyEn: 'Clogged filter starves the engine under acceleration.',
          category: 'fuel_filter',
          searchAr: 'فلتر بنزين',
          searchEn: 'fuel filter',
        },
        {
          titleAr: 'طرمبة البنزين',
          titleEn: 'Fuel pump',
          whyAr: 'لو العربية بتغيب في الدوارة وبتقطع لما الجو يسخن.',
          whyEn: 'Weak fuel pressure causes hard starts and stumbling when warm.',
          category: 'fuel_pump',
          searchAr: 'طرمبة بنزين',
          searchEn: 'fuel pump',
        },
      ],
      tipAr: 'ابدأ بفحص البوجيهات وفلتر الهواء والبنزين قبل القطع الأغلى.',
      tipEn: 'Check spark plugs and air/fuel filters before replacing bigger components.',
    },
  },
  {
    patterns: [
      /(?:مش\s*بتدور|مبتدورش|مابتدورش|مبتشتغلش|البطاري[ةه]\s*(?:نامت|نايم[ةه]|خلصت|فضيت|ضعيف[ةه])|العربي[ةه]\s*فصلت\s*كهربا)/iu,
      /\b(?:dead\s*battery|won'?t\s*start|car\s*not\s*starting|no\s*crank)\b/i,
    ],
    advice: {
      id: 'wont_start',
      symptomAr: 'العربية مش بتدور',
      symptomEn: 'Car will not start',
      summaryAr: 'أشهر أسباب إن العربية مبتدورش:',
      summaryEn: 'Most common reasons a car fails to start:',
      causes: [
        {
          titleAr: 'البطارية (12V)',
          titleEn: '12V Starter Battery',
          whyAr: 'لو الأنوار ضعيفة أو بتسمع تكتكة سريعة بدون لفة الموتور.',
          whyEn: 'Dim dashboard lights or rapid clicking when turning the key.',
          category: 'battery',
          searchAr: 'بطارية',
          searchEn: 'battery',
        },
        {
          titleAr: 'المارش',
          titleEn: 'Starter motor',
          whyAr: 'لو البطارية سليمة والأنوار قوية بس الموتور مبيعملش لفة.',
          whyEn: 'Strong lights and battery, single click or silence with no crank.',
          category: 'starter',
          searchAr: 'مارش',
          searchEn: 'starter motor',
        },
        {
          titleAr: 'الدينامو (الشحن)',
          titleEn: 'Alternator',
          whyAr: 'لو البطارية بتفضى كل كام يوم حتى بعد ما تغيرها.',
          whyEn: 'Battery keeps draining repeatedly even when new.',
          category: 'alternator',
          searchAr: 'دينامو',
          searchEn: 'alternator',
        },
        {
          titleAr: 'حساس الكرنك',
          titleEn: 'Crankshaft sensor',
          whyAr: 'لو المارش بيلف عادي بس العربية مش بتلقط دوارة خصوصاً وهي سخنة.',
          whyEn: 'Engine cranks normally but will not fire, especially when hot.',
          category: 'crank_cam_sensor',
          searchAr: 'حساس كرنك',
          searchEn: 'crank sensor',
        },
      ],
      tipAr: 'قس جهد البطارية (المفروض ~12.6V واقفة و ~14V دايرة) عشان تفرق بين البطارية والدينامو.',
      tipEn: 'Test voltage (~12.6V off, ~14V running) to separate battery vs alternator issues.',
    },
  },
  {
    patterns: [
      /(?:تكييف|التكييف|مكيف).*(?:ضعيف|مش\s*بيسقع|مبيسقعش|هوا\s*سخن|ريح[ةه]|وحش[ةه]|كتم|مكتوم)/iu,
      /(?:ريح[ةه]\s*(?:وحش[ةه]|كمكم[ةه]|تراب)).*(?:تكييف|العربي[ةه]|الصالون)?/iu,
      /\b(?:weak\s*a\/?c|a\/?c\s*(?:not\s*cold|warm|smell)|bad\s*smell\s*(?:from\s*)?a\/?c)\b/i,
    ],
    advice: {
      id: 'ac_weak',
      symptomAr: 'التكييف ضعيف أو مش بيسقع',
      symptomEn: 'Weak A/C or cabin odor',
      summaryAr: 'أشهر أسباب ضعف التكييف أو الريحة:',
      summaryEn: 'Most common causes of weak A/C or odor:',
      causes: [
        {
          titleAr: 'فلتر التكييف (مسدود)',
          titleEn: 'Cabin air filter',
          whyAr: 'لو دفع الهواء ضعيف أو فيه ريحة تراب — تغييره سهل ورخيص.',
          whyEn: 'Weak airflow or dusty smell — fast, inexpensive fix.',
          category: 'cabin_filter',
          searchAr: 'فلتر تكييف',
          searchEn: 'cabin filter',
        },
        {
          titleAr: 'مكثف / سربنتينة التكييف',
          titleEn: 'A/C condenser',
          whyAr: 'لو الفريون بيفضى بسرعة أو التبريد بيضعف في الزحمة.',
          whyEn: 'Refrigerant leaks or poor cooling in slow traffic.',
          category: 'condenser',
          searchAr: 'مكثف تكييف',
          searchEn: 'ac condenser',
        },
        {
          titleAr: 'كمبروسر التكييف',
          titleEn: 'A/C compressor',
          whyAr: 'لو مفيش تبريد خالص أو فيه صوت خشن أول ما تشغل التكييف.',
          whyEn: 'No cooling at all or loud grinding when A/C engages.',
          category: 'ac_compressor',
          searchAr: 'كمبروسر تكييف',
          searchEn: 'ac compressor',
        },
      ],
      tipAr: 'نظّف أو غيّر فلتر التكييف الأول قبل شحن الفريون.',
      tipEn: 'Replace a clogged cabin filter first before recharging refrigerant.',
    },
  },
  {
    patterns: [
      /(?:رعش[ةه]|اهتزاز|هز[ةه]).*(?:موتور|محرك|واقف[ةه]|سلانسيه|طبلوه|تابلوه)/iu,
      /(?:الموتور|المحرك).*(?:بيرعش|بيتهز|رعش[ةه])/iu,
      /\b(?:rough\s*idle|engine\s*shak(?:e|ing)|vibrat(?:ing|ion)\s*(?:at\s*)?idle)\b/i,
    ],
    advice: {
      id: 'engine_idle_shake',
      symptomAr: 'رعشة الموتور والعربية واقفة',
      symptomEn: 'Engine vibration at idle',
      summaryAr: 'أسباب الرعشة في الطابلوه والعربية واقفة:',
      summaryEn: 'Common causes of vibration while idling:',
      causes: [
        {
          titleAr: 'قواعد الموتور والفتيس',
          titleEn: 'Engine & transmission mounts',
          whyAr: 'لو الرعشة بتزيد لما تحط الفتيس على D أو R وتقل على N.',
          whyEn: 'Stronger vibration when shifting into D or R while stopped.',
          category: 'engine_mount',
          searchAr: 'قواعد موتور',
          searchEn: 'engine mount',
        },
        {
          titleAr: 'البوجيهات',
          titleEn: 'Spark plugs',
          whyAr: 'لو عداد الـ RPM مش ثابت والعربية بتنهج.',
          whyEn: 'Uneven RPM needle or rough idle rhythm.',
          category: 'spark_plug',
          searchAr: 'بوجيهات',
          searchEn: 'spark plugs',
        },
        {
          titleAr: 'موبينة الإشعال',
          titleEn: 'Ignition coil',
          whyAr: 'لو فيه سلندر فاصل والموتور بيتهز جامد.',
          whyEn: 'Dead coil causes heavy shaking and misfire codes.',
          category: 'ignition_coil',
          searchAr: 'موبينة',
          searchEn: 'ignition coil',
        },
      ],
      tipAr: 'لو الـ RPM ثابت تماماً بس الطابلوه بيهتز، فالمشكلة غالباً قواعد موتور.',
      tipEn: 'Steady RPM with cabin vibration usually points directly to worn engine mounts.',
    },
  },
  {
    patterns: [
      /(?:تقل|ثقل|رج[ةه]|فضاو[ةه]).*(?:دركسيون|دريكسيون|طارة)/iu,
      /(?:دركسيون|دريكسيون).*(?:تقيل|ثقيل|بيرج|رعش[ةه])/iu,
      /\b(?:heavy\s*steering|steering\s*(?:shake|vibration|play))\b/i,
    ],
    advice: {
      id: 'steering_issue',
      symptomAr: 'ثقل أو رجة في الدركسيون',
      symptomEn: 'Heavy or vibrating steering',
      summaryAr: 'أشهر أسباب رجة أو ثقل الدركسيون:',
      summaryEn: 'Common steering vibration or heaviness causes:',
      causes: [
        {
          titleAr: 'طرف دركسيون (تي رود)',
          titleEn: 'Tie rod end',
          whyAr: 'بيعمل فضاوة ورجة مع السرعة وتآكل غير منتظم في الكاوتش.',
          whyEn: 'Loose play, steering shake, and uneven tire wear.',
          category: 'tie_rod',
          searchAr: 'طرف دركسيون',
          searchEn: 'tie rod',
        },
        {
          titleAr: 'علبة الدركسيون (إسكاترا)',
          titleEn: 'Steering rack',
          whyAr: 'لو فيه خبطة تحت رجلك أو ثقل في اللف أو تسريب زيت باور.',
          whyEn: 'Knocking under the floorboard, stiff turning, or rack leaks.',
          category: 'steering_rack',
          searchAr: 'اسكاترا',
          searchEn: 'steering rack',
        },
        {
          titleAr: 'مقصات وجلب',
          titleEn: 'Control arms',
          whyAr: 'بتسبب عومان وعدم ثبات على الطريق.',
          whyEn: 'Worn bushings cause wandering and highway shimmy.',
          category: 'control_arm',
          searchAr: 'مقصات',
          searchEn: 'control arm',
        },
      ],
      tipAr: 'راجع ترصيص الكاوتش وضبط الزوايا الأول — ساعات بتحل رجة الدركسيون بدون تغيير قطع.',
      tipEn: 'Check wheel balancing and alignment first — often solves speed-related steering shake.',
    },
  },
  {
    patterns: [
      /(?:لمب[ةه]\s*(?:التشيك|الاعطال|الموتور|الشيك)|استهلاك\s*بنزين\s*عالي|بتاكل\s*بنزين|بتشرب\s*بنزين)/iu,
      /\b(?:check\s*engine|high\s*fuel\s*consumption|bad\s*mileage)\b/i,
    ],
    advice: {
      id: 'check_engine_fuel',
      symptomAr: 'لمبة الأعطال أو استهلاك بنزين عالي',
      symptomEn: 'Check engine light or high fuel use',
      summaryAr: 'أشهر قطع بتسبب لمبة الأعطال أو استهلاك البنزين:',
      summaryEn: 'Most common parts behind high fuel use or check-engine alerts:',
      causes: [
        {
          titleAr: 'حساس الأكسجين / الشكمان',
          titleEn: 'Oxygen (O2) sensor',
          whyAr: 'لو قرايته غلط بيزود ضخ البنزين وبينور لمبة التشيك.',
          whyEn: 'Faulty air-fuel readings enrich mixture and trigger check-engine light.',
          category: 'oxygen_sensor',
          searchAr: 'حساس شكمان',
          searchEn: 'oxygen sensor',
        },
        {
          titleAr: 'البوجيهات',
          titleEn: 'Spark plugs',
          whyAr: 'حرق غير كامل يزود استهلاك البنزين ويضعف السحب.',
          whyEn: 'Worn plugs hurt combustion efficiency and MPG.',
          category: 'spark_plug',
          searchAr: 'بوجيهات',
          searchEn: 'spark plugs',
        },
        {
          titleAr: 'فلتر الهواء',
          titleEn: 'Engine air filter',
          whyAr: 'فلتر هواء مسدود يخنق الموتور ويزود البنزين.',
          whyEn: 'Dirty air filter restricts airflow and raises fuel consumption.',
          category: 'air_filter',
          searchAr: 'فلتر هواء',
          searchEn: 'air filter',
        },
      ],
      tipAr: 'اكشف كمبيوتر OBD الأول عشان تعرف رقم الكود بالظبط قبل ما تغير أي حساس.',
      tipEn: 'Scan OBD-II fault codes first so you replace only the exact sensor needed.',
    },
  },
  {
    patterns: [
      /(?:الفتيس|فتيس).*(?:بيهبد|نتش[ةه]|مبينقلش|مش\s*بينقل|تأخير|تأخر|بيفوت)/iu,
      /\b(?:transmission\s*(?:slipping|jerking|hard\s*shift)|gearbox\s*issue)\b/i,
    ],
    advice: {
      id: 'transmission_shift',
      symptomAr: 'نتشة أو هبدة في الفتيس',
      symptomEn: 'Harsh shifting or transmission slip',
      summaryAr: 'أول حاجتين تراجعهم في مشاكل النقل:',
      summaryEn: 'First two items to check for rough shifting:',
      causes: [
        {
          titleAr: 'زيت الفتيس',
          titleEn: 'Transmission fluid',
          whyAr: 'الزيت المحروق أو الناقص هو السبب الأشهر لهبدة الفتيس الأوتوماتيك.',
          whyEn: 'Degraded or low fluid is the #1 cause of harsh automatic shifts.',
          category: 'transmission_fluid',
          searchAr: 'زيت فتيس',
          searchEn: 'transmission fluid',
        },
        {
          titleAr: 'طقم الدبرياج (للمانيوال)',
          titleEn: 'Clutch kit (manual)',
          whyAr: 'لو العربية مانيوال والـ RPM بيعلى من غير ما السرعة تزيد.',
          whyEn: 'High RPM without matching acceleration on manual gearboxes.',
          category: 'clutch_kit',
          searchAr: 'طقم دبرياج',
          searchEn: 'clutch kit',
        },
      ],
      tipAr: 'استخدم نوع زيت الفتيس المطابق لمواصفة العربية بالظبط — أي زيت مختلف بيبوّظ الفتيس.',
      tipEn: 'Always match the exact OEM fluid specification (ATF / CVT / DCT).',
    },
  },
  {
    patterns: [
      /(?:ريح[ةه]\s*بنزين|تسريب\s*بنزين)/iu,
      /\b(?:fuel\s*(?:smell|leak)|smell(?:s)?\s*(?:like\s*)?(?:gas|petrol))\b/i,
    ],
    advice: {
      id: 'fuel_smell',
      symptomAr: 'ريحة بنزين في العربية',
      symptomEn: 'Fuel odor',
      summaryAr: 'أشهر أسباب ريحة البنزين:',
      summaryEn: 'Common sources of fuel odor:',
      causes: [
        {
          titleAr: 'طرمبة البنزين أو جوان الطرمبة',
          titleEn: 'Fuel pump / tank seal',
          whyAr: 'لو الريحة قوية جوه الصالون عند الكنبة الخلفية بعد التفويل.',
          whyEn: 'Strong odor near the rear seat right after refueling.',
          category: 'fuel_pump',
          searchAr: 'طرمبة بنزين',
          searchEn: 'fuel pump',
        },
        {
          titleAr: 'فلتر البنزين ووصلاته',
          titleEn: 'Fuel filter & lines',
          whyAr: 'وصلة سايبة أو فلتر مشقق.',
          whyEn: 'Loose quick-connector or cracked filter housing.',
          category: 'fuel_filter',
          searchAr: 'فلتر بنزين',
          searchEn: 'fuel filter',
        },
      ],
      tipAr: 'افحص أي تسريب بنزين فوراً ومتشغلش العربية لو فيه تنقيط ظاهر.',
      tipEn: 'Inspect fuel leaks immediately and do not drive if fuel is visibly dripping.',
    },
  },
  {
    patterns: [
      /(?:النور\s*(?:ضعيف|اتحرق|مقطوع)|لمب[ةه]\s*(?:محروق[ةه]|اتحرقت))/iu,
      /\b(?:burnt?\s*headlight|headlight\s*(?:out|dim))\b/i,
    ],
    advice: {
      id: 'dim_headlight',
      symptomAr: 'النور ضعيف أو لمبة محروقة',
      symptomEn: 'Dim or burnt headlight',
      summaryAr: 'القطعة المطلوبة غالباً:',
      summaryEn: 'Likely replacement needed:',
      causes: [
        {
          titleAr: 'لمبة الفانوس الأمامي',
          titleEn: 'Headlight bulb',
          whyAr: 'يفضل تغيير اللمبتين مع بعض عشان قوة الإضاءة تكون متساوية.',
          whyEn: 'Replace bulbs in pairs for matched brightness.',
          category: 'headlamp_bulb',
          searchAr: 'لمبة الفانوس الامامي',
          searchEn: 'headlight bulb',
        },
      ],
      tipAr: 'تأكد من نوع الفيشة (H7 / H4 / H11 / LED) قبل الشراء.',
      tipEn: 'Confirm bulb base type (H7 / H4 / H11 / LED) before buying.',
    },
  },
  {
    patterns: [
      /(?:تسريب\s*زيت|رشح\s*زيت|بتنقص\s*زيت|نقص\s*زيت|بتاكل\s*زيت|دخان\s*(?:ازرق|أزرق|ابيض|أبيض|اسود|أسود)|دخن[ةه])/iu,
      /\b(?:oil\s*leak|leaking\s*oil|burning\s*oil|blue\s*smoke|white\s*smoke|exhaust\s*smoke)\b/i,
    ],
    advice: {
      id: 'oil_leak_smoke',
      symptomAr: 'تسريب زيت أو دخان من الشكمان',
      symptomEn: 'Oil leak or exhaust smoke',
      summaryAr: 'أشهر أسباب تسريب الزيت أو خروج دخان أزرق/أبيض:',
      summaryEn: 'Most common causes of oil leaks or blue/white exhaust smoke:',
      causes: [
        {
          titleAr: 'جوان وش سلندر / جوان غطاء التاكيهات',
          titleEn: 'Head gasket / valve cover gasket',
          whyAr: 'السبب الأشهر لرشح الزيت حول الموتور أو خلط الزيت بالمياه.',
          whyEn: 'Common source of external engine oil leaks or internal coolant/oil mixing.',
          category: 'head_gasket',
          searchAr: 'جوان وش سلندر',
          searchEn: 'head gasket',
        },
        {
          titleAr: 'طقم شنابر / أولسيه صبابات',
          titleEn: 'Piston rings / valve stem seals',
          whyAr: 'خروج دخان أزرق مع الدوارة أو السحب يعني حرق زيت داخل الغرف.',
          whyEn: 'Blue smoke on startup or acceleration points to oil entering combustion chambers.',
          category: 'piston_ring',
          searchAr: 'شنابر',
          searchEn: 'piston rings',
        },
        {
          titleAr: 'وردة وجوان طبة الزيت / فلتر الزيت',
          titleEn: 'Oil drain plug seal & oil filter',
          whyAr: 'أول حاجة تتفحص لو فيه تنقيط زيت واضح تحت الكارتيرة بعد تغيير الزيت.',
          whyEn: 'First easy check if oil drips from underneath right after an oil change.',
          category: 'oil_filter',
          searchAr: 'فلتر زيت',
          searchEn: 'oil filter',
        },
      ],
      tipAr: 'راجع مقاس الزيت يومياً ومتسوقش العربية لو لمبة ضغط الزيت الحمراء نورت.',
      tipEn: 'Check engine oil level immediately and stop driving if the red oil-pressure warning lights up.',
    },
  },
  {
    patterns: [
      /(?:المساحات|مساحات).*(?:بتخطط|مبتمسحش|مش\s*بتمسح|ناشف[ةه]|بتزيق)/iu,
      /\b(?:streaking\s*wipers?|bad\s*wipers?|wiper\s*noise)\b/i,
    ],
    advice: {
      id: 'streaking_wipers',
      symptomAr: 'المساحات بتخطط أو مش بتمسح',
      symptomEn: 'Streaking or noisy wipers',
      summaryAr: 'القطعة المطلوبة:',
      summaryEn: 'Replacement needed:',
      causes: [
        {
          titleAr: 'مساحات الزجاج الأمامي',
          titleEn: 'Wiper blades',
          whyAr: 'الكاوتش نشف من الشمس وبيعمل خطوط أو صوت على الزجاج.',
          whyEn: 'Sun-hardened rubber leaves streaks and chatters across the glass.',
          category: 'wiper',
          searchAr: 'مساحات',
          searchEn: 'wiper blades',
        },
      ],
      tipAr: 'غيّر المساحات قبل الشتاء وحافظ على مياه القربة نضيفة.',
      tipEn: 'Replace blades annually and keep washer fluid topped up.',
    },
  },
];

export function diagnoseSymptom(raw: string): DiagnosticAdvice | null {
  const cleaned = normalizeArabic(raw).trim();
  if (!cleaned || cleaned.length < 3) return null;
  for (const rule of DIAGNOSTIC_RULES) {
    if (rule.patterns.some(rx => rx.test(cleaned))) {
      return rule.advice;
    }
  }
  return null;
}
