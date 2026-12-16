import 'server-only';
import type {ResearchProduct} from './research-preview';

// Public builds have no access to the internal research workspace.
export const previewEnabled = () => false;
export function previewProducts(_localFallback = false): ResearchProduct[] { void _localFallback; return []; }
export function previewVehicleNames(_localFallback = false): {brand:string;model:string}[] { void _localFallback; return []; }
