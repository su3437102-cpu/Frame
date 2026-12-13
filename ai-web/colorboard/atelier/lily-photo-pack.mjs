const photographs = [
  ['meadow-dress', '草地白裙'], ['forest-page', '树荫底片'], ['wooded-path', '林间小路'],
  ['forest-diptych', '树干与光斑'], ['fern-floor', '光下的蕨叶'], ['fern-bright', '蕨叶近景'],
  ['lily-in-grass', '草地白百合'], ['lily-outfit', '白衣与花束'], ['lily-cradle', '双手与白百合'], ['lily-field', '抱花的白衣'],
  ['lily-hand', '手持花枝'], ['lily-close', '日光百合'], ['grass-shadow', '草地人影'],
  ['paper-olive', '墨绿纸张纹理'], ['paper-ivory', '象牙纸张纹理'], ['paper-charcoal', '炭灰纸张纹理'],
  ['phone-frame', '户外手持手机'], ['clock-scene', '手持绿色玻璃瓶']
];

const cutouts = [
  ['lily-floating', '白百合抠图'], ['disc-photo', '唱片抠图'], ['earphones', '有线耳机抠图'],
  ['book-open', '摊开的书抠图'], ['envelope-photo', '旧信封抠图'], ['paper-torn', '揉皱纸片抠图'],
  ['vinyl-photo', '黑胶唱片抠图'], ['shoes-photo', '鞋与服装前景抠图']
];

export const lilyPhotoLibrary = [...photographs, ...cutouts].map(([id, name]) => ({
  id: 'lily-media-' + id, name, file: 'lily-real/' + id + '.webp',
  privateSample: ["clock-scene.webp","fern-floor.webp","forest-diptych.webp","forest-page.webp","grass-shadow.webp","lily-close.webp","lily-cradle.webp","lily-field.webp","lily-floating.webp","lily-hand.webp","lily-in-grass.webp","lily-outfit.webp","meadow-dress.webp","wooded-path.webp"].includes(id+'.webp'),
  kind: cutouts.some(([file]) => file === id) ? 'cutout' : 'source'
}));

export const lilyMediaById = new Map(lilyPhotoLibrary.map(asset => [asset.id.slice('lily-media-'.length), asset]));

const samples = {
  'lily-disc': ['meadow-dress','lily-floating','lily-field','lily-in-grass','lily-outfit',
    'lily-in-grass','lily-close','lily-hand','lily-in-grass'],
  'lily-envelope': ['forest-page','grass-shadow','lily-close','fern-bright','lily-field','lily-hand','lily-field'],
  'lily-record': ['fern-floor','lily-outfit','shoes-photo'],
  'lily-rays': ['lily-cradle'],
  'lily-bloom': ['wooded-path','lily-floating','lily-cradle'],
  'lily-clock': ['clock-scene'],
  'lily-diptych': ['forest-diptych','lily-in-grass','phone-frame']
};

export const lilySamples = new Map(Object.entries(samples).map(([id, assets]) =>
  [id, assets.map(asset => lilyMediaById.get(asset))]));
