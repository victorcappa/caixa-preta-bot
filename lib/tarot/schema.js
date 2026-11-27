const string = { type: "string" };
const paragraph={type:"array",minItems:1,maxItems:3,items:{type:"object",additionalProperties:false,required:["text","elementIds"],properties:{text:string,elementIds:{type:"array",items:string}}}};
export const tarotResponseSchema={type:"object",additionalProperties:false,required:["observation","interpretation","association"],properties:{observation:paragraph,interpretation:paragraph,association:paragraph}};
export const tarotFinalResponseSchema={...tarotResponseSchema,required:[...tarotResponseSchema.required,"sceneIds"],properties:{...tarotResponseSchema.properties,sceneIds:{type:"array",minItems:2,maxItems:4,items:{type:"integer",enum:[7,8,9,10,11,12,13,14,15]}}}};
