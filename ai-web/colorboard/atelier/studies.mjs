// Attachment to parent centre in parent widths/heights, width as fraction of parent.
export const anchors = {
 float:[0,.003,-.225,.407],banner:[0,0,.311,.56],
 upper:[0,-.012,-.165,.542],lower:[0,-.012,.22,.553]
};
export const transparentRoles = {float:1,foreground:2};
export const studies = {
 version: 2,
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
