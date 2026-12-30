const ivory = '#f8f5ed';
const ink = '#37352d';
const typewriter = {font:'courier-prime'};
const handwriting = {font:'caveat'};
const serif = {font:'frame-hedvig'};
const sans = {font:'frame-geist'};

function group(angle, centerX, centerY) {
  const radians = angle * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return (draw, args, x, y, width, height, props = {}) => {
    const dx = x + width / 2 - centerX;
    const dy = y + height / 2 - centerY;
    return draw(...args, centerX + dx * cos - dy * sin - width / 2,
      centerY + dx * sin + dy * cos - height / 2, width, height,
      {...props, rotation:angle + (props.rotation || 0)});
  };
}

function softCorners(vertices) {
  return [vertices[0], ...vertices.slice(1).flatMap(([x,y], index) => {
    const [previousX,previousY] = vertices[index];
    return [[(3 * previousX + x) / 4,(3 * previousY + y) / 4],
      [(previousX + 3 * x) / 4,(previousY + 3 * y) / 4]];
  }), vertices.at(-1)];
}

function curvedStroke(paper, name, color, vertices, width, opacity = 100) {
  const points = softCorners(softCorners(vertices));
  const xs = points.map(([x]) => x);
  const ys = points.map(([,y]) => y);
  const left = Math.min(...xs) - width;
  const top = Math.min(...ys) - width;
  const shapeWidth = Math.max(...xs) - left + width;
  const shapeHeight = Math.max(...ys) - top + width;
  const edge = direction => points.map(([x,y], index) => {
    const previous = points[Math.max(0, index - 1)];
    const next = points[Math.min(points.length - 1, index + 1)];
    const dx = next[0] - previous[0];
    const dy = next[1] - previous[1];
    const distance = Math.hypot(dx, dy) || 1;
    const offset = direction * width / (2 * distance);
    return [(x - dy * offset - left) / shapeWidth, (y + dx * offset - top) / shapeHeight];
  });
  return paper(name, color, left, top, shapeWidth, shapeHeight,
    {mask:'polygon', points:[...edge(1), ...edge(-1).reverse()], opacity});
}

function tornEdge(width, height) {
  const tooth = [2,1,3,4,1,5,2,0,3,2,4,2,1,4,3,1,2,3,0,4,2,1,3];
  const advance = index => index / (tooth.length - 1);
  return {mask:'polygon', points:[
    ...tooth.map((depth,index) => [advance(index), (depth + 1) / height]),
    ...tooth.map((depth,index) => [1 - (depth + 1) / width, advance(index)]),
    ...tooth.map((depth,index) => [1 - advance(index), 1 - (depth + 1) / height]),
    ...tooth.map((depth,index) => [(depth + 1) / width, 1 - advance(index)])
  ]};
}

function polaroid({photo,prop,paper}, index, name, x, y, width, height, angle) {
  const frame = group(angle, x + width / 2, y + height / 2);
  return [
    frame(paper, [name + '投影','#22271a'], x + 3, y + 7, width, height, {opacity:36}),
    frame(prop, ['paper-ivory', name + '白边相纸'], x, y, width, height),
    frame(photo, [index,name], x + 11, y + 12, width - 22, height - 45, {fit:'cover'})
  ];
}

const disc = {
  id:'lily-disc', name:'百合唱片与手记',
  rule:'一张草地背景铺满，左上为圆盘，右上叠两张白边相片，底部放摊开的手记和耳机。',
  slots:['背景全景','圆盘花枝','后置白边照片','前置白边照片','手记细节一','手记细节二','手记细节三','手记右页小图','手记右页大图'],
  build(tools) { return ["shade","caption","disc","prints","phones","book"].flatMap(key=>editorialParts[key](tools).map(l=>({...l,journalPart:key})));
  }
};

const envelope = {
  id:'lily-envelope', name:'林间信封与叠页',
  rule:'森林背景铺满，墨绿编辑页和影像页交叠，信封托住两张相片，中间放撕边便笺。',
  slots:['森林背景','左页影像','右页脚注一','右页脚注二','右页脚注三','左前白边相片','右前白边相片'],
  build(tools) { return ["forest","envelope","tag","leaf","calendar","note","pair"].flatMap(key=>editorialParts[key](tools).map(l=>({...l,journalPart:key})));
  }
};

const record = {
  id:'lily-record', name:'蕨影黑胶与乐谱',
  rule:'蕨叶作全页背景，左上画五线谱，右上叠撕纸短句，左下以黑胶卡和前景重叠。',
  slots:['蕨叶背景','黑胶中心照片','底部前景'],
  build(tools) { return ["fern","score","poem","player","foreground"].flatMap(key=>editorialParts[key](tools).map(l=>({...l,journalPart:key})));
  }
};

export const lilyEditorial = [disc, envelope, record];

export const editorialParts = {
fern: ({photo,prop,paper,text,line})=>{

return [
      photo(0,'蕨叶背景',0,0,900,1200,{fit:'cover'}),
      paper('蕨叶暗部','#152616',0,0,900,1200,{opacity:11}),
]},
score: ({photo,prop,paper,text,line})=>{
    const score = [[0,65],[28,105],[69,147],[114,175],[172,192],[230,197],[293,188],[356,184],[420,196],[485,221],[532,247]];

return [
      ...[0,1,2,3,4].map(index => curvedStroke(paper, '五线谱 ' + (index + 1), '#f4f3e7',
        score.map(([x,y]) => [x,y + index * (15 - .009 * x)]), 2.7, 93)),
      ...[[28,123,-33],[112,210,-17],[188,241,10],[273,196,-7],[357,225,15],[418,234,-13],[480,255,19]]
        .flatMap(([x,y,angle]) => [
          paper('音符符头','#f6f4e7',x,y,11,7,{mask:'circle',rotation:angle}),
          line('音符符杆','#f6f4e7',x+10,y+3,x+8,y-22,2.4),
          line('音符符尾','#f6f4e7',x+8,y-22,x+16,y-15,2.2)
        ]),
]},
poem: ({photo,prop,paper,text,line})=>{

return [
      prop('paper-torn','实拍撕纸',493,104,383,295,{rotation:8}),
      text('Among noisy blooms,\nthe lily chooses subtlety.\nIts faint aroma drifts lightly,\nnot overwhelming,\njust gentle presence,\na quiet promise of peace.',ink,513,141,337,195,{...typewriter,rotation:8}),
]},
player: ({photo,prop,paper,text,line})=>{
    const player = group(-8, 298, 699);

return [
      player(paper,['黑胶卡背影','#20211e'],143,405,344,606,{...tornEdge(344,606),opacity:57}),
      player(prop,['paper-ivory','黑胶卡纸边'],134,395,344,606,tornEdge(344,606)),
      player(prop,['paper-charcoal','黑胶卡纸面'],150,415,312,561,{mask:'polygon',points:[[.01,.045],[.04,.012],[.96,.012],[.99,.045],[.99,.955],[.96,.99],[.04,.99],[.01,.955]]}),
      player(prop,['lily-close','唱片卡小相片一'],263,453,29,29,{mask:'circle'}),
      player(prop,['fern-bright','唱片卡小相片二'],285,450,33,33,{mask:'circle'}),
      player(prop,['forest-diptych','唱片卡小相片三'],312,455,25,25,{mask:'circle'}),
      player(text,['FIELD RECORDING','#ddd9c9'],204,500,209,18,{...sans}),
      player(prop,['vinyl-photo','实拍黑胶唱片'],187,541,241,241),
      player(photo,[1,'黑胶中心照片'],230,584,155,155,{mask:'circle',fit:'cover'}),
      player(text,['Near the green','#f3efdf'],177,842,207,22,{...sans,align:'left'}),
      player(text,['Side A / Spring','#c2bda9'],177,869,193,17,{...sans,align:'left'}),
      player(paper,['播放进度槽','#898d81'],177,905,235,2),
      player(paper,['播放进度','#efe9d9'],177,905,91,2),
      player(paper,['播放进度点','#efe9d9'],264,902,8,8,{mask:'circle'}),
]},
foreground: ({photo,prop,paper,text,line})=>{

return [
      photo(2,'底部前景',45,758,855,442,{mask:'rect',fit:'cover',focusY:.75})
]},
forest: ({photo,prop,paper,text})=>{
return [
      photo(0,'森林背景',0,0,900,1200,{fit:'cover'}),
      paper('森林暗部','#182112',0,0,900,1200,{opacity:23}),
]},
envelope: ({photo,prop,paper,text})=>{
return [
      prop('envelope-photo','实拍信封',130,801,644,399),
]},
tag: ({photo,prop,paper,text})=>{
return [
      prop('paper-ivory','顶部小纸签',99,288,175,46,{rotation:2}),
      paper('纸签固定胶带','#d5be8d',87,296,23,28,{opacity:81}),
      text('Lily × kkxx',ink,117,296,139,29,{...typewriter,align:'left'}),
]},
leaf: ({photo,prop,paper,text})=>{
    const photoSheet = group(-14, 216, 651);
return [
      photoSheet(paper,['斜页暗边','#292c20'],19,431,329,473,{opacity:55}),
      photoSheet(prop,['paper-ivory','左页纸底'],15,425,329,468),
      photoSheet(photo,[1,'左页影像'],15,425,215,467,{fit:'cover',focusX:.4}),
      photoSheet(text,['LATE SPRING',ink],248,583,94,19,{...serif,align:'left'}),
      photoSheet(text,['A day\nheld still',ink],250,664,74,40,{...serif,align:'left'}),
      ...[[118,573,13],[180,564,17],[167,607,27],[112,630,12],[45,625,20],[63,684,12],[46,747,16]].map(([x,y,size]) =>
        photoSheet(paper,['页上白点',ivory],x,y,size,size,{mask:'circle'})),
]},
calendar: ({photo,prop,paper,text})=>{
    const greenSheet = group(8, 650, 593);
    const cream = '#f1eddb';
return [
      greenSheet(paper,['墨绿版面暗边','#213319'],438,310,425,565,{opacity:48}),
      greenSheet(prop,['paper-olive','墨绿版面'],433,304,425,563),
      ...[
        ['WHEN DOES IT BEGIN?','In the narrow space\nbetween two breaths.',470],
        ['WHAT STAYS WITH US?','A stem, a little light,\nand the page it fell on.',598],
        ['WHO KEEPS THE HOUR?','Let the quiet part\nrun a little longer.',725]
      ].flatMap(([heading,note,x]) => [
        greenSheet(text,[heading,cream],x,333,116,13,{...serif,align:'left'}),
        greenSheet(text,[note,cream],x,358,116,30,{...serif,align:'left'})
      ]),
      ...[['11',566,486],['12',634,471],['1',704,481],['2',752,528],['3',772,588],['4',756,647]].map(([value,x,y]) =>
        greenSheet(text,[value,cream],x,y,35,27,{...serif,align:'left'})),
      greenSheet(text,['the light waits here',cream],717,616,134,20,{...serif,rotation:-90}),
      greenSheet(photo,[2,'墨绿页脚注一'],454,758,94,61,{fit:'cover'}),
      greenSheet(photo,[3,'墨绿页脚注二'],575,758,94,61,{fit:'cover'}),
      greenSheet(photo,[4,'墨绿页脚注三'],749,758,71,61,{fit:'cover'}),
]},
note: ({photo,prop,paper,text})=>{
return [
      prop('paper-torn','实拍揉皱便笺',318,443,260,218,{rotation:2}),
      text('The lily stands straight\nand graceful.\nIt blooms for itself,\nnot for applause.\nLight falls on its surface.',ink,362,483,190,126,{...handwriting,align:'left',rotation:2}),
]},
pair: ({photo,prop,paper,text})=>{
return [
      ...polaroid({photo,prop,paper},5,'左前白边相片',196,707,241,263,-12),
      ...polaroid({photo,prop,paper},6,'右前白边相片',515,654,219,261,10)
]},
shade: ({photo,prop,paper,text})=>{
return [
      photo(0,'背景全景',0,0,900,1200,{fit:'cover'}),
      paper('背景柔暗','#1c2c17',0,0,900,1200,{opacity:13}),
]},
caption: ({photo,prop,paper,text})=>{
return [
      text('Soft lily, slow moment',ivory,421,152,426,58,{...typewriter,curve:25,rotation:8,align:'left'}),
]},
disc: ({photo,prop,paper,text})=>{
return [
      prop('disc-photo','实拍 CD',148,180,277,277,{rotation:-11}),
      photo(1,'盘面花枝',188,205,195,218,{mask:'circle',fit:'cover',opacity:82,rotation:-21}),
]},
prints: ({photo,prop,paper,text})=>{
return [
      ...polaroid({photo,prop,paper},2,'右上后片',666,335,157,193,14),
      ...polaroid({photo,prop,paper},3,'右上前片',578,248,150,176,-2),
]},
phones: ({photo,prop,paper,text})=>{
return [
      prop('earphones','实拍有线耳机',613,566,228,534,{rotation:15}),
]},
book: ({photo,prop,paper,text})=>{
    const book = group(14, 362, 841);
    const dot = (x,y,size) => book(paper, ['手记圆点','#adc298'], x, y, size, size, {mask:'circle',opacity:55});
return [
      book(prop,['book-open','实拍手记书页'],46,596,637,484),
      ...[[70,656,15],[317,642,16],[296,748,13],[104,837,19],[187,824,28],[200,900,19],[255,937,11],[340,885,17],[87,1008,12]].map(([x,y,size]) => dot(x,y,size)),
      book(photo,[4,'左页照片一'],91,650,95,80,{fit:'cover'}),
      book(photo,[5,'左页照片二'],198,650,88,80,{fit:'cover'}),
      book(photo,[6,'左页照片三'],92,758,90,80,{fit:'cover'}),
      book(photo,[7,'右页上图'],405,667,215,133,{fit:'cover'}),
      book(photo,[8,'右页下图'],388,830,250,200,{fit:'cover'}),
      book(text,['FIELD NOTES',ink],111,951,129,18,{...serif,align:'left'}),
      book(text,['LATE SPRING\nLight on the lawn',ink],111,975,144,27,{...serif,align:'left'}),
      book(text,['01',ink],274,1006,34,19,{...serif,align:'left'})
]}
};
