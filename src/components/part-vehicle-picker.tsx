"use client";
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Car, CheckCircle2, Search, Sparkles } from 'lucide-react';
import { useEnglish } from './language';
import { PartVisual } from './part-visual';

export type PickerBrand = {
  id: string;
  en: string;
  ar: string;
  queryBrand: string;
  models: string[];
};

// Curated Egypt active-family brands & top-selling Egyptian models
const PICKER_BRANDS: PickerBrand[] = [
  { id: 'hyundai', en: 'Hyundai', ar: 'هيونداي', queryBrand: 'Hyundai', models: ['Elantra', 'Elantra HD', 'Elantra AD', 'Accent RB', 'Verna', 'Tucson', 'Sonata', 'Creta', 'i10', 'i30'] },
  { id: 'kia', en: 'Kia', ar: 'كيا', queryBrand: 'Kia', models: ['Cerato', 'Sportage', 'Rio', 'Sorento', 'Picanto', 'Carens'] },
  { id: 'toyota', en: 'Toyota', ar: 'تويوتا', queryBrand: 'Toyota', models: ['Corolla', 'Yaris', 'Camry', 'RAV4', 'Corolla Cross', 'Fortuner', 'Hilux'] },
  { id: 'nissan', en: 'Nissan', ar: 'نيسان', queryBrand: 'Nissan', models: ['Sunny', 'Sentra', 'Qashqai', 'Juke', 'Tiida', 'X-Trail'] },
  { id: 'renault', en: 'Renault', ar: 'رينو', queryBrand: 'Renault', models: ['Logan', 'Sandero', 'Stepway', 'Duster', 'Megane', 'Fluence', 'Kadjar'] },
  { id: 'chevrolet', en: 'Chevrolet', ar: 'شيفروليه', queryBrand: 'Chevrolet', models: ['Lanos', 'Aveo', 'Optra', 'New Optra', 'Cruze', 'Captiva', 'Malibu'] },
  { id: 'fiat', en: 'Fiat', ar: 'فيات', queryBrand: 'Fiat', models: ['Tipo', 'Punto', 'Linea', '500', '500X', 'Doblo'] },
  { id: 'peugeot', en: 'Peugeot', ar: 'بيجو', queryBrand: 'Peugeot', models: ['301', '3008', '5008', '2008', '508', '308'] },
  { id: 'citroen', en: 'Citroën', ar: 'سيتروين', queryBrand: 'Citroen', models: ['C-Elysee', 'C5 Aircross', 'C4', 'C3'] },
  { id: 'opel', en: 'Opel', ar: 'أوبل', queryBrand: 'Opel', models: ['Astra', 'Corsa', 'Insignia', 'Crossland', 'Grandland', 'Mokka'] },
  { id: 'chery', en: 'Chery', ar: 'شيري', queryBrand: 'Chery', models: ['Arrizo 5', 'Arrizo 6 Pro', 'Tiggo 3', 'Tiggo 4 Pro', 'Tiggo 7', 'Tiggo 7 Pro', 'Tiggo 8', 'Tiggo 8 Pro'] },
  { id: 'jetour', en: 'Jetour', ar: 'جيتور', queryBrand: 'Jetour', models: ['Dashing', 'X70', 'X70 Plus', 'X90', 'X90 Plus'] },
  { id: 'mg', en: 'MG', ar: 'إم جي', queryBrand: 'MG', models: ['MG5', 'MG6', 'ZS', 'HS', 'RX5', 'RX5 Plus', 'MG One', 'MG4 EV'] },
  { id: 'byd', en: 'BYD', ar: 'بي واي دي', queryBrand: 'BYD', models: ['F3', 'L3', 'Atto 3', 'Dolphin', 'Song Plus'] },
  { id: 'geely', en: 'Geely', ar: 'جيلي', queryBrand: 'Geely', models: ['Emgrand 7', 'New Emgrand', 'Coolray', 'GX3 Pro', 'Okavango'] },
  { id: 'changan', en: 'Changan', ar: 'شانجان', queryBrand: 'Changan', models: ['CS55 Plus', 'CS75 Plus', 'CS35 Plus', 'UNI-T', 'Eado Plus', 'Alsvin'] },
  { id: 'haval', en: 'Haval', ar: 'هافال', queryBrand: 'Haval', models: ['Jolion', 'H6', 'H9'] },
  { id: 'vgv', en: 'VGV', ar: 'في جي في', queryBrand: 'VGV', models: ['U70', 'U70 Pro', 'U70 Pro Plus', 'U70 Plus', 'U75', 'U75 Plus', 'VX7', 'Bolden S6', 'Bolden S7', 'Bolden S9'] },
  { id: 'vw', en: 'Volkswagen', ar: 'فولكس فاجن', queryBrand: 'Volkswagen', models: ['Golf VII', 'Tiguan', 'Passat', 'Jetta', 'Polo', 'ID.4'] },
  { id: 'skoda', en: 'Skoda', ar: 'سكودا', queryBrand: 'Skoda', models: ['Octavia A7', 'Octavia A8', 'Kodiaq', 'Karoq', 'Superb', 'Fabia'] },
  { id: 'audi', en: 'Audi', ar: 'أودي', queryBrand: 'Audi', models: ['A3', 'A4', 'A6', 'Q3', 'Q5'] },
  { id: 'seat', en: 'SEAT', ar: 'سيات', queryBrand: 'SEAT', models: ['Leon', 'Ibiza', 'Ateca', 'Arona'] },
  { id: 'mitsubishi', en: 'Mitsubishi', ar: 'ميتسوبيشي', queryBrand: 'Mitsubishi', models: ['Lancer', 'Lancer Shark', 'Xpander', 'Eclipse Cross', 'Outlander', 'Attrage'] },
  { id: 'suzuki', en: 'Suzuki', ar: 'سوزوكي', queryBrand: 'Suzuki', models: ['Swift', 'Dzire', 'Ciaz', 'Baleno', 'Ertiga', 'Vitara', 'Jimny'] },
  { id: 'honda', en: 'Honda', ar: 'هوندا', queryBrand: 'Honda', models: ['Civic', 'Accord', 'CR-V', 'City', 'HR-V'] },
];

const RECENT_YEARS = ['2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016', '2015'];

export function PartVehiclePicker({
  partLabel,
  partCategory,
  onSelectVehicle,
  onChangePart,
  disabled = false,
}: {
  partLabel: string;
  partCategory?: string | null;
  onSelectVehicle: (query: string) => void;
  onChangePart?: () => void;
  disabled?: boolean;
}) {
  const en = useEnglish();
  const [selectedBrand, setSelectedBrand] = useState<PickerBrand | null>(null);
  const [brandFilter, setBrandFilter] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [customCar, setCustomCar] = useState('');

  const filteredBrands = useMemo(() => {
    const f = brandFilter.trim().toLowerCase();
    if (!f) return PICKER_BRANDS;
    return PICKER_BRANDS.filter(
      b =>
        b.en.toLowerCase().includes(f) ||
        b.ar.toLowerCase().includes(f) ||
        b.models.some(m => m.toLowerCase().includes(f))
    );
  }, [brandFilter]);

  const modelsToShow = selectedBrand ? selectedBrand.models : [];

  function submitModel(brand: PickerBrand, model: string) {
    const prefix = model.toLowerCase().startsWith(brand.queryBrand.toLowerCase())
      ? model
      : `${brand.queryBrand} ${model}`;
    const full = [partLabel, prefix, selectedYear].filter(Boolean).join(' ');
    onSelectVehicle(full);
  }

  return (
    <section
      aria-label={en ? 'Choose your car brand and model' : 'اختار ماركة وموديل عربيتك'}
      className="cb-fade-up mt-4 overflow-hidden rounded-3xl border border-teal-200 bg-white p-5 shadow-sm sm:p-6"
    >
      {/* Layer 1 -> Layer 2 progress bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          {partCategory && <PartVisual category={partCategory} label={partLabel} size="sm" />}
          <div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
                <CheckCircle2 size={13} aria-hidden />
                {en ? `1. ${partLabel}` : `١. ${partLabel}`}
              </span>
              <span className="text-slate-300">→</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-900 px-2.5 py-0.5 text-white">
                <Sparkles size={12} aria-hidden />
                {en ? '2. Pick your car' : '٢. اختار عربيتك'}
              </span>
            </div>
            <h3 className="mt-1.5 text-base font-black text-slate-950 sm:text-lg">
              {selectedBrand
                ? en
                  ? `Which ${selectedBrand.en} model do you drive?`
                  : `أنهي موديل ${selectedBrand.ar}؟`
                : en
                  ? `Which car brand is this ${partLabel} for?`
                  : `عربيتك براند إيه عشان نجيبلك ${partLabel} الصح؟`}
            </h3>
          </div>
        </div>

        {onChangePart && (
          <button
            type="button"
            onClick={onChangePart}
            className="text-xs font-bold text-teal-800 underline underline-offset-4 hover:text-teal-950"
          >
            {en ? 'Change part' : 'تغيير القطعة'}
          </button>
        )}
      </div>

      {/* Step 2A: Brand Picker */}
      {!selectedBrand ? (
        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={brandFilter}
              onChange={e => setBrandFilter(e.target.value)}
              placeholder={en ? 'Filter brand (e.g. VGV, Jetour, Hyundai, MG)...' : 'ابحث عن البراند (مثلاً VGV، جيتور، هيونداي، إم جي)...'}
              aria-label={en ? 'Filter car brands' : 'تصفية البراندات'}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pe-3 ps-10 text-sm text-slate-950 outline-none focus:border-teal-600 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {filteredBrands.map(b => (
              <button
                key={b.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setSelectedBrand(b);
                }}
                className="cb-pill flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-start text-sm font-extrabold text-slate-900 hover:border-teal-600 hover:bg-teal-50/60 hover:text-teal-950 disabled:opacity-50"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Car size={16} className="shrink-0 text-teal-700" aria-hidden />
                  <span className="truncate">{en ? b.en : b.ar}</span>
                </span>
                {en ? <ArrowRight size={14} className="shrink-0 text-slate-400" /> : <ArrowLeft size={14} className="shrink-0 text-slate-400" />}
              </button>
            ))}
          </div>

          {/* Fallback if user drives another brand not listed above */}
          <form
            className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
            onSubmit={e => {
              e.preventDefault();
              if (customCar.trim()) onSelectVehicle(`${partLabel} ${customCar.trim()}`);
            }}
          >
            <input
              type="text"
              value={customCar}
              onChange={e => setCustomCar(e.target.value)}
              placeholder={en ? 'Another car? Type brand & model here...' : 'عربية تانية؟ اكتب البراند والموديل هنا...'}
              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              disabled={!customCar.trim() || disabled}
              className="h-10 rounded-xl bg-[#103f39] px-4 text-xs font-extrabold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {en ? 'Search' : 'ابحث'}
            </button>
          </form>
        </div>
      ) : (
        /* Step 2B: Model Picker + Optional Year */
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedBrand(null);
                setSelectedYear('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              {en ? <ArrowLeft size={13} /> : <ArrowRight size={13} />}
              {en ? 'All brands' : 'كل البراندات'}
            </button>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
              <span>{en ? 'Year (optional):' : 'السنة (اختياري):'}</span>
              <select
                value={selectedYear}
                onChange={e => setSelectedYear(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-teal-600"
              >
                <option value="">{en ? 'Any year' : 'أي سنة'}</option>
                {RECENT_YEARS.map(y => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {modelsToShow.slice(0, 24).map(model => (
              <button
                key={model}
                type="button"
                disabled={disabled}
                onClick={() => submitModel(selectedBrand, model)}
                dir="ltr"
                className="cb-pill rounded-2xl border border-teal-900/15 bg-teal-50/40 px-3.5 py-3 text-center text-sm font-extrabold text-teal-950 hover:border-teal-700 hover:bg-[#103f39] hover:text-white disabled:opacity-50"
              >
                {model}
              </button>
            ))}
          </div>

          {modelsToShow.length > 24 && (
            <label className="block text-xs font-bold text-slate-600">
              {en ? `More ${selectedBrand.en} models (${modelsToShow.length})` : `موديلات ${selectedBrand.ar} إضافية (${modelsToShow.length})`}
              <select
                value=""
                disabled={disabled}
                onChange={e => {
                  if (e.target.value) submitModel(selectedBrand, e.target.value);
                }}
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900"
              >
                <option value="" disabled>
                  {en ? 'Select a model…' : 'اختار الموديل…'}
                </option>
                {modelsToShow.map(model => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </section>
  );
}
