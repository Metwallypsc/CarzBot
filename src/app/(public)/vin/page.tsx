import type { Metadata } from 'next';
import { VinDecoder } from '@/components/vin-decoder';

export const metadata: Metadata = {
  title: 'VIN Decoder & OEM Parts Lookup | CarzBot',
  description:
    'Decode 17-character VINs and Japanese chassis frames, inspect OEM catalogue coverage, and jump straight to verified replacement parts on CarzBot.',
};

export default function VinPage() {
  return <VinDecoder />;
}
