import { Collage } from './artwork.mjs';
import { lilyEditorial } from './lily-editorial.mjs';
import { lilyGraphic } from './lily-graphic.mjs';
import { lilyMediaById } from './lily-photo-pack.mjs';

export const lilyTemplates = [...lilyEditorial, ...lilyGraphic].map(recipe => ({
  ...recipe, group:'journal', aspect:'journal', background:'#20251c', title:recipe.name, action:recipe.rule
}));

function box(x, y, width, height) {
  return [(x + width / 2) / .75, (y + height / 2) / 1.5, width / .75, height / .75];
}

export function buildLilyTemplate(recipe, photos, {sample = false} = {}) {
  function photo(index, name, x, y, width, height, props = {}) {
    const asset = photos[index] || {id:'', name};
    return Collage.photo(asset, ...box(x,y,width,height), {
      fit:'cover', slot:name, name, placeholder:true, ...props
    });
  }

  function prop(id, name, x, y, width, height, props = {}) {
    const asset = lilyMediaById.get(id);
    return Collage.photo(asset, ...box(x,y,width,height), {fit:'cover', name, ...props});
  }

  function paper(name, color, x, y, width, height, props = {}) {
    return Collage.paper(name, color, ...box(x,y,width,height), props.mask || 'rect', props.rotation || 0, props);
  }

  function text(value, color, x, y, width, height, props = {}) {
    return Collage.label(value, color, ...box(x,y,width,height), props.rotation || 0, props);
  }

  function line(name, color, x1, y1, x2, y2, width) {
    const length = Math.hypot(x2-x1,y2-y1);
    const rotation = Math.atan2(y2-y1,x2-x1)*180/Math.PI;
    return paper(name,color,(x1+x2-length)/2,(y1+y2-width)/2,length,width,{rotation});
  }

  return recipe.build({photo,prop,paper,text,line,sample});
}
