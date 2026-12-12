const cream = '#f7f5ea';
const shade = '#10180e';
const fullBleed = [0, 0, 900, 1200];

const springLines = [
  {copy: 'Take the afternoon slowly.', start: [43, 25], width: 312, angle: 96},
  {copy: 'The path is warm again.', start: [66, 18], width: 320, angle: 86},
  {copy: 'Somewhere the garden is waking.', start: [92, 18], width: 365, angle: 77},
  {copy: 'Carry something bright home.', start: [124, 18], width: 352, angle: 66},
  {copy: 'Follow the stems toward the light.', start: [164, 18], width: 360, angle: 54, curve: 18},
  {copy: 'All the green we waited for.', start: [218, 17], width: 325, angle: 47, curve: 24},
  {copy: 'A small beginning.', start: [264, 23], width: 220, angle: 35, curve: 22},
  {copy: 'Let spring in.', start: [300, 25], width: 172, angle: 20, curve: 12}
];

const clockWords = [
  ['Rest', 459, 458, 'frame-geist'],
  ['One', 556, 476, 'frame-geist'],
  ['Dream', 627, 527, 'frame-geist'],
  ['Three', 654, 593, 'frame-geist'],
  ['Lily', 626, 654, 'courier-prime'],
  ['Five', 555, 713, 'frame-geist'],
  ['Six', 462, 736, 'frame-hedvig'],
  ['Seven', 366, 718, 'frame-hedvig'],
  ['Eight', 298, 664, 'frame-hedvig'],
  ['Nine', 270, 598, 'frame-hedvig'],
  ['Ten', 297, 528, 'frame-hedvig'],
  ['Eleven', 358, 478, 'frame-hedvig']
];

export const lilyGraphic = [
  {
    id: 'lily-rays',
    name: '春日放射字',
    rule: '一张满版照片，主角在右下。细白文字从左上沿不同角度展开。',
    slots: ['满版主照片'],
    build({photo, paper, text}) {
      return [
        photo(0, '满版主照片', ...fullBleed, {focusX: .54, focusY: .54}),
        paper('文字区底色', shade, ...fullBleed, {opacity: 11}),
        ...springLines.map(({copy, start, width, angle, curve}) => {
          const radians = angle * Math.PI / 180;
          const centerX = start[0] + Math.cos(radians) * width / 2;
          const centerY = start[1] + Math.sin(radians) * width / 2;
          return text(copy, cream, centerX - width / 2, centerY - 13, width, 26, {
            font: 'frame-geist', align: 'left', rotation: angle, curve
          });
        })
      ];
    }
  },
  {
    id: 'lily-bloom',
    name: '林间悬花',
    rule: '背景铺满，主体浮在上方，短诗居中，下方放一张横幅照片。主体位适合透明底图片。',
    slots: ['林道或树林背景', '透明底主体', '下方横幅照片'],
    build({photo, paper, text}) {
      return [
        photo(0, '林间背景', ...fullBleed, {focusX: .53, focusY: .52}),
        paper('暗调衬层', shade, ...fullBleed, {opacity: 15}),
        photo(1, '浮空主体', 270, 150, 366, 360, {fit: 'contain'}),
        text('The lily stands straight and graceful.\nIt blooms for itself,\nnot for applause.\nLight falls on its smooth surface,\nand stillness becomes its\nmost powerful charm.', cream,
          193, 579, 520, 137, {font: 'courier-prime', align: 'center'}),
        photo(2, '下方横幅照片', 198, 804, 504, 338, {focusX: .48, focusY: .53})
      ];
    }
  },
  {
    id: 'lily-clock',
    name: '花间时钟',
    rule: '一张满版照片，围绕主体摆放十二处独立字标，再叠放黄白指针。',
    slots: ['满版主照片'],
    build({photo, paper, text, line}) {
      return [
        photo(0, '满版主照片', ...fullBleed, {focusX: .48, focusY: .54}),
        paper('暗调衬层', shade, ...fullBleed, {opacity: 11}),
        ...clockWords.map(([word, centerX, centerY, font]) =>
          text(word, cream, centerX - 77, centerY - 21, 154, 42, {font, align: 'center'})),
        line('黄色长针', '#e3c83a', 459, 598, 387, 691, 4),
        line('黄色短针', '#f1cc36', 459, 598, 484, 654, 8),
        line('白色指针', '#eeeadd', 459, 598, 532, 672, 5),
        paper('指针轴心', '#efe5ac', 452, 591, 14, 14, {mask: 'circle'})
      ];
    }
  },
  {
    id: 'lily-diptych',
    name: '慢时双联',
    rule: '环境照铺满，两张横幅沿同一中轴排列，顶部放一行等宽白字。',
    slots: ['树林或小径背景', '上方横幅照片', '下方横幅照片'],
    build({photo, paper, text}) {
      return [
        photo(0, '环境背景', ...fullBleed, {focusX: .52, focusY: .52, blur:4}),
        paper('背景暗调', shade, ...fullBleed, {opacity: 18}),
        text('Pure, unrushed, alive', cream, 196, 118, 495, 37, {
          font: 'courier-prime', align: 'center'
        }),
        photo(1, '上方横幅照片', 195, 223, 488, 358, {focusX: .52, focusY: .49}),
        photo(2, '下方横幅照片', 190, 681, 498, 366, {focusX: .49, focusY: .48})
      ];
    }
  }
];
