import 'server-only';
import { sqlClient } from '@/db';
import { getV2Sql } from '@/lib/v2-db';
import { CATEGORY, canonicalBrand, norm } from '../intent';
import { localPhoto } from '../discovery';
import { registry } from '../registry';
import vehiclePhotos from '../vehicle-photos.json';
import { getConnectedFamilies, getFamily, getFamilyOwnerReports, listFamilies } from './index';
import type {
  DonorRegion,
  FamilyConnection,
  FamilyDatabase,
  FamilyDonor,
  FamilyModel,
  FamilyPart,
  FamilySystem,
  OwnerReport,
  PhotoCredit,
} from './types';

export type FamilyDirectoryItem = {
  slug: string;
  nameEn: string;
  nameAr: string;
  parentCompany: string;
  originEn: string;
  originAr: string;
  platformEn: string;
  platformAr: string;
  brands: string[];
  photoSlug: string;
  photo: PhotoCredit | null;
  accent: string;
  modelsPreview: string;
  stats: {
    models: number;
    partGroups: number;
    replacements: number;
    ownerReports: number;
  };
  hasOwnerReports: boolean;
  isMasterDb: boolean;
  connectedFamilies: FamilyConnection[];
};

type FamilySpec = {
  slug: string;
  nameEn: string;
  nameAr: string;
  parentCompany: string;
  originEn: string;
  originAr: string;
  platformEn: string;
  platformAr: string;
  descriptionEn: string;
  descriptionAr: string;
  brands: string[];
  photoSlug: string;
  accent: string;
  modelsPreview: string;
};

export const FAMILY_SPECS: readonly FamilySpec[] = [
  {
    slug: 'hyundai-kia',
    nameEn: 'Hyundai & Kia Group',
    nameAr: 'عائلة هيونداي وكيا',
    parentCompany: 'Hyundai Motor Group',
    originEn: 'Korean Platform',
    originAr: 'منصة كورية مشتركة',
    platformEn: 'Shared Gamma/Nu engines & filters across Hyundai, Kia & Genesis',
    platformAr: 'تشترك هيونداي وكيا في نفس المحركات والفلاتر وقطع الصيانة الأساسية',
    descriptionEn:
      'Hyundai, Kia, and Genesis models built on shared Hyundai Motor Group platforms — browse verified parts and see every sister car that uses the exact same component.',
    descriptionAr:
      'موديلات هيونداي وكيا وجينيسيس المبنية على نفس المنصة — اختار عربيتك وشوف القطع الموثّقة وكل العربيات الشقيقة اللي بتركب نفس القطعة.',
    brands: ['Hyundai', 'Kia', 'Genesis'],
    photoSlug: 'hyundai-tucson',
    accent: 'from-emerald-600 to-teal-700',
    modelsPreview: 'Elantra · Tucson · Accent · Cerato · Sportage · Rio',
  },
  {
    slug: 'vag',
    nameEn: 'Volkswagen, Audi & Skoda',
    nameAr: 'عائلة فولكس وأودي وسكودا',
    parentCompany: 'Volkswagen Group',
    originEn: 'European MQB',
    originAr: 'منصة MQB الأوروبية',
    platformEn: 'VW, Audi, Skoda, SEAT & CUPRA share MQB/EA211/EA888 parts',
    platformAr: 'فولكس فاجن وأودي وسكودا وسيات بتشارك نفس قطع منصة MQB ومحركات TSI',
    descriptionEn:
      'Volkswagen, Audi, Skoda, SEAT, and CUPRA vehicles sharing MQB chassis and EA211/EA888 powertrains — find verified cross-brand replacements cleanly.',
    descriptionAr:
      'مجموعة فولكس فاجن (VW · Audi · Skoda · SEAT · CUPRA) المبنية على منصة MQB — اعرف كل القطع المشتركة بين الماركات الأوروبية ببساطة.',
    brands: ['Volkswagen', 'Audi', 'Skoda', 'SEAT', 'CUPRA'],
    photoSlug: 'volkswagen-golf-vii',
    accent: 'from-indigo-600 to-blue-800',
    modelsPreview: 'Golf VII · Tiguan · Passat · Octavia · Audi A3 · Q5 · Leon',
  },
  {
    slug: 'chery-jetour',
    nameEn: 'Chery & Jetour Group',
    nameAr: 'عائلة شيري وجيتور',
    parentCompany: 'Chery Holding Group',
    originEn: 'Chinese SUVs',
    originAr: 'منصة T1X الصينية',
    platformEn: 'Jetour, Chery, OMODA & EXEED share ACTECO engines & filters',
    platformAr: 'جيتور وشيري وأومودا وإكسيد بتشارك نفس محركات ACTECO وفلاتر الصيانة',
    descriptionEn:
      'Chery, Jetour, OMODA, and EXEED SUVs and sedans sharing Chery T1X platforms and ACTECO powertrains — with verified MANN/WIX cross-references.',
    descriptionAr:
      'سيارات شيري وجيتور وأومودا وإكسيد المبنية على نفس منصة T1X ومحركات ACTECO — استعرض البدائل الموثّقة والموديلات المشتركة.',
    brands: ['Jetour', 'Chery', 'OMODA', 'EXEED'],
    photoSlug: 'jetour-dashing',
    accent: 'from-sky-600 to-teal-700',
    modelsPreview: 'Dashing · X70 · X70 Plus · Tiggo 7 Pro · Arrizo 5 · Omoda 5',
  },
  {
    slug: 'geely',
    nameEn: 'Geely Group (GB Auto & Abou Ghaly)',
    nameAr: 'عائلة جيلي (غبور / أبو غالي)',
    parentCompany: 'Zhejiang Geely Holding Group',
    originEn: 'Toyota & Volvo CMA Links',
    originAr: 'متصلة بتويوتا وفولفو',
    platformEn: 'Emgrand 7 & GX3 Pro share Toyota parts · Coolray & Monjaro share Volvo CMA',
    platformAr: 'إمجراند 7 وGX3 Pro بتشارك قطع تويوتا · كول راي ومونجارو بتشارك فولفو السويدية',
    descriptionEn:
      'Complete Egypt master database covering 13 Geely models from 2006 to 2026 (CK, MK, Emgrand 7, GX3 Pro, Coolray, Azkarra, Okavango, Starray, Monjaro, New Emgrand) with verified Toyota and Volvo cross-links.',
    descriptionAr:
      'الدليل الشامل لسيارات جيلي في مصر (من 2006 حتى 2026: إمجراند 7، GX3 برو، كول راي، أوكافانجو، ستار راي، مونجارو، إمجراند الجديدة) مع الروابط الأصلية المباشرة لتويوتا وفولفو.',
    brands: ['Geely'],
    photoSlug: 'geely-coolray',
    accent: 'from-cyan-600 to-sky-800',
    modelsPreview: 'Emgrand 7 · GX3 Pro · Coolray · Okavango · Starray · Monjaro',
  },
  {
    slug: 'vgv',
    nameEn: 'Sinotruk VGV Family',
    nameAr: 'عائلة سينوتراك VGV',
    parentCompany: 'China National Heavy Duty Truck Group (Sinotruk)',
    originEn: 'Master DB + Egypt Notes',
    originAr: 'دليل شامل + تجارب مصر',
    platformEn: 'Full 67-part verified catalog + 21 Egypt VGV owner report groups',
    platformAr: 'أكبر دليل شامل لـ VGV في مصر: 67 قطعة موثّقة + 21 تجربة من جروب الملاك',
    descriptionEn:
      'Complete verified replacement catalog and Egypt owner-report layer for VGV U70, U70 Pro, U70 Pro Plus, U75 Plus, and VX7 across European, Asian, and Chinese donor cars.',
    descriptionAr:
      'الدليل الكامل لسيارات VGV (U70 Pro · U70 Pro Plus · U75 Plus · VX7) مع 67 مجموعة قطع موثّقة و21 تجربة من جروب ملاك مصر.',
    brands: ['VGV'],
    photoSlug: 'vgv-u75-plus',
    accent: 'from-teal-700 to-emerald-800',
    modelsPreview: 'U70 Pro · U70 Pro Plus · U70 · U75 Plus · VX7 · U70 Plus',
  },
  {
    slug: 'nissan-renault',
    nameEn: 'Nissan & Renault Alliance',
    nameAr: 'عائلة نيسان ورينو',
    parentCompany: 'Renault-Nissan-Mitsubishi Alliance',
    originEn: 'CMF Platform',
    originAr: 'تحالف نيسان ورينو',
    platformEn: 'Nissan, Renault, Dacia & Infiniti share HR/H4M/K9K engines & parts',
    platformAr: 'نيسان ورينو وداسيا بتشارك نفس المحركات وفلاتر الصيانة ضمن التحالف',
    descriptionEn:
      'Nissan, Renault, Dacia, and Infiniti vehicles sharing alliance engines and service components — see exact shared parts between Nissan Juke/Qashqai/Sunny and Renault Fluence/Duster/Megane.',
    descriptionAr:
      'سيارات نيسان ورينو وداسيا المشتركة في المحركات والمنصة — شوف القطع المشتركة بين جوك وقشقاي وصني مع فلوانس وميجان وداستر.',
    brands: ['Nissan', 'Renault', 'Dacia', 'Infiniti'],
    photoSlug: 'nissan-sunny',
    accent: 'from-amber-600 to-orange-700',
    modelsPreview: 'Sunny · Sentra · Qashqai · Juke · Logan · Duster · Megane',
  },
  {
    slug: 'mg-saic',
    nameEn: 'MG & SAIC Group',
    nameAr: 'عائلة إم جي (SAIC)',
    parentCompany: 'SAIC Motor',
    originEn: 'SAIC Platform',
    originAr: 'مجموعة سايك موتور',
    platformEn: 'MG, Roewe & Maxus share NetBlue 1.5L/1.5T engines & cross-brand filters',
    platformAr: 'إم جي ورووي وماكسوس بتشارك نفس محركات 1.5 و1.5T وقطع الصيانة',
    descriptionEn:
      'MG, Roewe, and Maxus vehicles powered by SAIC NetBlue engines — including verified cross-brand matches with VGV and European filters.',
    descriptionAr:
      'سيارات إم جي (MG5 · MG6 · ZS · HS · RX5 · One) مع رووي وماكسوس — تصفح البدائل الموثّقة والموديلات المشتركة.',
    brands: ['MG', 'Roewe', 'Maxus'],
    photoSlug: 'mg-one',
    accent: 'from-rose-600 to-red-700',
    modelsPreview: 'MG5 · MG6 · ZS · HS · RX5 Plus · MG One · Roewe',
  },
  {
    slug: 'toyota-lexus',
    nameEn: 'Toyota & Lexus Group',
    nameAr: 'عائلة تويوتا ولكزس',
    parentCompany: 'Toyota Motor Corporation',
    originEn: 'Japanese TNGA',
    originAr: 'منصة تويوتا اليابانية',
    platformEn: 'Toyota & Lexus share ZR/AR engines, hybrid systems & OEM filters',
    platformAr: 'تويوتا ولكزس بتشارك نفس المحركات والفلاتر الأصلية عبر الموديلات',
    descriptionEn:
      'Toyota and Lexus models sharing Toyota ZR/Dynamic Force platforms — browse verified Corolla, Camry, RAV4, Yaris, and Lexus CT/UX replacements.',
    descriptionAr:
      'سيارات تويوتا ولكزس المشتركة في الفلاتر وقطع الصيانة الأصلية — استعرض بدائل كورولا وكامري وراف 4 ويارس ولكزس.',
    brands: ['Toyota', 'Lexus'],
    photoSlug: 'toyota-corolla',
    accent: 'from-red-600 to-rose-800',
    modelsPreview: 'Corolla · Camry · RAV4 · Yaris · Lexus CT · UX',
  },
  {
    slug: 'changan-gwm',
    nameEn: 'BYD, Changan, Haval & BAIC',
    nameAr: 'عائلة بي واي دي وشانجان وهافال وبايك',
    parentCompany: 'Al-Amal · GB Auto · Alkan Auto Egypt',
    originEn: 'Chinese Egypt Best-Sellers',
    originAr: 'أشهر السيارات الصينية في مصر',
    platformEn: 'BYD F3/L3 share Toyota Corolla parts · Changan, Haval & BAIC share verified filters',
    platformAr: 'BYD F3 وL3 بتشارك قطع تويوتا كورولا · وشانجان وهافال وبايك ببدائل موثّقة',
    descriptionEn:
      'BYD F3/L3/Song Plus, Changan Alsvin/CS35/CS55/UNI-T, Haval Jolion/H6/H9, and BAIC X55/X7/U5 Plus with verified Toyota, Hyundai/Kia, Mitsubishi, and VGV cross-brand fitments.',
    descriptionAr:
      'الدليل الشامل لـ BYD (F3 · L3 · سونج بلس) وشانجان (ألسفن · CS35 · CS55 · UNI-T) وهافال (جوليون · H6 · H9) وبايك (X55 · X7 · U5 بلس) مع الروابط المباشرة لتويوتا وهيونداي وميتسوبيشي وVGV.',
    brands: ['BYD', 'Changan', 'Haval', 'BAIC'],
    photoSlug: 'changan-cs55-plus',
    accent: 'from-cyan-700 to-teal-800',
    modelsPreview: 'BYD F3 · L3 · Song Plus · CS55 Plus · Jolion · H6 · BAIC X55',
  },
  {
    slug: 'stellantis',
    nameEn: 'Peugeot, Citroën & Opel (Stellantis)',
    nameAr: 'عائلة بيجو وسيتروين وأوبل',
    parentCompany: 'Stellantis N.V. (Mansour · Kasrawy Egypt)',
    originEn: 'European EMP2 / CMP',
    originAr: 'منصة PSA الأوروبية',
    platformEn: 'Peugeot, Citroën & Opel share PureTech, EC5 & EP6 engines and EMP2 components',
    platformAr: 'بيجو وسيتروين وأوبل بتشارك نفس محركات PureTech وEC5 وEP6 ومنصة EMP2',
    descriptionEn:
      'Peugeot (301, 3008, 5008, 2008, 508, 408), Citroën (C-Elysée, C5 Aircross, C4, C3), and Opel (Grandland, Crossland, Mokka, Corsa, Astra) sharing PSA/EMP2 platforms.',
    descriptionAr:
      'مجموعة ستيلانتس في مصر (بيجو · سيتروين · أوبل) — شوف القطع المشتركة بين 301 و3008 و5008 وC-Elysée وC5 Aircross وجراند لاند وكروسلاند وأسترا.',
    brands: ['Peugeot', 'Citroën', 'Opel'],
    photoSlug: 'peugeot-301',
    accent: 'from-blue-700 to-indigo-800',
    modelsPreview: '301 · C-Elysée · 3008 · 5008 · 2008 · C5 Aircross · Grandland · Astra',
  },
  {
    slug: 'mitsubishi-suzuki',
    nameEn: 'Mitsubishi & Suzuki Egypt',
    nameAr: 'عائلة ميتسوبيشي وسوزوكي',
    parentCompany: 'Diamond Motors & Modern Motors Egypt',
    originEn: 'Japanese Reliability',
    originAr: 'عائلات يابانية في مصر',
    platformEn: 'Lancer Shark/Puma, Xpander, Eclipse Cross & Suzuki Swift/Dzire/Ciaz/Ertiga',
    platformAr: 'لانسر شارك وبومة وإكسباندر وإكليبس كروس مع سوزوكي سويفت وديزاير وسياز وإرتيجا',
    descriptionEn:
      'Complete Egypt master database for Mitsubishi (Lancer Shark, Puma, Xpander, Eclipse Cross, Attrage) and Suzuki (Swift, Dzire, Baleno, Ciaz, Ertiga, Fronx, Grand Vitara, Jimny) with direct VGV, Hyundai/Kia, Toyota & Honda cross-links.',
    descriptionAr:
      'الدليل الشامل لميتسوبيشي (لانسر شارك · بومة · إكسباندر · إكليبس كروس · أتراج) وسوزوكي (سويفت · ديزاير · بالينو · سياز · إرتيجا · فرونكس · جيمني) مع البدائل المشتركة لـ VGV وتويوتا وهيونداي وهوندا.',
    brands: ['Mitsubishi', 'Suzuki'],
    photoSlug: 'mitsubishi-lancer',
    accent: 'from-red-700 to-amber-700',
    modelsPreview: 'Lancer Shark · Puma · Xpander · Eclipse Cross · Swift · Dzire · Ciaz · Ertiga',
  },
  {
    slug: 'honda',
    nameEn: 'Honda Egypt (Al-Futtaim)',
    nameAr: 'عائلة هوندا مصر',
    parentCompany: 'Honda Motor Co. (Al-Futtaim Egypt)',
    originEn: 'Japanese i-VTEC',
    originAr: 'منصة هوندا اليابانية',
    platformEn: 'Civic, City, CR-V, HR-V & Accord share universal 15400-RTA-003 oil filters & parts',
    platformAr: 'سيفيك وسيتي وCR-V وHR-V وأكورد بتشارك نفس فلتر الزيت الموحد وقطع الصيانة الأصلية',
    descriptionEn:
      'Honda Civic (8th–11th gen), City, CR-V, HR-V/ZR-V, Accord, Jazz, Odyssey & e:NS1 EV with universal filter cross-references across Mitsubishi, Suzuki, Nissan, Toyota & Hyundai.',
    descriptionAr:
      'موديلات هوندا في مصر (سيفيك بكل أجيالها · سيتي · CR-V · HR-V · أكورد · جاز · أوديسي) مع بدائل الفلاتر والقطع المعتمدة.',
    brands: ['Honda', 'Acura'],
    photoSlug: 'honda-civic',
    accent: 'from-slate-700 to-slate-900',
    modelsPreview: 'Civic · City · CR-V · HR-V · Accord · Jazz · Odyssey',
  },
  {
    slug: 'chevrolet',
    nameEn: 'Chevrolet Egypt (Mansour)',
    nameAr: 'عائلة شيفروليه مصر (المنصور)',
    parentCompany: 'General Motors / Mansour Automotive Egypt',
    originEn: 'GM / Opel / SAIC Links',
    originAr: 'منصة GM وأوبل في مصر',
    platformEn: 'Lanos, Aveo, Optra, Cruze & Captiva share Opel, Daewoo & MG/SAIC service parts',
    platformAr: 'لانوس وأفيو وأوبترا وكروز وكابتيفا بتشارك قطع أوبل ودايو وإم جي المعتمدة',
    descriptionEn:
      'Complete Egypt master database for Chevrolet (Lanos, Aveo, Optra, New Optra, Cruze, Captiva, Malibu, Equinox, Sonic, Spark, N300 & Daewoo Nubira) with verified Opel & MG cross-references.',
    descriptionAr:
      'الدليل الشامل لسيارات شيفروليه في مصر (لانوس · أفيو · أوبترا · نيو أوبترا · كروز · كابتيفا · ماليبو · سونيك · N300) مع الروابط المباشرة لأوبل وإم جي.',
    brands: ['Chevrolet', 'Daewoo'],
    photoSlug: 'chevrolet-captiva',
    accent: 'from-amber-600 to-yellow-700',
    modelsPreview: 'Lanos · Aveo · Optra · New Optra · Cruze · Captiva · Malibu · N300',
  },
  {
    slug: 'fiat',
    nameEn: 'Fiat & Alfa Romeo Egypt',
    nameAr: 'عائلة فيات وألفا روميو مصر',
    parentCompany: 'Stellantis Italy / Dynamics Auto Egypt',
    originEn: 'Italian / Stellantis EU',
    originAr: 'منصة فيات الإيطالية',
    platformEn: 'Tipo 1.6 E.torQ & 1.4 FIRE, Punto, Linea, 500 & 500X share Opel & Jeep components',
    platformAr: 'فيات تيبو وبونتو ولينيا و500 و500X وألفا جولييتا ببدائل أوبل وجيب وميتسوبيشي',
    descriptionEn:
      'Complete Egypt master database for Fiat (Tipo, Punto, Linea, 500, 500X, Doblo, Fiorino, Panda, Bravo) and Alfa Romeo (Giulietta, Giulia) with Opel Corsa & Jeep Renegade cross-links.',
    descriptionAr:
      'الدليل الشامل لفيات وألفا روميو في مصر (تيبو 1.6 و1.4 · بونتو · لينيا · 500 · 500X · دوبلو · ألفا جولييتا وجوليا) مع البدائل الأوروبية الموثقة.',
    brands: ['Fiat', 'Alfa Romeo'],
    photoSlug: 'fiat-tipo',
    accent: 'from-rose-700 to-red-900',
    modelsPreview: 'Tipo · Punto · Linea · 500 · 500X · Doblo · Giulietta · Giulia',
  },
];

const SYSTEM_DEF: Readonly<Record<string, FamilySystem>> = {
  filters: { id: 'filters', nameEn: 'Filters', nameAr: 'الفلاتر' },
  ignition: { id: 'ignition', nameEn: 'Ignition & Spark', nameAr: 'البوجيهات والإشعال' },
  brakes: { id: 'brakes', nameEn: 'Brakes', nameAr: 'الفرامل' },
  engine: { id: 'engine', nameEn: 'Engine & Belts', nameAr: 'المحرك والسيور' },
  cooling_ac: { id: 'cooling_ac', nameEn: 'Cooling & A/C', nameAr: 'التبريد والتكييف' },
  suspension_steering: { id: 'suspension_steering', nameEn: 'Suspension & Steering', nameAr: 'العفشة والدركسيون' },
  wipers_lighting: { id: 'wipers_lighting', nameEn: 'Wipers & Lighting', nameAr: 'المساحات والإضاءة' },
  electrical: { id: 'electrical', nameEn: 'Electrical & Sensors', nameAr: 'الكهرباء والحساسات' },
  body_wheels_fluids: { id: 'body_wheels_fluids', nameEn: 'Fluids & Service', nameAr: 'الزيوت والصيانة' },
};

function categoryToSystem(cat: string): string {
  if (cat.includes('filter')) return 'filters';
  if (cat === 'spark_plug' || cat === 'ignition_coil') return 'ignition';
  if (cat.includes('brake')) return 'brakes';
  if (['wiper', 'headlamp', 'tail_lamp', 'daytime_running_light'].some(k => cat.includes(k)) || cat.includes('bulb'))
    return 'wipers_lighting';
  if (['radiator', 'water_pump', 'thermostat', 'condenser', 'ac_compressor', 'cooling_fan', 'intercooler'].includes(cat))
    return 'cooling_ac';
  if (['shock_absorber', 'control_arm', 'stabilizer_link', 'wheel_bearing', 'tie_rod', 'cv_joint', 'steering_rack'].includes(cat))
    return 'suspension_steering';
  if (['battery', 'alternator', 'starter', 'oxygen_sensor', 'tpms_sensor', 'crank_cam_sensor'].includes(cat))
    return 'electrical';
  if (cat.includes('fluid') || cat === 'tyre' || cat === 'gearbox') return 'body_wheels_fluids';
  return 'engine';
}

function brandRegion(brand: string): DonorRegion {
  const b = canonicalBrand(brand).toLowerCase();
  if (['volkswagen', 'audi', 'skoda', 'seat', 'cupra', 'bmw', 'mercedes-benz', 'opel', 'renault', 'dacia', 'peugeot', 'citroën', 'fiat', 'land rover', 'volvo', 'mini', 'porsche'].includes(b))
    return 'European';
  if (['ford', 'chevrolet', 'buick', 'gmc', 'cadillac', 'jeep', 'dodge', 'chrysler', 'ram', 'lincoln'].includes(b))
    return 'American';
  if (['toyota', 'lexus', 'hyundai', 'kia', 'genesis', 'nissan', 'infiniti', 'mitsubishi', 'honda', 'acura', 'mazda', 'subaru', 'suzuki', 'isuzu', 'daihatsu'].includes(b))
    return 'Japanese_Korean';
  return 'Chinese';
}

function slugifyModel(brand: string, model: string): string {
  return norm(`${brand} ${model}`).replace(/\s+/g, '-');
}

function formatYearRange(years: number[]): string {
  if (!years.length) return '—';
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max ? String(min) : `${min}–${max}`;
}

function yearsFromScope(claim: Record<string, unknown>): number[] {
  const out: number[] = [];
  const my = claim.model_year;
  if (typeof my === 'number' && my >= 1980 && my <= 2035) out.push(my);
  else if (typeof my === 'string' && /^\d{4}/.test(my)) out.push(Number(my.slice(0, 4)));
  const pf = typeof claim.production_from === 'string' && /^\d{4}/.test(claim.production_from) ? Number(claim.production_from.slice(0, 4)) : null;
  const pt = typeof claim.production_to === 'string' && /^\d{4}/.test(claim.production_to) ? Number(claim.production_to.slice(0, 4)) : null;
  if (pf) out.push(pf);
  if (pt) out.push(pt);
  return out;
}

function scopeYearLabel(claim: Record<string, unknown>): string {
  const my = claim.model_year;
  if (typeof my === 'number' || (typeof my === 'string' && /^\d{4}/.test(my))) return String(my).slice(0, 4);
  const pf = typeof claim.production_from === 'string' && /^\d{4}/.test(claim.production_from) ? claim.production_from.slice(0, 4) : '';
  const pt = typeof claim.production_to === 'string' && /^\d{4}/.test(claim.production_to) ? claim.production_to.slice(0, 4) : '';
  if (pf && pt) return pf === pt ? pf : `${pf}–${pt}`;
  if (pf) return `${pf}+`;
  return '—';
}

type ClaimRow = {
  product_id: string;
  manufacturer: string;
  mpn: string;
  category: string;
  kind: string;
  claim: Record<string, unknown>;
  source: string;
};

const liveFamilyCache = new Map<string, { expiresAt: number; data: FamilyDatabase }>();
let directoryCache: { expiresAt: number; items: FamilyDirectoryItem[] } | null = null;
const CACHE_TTL_MS = 5 * 60_000;

function pickSpecPhoto(spec: FamilySpec, dir?: Awaited<ReturnType<typeof registry>>): PhotoCredit | null {
  const photos = vehiclePhotos as Record<string, PhotoCredit>;
  if (photos[spec.photoSlug]) return photos[spec.photoSlug];
  if (dir) {
    const brandSet = new Set(spec.brands.map(b => norm(canonicalBrand(b))));
    const hit = dir.models.find(m => m.photo && brandSet.has(norm(canonicalBrand(m.brand))));
    if (hit?.photo) return hit.photo as PhotoCredit;
  }
  return null;
}

async function buildLiveFamily(spec: FamilySpec): Promise<FamilyDatabase> {
  const brandSet = new Set(spec.brands.map(b => norm(canonicalBrand(b))));
  const brandList = [...brandSet];

  const [dir, rows] = await Promise.all([
    registry(),
    sqlClient`WITH active AS (SELECT sha FROM carzbot_catalog.active_release WHERE slot=1),
      matched_products AS (
        SELECT DISTINCT c.product_id
        FROM carzbot_catalog.claims c JOIN active USING(sha)
        WHERE c.kind='fitment' AND lower(trim(c.claim->>'brand')) = ANY(${brandList}::text[])
        LIMIT 260
      )
      SELECT c.product_id, c.manufacturer, c.mpn, c.category, c.kind, c.claim, c.source
      FROM matched_products mp
      JOIN carzbot_catalog.claims c USING(product_id)
      JOIN active USING(sha)
      WHERE c.kind IN ('fitment', 'oe_reference')
      ORDER BY c.product_id, c.id` as unknown as Promise<ClaimRow[]>,
  ]);

  // Group rows by product_id
  const byProduct = new Map<
    string,
    {
      id: string;
      manufacturer: string;
      mpn: string;
      category: string;
      source: string;
      fitments: { brand: string; model: string; yearLabel: string; years: number[]; engine: string; source: string }[];
      oes: { issuer: string; number: string; source: string }[];
    }
  >();

  for (const r of rows) {
    const pid = String(r.product_id);
    let entry = byProduct.get(pid);
    if (!entry) {
      entry = {
        id: pid,
        manufacturer: String(r.manufacturer),
        mpn: String(r.mpn),
        category: String(r.category),
        source: String(r.source),
        fitments: [],
        oes: [],
      };
      byProduct.set(pid, entry);
    }
    if (r.kind === 'fitment') {
      const b = canonicalBrand(String(r.claim.brand ?? '').trim());
      const m = String(r.claim.model ?? '').trim();
      if (!b || !m) continue;
      entry.fitments.push({
        brand: b,
        model: m,
        yearLabel: scopeYearLabel(r.claim),
        years: yearsFromScope(r.claim),
        engine: String(r.claim.engine_code ?? r.claim.qualifier ?? '').trim(),
        source: String(r.source),
      });
    } else if (r.kind === 'oe_reference') {
      const issuer = String(r.claim.issuer ?? '').trim();
      const num = String(r.claim.oe_number ?? '').trim();
      if (issuer && num && !/^(unknown|unresolved|n\/a)$/i.test(issuer)) {
        entry.oes.push({ issuer, number: num, source: String(r.source) });
      }
    }
  }

  // Build models inside this family + parts
  const modelMap = new Map<
    string,
    {
      slug: string;
      brand: string;
      model: string;
      years: Set<number>;
      partIds: Set<string>;
      donorKeys: Set<string>;
      photo: PhotoCredit | null;
    }
  >();

  const parts: FamilyPart[] = [];
  const usedSystems = new Set<string>();
  const uniqueDonors = new Set<string>();
  const donorsByRegion: Record<string, number> = {};

  for (const prod of byProduct.values()) {
    const familyFitments = prod.fitments.filter(f => brandSet.has(norm(f.brand)));
    if (!familyFitments.length) continue;

    const modelSlugs = new Set<string>();
    const engineCodes = new Set<string>();
    for (const f of familyFitments) {
      const slug = slugifyModel(f.brand, f.model);
      modelSlugs.add(slug);
      if (f.engine) engineCodes.add(f.engine);

      let mEntry = modelMap.get(slug);
      if (!mEntry) {
        const reg = dir.find({ brand: f.brand, model: f.model });
        const photo = (localPhoto(f.brand, f.model) ?? reg?.photo ?? null) as PhotoCredit | null;
        mEntry = {
          slug,
          brand: f.brand,
          model: f.model,
          years: new Set<number>(),
          partIds: new Set<string>(),
          donorKeys: new Set<string>(),
          photo,
        };
        modelMap.set(slug, mEntry);
      }
      for (const y of f.years) mEntry.years.add(y);
      mEntry.partIds.add(prod.id);
    }

    // All vehicles that share this exact verified product (both sister brands inside family AND external donor brands!)
    const donorMap = new Map<string, FamilyDonor>();
    for (const f of prod.fitments) {
      const dk = `${norm(f.brand)}|${norm(f.model)}`;
      if (donorMap.has(dk)) continue;
      const region = brandRegion(f.brand);
      donorMap.set(dk, {
        brand: f.brand,
        model: f.model,
        years: f.yearLabel,
        engine: f.engine,
        region,
        sharedNumber: `${prod.manufacturer} ${prod.mpn}`,
        tier: 'manufacturer_catalog',
        sourceUrl: f.source.startsWith('https://') ? f.source : prod.source,
        notes: `${prod.manufacturer} ${prod.mpn}`,
      });
      uniqueDonors.add(dk);
      donorsByRegion[region] = (donorsByRegion[region] ?? 0) + 1;
      for (const s of modelSlugs) {
        modelMap.get(s)?.donorKeys.add(dk);
      }
    }

    const catLabelAr = CATEGORY[prod.category]?.label ?? prod.category;
    const catLabelEn = prod.category
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    const sysId = categoryToSystem(prod.category);
    usedSystems.add(sysId);

    const oeNumbers = [...new Set(prod.oes.map(o => `${o.issuer} ${o.number}`))].slice(0, 16);
    const donors = [...donorMap.values()];

    parts.push({
      id: prod.id,
      system: sysId,
      category: prod.category,
      photoCategory: prod.category,
      safetySensitive: ['brake_pad', 'brake_disc', 'fuel_filter', 'shock_absorber', 'control_arm'].includes(prod.category),
      bestTier: 'manufacturer_catalog',
      nameEn: `${catLabelEn} (${prod.manufacturer} ${prod.mpn})`,
      nameAr: `${catLabelAr}`,
      position: '',
      vgvModels: [...modelSlugs],
      engineCodes: [...engineCodes].slice(0, 6),
      oemNumbers: oeNumbers,
      specs: `${prod.manufacturer} ${prod.mpn}`,
      warnings: '',
      replacements: [
        {
          brand: prod.manufacturer,
          mpn: prod.mpn,
          tier: 'manufacturer_catalog',
          sourceUrl: prod.source.startsWith('https://') ? prod.source : 'https://carzbot-demo.vercel.app',
          notes: oeNumbers.length ? `OE: ${oeNumbers.slice(0, 3).join(', ')}` : 'Published manufacturer catalog',
        },
      ],
      donors,
    });
  }

  // Sort models: photographed + most parts first
  const models: FamilyModel[] = [...modelMap.values()]
    .sort((a, b) => {
      const photoDiff = (b.photo ? 1 : 0) - (a.photo ? 1 : 0);
      if (photoDiff !== 0) return photoDiff;
      return b.partIds.size - a.partIds.size || a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model);
    })
    .map(m => ({
      slug: m.slug,
      name: `${m.brand} ${m.model}`,
      nameAr: `${m.brand} ${m.model}`,
      bodyType: m.brand,
      bodyTypeAr: m.brand,
      years: formatYearRange([...m.years]),
      markets: ['Global', 'Egypt'],
      wheelSpec: '',
      photo: m.photo,
      status: 'active',
      notesEn: '',
      notesAr: '',
      engines: [],
      gearboxes: [],
      stats: {
        parts: m.partIds.size,
        replacements: m.partIds.size,
        donors: m.donorKeys.size,
      },
    }));

  // Sort parts: highest cross-brand donor coverage first
  parts.sort((a, b) => b.donors.length - a.donors.length || b.oemNumbers.length - a.oemNumbers.length);

  const systems = Object.values(SYSTEM_DEF).filter(s => usedSystems.has(s.id));

  return {
    family: {
      id: `family:${spec.slug}`,
      slug: spec.slug,
      brand: spec.brands[0],
      nameEn: spec.nameEn,
      nameAr: spec.nameAr,
      parentCompany: spec.parentCompany,
      descriptionEn: spec.descriptionEn,
      descriptionAr: spec.descriptionAr,
      updatedAt: new Date().toISOString().slice(0, 10),
      stats: {
        models: models.length,
        partGroups: parts.length,
        replacements: parts.length,
        uniqueDonors: uniqueDonors.size,
        donorsByRegion,
        systems: systems.length,
        vehiclePhotos: models.filter(m => m.photo).length,
        partCategoryPhotos: systems.length,
      },
    },
    systems,
    models,
    parts,
    discrepancies: [],
  };
}

/**
 * Overlay live CarzBot 2.0 (`carzbot_v2`) curated_overrides + admin-approved AI extractions
 * onto a Master Family database so changes made in `/admin/review` or `/admin/parts`
 * appear immediately on `/families/[slug]` without redeploying.
 */
async function applyLiveV2Overlay(cleanSlug: string, base: FamilyDatabase): Promise<FamilyDatabase> {
  const v2 = getV2Sql();
  if (!v2) return base;

  try {
    const [overrides, approvedRows] = await Promise.all([
      v2`
        SELECT o.part_group_id, o.override_type, o.payload
        FROM carzbot_v2.curated_overrides o
        JOIN carzbot_v2.part_groups pg ON pg.id = o.part_group_id
        WHERE o.active = TRUE AND pg.family_slug = ${cleanSlug}
      ` as unknown as Promise<{ part_group_id: string; override_type: string; payload: Record<string, unknown> | null }[]>,
      v2`
        SELECT pg.id, pg.system_slug, pg.category, pg.photo_category, pg.name_en, pg.name_ar,
               pg.position, pg.specs, pg.warnings, pg.safety_sensitive, pg.best_tier,
               COALESCE(
                 json_agg(DISTINCT jsonb_build_object(
                   'brand', pn.brand, 'mpn', pn.mpn, 'tier', pn.confidence_tier,
                   'sourceUrl', pn.source_url, 'notes', pn.notes
                 )) FILTER (WHERE pn.id IS NOT NULL),
                 '[]'::json
               ) AS reps,
               COALESCE(
                 json_agg(DISTINCT jsonb_build_object(
                   'brand', vf.brand_en, 'model', vf.model_en, 'years', vf.years_label,
                   'engine', vf.engine_spec, 'region', vf.region, 'sharedNumber', vf.shared_number,
                   'tier', vf.confidence_tier, 'sourceUrl', vf.source_url, 'notes', vf.notes
                 )) FILTER (WHERE vf.id IS NOT NULL),
                 '[]'::json
               ) AS donors
        FROM carzbot_v2.part_groups pg
        LEFT JOIN carzbot_v2.part_numbers pn ON pn.part_group_id = pg.id
        LEFT JOIN carzbot_v2.vehicle_fitments vf ON vf.part_group_id = pg.id
        WHERE pg.family_slug = ${cleanSlug} AND pg.source_kind IN ('llm_approved', 'admin_manual')
        GROUP BY pg.id
        ORDER BY pg.updated_at DESC
        LIMIT 60
      ` as unknown as Promise<
        {
          id: string;
          system_slug: string;
          category: string;
          photo_category: string;
          name_en: string;
          name_ar: string;
          position: string;
          specs: string;
          warnings: string;
          safety_sensitive: boolean;
          best_tier: string;
          reps: FamilyPart['replacements'];
          donors: FamilyDonor[];
        }[]
      >,
    ]);

    if (!overrides.length && !approvedRows.length) return base;

    const suppressed = new Set<string>();
    const pinned = new Set<string>();
    const arEdits = new Map<string, string>();
    for (const o of overrides) {
      if (o.override_type === 'suppress') suppressed.add(o.part_group_id);
      else if (o.override_type === 'pin_top') pinned.add(o.part_group_id);
      else if (o.override_type === 'edit_arabic' && typeof o.payload?.name_ar === 'string' && o.payload.name_ar.trim()) {
        arEdits.set(o.part_group_id, o.payload.name_ar.trim());
      }
    }

    const allModelSlugs = base.models.map(m => m.slug);
    const liveApprovedParts: FamilyPart[] = approvedRows
      .filter(r => !suppressed.has(r.id))
      .map(r => ({
        id: r.id,
        system: r.system_slug || categoryToSystem(r.category || 'engine_assembly'),
        category: r.category || 'engine_assembly',
        photoCategory: r.photo_category || r.category || 'engine_assembly',
        safetySensitive: Boolean(r.safety_sensitive),
        bestTier: (r.best_tier as FamilyPart['bestTier']) || 'shared_oe_cross_ref',
        nameEn: r.name_en,
        nameAr: arEdits.get(r.id) ?? r.name_ar,
        position: r.position || '',
        vgvModels: allModelSlugs.slice(0, 6),
        engineCodes: [],
        oemNumbers: [],
        specs: r.specs || '',
        warnings: r.warnings || '',
        replacements: Array.isArray(r.reps) ? r.reps : [],
        donors: Array.isArray(r.donors) ? r.donors : [],
      }));

    const baseIds = new Set(base.parts.map(p => p.id));
    const merged: FamilyPart[] = [
      ...liveApprovedParts.filter(p => !baseIds.has(p.id)),
      ...base.parts
        .filter(p => !suppressed.has(p.id))
        .map(p => (arEdits.has(p.id) ? { ...p, nameAr: arEdits.get(p.id)! } : p)),
    ];

    if (pinned.size > 0) {
      merged.sort((a, b) => (pinned.has(b.id) ? 1 : 0) - (pinned.has(a.id) ? 1 : 0));
    }

    return {
      ...base,
      family: {
        ...base.family,
        stats: {
          ...base.family.stats,
          partGroups: merged.length,
        },
      },
      parts: merged,
    };
  } catch (err) {
    console.warn('Live carzbot_v2 family overlay skipped', {
      slug: cleanSlug,
      err: err instanceof Error ? err.name : 'unknown',
    });
    return base;
  }
}

export async function loadFamilyBySlug(slug: string): Promise<{
  family: FamilyDatabase;
  ownerReports: OwnerReport[];
  brands: string[];
  connectedFamilies: FamilyConnection[];
} | null> {
  const cleanSlug = slug.toLowerCase().trim();
  const staticFamily = getFamily(cleanSlug);
  const spec = FAMILY_SPECS.find(s => s.slug === cleanSlug);
  const connectedFamilies = getConnectedFamilies(cleanSlug);
  if (staticFamily) {
    const liveFamily = await applyLiveV2Overlay(cleanSlug, staticFamily);
    return {
      family: liveFamily,
      ownerReports: getFamilyOwnerReports(cleanSlug),
      brands: spec?.brands ?? liveFamily.family.brands ?? [liveFamily.family.brand],
      connectedFamilies,
    };
  }
  if (!spec) {
    // Support 100% dynamic families created directly in Neon `carzbot_v2.families` (zero code deploy!)
    const v2 = getV2Sql();
    if (!v2) return null;
    try {
      const fRows = (await v2`
        SELECT slug, name_en, name_ar, parent_company, description_en, description_ar, brands
        FROM carzbot_v2.families
        WHERE slug = ${cleanSlug} AND active = TRUE
        LIMIT 1
      `) as unknown as Array<{
        slug: string;
        name_en: string;
        name_ar: string;
        parent_company: string;
        description_en: string;
        description_ar: string;
        brands: string[];
      }>;
      const f = fRows[0];
      if (!f) return null;
      const [vehRows, pgRows] = await Promise.all([
        v2`
          SELECT model_slug, brand_en, model_en, model_ar, years_label, engine_codes, photo_url
          FROM carzbot_v2.egypt_vehicles
          WHERE family_slug = ${cleanSlug} AND active = TRUE
          ORDER BY egypt_popularity DESC, model_en ASC
          LIMIT 100
        ` as unknown as Promise<Array<{
          model_slug: string;
          brand_en: string;
          model_en: string;
          model_ar: string;
          years_label: string;
          engine_codes: string[];
          photo_url: string;
        }>>,
        v2`
          SELECT pg.id, pg.system_slug, pg.category, pg.photo_category, pg.name_en, pg.name_ar,
                 pg.position, pg.specs, pg.warnings, pg.safety_sensitive, pg.best_tier,
                 COALESCE(json_agg(DISTINCT jsonb_build_object(
                   'brand', pn.brand, 'mpn', pn.mpn, 'tier', pn.confidence_tier,
                   'sourceUrl', pn.source_url, 'notes', pn.notes
                 )) FILTER (WHERE pn.id IS NOT NULL AND pn.kind = 'aftermarket'), '[]'::json) AS reps,
                 COALESCE(array_agg(DISTINCT pn.mpn) FILTER (WHERE pn.kind = 'oem'), '{}'::text[]) AS oems,
                 COALESCE(json_agg(DISTINCT jsonb_build_object(
                   'brand', vf.brand_en, 'model', vf.model_en, 'years', vf.years_label,
                   'engine', vf.engine_spec, 'region', vf.region, 'sharedNumber', vf.shared_number,
                   'tier', vf.confidence_tier, 'sourceUrl', vf.source_url, 'notes', vf.notes
                 )) FILTER (WHERE vf.id IS NOT NULL), '[]'::json) AS donors
          FROM carzbot_v2.part_groups pg
          LEFT JOIN carzbot_v2.part_numbers pn ON pn.part_group_id = pg.id
          LEFT JOIN carzbot_v2.vehicle_fitments vf ON vf.part_group_id = pg.id
          WHERE pg.family_slug = ${cleanSlug}
          GROUP BY pg.id
          ORDER BY pg.updated_at DESC
          LIMIT 150
        ` as unknown as Promise<Array<{
          id: string;
          system_slug: string;
          category: string;
          photo_category: string;
          name_en: string;
          name_ar: string;
          position: string;
          specs: string;
          warnings: string;
          safety_sensitive: boolean;
          best_tier: string;
          reps: FamilyPart['replacements'];
          oems: string[];
          donors: FamilyDonor[];
        }>>,
      ]);
      const dynModels: FamilyModel[] = vehRows.map(v => ({
        slug: v.model_slug,
        name: v.model_en,
        nameAr: v.model_ar || v.model_en,
        bodyType: v.brand_en,
        bodyTypeAr: v.brand_en,
        years: v.years_label || '—',
        markets: ['Egypt'],
        wheelSpec: '',
        photo: v.photo_url
          ? {
              src: v.photo_url,
              author: 'CarzBot CDN',
              license: 'CC',
              licenseUrl: '',
              source: v.photo_url,
              sha1: '',
              label: v.model_en,
            }
          : null,
        status: 'active',
        notesEn: '',
        notesAr: '',
        engines: (v.engine_codes ?? []).map(code => ({
          models: [v.model_slug],
          modelLabel: v.model_en,
          code,
          cc: null,
          kw: null,
          market: 'Egypt',
          firstListing: '',
          notes: '',
          source: 'carzbot_v2',
        })),
        gearboxes: [],
        stats: { parts: pgRows.length, replacements: pgRows.length, donors: 0 },
      }));
      const usedSys = new Set<string>();
      const dynParts: FamilyPart[] = pgRows.map(r => {
        const sys = r.system_slug || categoryToSystem(r.category || 'engine_assembly');
        usedSys.add(sys);
        return {
          id: r.id,
          system: sys,
          category: r.category || 'engine_assembly',
          photoCategory: r.photo_category || r.category || 'engine_assembly',
          safetySensitive: Boolean(r.safety_sensitive),
          bestTier: (r.best_tier as FamilyPart['bestTier']) || 'shared_oe_cross_ref',
          nameEn: r.name_en,
          nameAr: r.name_ar,
          position: r.position || '',
          vgvModels: dynModels.slice(0, 6).map(m => m.slug),
          engineCodes: [],
          oemNumbers: Array.isArray(r.oems) ? r.oems : [],
          specs: r.specs || '',
          warnings: r.warnings || '',
          replacements: Array.isArray(r.reps) ? r.reps : [],
          donors: Array.isArray(r.donors) ? r.donors : [],
        };
      });
      const dynSystems = Object.values(SYSTEM_DEF).filter(s => usedSys.has(s.id));
      return {
        family: {
          family: {
            id: `family:${f.slug}`,
            slug: f.slug,
            brand: f.brands?.[0] ?? f.name_en,
            nameEn: f.name_en,
            nameAr: f.name_ar,
            parentCompany: f.parent_company,
            descriptionEn: f.description_en,
            descriptionAr: f.description_ar,
            updatedAt: new Date().toISOString().slice(0, 10),
            stats: {
              models: dynModels.length,
              partGroups: dynParts.length,
              replacements: dynParts.reduce((s, p) => s + p.replacements.length, 0),
              uniqueDonors: dynParts.reduce((s, p) => s + p.donors.length, 0),
              donorsByRegion: {},
              systems: dynSystems.length,
              vehiclePhotos: dynModels.filter(m => m.photo).length,
              partCategoryPhotos: dynSystems.length,
            },
          },
          systems: dynSystems,
          models: dynModels,
          parts: dynParts,
          discrepancies: [],
        },
        ownerReports: [],
        brands: f.brands ?? [],
        connectedFamilies: [],
      };
    } catch {
      return null;
    }
  }

  const cached = liveFamilyCache.get(cleanSlug);
  if (cached && cached.expiresAt > Date.now()) {
    return { family: cached.data, ownerReports: [], brands: spec.brands, connectedFamilies };
  }

  try {
    const data = await buildLiveFamily(spec);
    liveFamilyCache.set(cleanSlug, { expiresAt: Date.now() + CACHE_TTL_MS, data });
    return { family: data, ownerReports: [], brands: spec.brands, connectedFamilies };
  } catch (err) {
    console.warn('Live family query unavailable', { slug: cleanSlug, err: err instanceof Error ? err.name : 'unknown' });
    // Graceful empty shell so the route never crashes even without DB connectivity
    return {
      family: {
        family: {
          id: `family:${spec.slug}`,
          slug: spec.slug,
          brand: spec.brands[0],
          nameEn: spec.nameEn,
          nameAr: spec.nameAr,
          parentCompany: spec.parentCompany,
          descriptionEn: spec.descriptionEn,
          descriptionAr: spec.descriptionAr,
          updatedAt: new Date().toISOString().slice(0, 10),
          stats: {
            models: 0,
            partGroups: 0,
            replacements: 0,
            uniqueDonors: 0,
            donorsByRegion: {},
            systems: 0,
            vehiclePhotos: 0,
            partCategoryPhotos: 0,
          },
        },
        systems: [],
        models: [],
        parts: [],
        discrepancies: [],
      },
      ownerReports: [],
      brands: spec.brands,
      connectedFamilies,
    };
  }
}

export async function listAllFamiliesLive(): Promise<FamilyDirectoryItem[]> {
  if (directoryCache && directoryCache.expiresAt > Date.now()) {
    return directoryCache.items;
  }

  const staticMap = new Map(listFamilies().map(f => [f.slug, f]));
  const liveBrandStats = new Map<string, { models: number; products: number }>();
  const v2FamilyStats = new Map<string, { models: number; parts: number }>();
  let dbSpecs: FamilySpec[] = [];
  let dir: Awaited<ReturnType<typeof registry>> | undefined;

  try {
    const v2 = getV2Sql();
    const [reg, rows, v2Rows, v2FamRows] = await Promise.all([
      registry(),
      sqlClient`
      SELECT lower(trim(c.claim->>'brand')) AS brand,
             count(DISTINCT c.claim->>'model') AS models,
             count(DISTINCT c.product_id) AS products
      FROM carzbot_catalog.claims c
      JOIN carzbot_catalog.active_release a USING(sha)
      WHERE a.slot=1 AND c.kind='fitment'
      GROUP BY 1
    ` as unknown as Promise<{ brand: string; models: string | number; products: string | number }[]>,
      v2
        ? (v2`
          SELECT
            ev.family_slug,
            count(DISTINCT ev.id)::int AS models,
            COALESCE(pg.parts, 0)::int AS parts
          FROM carzbot_v2.egypt_vehicles ev
          LEFT JOIN (
            SELECT family_slug, count(*)::int AS parts
            FROM carzbot_v2.part_groups
            GROUP BY family_slug
          ) pg ON pg.family_slug = ev.family_slug
          WHERE ev.active = TRUE
          GROUP BY ev.family_slug, pg.parts
        ` as unknown as Promise<{ family_slug: string; models: number; parts: number }[]>).catch(() => [])
        : Promise.resolve([]),
      v2
        ? (v2`
          SELECT slug, name_en, name_ar, parent_company, origin_en, origin_ar,
                 platform_en, platform_ar, description_en, description_ar,
                 brands, photo_slug, accent, models_preview
          FROM carzbot_v2.families
          WHERE active = TRUE
          ORDER BY display_order ASC, slug ASC
        ` as unknown as Promise<Array<{
          slug: string;
          name_en: string;
          name_ar: string;
          parent_company: string;
          origin_en: string;
          origin_ar: string;
          platform_en: string;
          platform_ar: string;
          description_en: string;
          description_ar: string;
          brands: string[];
          photo_slug: string;
          accent: string;
          models_preview: string;
        }>>).catch(() => [])
        : Promise.resolve([]),
    ]);
    dir = reg;
    for (const r of rows) {
      liveBrandStats.set(norm(canonicalBrand(r.brand)), {
        models: Number(r.models),
        products: Number(r.products),
      });
    }
    for (const r of v2Rows) {
      v2FamilyStats.set(String(r.family_slug), {
        models: Number(r.models),
        parts: Number(r.parts),
      });
    }
    if (v2FamRows.length > 0) {
      dbSpecs = v2FamRows.map(f => ({
        slug: f.slug,
        nameEn: f.name_en,
        nameAr: f.name_ar,
        parentCompany: f.parent_company,
        originEn: f.origin_en,
        originAr: f.origin_ar,
        platformEn: f.platform_en,
        platformAr: f.platform_ar,
        descriptionEn: f.description_en,
        descriptionAr: f.description_ar,
        brands: Array.isArray(f.brands) ? f.brands : [],
        photoSlug: f.photo_slug || '',
        accent: f.accent || 'from-teal-700 to-emerald-800',
        modelsPreview: f.models_preview || '',
      }));
    }
  } catch {
    // Offline fallback uses static family stats only.
  }

  const effectiveSpecs: readonly FamilySpec[] = dbSpecs.length > 0 ? dbSpecs : FAMILY_SPECS;

  const items: FamilyDirectoryItem[] = effectiveSpecs.map(spec => {
    const staticFam = staticMap.get(spec.slug);
    const v2Stat = v2FamilyStats.get(spec.slug);
    const ownerReports = getFamilyOwnerReports(spec.slug);
    let models = 0;
    let partGroups = 0;
    let replacements = 0;

    if (staticFam) {
      models = Math.max(staticFam.stats.models, v2Stat?.models ?? 0);
      partGroups = Math.max(staticFam.stats.partGroups, v2Stat?.parts ?? 0);
      replacements = staticFam.stats.replacements;
    } else if (v2Stat) {
      models = v2Stat.models;
      partGroups = v2Stat.parts;
      replacements = v2Stat.parts;
    } else {
      for (const b of spec.brands) {
        const s = liveBrandStats.get(norm(canonicalBrand(b)));
        if (s) {
          models += s.models;
          partGroups += s.products;
          replacements += s.products;
        }
      }
    }

    return {
      slug: spec.slug,
      nameEn: spec.nameEn,
      nameAr: spec.nameAr,
      parentCompany: spec.parentCompany,
      originEn: spec.originEn,
      originAr: spec.originAr,
      platformEn: spec.platformEn,
      platformAr: spec.platformAr,
      brands: spec.brands,
      photoSlug: spec.photoSlug,
      photo: pickSpecPhoto(spec, dir),
      accent: spec.accent,
      modelsPreview: spec.modelsPreview,
      stats: {
        models,
        partGroups,
        replacements,
        ownerReports: ownerReports.length,
      },
      hasOwnerReports: ownerReports.length > 0,
      isMasterDb: Boolean(staticFam),
      connectedFamilies: getConnectedFamilies(spec.slug),
    };
  });

  directoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, items };
  return items;
}
