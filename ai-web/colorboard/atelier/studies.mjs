// Attachment to parent centre in parent widths/heights, width as fraction of parent.
export const anchors = {
 float:[0,.003,-.225,.407],banner:[0,0,.311,.56],
 upper:[0,-.012,-.165,.542],lower:[0,-.012,.22,.553]
};
export const transparentRoles = {float:1,foreground:2};
export const studies = {
 version: 5,
 records: [
  ['album',7,[0,1,2,3,4,3,5,6,3],'shade caption disc prints phones book'],
  ['letters',6,[0,1,2,3,4,5,4],'forest envelope tag leaf calendar note pair'],
  ['sound',3,[0,1,2],'fern score poem player foreground'],
  ['corner',1,[0],'spring rays'],
  ['suspended',3,[0,1,2],'road float verse banner'],
  ['time',1,[0],'bottle flower dial hands'],
  ['vertical',3,[0,1,2],'blur title upper lower']
 ].map(([id,count,roles,parts])=>({id,count,roles,parts:parts.split(' '),enabled:true,rights:'reference-only'}))
};

// Stock roles are filled after the user's images have been assigned.
export const stockStudies = [
  {parts:'road float verse banner',roles:[0,'lily-floating',1],id:'pressed'},
  {parts:'fern score poem player foreground',roles:[0,1,'shoes-photo'],id:'listening'},
  {parts:'shade caption disc prints phones book',roles:[0,'lily-floating',1,2,'fern-bright','lily-close','lily-hand','lily-field','lily-in-grass'],id:'pages'},
  {parts:'forest envelope tag leaf calendar note pair',roles:[0,1,'lily-close','fern-bright','lily-field',2,3],id:'mail'},
  {parts:'shade caption disc prints phones book',roles:[0,'lily-floating',1,2,'fern-bright','lily-close','lily-hand',3,4],id:'details'}
].map(({parts,roles,id})=>({id,enabled:true,parts:parts.split(' '),roles,
  count:1+Math.max(...roles.filter(Number.isInteger)),rights:'reference-only'}));

// Relative clusters: leave the centre clear, bind the type and small marks to the object.
export const printStudies=[
 {id:'liner',name:'唱片内页',object:'lily-media-vinyl-photo',accent:'journal-stock-specimen-B.webp',paper:'lily-media-paper-ivory',pattern:'halftone',caption:'FIELD RECORDING   /   SIDE A',flow:'row'},
 {id:'herbarium',name:'植物档案',object:'journal-stock-specimen-T.webp',accent:'journal-stock-specimen-B.webp',paper:'lily-media-paper-charcoal',pattern:'coordinates',caption:'BOTANICAL NOTES   /   01',flow:'column'},
 {id:'transmission',name:'光盘来信',object:'lily-media-disc-photo',accent:'lily-media-earphones',paper:'lily-media-paper-ivory',pattern:'code',caption:'PLAY   /   REWIND   /   REPEAT',flow:'fan'}
];
