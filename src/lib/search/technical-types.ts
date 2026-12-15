export type Measurement={
 category:string;maker:string;mpn:string;mm:number[];thread:string;extra:string;source:string;
};
export type SupplierRow={
 maker:string;mpn:string;category:string;models:string[];engine:string;source:string;
 mm:number[];dimensionsSource:string;
 others:{brand:string;model:string;variant:string;source:string}[];
};
export type EngineRecord={
 model:string;code:string;cc:number|null;kw:number|null;market:string;start:string;extra:string;peer:string;source:string;
};
