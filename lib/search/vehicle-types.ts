export type VehicleInfo = {
  brand:string;
  model:string;
  parent:string|null;
  years:{year:number;origin:'Egypt'|'vPIC';source:string}[];
  filterYears:number[];
  generations:{generation:string;start:number;end:number|null;label:string}[];
  history?:{generation:string;start:number;end:number|null;kind:string;market:string;source:string}[];
  photo?:{src:string;author:string;license:string;licenseUrl:string;source:string};
};
