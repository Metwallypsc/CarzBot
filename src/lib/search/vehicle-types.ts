export type VehicleInfo = {
  brand:string;
  model:string;
  providers?:string[];
  catalogYears?:{year:number;products:number}[];
  parent:string|null;
  groupBrands?:string[];
  years:{year:number;origin:'Egypt'|'vPIC'|'NRCan';source:string;powertrains?:string[]}[];
  filterYears:number[];
  generations:{generation:string;start:number;end:number|null;label:string}[];
  history?:{generation:string;start:number;end:number|null;kind:string;market:string;source:string}[];
  photo?:{src:string;author:string;license:string;licenseUrl:string;source:string};
};

export function vehicleLabel(brand:string,model:string){
 const name=model.replace(/\bONE\b/gi,'One').replace(/\bPLUS\b/gi,'Plus');
 if(brand==='MG'&&/^MG\d/i.test(name))return name;
 return name.toLowerCase().startsWith(brand.toLowerCase()+' ')?name:brand+' '+name;
}
