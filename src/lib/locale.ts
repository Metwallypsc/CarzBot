import 'server-only';
import { cookies } from 'next/headers';
import { translator } from './translate';
export async function getEnglish(){return (await cookies()).get('carzbot-language')?.value==='en';}
export async function getText(){return translator(await getEnglish());}
