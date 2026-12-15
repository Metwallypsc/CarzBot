import 'server-only';
import type {ResearchProduct} from './research-preview';

// Public builds have no access to the internal research workspace.
export const previewEnabled = () => false;
export function previewProducts(): ResearchProduct[] { return []; }
export function previewVehicleNames():{brand:string;model:string}[]{return []}
