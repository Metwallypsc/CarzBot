import type { Metadata } from 'next';
import { VinDecoder } from '@/components/vin-decoder';
import { resolveOemCompatibles } from '@/lib/search/oem-compatibles';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'VIN Decoder & OEM Cross-Reference | CarzBot',
  description:
    'Decode 17-character VINs for free using official vehicle specifications, or cross-reference any OEM part number to verified equivalents, dimensions, and compatible cars.',
};

export default async function VinPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; part?: string }>;
}) {
  const sp = await searchParams;
  const initialTab = sp.tab === 'oem' ? 'oem' : 'vin';
  const initialPart = typeof sp.part === 'string' ? sp.part.trim() : '';
  const initialOemResult =
    initialTab === 'oem' && initialPart.length >= 4
      ? await resolveOemCompatibles(initialPart).catch(() => null)
      : null;

  return (
    <VinDecoder
      initialTab={initialTab}
      initialPart={initialPart}
      initialOemResult={initialOemResult}
    />
  );
}
