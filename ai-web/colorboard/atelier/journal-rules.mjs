export const references = {
  version: 2,
  records: [
    {id:'field-notebook', source:'用户提供的第一张摄影手记参考', rights:'reference-only', enabled:true,
      observed:'大图与多张附片形成阅读顺序', inferred:'景别有差异时突出主图'},
    {id:'paper-envelope', source:'用户提供的第二张摄影手记参考', rights:'reference-only', enabled:true,
      observed:'相纸边缘错位，前后有遮挡', inferred:'重叠限制在相纸边缘'},
    {id:'slow-diptych', source:'用户提供的第七张摄影手记参考', rights:'reference-only', enabled:true,
      observed:'照片沿同一轴分布', inferred:'相似大小的照片可以等权阅读'}
  ]
};

export const rules = {
  version: 2,
  items: [
    {id:'lead', source:'field-notebook', enabled:true, primitive:'lead', min:2, max:5, weight:1},
    {id:'axis', source:'slow-diptych', enabled:true, primitive:'axis', min:2, max:2, weight:1},
    {id:'paper', source:'paper-envelope', enabled:true, primitive:'stagger', min:3, max:5, weight:1},
    {id:'foreground', source:'paper-envelope', enabled:true, primitive:'foreground', min:2, max:5, weight:1}
  ]
};
