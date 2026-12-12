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

function polaroid({photo,paper}, index, name, x, y, width, height, angle) {
  const frame = group(angle, x + width / 2, y + height / 2);
  return [
    frame(paper, [name + '投影','#22271a'], x + 3, y + 7, width, height, {opacity:36}),
    frame(paper, [name + '白框',ivory], x, y, width, height),
    frame(photo, [index,name], x + 11, y + 12, width - 22, height - 45, {fit:'cover'})
  ];
}

const disc = {
  id:'lily-disc', name:'百合唱片与手记',
  rule:'一张草地背景铺满，左上为圆盘，右上叠两张白边相片，底部放摊开的手记和耳机。',
  slots:['背景全景','圆盘花枝','后置白边照片','前置白边照片','手记细节一','手记细节二','手记细节三','手记右页小图','手记右页大图'],
  build({photo,paper,text}) {
    const book = group(14, 362, 841);
    const dot = (x,y,size) => book(paper, ['手记圆点','#adc298'], x, y, size, size, {mask:'circle',opacity:55});
    return [
      photo(0,'背景全景',0,0,900,1200,{fit:'cover'}),
      paper('背景柔暗','#1c2c17',0,0,900,1200,{opacity:13}),
      text('Soft lily, slow moment',ivory,421,152,426,58,{...typewriter,curve:25,rotation:8,align:'left'}),
      paper('圆盘投影','#243329',153,187,272,270,{mask:'circle',opacity:43}),
      paper('唱片外缘','#bac3b8',148,180,272,272,{mask:'circle'}),
      paper('唱片盘面','#edf0e8',151,183,266,266,{mask:'circle'}),
      photo(1,'盘面花枝',155,187,258,258,{mask:'circle',fit:'cover',opacity:42}),
      paper('虹彩折光','#f6edca',153,185,262,262,{mask:'polygon',points:[[.51,.50],[.89,.14],[.98,.34],[1,.57],[.93,.76],[.84,.88]],opacity:28}),
      paper('唱片内环外缘','#cbd1c8',248,280,75,75,{mask:'circle',opacity:84}),
      paper('唱片内环','#eef0e9',251,283,69,69,{mask:'circle'}),
      paper('唱片中心圈','#c6cec3',266,298,39,39,{mask:'circle'}),
      paper('唱片中心','#f5f4ed',269,301,33,33,{mask:'circle'}),
      ...polaroid({photo,paper},2,'右上后片',666,335,157,193,14),
      ...polaroid({photo,paper},3,'右上前片',578,248,150,176,-2),
      curvedStroke(paper,'左耳机线','#ebece5',[[754,665],[764,704],[781,747],[794,807],[786,866],[751,934],[697,995],[617,1040]],3.8),
      curvedStroke(paper,'右耳机线','#e9ebe3',[[795,650],[774,696],[767,741],[775,789],[790,838],[786,883],[761,933],[712,987],[648,1037]],3.4),
      curvedStroke(paper,'耳机合线','#e2e5da',[[758,892],[745,925],[717,963],[681,998],[629,1053],[594,1080]],3.2),
      paper('左耳塞外壳','#f0f0e9',735,620,30,36,{mask:'circle',rotation:-13}),
      paper('右耳塞外壳','#f1f0ea',776,610,29,34,{mask:'circle',rotation:15}),
      paper('左耳塞短柄','#edece4',750,645,8,47,{rotation:-16}),
      paper('右耳塞短柄','#ecece5',782,636,8,45,{rotation:24}),
      paper('耳机线控','#eceee4',776,887,9,48,{rotation:31}),
      book(paper,['手记投影','#1d2917'],67,628,605,451,{opacity:42}),
      book(paper,['手记左页','#fbf9f2'],60,620,303,444),
      book(paper,['手记右页','#dad9b4'],363,620,301,444),
      book(paper,['书脊阴影','#6e705b'],358,620,8,444,{opacity:38}),
      ...[[70,656,15],[317,642,16],[296,748,13],[104,837,19],[187,824,28],[200,900,19],[255,937,11],[340,885,17],[87,1008,12]].map(([x,y,size]) => dot(x,y,size)),
      book(photo,[4,'左页照片一'],91,650,95,80,{fit:'cover'}),
      book(photo,[5,'左页照片二'],198,650,88,80,{fit:'cover'}),
      book(photo,[6,'左页照片三'],92,758,90,80,{fit:'cover'}),
      book(photo,[7,'右页上图'],405,667,215,133,{fit:'cover'}),
      book(photo,[8,'右页下图'],388,830,250,200,{fit:'cover'}),
      book(text,['FIELD NOTES',ink],111,951,129,18,{...serif,align:'left'}),
      book(text,['LATE SPRING\nLight on the lawn',ink],111,975,144,27,{...serif,align:'left'}),
      book(text,['01',ink],274,1006,34,19,{...serif,align:'left'})
    ];
  }
};

const envelope = {
  id:'lily-envelope', name:'林间信封与叠页',
  rule:'森林背景铺满，墨绿编辑页和影像页交叠，信封托住两张相片，中间放撕边便笺。',
  slots:['森林背景','左页影像','右页脚注一','右页脚注二','右页脚注三','左前白边相片','右前白边相片'],
  build({photo,paper,text,line}) {
    const greenSheet = group(8, 650, 593);
    const photoSheet = group(-14, 216, 651);
    const cream = '#f1eddb';
    return [
      photo(0,'森林背景',0,0,900,1200,{fit:'cover'}),
      paper('森林暗部','#182112',0,0,900,1200,{opacity:23}),
      paper('信封投影','#1b2018',143,928,623,272,{opacity:49}),
      paper('信封封身','#e4e1d4',136,842,621,358),
      paper('信封内页','#ece8db',137,830,619,128),
      paper('信封翻盖','#f5efe4',138,943,618,108,{mask:'polygon',points:[[0,0],[1,0],[.825,.2],[.79,.77],[.23,.77],[.17,.2]]}),
      line('信封横折痕','#bdb6a5',140,951,756,951,2),
      line('信封折痕左','#c0baaa',140,951,163,969,2),
      line('信封折痕右','#b4ac9b',730,948,756,933,2),
      paper('信封扣外','#999482',421,1135,51,51,{mask:'circle',opacity:65}),
      paper('信封扣盖','#dfdacc',421,1138,46,46,{mask:'circle'}),
      paper('信封扣芯','#827e72',438,1152,14,14,{mask:'circle'}),
      paper('信封扣高光','#f5efe1',441,1155,8,8,{mask:'circle'}),
      paper('顶部小纸签','#eadfc9',99,288,175,46,{rotation:2}),
      paper('纸签固定胶带','#d5be8d',87,296,23,28,{opacity:81}),
      text('Lily / field notes',ink,117,296,139,29,{...typewriter,align:'left'}),
      photoSheet(paper,['斜页暗边','#292c20'],19,431,329,473,{opacity:55}),
      photoSheet(paper,['左页纸底',ivory],15,425,329,468),
      photoSheet(photo,[1,'左页影像'],15,425,215,467,{fit:'cover',focusX:.4}),
      photoSheet(text,['LATE SPRING',ink],248,583,94,19,{...serif,align:'left'}),
      photoSheet(text,['A day\nheld still',ink],250,664,74,40,{...serif,align:'left'}),
      ...[[118,573,13],[180,564,17],[167,607,27],[112,630,12],[45,625,20],[63,684,12],[46,747,16]].map(([x,y,size]) =>
        photoSheet(paper,['页上白点',ivory],x,y,size,size,{mask:'circle'})),
      greenSheet(paper,['墨绿版面暗边','#213319'],438,310,425,565,{opacity:48}),
      greenSheet(paper,['墨绿版面','#526d33'],433,304,425,563),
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
      paper('便笺投影','#2a2b22',329,450,250,205,{...tornEdge(250,205),opacity:44,rotation:2}),
      paper('撕边便笺','#f4efe1',324,447,250,205,{...tornEdge(250,205),grain:true,rotation:2}),
      ...[493,513,533,553,573,593,613].map(y => line('便笺纸横线','#d7cbb4',352,y,542,y+2,1)),
      text('The garden quiets.\nA pale stem turns\ntoward the shade.\nThere is time yet.',ink,362,495,190,114,{...handwriting,align:'left',rotation:2}),
      ...polaroid({photo,paper},5,'左前白边相片',196,707,241,263,-12),
      ...polaroid({photo,paper},6,'右前白边相片',515,654,219,261,10)
    ];
  }
};

const record = {
  id:'lily-record', name:'蕨影黑胶与乐谱',
  rule:'蕨叶作全页背景，左上画五线谱，右上叠撕纸短句，左下以黑胶卡和前景重叠。',
  slots:['蕨叶背景','黑胶中心照片','底部前景'],
  build({photo,paper,text,line}) {
    const player = group(-8, 298, 699);
    const score = [[0,65],[28,105],[69,147],[114,175],[172,192],[230,197],[293,188],[356,184],[420,196],[485,221],[532,247]];
    const foreground = [[0,1],[.08,.84],[.18,.70],[.26,.62],[.33,.59],[.39,.49],[.49,.43],[.55,.44],[.61,.50],[.70,.55],[.80,.58],[.84,.55],[.88,.51],[.92,.54],[1,.63],[1,1]];
    return [
      photo(0,'蕨叶背景',0,0,900,1200,{fit:'cover'}),
      paper('蕨叶暗部','#152616',0,0,900,1200,{opacity:11}),
      ...[0,1,2,3,4].map(index => curvedStroke(paper, '五线谱 ' + (index + 1), '#f4f3e7',
        score.map(([x,y]) => [x,y + index * (15 - .009 * x)]), 2.7, 93)),
      ...[[28,123,-33],[112,210,-17],[188,241,10],[273,196,-7],[357,225,15],[418,234,-13],[480,255,19]]
        .flatMap(([x,y,angle]) => [
          paper('音符符头','#f6f4e7',x,y,11,7,{mask:'circle',rotation:angle}),
          line('音符符杆','#f6f4e7',x+10,y+3,x+8,y-22,2.4),
          line('音符符尾','#f6f4e7',x+8,y-22,x+16,y-15,2.2)
        ]),
      paper('撕纸背影','#272e20',504,117,365,285,{...tornEdge(365,285),rotation:8,opacity:58}),
      paper('撕纸文字底',ivory,501,108,365,285,{...tornEdge(365,285),rotation:8,grain:true}),
      ...[156,183,210,237,264,291,318,345].map(y => line('便笺细横线','#dfdccf',538,y,836,y+33,1)),
      text('Past the ferns,\na little light waits.\nThe petals turn\nwithout a sound.',ink,534,165,302,161,{...typewriter,rotation:8}),
      player(paper,['黑胶卡背影','#20211e'],143,405,344,606,{...tornEdge(344,606),opacity:57}),
      player(paper,['黑胶卡撕纸外边','#f7f3e9'],134,395,344,606,tornEdge(344,606)),
      player(paper,['黑胶卡底板','#555750'],150,415,312,561,{mask:'polygon',points:[[.01,.045],[.04,.012],[.96,.012],[.99,.045],[.99,.955],[.96,.99],[.04,.99],[.01,.955]],grain:true}),
      player(paper,['收藏标记一','#d9d4be'],263,453,29,29,{mask:'circle',opacity:75}),
      player(paper,['收藏标记二','#8f9b7e'],291,450,33,33,{mask:'circle',opacity:82}),
      player(paper,['收藏标记三','#baaa89'],325,457,25,25,{mask:'circle',opacity:74}),
      player(text,['FIELD RECORDING','#ddd9c9'],204,500,209,18,{...sans}),
      player(paper,['黑胶外圈','#191a17'],187,541,241,241,{mask:'circle'}),
      player(paper,['盘面纹路一','#292a25'],191,545,233,233,{mask:'circle'}),
      player(paper,['盘面纹路二','#1e201a'],198,552,219,219,{mask:'circle'}),
      player(paper,['盘面纹路三','#272820'],206,560,203,203,{mask:'circle'}),
      player(paper,['唱片标签底','#edebde'],228,582,159,159,{mask:'circle'}),
      player(photo,[1,'黑胶中心照片'],230,584,155,155,{mask:'circle',fit:'cover'}),
      player(text,['Near the green','#f3efdf'],177,842,207,22,{...sans,align:'left'}),
      player(text,['Side A / Spring','#c2bda9'],177,869,193,17,{...sans,align:'left'}),
      player(paper,['播放进度槽','#898d81'],177,905,235,2),
      player(paper,['播放进度','#efe9d9'],177,905,91,2),
      player(paper,['播放进度点','#efe9d9'],264,902,8,8,{mask:'circle'}),
      photo(2,'底部前景',69,675,831,525,{mask:'polygon',points:foreground,fit:'cover',focusY:.75})
    ];
  }
};

export const lilyEditorial = [disc, envelope, record];
