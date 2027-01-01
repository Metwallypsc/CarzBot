"use client";
import { useState } from 'react';
import Link from 'next/link';
import {
  Car,
  ChevronDown,
  HelpCircle,
  Layers,
  Search,
  Zap,
} from 'lucide-react';
import { useEnglish } from './language';
import { measure } from './measurement';
import { brandArabic } from '@/lib/catalog';

type GenOption = {
  labelEn: string;
  labelAr: string;
  token: string;
};

type CarModelOption = {
  en: string;
  ar: string;
  query: string;
  gens: GenOption[];
};

type BrandGroup = {
  id: string;
  en: string;
  ar: string;
  models: CarModelOption[];
};

const QUICK_OPTIONS: BrandGroup[] = [
  {
    id: 'hyundai-kia',
    en: 'Hyundai & Kia',
    ar: 'هيونداي وكيا',
    models: [
      {
        en: 'Elantra', ar: 'إلنترا', query: 'Hyundai Elantra',
        gens: [
          { labelEn: 'CN7 (2021–2026)', labelAr: 'CN7 (2021–2026)', token: 'CN7' },
          { labelEn: 'AD (2016–2020)', labelAr: 'AD (2016–2020)', token: 'AD' },
          { labelEn: 'MD (2012–2016)', labelAr: 'MD (2012–2016)', token: 'MD' },
          { labelEn: 'HD (2007–2024)', labelAr: 'HD جمل', token: 'HD' },
        ],
      },
      {
        en: 'Accent RB', ar: 'أكسنت RB', query: 'Hyundai Accent RB',
        gens: [
          { labelEn: '2012–2026', labelAr: '2012–2026', token: '2020' },
        ],
      },
      {
        en: 'Verna', ar: 'فيرنا', query: 'Hyundai Verna',
        gens: [
          { labelEn: '2004–2019', labelAr: '2004–2019', token: '2015' },
        ],
      },
      {
        en: 'Tucson', ar: 'توسان', query: 'Hyundai Tucson',
        gens: [
          { labelEn: 'NX4 (2021–2026)', labelAr: 'NX4 الشكل الجديد (2021+)', token: 'NX4 2023' },
          { labelEn: 'TL (2016–2020)', labelAr: 'TL (2016–2020)', token: 'TL 2019' },
        ],
      },
      {
        en: 'Cerato', ar: 'كيا سيراتو', query: 'Kia Cerato',
        gens: [
          { labelEn: 'Grand BD (2019–2025)', labelAr: 'جراند سيراتو BD (2019+)', token: 'BD 2021' },
          { labelEn: 'K3 YD (2014–2018)', labelAr: 'K3 YD (2014–2018)', token: 'YD 2016' },
          { labelEn: 'TD (2010–2013)', labelAr: 'TD (2010–2013)', token: 'TD 2012' },
        ],
      },
      {
        en: 'Sportage', ar: 'كيا سبورتاج', query: 'Kia Sportage',
        gens: [
          { labelEn: 'NQ5 (2022–2026)', labelAr: 'NQ5 الشكل الجديد (2022+)', token: 'NQ5 2024' },
          { labelEn: 'QL (2016–2021)', labelAr: 'QL (2016–2021)', token: 'QL 2019' },
          { labelEn: 'SL (2011–2015)', labelAr: 'SL (2011–2015)', token: 'SL 2014' },
        ],
      },
    ],
  },
  {
    id: 'toyota-lexus',
    en: 'Toyota',
    ar: 'تويوتا',
    models: [
      {
        en: 'Corolla', ar: 'كورولا', query: 'Toyota Corolla',
        gens: [
          { labelEn: 'E210 (2019–2026)', labelAr: 'E210 الشكل الجديد (2019+)', token: 'E210 2022' },
          { labelEn: 'E170 (2014–2018)', labelAr: 'E170 (2014–2018)', token: 'E170 2016' },
          { labelEn: 'E150 (2008–2013)', labelAr: 'E150 (2008–2013)', token: 'E150 2011' },
          { labelEn: 'E120 (2001–2007)', labelAr: 'E120 جمل (2001–2007)', token: 'E120 2006' },
        ],
      },
      {
        en: 'Yaris', ar: 'ياريس', query: 'Toyota Yaris',
        gens: [
          { labelEn: 'XP150 (2014–2024)', labelAr: '2014–2024', token: '2018' },
          { labelEn: 'XP90 (2006–2013)', labelAr: '2006–2013', token: '2010' },
        ],
      },
      {
        en: 'RAV4', ar: 'راف 4', query: 'Toyota RAV4',
        gens: [
          { labelEn: '2019–2026', labelAr: '2019–2026', token: '2022' },
          { labelEn: '2013–2018', labelAr: '2013–2018', token: '2016' },
        ],
      },
      {
        en: 'Fortuner', ar: 'فورتشنر', query: 'Toyota Fortuner',
        gens: [
          { labelEn: '2016–2026', labelAr: '2016–2026', token: '2021' },
        ],
      },
    ],
  },
  {
    id: 'nissan-renault',
    en: 'Nissan & Renault',
    ar: 'نيسان ورينو',
    models: [
      {
        en: 'Nissan Sunny', ar: 'نيسان صني', query: 'Nissan Sunny',
        gens: [
          { labelEn: 'N17 (2013–2026)', labelAr: 'N17 الشكل الجديد (2013+)', token: 'N17 2022' },
          { labelEn: 'N16 (2000–2012)', labelAr: 'N16 سوبر صالون (2000–2012)', token: 'N16 2010' },
        ],
      },
      {
        en: 'Nissan Sentra', ar: 'نيسان سنترا', query: 'Nissan Sentra',
        gens: [{ labelEn: 'B17 (2015–2026)', labelAr: '2015–2026', token: '2020' }],
      },
      {
        en: 'Nissan Qashqai', ar: 'نيسان قشقاي', query: 'Nissan Qashqai',
        gens: [
          { labelEn: 'J12 (2022–2026)', labelAr: 'J12 (2022+)', token: 'J12 2023' },
          { labelEn: 'J11 (2014–2021)', labelAr: 'J11 (2014–2021)', token: 'J11 2019' },
          { labelEn: 'J10 (2008–2013)', labelAr: 'J10 (2008–2013)', token: 'J10 2012' },
        ],
      },
      {
        en: 'Renault Logan', ar: 'رينو لوجان', query: 'Renault Logan',
        gens: [{ labelEn: '2014–2024', labelAr: '2014–2024', token: '2019' }],
      },
      {
        en: 'Renault Duster', ar: 'رينو داستر', query: 'Renault Duster',
        gens: [
          { labelEn: '2019–2026', labelAr: '2019–2026', token: '2021' },
          { labelEn: '2012–2018', labelAr: '2012–2018', token: '2016' },
        ],
      },
      {
        en: 'Renault Megane', ar: 'رينو ميجان', query: 'Renault Megane',
        gens: [{ labelEn: 'Mk4 (2017–2025)', labelAr: '2017–2025', token: '2020' }],
      },
    ],
  },
  {
    id: 'vag',
    en: 'VW · Skoda · SEAT · Audi',
    ar: 'فولكس وسكودا وسيات وأودي',
    models: [
      {
        en: 'Skoda Octavia', ar: 'سكودا أوكتافيا', query: 'Skoda Octavia',
        gens: [
          { labelEn: 'A8 (2021–2026)', labelAr: 'A8 (2021+)', token: 'A8 2022' },
          { labelEn: 'A7 (2014–2020)', labelAr: 'A7 (2014–2020)', token: 'A7 2018' },
          { labelEn: 'A5 (2005–2013)', labelAr: 'A5 فانتازيا (2005–2013)', token: 'A5 2011' },
        ],
      },
      {
        en: 'VW Golf', ar: 'فولكس جولف', query: 'Volkswagen Golf',
        gens: [
          { labelEn: 'Golf VII (2013–2020)', labelAr: 'جولف 7 (2013–2020)', token: 'VII 2017' },
          { labelEn: 'Golf VIII (2021–2026)', labelAr: 'جولف 8 (2021+)', token: 'VIII 2022' },
        ],
      },
      {
        en: 'VW Tiguan', ar: 'فولكس تيجوان', query: 'Volkswagen Tiguan',
        gens: [{ labelEn: 'Mk2 (2017–2024)', labelAr: '2017–2024', token: '2020' }],
      },
      {
        en: 'VW Passat', ar: 'فولكس باسات', query: 'Volkswagen Passat',
        gens: [{ labelEn: 'B8 (2015–2023)', labelAr: 'B8 (2015–2023)', token: '2019' }],
      },
      {
        en: 'SEAT Leon', ar: 'سيات ليون', query: 'SEAT Leon',
        gens: [{ labelEn: 'Mk3 (2014–2020)', labelAr: '2014–2020', token: '2018' }],
      },
      {
        en: 'Skoda Kodiaq', ar: 'سكودا كودياك', query: 'Skoda Kodiaq',
        gens: [{ labelEn: '2018–2026', labelAr: '2018–2026', token: '2021' }],
      },
    ],
  },
  {
    id: 'chevrolet',
    en: 'Chevrolet',
    ar: 'شيفروليه',
    models: [
      { en: 'Lanos', ar: 'لانوس', query: 'Chevrolet Lanos', gens: [{ labelEn: '2000–2020', labelAr: '2000–2020', token: '2015' }] },
      { en: 'Aveo', ar: 'أفيو', query: 'Chevrolet Aveo', gens: [{ labelEn: '2006–2020', labelAr: '2006–2020', token: '2016' }] },
      { en: 'New Optra', ar: 'نيو أوبترا', query: 'Chevrolet New Optra', gens: [{ labelEn: '2014–2023', labelAr: '2014–2023', token: '2020' }] },
      { en: 'Old Optra', ar: 'أوبترا القديم', query: 'Chevrolet Optra', gens: [{ labelEn: '2005–2013', labelAr: '2005–2013', token: '2010' }] },
      { en: 'Cruze', ar: 'كروز', query: 'Chevrolet Cruze', gens: [{ labelEn: '2010–2017', labelAr: '2010–2017', token: '2014' }] },
      { en: 'Captiva', ar: 'كابتيفا', query: 'Chevrolet Captiva', gens: [{ labelEn: '2020–2026', labelAr: '2020–2026', token: '2022' }] },
    ],
  },
  {
    id: 'fiat',
    en: 'Fiat',
    ar: 'فيات',
    models: [
      { en: 'Tipo', ar: 'تيبو', query: 'Fiat Tipo', gens: [{ labelEn: '2016–2026', labelAr: '2016–2026', token: '2021' }] },
      { en: 'Punto', ar: 'بونتو', query: 'Fiat Punto', gens: [{ labelEn: '2006–2018', labelAr: '2006–2018', token: '2014' }] },
      { en: '500X', ar: '500X', query: 'Fiat 500X', gens: [{ labelEn: '2016–2024', labelAr: '2016–2024', token: '2020' }] },
    ],
  },
  {
    id: 'stellantis',
    en: 'Peugeot · Citroën · Opel',
    ar: 'بيجو وستروين وأوبل',
    models: [
      { en: 'Peugeot 301', ar: 'بيجو 301', query: 'Peugeot 301', gens: [{ labelEn: '2013–2026', labelAr: '2013–2026', token: '2020' }] },
      { en: 'Peugeot 3008', ar: 'بيجو 3008', query: 'Peugeot 3008', gens: [{ labelEn: '2018–2025', labelAr: '2018–2025', token: '2021' }] },
      { en: 'Citroën C-Elysée', ar: 'ستروين سي إليزيه', query: 'Citroen C-Elysee', gens: [{ labelEn: '2013–2026', labelAr: '2013–2026', token: '2020' }] },
      { en: 'Opel Astra', ar: 'أوبل أسترا', query: 'Opel Astra', gens: [{ labelEn: 'J / K (2012–2022)', labelAr: '2012–2022', token: '2018' }] },
      { en: 'Opel Corsa', ar: 'أوبل كورسا', query: 'Opel Corsa', gens: [{ labelEn: '2016–2025', labelAr: '2016–2025', token: '2021' }] },
    ],
  },
  {
    id: 'mitsubishi-suzuki',
    en: 'Mitsubishi & Suzuki',
    ar: 'ميتسوبيشي وسوزوكي',
    models: [
      {
        en: 'Lancer', ar: 'لانسر', query: 'Mitsubishi Lancer',
        gens: [
          { labelEn: 'Shark EX (2008–2019)', labelAr: 'شارك (2008–2019)', token: 'Shark 2016' },
          { labelEn: 'Booma CS (2004–2013)', labelAr: 'بومة (2004–2013)', token: 'Booma 2010' },
        ],
      },
      { en: 'Xpander', ar: 'إكسباندر', query: 'Mitsubishi Xpander', gens: [{ labelEn: '2019–2026', labelAr: '2019–2026', token: '2022' }] },
      { en: 'Suzuki Swift', ar: 'سوزوكي سويفت', query: 'Suzuki Swift', gens: [{ labelEn: '2018–2026', labelAr: '2018–2026', token: '2022' }] },
      { en: 'Suzuki Dzire', ar: 'سوزوكي ديزاير', query: 'Suzuki Dzire', gens: [{ labelEn: '2018–2026', labelAr: '2018–2026', token: '2022' }] },
      { en: 'Suzuki Ciaz', ar: 'سوزوكي سياز', query: 'Suzuki Ciaz', gens: [{ labelEn: '2015–2026', labelAr: '2015–2026', token: '2021' }] },
    ],
  },
  {
    id: 'honda',
    en: 'Honda',
    ar: 'هوندا',
    models: [
      {
        en: 'Civic', ar: 'سيفيك', query: 'Honda Civic',
        gens: [
          { labelEn: '10th/11th (2016–2026)', labelAr: '2016–2026', token: '2020' },
          { labelEn: '8th FD (2006–2011)', labelAr: '2006–2011 (FD)', token: '2009' },
        ],
      },
      { en: 'City', ar: 'سيتي', query: 'Honda City', gens: [{ labelEn: '2015–2026', labelAr: '2015–2026', token: '2021' }] },
      { en: 'CR-V', ar: 'CR-V', query: 'Honda CR-V', gens: [{ labelEn: '2015–2026', labelAr: '2015–2026', token: '2020' }] },
    ],
  },
  {
    id: 'chery-jetour',
    en: 'Chery & Jetour',
    ar: 'شيري وجيتور',
    models: [
      { en: 'Chery Arrizo 5', ar: 'شيري أريزو 5', query: 'Chery Arrizo 5', gens: [{ labelEn: '2019–2026', labelAr: '2019–2026', token: '2022' }] },
      { en: 'Chery Tiggo 7 / Pro', ar: 'شيري تيجو 7 / برو', query: 'Chery Tiggo 7', gens: [{ labelEn: '2019–2026', labelAr: '2019–2026', token: '2023' }] },
      { en: 'Jetour X70', ar: 'جيتور X70', query: 'Jetour X70', gens: [{ labelEn: '2020–2026', labelAr: '2020–2026', token: '2023' }] },
      { en: 'Jetour Dashing', ar: 'جيتور داشينج', query: 'Jetour Dashing', gens: [{ labelEn: '2023–2026', labelAr: '2023–2026', token: '2024' }] },
    ],
  },
  {
    id: 'mg-saic',
    en: 'MG',
    ar: 'إم جي (MG)',
    models: [
      { en: 'MG 5', ar: 'إم جي 5', query: 'MG5', gens: [{ labelEn: '2019–2026', labelAr: '2019–2026', token: '2022' }] },
      { en: 'MG ZS', ar: 'إم جي ZS', query: 'MG ZS', gens: [{ labelEn: '2019–2026', labelAr: '2019–2026', token: '2022' }] },
      { en: 'MG HS', ar: 'إم جي HS', query: 'MG HS', gens: [{ labelEn: '2020–2026', labelAr: '2020–2026', token: '2022' }] },
      { en: 'MG 6', ar: 'إم جي 6', query: 'MG 6', gens: [{ labelEn: '2019–2026', labelAr: '2019–2026', token: '2022' }] },
    ],
  },
  {
    id: 'geely',
    en: 'Geely',
    ar: 'جيلي',
    models: [
      { en: 'Coolray', ar: 'كولراي', query: 'Geely Coolray', gens: [{ labelEn: '2021–2026', labelAr: '2021–2026', token: '2023' }] },
      { en: 'Emgrand 7', ar: 'إمجراند 7', query: 'Geely Emgrand 7', gens: [{ labelEn: '2013–2020', labelAr: '2013–2020', token: '2017' }] },
      { en: 'GX3 Pro', ar: 'GX3 برو', query: 'Geely GX3 Pro', gens: [{ labelEn: '2023–2026', labelAr: '2023–2026', token: '2024' }] },
    ],
  },
  {
    id: 'changan-gwm',
    en: 'BYD · Changan · Haval',
    ar: 'بي واي دي وشانجان وهافال',
    models: [
      { en: 'BYD F3', ar: 'بي واي دي F3', query: 'BYD F3', gens: [{ labelEn: '2010–2026', labelAr: '2010–2026', token: '2021' }] },
      { en: 'Changan CS55 Plus', ar: 'شانجان CS55 بلس', query: 'Changan CS55 Plus', gens: [{ labelEn: '2022–2026', labelAr: '2022–2026', token: '2023' }] },
      { en: 'Haval Jolion', ar: 'هافال جوليون', query: 'Haval Jolion', gens: [{ labelEn: '2021–2026', labelAr: '2021–2026', token: '2023' }] },
    ],
  },
  {
    id: 'vgv',
    en: 'VGV',
    ar: 'في جي في (VGV)',
    models: [
      { en: 'U70 Pro', ar: 'U70 برو', query: 'VGV U70 Pro', gens: [{ labelEn: '2021–2026', labelAr: '2021–2026', token: '2023' }] },
      { en: 'U75 Plus', ar: 'U75 بلس', query: 'VGV U75 Plus', gens: [{ labelEn: '2021–2026', labelAr: '2021–2026', token: '2023' }] },
      { en: 'VX7', ar: 'VX7', query: 'VGV VX7', gens: [{ labelEn: '2022–2026', labelAr: '2022–2026', token: '2023' }] },
    ],
  },
];

const ESSENTIAL_PARTS = [
  { id: 'oil_filter', en: 'Oil Filter', ar: 'فلتر زيت', qEn: 'oil filter', qAr: 'فلتر زيت' },
  { id: 'brake_pad', en: 'Brake Pads', ar: 'تيل فرامل', qEn: 'brake pads', qAr: 'تيل فرامل' },
  { id: 'air_filter', en: 'Air Filter', ar: 'فلتر هواء', qEn: 'air filter', qAr: 'فلتر هواء' },
  { id: 'cabin_filter', en: 'A/C Filter', ar: 'فلتر تكييف', qEn: 'cabin filter', qAr: 'فلتر تكييف' },
  { id: 'spark_plug', en: 'Spark Plugs', ar: 'بوجيهات', qEn: 'spark plug', qAr: 'بوجيهات' },
  { id: 'shock_absorber', en: 'Shock Absorbers', ar: 'مساعدين', qEn: 'shock absorber', qAr: 'مساعدين' },
  { id: 'water_pump', en: 'Water Pump', ar: 'طرمبة مية', qEn: 'water pump', qAr: 'طرمبة مية' },
  { id: 'all', en: 'All Parts', ar: 'كل القطع', qEn: '', qAr: '' },
];

const EVERYDAY_PROBLEMS = [
  { id: 'squeak', ar: 'الفرامل بتصفر', en: 'Brakes squeaking', partAr: 'تيل فرامل', partEn: 'Brake Pads', category: 'brake_pad' },
  { id: 'ac', ar: 'التكييف ضعيف أو فيه ريحة', en: 'Weak A/C or odor', partAr: 'فلتر تكييف', partEn: 'Cabin Filter', category: 'cabin_filter' },
  { id: 'bumps', ar: 'خبط في المطبات', en: 'Noise over bumps', partAr: 'مساعدين', partEn: 'Shock Absorbers', category: 'shock_absorber' },
  { id: 'misfire', ar: 'تنتيش أو تقطيع في السحب', en: 'Engine hesitation', partAr: 'بوجيهات', partEn: 'Spark Plugs', category: 'spark_plug' },
  { id: 'battery', ar: 'البطارية نامت', en: 'Car won’t start', partAr: 'بطارية', partEn: 'Battery', category: 'battery' },
] as const;

// Keep the existing generation and part shortcuts under their individual marques.
const BRAND_GROUPS = Array.from(QUICK_OPTIONS.flatMap(g => g.models).reduce((groups, model) => {
  const prefix = model.query.split(' ')[0];
  const brand = prefix === 'MG5' ? 'MG' : prefix === 'Citroen' ? 'Citroën' : prefix;
  const entry = groups.get(brand) ?? {id: brand, en: brand, ar: brandArabic[brand] ?? brand, models: [] as CarModelOption[]};
  entry.models.push(model);
  return groups.set(brand, entry);
}, new Map<string, BrandGroup>()).values());

type PanelMode = 'none' | 'car' | 'problem';

export function QuickCarFinder({
  onSearch,
  onPickPart,
}: {
  onSearch: (q: string) => void;
  onPickPart?: (label: string, category: string) => void;
}) {
  const en = useEnglish();
  const [panel, setPanel] = useState<PanelMode>('none');
  const [brandIdx, setBrandIdx] = useState(0);
  const [modelIdx, setModelIdx] = useState(0);
  const [genIdx, setGenIdx] = useState(0);
  const [partIdx, setPartIdx] = useState(0);

  const activeBrand = BRAND_GROUPS[brandIdx] ?? BRAND_GROUPS[0];
  const activeModel = activeBrand.models[modelIdx] ?? activeBrand.models[0];
  const activeGen = activeModel.gens[genIdx] ?? activeModel.gens[0];
  const activePart = ESSENTIAL_PARTS[partIdx] ?? ESSENTIAL_PARTS[0];
  const builtQuery = [
    activeModel.query,
    activeGen?.token ?? '',
    en ? activePart.qEn : activePart.qAr,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          aria-expanded={panel === 'car'}
          onClick={() => setPanel(panel === 'car' ? 'none' : 'car')}
          className={`cb-pill inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
            panel === 'car'
              ? 'border-[#103f39] bg-[#103f39] text-white'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:border-teal-600 hover:text-teal-950'
          }`}
        >
          <Car size={15} aria-hidden />
          <span>{en ? 'Pick your car' : 'اختار عربيتك'}</span>
          <ChevronDown size={14} className={`transition-transform ${panel === 'car' ? 'rotate-180' : ''}`} aria-hidden />
        </button>

        <button
          type="button"
          aria-expanded={panel === 'problem'}
          onClick={() => setPanel(panel === 'problem' ? 'none' : 'problem')}
          className={`cb-pill inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
            panel === 'problem'
              ? 'border-[#103f39] bg-[#103f39] text-white'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:border-teal-600 hover:text-teal-950'
          }`}
        >
          <HelpCircle size={15} aria-hidden />
          <span>{en ? "Don't know the part name?" : 'مش عارف اسم القطعة؟'}</span>
        </button>

        <Link
          href="/ev"
          className="cb-pill inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-xs font-extrabold text-slate-700 transition hover:border-emerald-600 hover:bg-emerald-50/60 hover:text-emerald-950 sm:text-sm"
        >
          <Zap size={15} className="text-emerald-700" aria-hidden />
          <span>{en ? 'Electric / Hybrid?' : 'عربية كهرباء؟'}</span>
        </Link>

        <Link
          href="/brands"
          className="cb-pill inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-xs font-extrabold text-slate-700 transition hover:border-teal-600 hover:bg-teal-50/60 hover:text-teal-950 sm:text-sm"
        >
          <Layers size={15} className="text-teal-700" aria-hidden />
          <span>{en ? 'All brands' : 'كل الماركات'}</span>
        </Link>
      </div>

      {/* On-demand Panel A: Clean 3-Step Car, Generation & Part Picker across all 14 active families */}
      {panel === 'car' && (
        <section
          aria-label={en ? 'Pick your car' : 'اختار عربيتك'}
          className="cb-fade-up mt-4 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm"
        >
          <p className="text-xs font-bold text-slate-500">
            {en ? '1. Brand & model' : '١. اختار الماركة والموديل'}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {BRAND_GROUPS.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={i === brandIdx}
                onClick={() => {
                  measure('brand', undefined, b.en);
                  setBrandIdx(i);
                  setModelIdx(0);
                  setGenIdx(0);
                }}
                className={`cb-pill rounded-full border px-3 py-1.5 text-xs font-extrabold ${
                  i === brandIdx
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-500'
                }`}
              >
                {en ? b.en : b.ar}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {activeBrand.models.map((m, i) => (
              <button
                key={m.en}
                type="button"
                aria-pressed={i === modelIdx}
                onClick={() => {
                  measure('model', undefined, activeBrand.en, m.query.replace(/^[^ ]+ /,'').replace(/^MG5$/,'MG 5'));
                  setModelIdx(i);
                  setGenIdx(0);
                }}
                className={`cb-pill inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                  i === modelIdx
                    ? 'border-teal-700 bg-teal-50 text-teal-950 ring-1 ring-teal-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                }`}
              >
                {en ? (
                  <bdi dir="ltr">{m.en}</bdi>
                ) : (
                  <>
                    <span>{m.ar}</span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      <bdi dir="ltr">({m.en})</bdi>
                    </span>
                  </>
                )}
              </button>
            ))}
          </div>

          {activeModel.gens.length > 0 && (
            <>
              <p className="mt-4 text-xs font-bold text-slate-500">
                {en ? '2. Generation / Year' : '٢. اختار الجيل أو سنة الموديل'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {activeModel.gens.map((g, i) => (
                  <button
                    key={g.token}
                    type="button"
                    aria-pressed={i === genIdx}
                    onClick={() => setGenIdx(i)}
                    className={`cb-pill rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      i === genIdx
                        ? 'border-teal-700 bg-teal-50 text-teal-950 ring-1 ring-teal-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                    }`}
                  >
                    {en ? <bdi dir="ltr">{g.labelEn}</bdi> : g.labelAr}
                  </button>
                ))}
              </div>
            </>
          )}

          <p className="mt-4 text-xs font-bold text-slate-500">
            {en ? '3. What do you need?' : '٣. محتاج قطعة إيه؟'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ESSENTIAL_PARTS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={i === partIdx}
                onClick={() => setPartIdx(i)}
                className={`cb-pill rounded-xl border px-3.5 py-2 text-xs font-bold ${
                  i === partIdx
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                }`}
              >
                {en ? p.en : p.ar}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => onSearch(builtQuery)}
              className="cb-pill inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#103f39] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-teal-800 sm:w-auto"
            >
              <Search size={16} aria-hidden />
              {en
                ? `Search ${activeModel.en} ${activePart.en}`
                : `ابحث عن ${activePart.ar} لـ ${activeModel.ar}`}
            </button>
          </div>
        </section>
      )}

      {/* On-demand Panel B: Everyday Plain-Language Problem Picker */}
      {panel === 'problem' && (
        <section
          aria-label={en ? 'Choose your symptom' : 'اختار المشكلة'}
          className="cb-fade-up mt-4 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm"
        >
          <p className="text-sm font-extrabold text-slate-900">
            {en ? 'What are you noticing in your car?' : 'إيه اللي ملاحظه في عربيتك؟'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {EVERYDAY_PROBLEMS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (onPickPart) onPickPart(en ? item.partEn : item.partAr, item.category);
                  else onSearch(en ? item.partEn : item.partAr);
                }}
                className="cb-pill inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:border-teal-600 hover:bg-teal-50 hover:text-teal-950"
              >
                <span>{en ? item.en : item.ar}</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold text-teal-800">
                  {en ? item.partEn : item.partAr}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
