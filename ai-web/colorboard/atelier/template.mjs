import {destinations} from './hokkaido.mjs';
import { symbols } from './symbols.mjs';

import {places} from './travel.mjs';

const complexityTrack = input => `<span class="complexity-track"><span aria-hidden="true">低</span>${input}<span aria-hidden="true">高</span></span>`;
const detailSlider = family => `<div class="template-detail">
  <label for="${family}-detail">复杂度</label>
  ${complexityTrack(`<input id="${family}-detail" data-detail="${family}" type="range" min="0" max="100" value="100" disabled>`)}
  <output for="${family}-detail">100%</output>
</div>`;

const templateSections = [
  {id:'solo', name:'单主体', description:'通用模板、食物与建筑', covers:['index-city','index-solo']},
  {id:'art', name:'艺术拼贴', description:'几何重组与网格海报', covers:['index-poster','index-art']},
  {id:'journal', name:'摄影手记', description:'智能拼贴与七款手记版式', covers:['study-lily-envelope','study-lily-disc']},
  {id:'travel', name:'日本旅行', description:'城市封面与旅行题字', covers:['travel-street','travel-sun']},
  {id:'glyph',name:'九宫拼贴',description:'影像手记与字形九宫',covers:['essay-dense','essay-air','grid-space']}
];

export function atelierMarkup(assetRoot) {
  return `<div class="atelier">${symbols}
  <header class="site-header spektralab-menubar">
    <nav class="spektralab-menus" aria-label="拼贴菜单">
      <details name="collage-workbench-menu"><summary>文件</summary><div class="spektralab-menu">
        <button type="button" data-atelier-command="upload">导入照片…</button>
        <button type="button" data-atelier-command="export">导出…</button>
        <button type="button" data-atelier-command="atelier-save">保存到画布</button>
      </div></details>
      <details name="collage-workbench-menu"><summary>编辑</summary><div class="spektralab-menu">
        <button type="button" data-atelier-command="undo">撤销 <kbd>Ctrl/⌘+Z</kbd></button>
        <button type="button" data-atelier-command="redo">重做 <kbd>Ctrl/⌘+Shift+Z</kbd></button>
      </div></details>
      <details name="collage-workbench-menu"><summary>视图</summary><div class="spektralab-menu">
        <button type="button" data-atelier-command="atelier-zoom-fit">适合窗口 <kbd>0</kbd></button>
        <button type="button" data-atelier-command="view">预览作品</button>
      </div></details>
      <details name="collage-workbench-menu"><summary>模板</summary><div class="spektralab-menu">
        <a href="#templates">模板</a>
      </div></details>
    </nav>
    <h1 id="studio-title" class="spektralab-title">抠图拼图工作台</h1>
    <button id="atelier-back" class="text-button spektralab-back" type="button" aria-label="返回画布">← FrameLab</button>
  </header>
  <main class="page">
    <section id="studio" aria-labelledby="studio-title">
      <div class="workspace">
        <div class="board">
          <div class="toolbar">
            <div class="editor-tool-actions">
              <button type="button" class="button compact outline editor-tool" id="tool-brush" aria-pressed="false" aria-controls="brush-options"><svg aria-hidden="true"><use href="#i-brush"/></svg>画笔</button>
              <button type="button" class="button compact outline editor-tool" id="tool-tape"><svg aria-hidden="true"><use href="#i-tape"/></svg>胶带</button>
            </div>
            <div class="board-actions">
              <button type="button" class="icon-button" id="undo" aria-label="撤销" title="撤销 Ctrl/⌘+Z"><svg><use href="#i-undo"/></svg></button>
              <button type="button" class="icon-button" id="redo" aria-label="重做" title="重做 Ctrl/⌘+Shift+Z"><svg><use href="#i-redo"/></svg></button>
              <span class="separator"></span>
              <button type="button" class="button compact outline" id="upload"><svg><use href="#i-upload"/></svg><span>导入照片</span></button>
              <input type="file" accept="image/*,.heic,.heif" id="image-input" multiple hidden>
            </div>
            <div class="atelier-actions"><button id="atelier-grade" class="button compact outline" type="button" hidden>回到调色</button><button class="button compact outline" id="export" type="button" disabled>导出</button><button id="atelier-save" class="button compact primary" type="button" disabled>保存到画布</button></div>
          </div>
          <div class="atelier-view-row">
            <div class="view-options">
              <div class="atelier-view-tools" role="group" aria-label="画布视图">
                <button id="atelier-pan" type="button" class="icon-button" aria-pressed="false" title="平移视图（也可按住空格拖动）" aria-label="平移视图"><svg aria-hidden="true"><use href="#i-hand"/></svg></button>
                <button id="atelier-zoom-out" type="button" class="icon-button" title="缩小视图（− 或 Ctrl/⌘ 加滚轮）" aria-label="缩小视图"><svg aria-hidden="true"><use href="#i-minus"/></svg></button>
                <button id="atelier-zoom-fit" type="button" title="适合窗口（0）" aria-label="适合窗口"><span id="atelier-zoom-readout">适合</span></button>
                <button id="atelier-zoom-in" type="button" class="icon-button" title="放大视图（+ 或 Ctrl/⌘ 加滚轮）" aria-label="放大视图"><svg aria-hidden="true"><use href="#i-plus"/></svg></button>
              </div>
              <button id="view" type="button" class="icon-button" title="预览作品" aria-label="预览作品"><svg><use href="#i-zoom"/></svg></button>
            </div>
            <div class="transform-lock">
              <label class="transform-lock-label" title="拖动时按住 Shift 临时切换等比"><input type="checkbox" id="transform-lock" aria-describedby="transform-lock-hint">等比</label>
              <span id="transform-lock-hint"><kbd>Shift</kbd> 临时切换</span>
            </div>
            <label id="aspect-label" class="sr-only" for="aspect">画布比例</label>
            <select id="aspect" title="画布比例"><option value="landscape">3∶2 横幅</option><option value="square">1∶1 方形</option><option value="portrait">4∶5 竖幅</option><option value="journal">3∶4 手记</option><option value="wide">16∶9 宽屏</option></select>
          </div>
          <div class="brush-options" id="brush-options" role="group" aria-label="画笔设置" hidden>
            <label for="brush-color">颜色 <input type="color" id="brush-color" value="#2e2923"></label>
            <label for="brush-size">笔宽 <span class="editor-number"><input type="number" id="brush-size" value="8" step="any" inputmode="decimal"><span aria-hidden="true">px</span></span></label>
            <label for="brush-style">笔触
              <select id="brush-style"><option value="ink">墨线</option><option value="pencil">铅笔</option><option value="marker">马克笔</option></select>
            </label>
          </div>
          <div class="stage" id="stage">
            <div class="stage-inner">
              <canvas id="canvas" width="1200" height="800" tabindex="0" aria-label="拼贴画布。拖动图层，按住空格拖动视图，按 0 回到适合窗口。"></canvas>
              <div id="art-marquee" hidden aria-hidden="true"></div>
              <div id="region-guides" class="region-guides" aria-hidden="true" hidden></div>
            </div>
            <div id="transform-overlay" class="transform-overlay" role="group" aria-label="所选图层的变换手柄" hidden>
              <div id="transform-outline" class="transform-outline" aria-hidden="true"></div>
              <button type="button" id="transform-resize" class="transform-handle transform-resize" title="拖动缩放图层" aria-label="拖动缩放图层"><svg aria-hidden="true"><use href="#i-resize"/></svg></button>
              <button type="button" id="transform-rotate" class="transform-handle transform-rotate" title="拖动旋转图层" aria-label="拖动旋转图层"><svg aria-hidden="true"><use href="#i-rotate"/></svg></button>
              <button type="button" id="transform-tape" class="transform-handle transform-tape" title="沿长轴拉伸胶带" aria-label="沿长轴拉伸胶带" hidden><svg aria-hidden="true"><use href="#i-length"/></svg></button>
            </div>
            <div class="drop-overlay">放下图片添加图层</div>
          </div>
          <div class="board-footer">
            <div class="work-name"><span id="work-title">我的拼贴</span><small id="work-subtitle">1200 × 800 px</small></div>
            <p id="message" class="status" role="status" aria-live="polite"></p>
          </div>
        </div>
        <aside class="inspector" id="collage-inspector" aria-label="拼贴设置">
          <div class="inspector-tabs" role="tablist" aria-label="编辑面板">
            <button id="tab-compose" role="tab" aria-selected="false" aria-controls="panel-compose" tabindex="-1" type="button">模板</button>
            <button id="tab-layers" role="tab" aria-selected="true" aria-controls="panel-layers" class="selected" type="button">编辑</button>
            <button id="tab-regions" role="tab" aria-selected="false" aria-controls="panel-regions" tabindex="-1" type="button">九宫格编辑</button>
          </div>
          <div class="inspector-content">
            <div class="inspector-panel" id="panel-compose" role="tabpanel" aria-labelledby="tab-compose" hidden>
              <section id="template-shelf" aria-label="模板">
                <div id="template-filters" role="group" aria-label="模板分类">
                  <button type="button" data-filter="all" aria-pressed="true">全部</button>
                  ${templateSections.map(({id,name})=>`<button type="button" data-filter="${id}" aria-pressed="false">${name}</button>`).join('')}
                </div>
                <div id="template-index">
                  ${templateSections.map(({id,name,description,covers})=>`
                    <button type="button" data-open-template="${id}" aria-label="进入${name}">
                      <span class="template-covers">${covers.map(src=>`<img src="${assetRoot}${src}.webp" alt="" decoding="async">`).join('')}</span>
                      <span class="template-caption"><strong>${name}</strong><span>${description}</span></span>
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m6 3 5 5-5 5" stroke="currentColor" stroke-width="1.5"/></svg>
                    </button>`).join('')}
                </div>
                <details id="solo" hidden>
                  <summary>智能切片</summary>
                  <div id="solo-themes" role="group" aria-label="单主体主题"></div>
                  ${detailSlider('solo')}
                  <div id="dish-modes" hidden role="group" aria-label="食物模板">
                    <button type="button" class="button compact outline" id="dish-table" aria-pressed="true">餐桌手记</button>
                    <button type="button" class="button compact outline" id="dish-ink" aria-pressed="false">半幅手绘</button>
                  </div>
                  <label class="color-row">主照片<select id="solo-source"></select></label>
                  <label class="color-row" id="ridge-examples" hidden>内置示例<select id="ridge-demo"><option value="single">山脊 · 单图</option><option value="trio">海岸与街角 · 三图</option></select></label>
                  <input type="file" id="solo-file" multiple accept="image/*" hidden>
                  <button class="button outline compact" type="button" id="solo-upload">导入照片 · 可多选</button>
                  <section id="dish-controls" hidden>
                    <label class="color-row">整体布局<select id="dish-layout"></select></label>
                    <div id="dish-adjust"></div>
                    <div id="dish-tools"><label><input id="dish-caption" type="checkbox"> 标题与小字</label>
                      <label>纸色 <input id="dish-bg" type="color"></label>
                      <button type="button" class="button compact outline" id="dish-reset">恢复取景</button>
                    </div>
                    <p id="dish-hint" class="style-note"></p>
                    <details id="dish-area"><summary>调整餐盘与线条</summary>
                      <div id="dish-lines"></div>
                      <p class="style-note">拖框添加或修正盘沿，轻点盘内移除。最多 6 个。</p>
                      <canvas id="dish-source" aria-label="框选餐盘"></canvas>
                      <button type="button" class="button compact outline" id="dish-clear">移除盘沿</button>
                    </details>
                  </section>
                  <div id="food-kit" hidden><label id="bbq-option" hidden><input type="checkbox" id="food-mode"> 烤肉店专用三图</label></div>
                  <div id="city-kit" hidden>
                    <button type="button" class="button outline compact" id="city-load">富士山三联 · 导入三张</button>
                    <input id="city-files" type="file" accept="image/*" multiple hidden>
                    <p class="style-note">按海边、街角、山与列车三联图的顺序选择。专用轮廓仅适合这组原图，其他照片用上方单图入口。</p>
                  </div>
                  <p id="solo-status" class="style-note" role="status"></p>
                  <div id="solo-focus" hidden>
                    <div id="solo-points" role="group" aria-label="选择取景点"></div>
                    <canvas id="solo-map" tabindex="0" aria-label="点击原图更换取景点，或用方向键微调"></canvas>
                  </div>
                  <canvas id="solo-preview" hidden aria-label="单主体预览"></canvas>
                  <div class="journal-smart-actions"><button id="solo-next" class="button outline" type="button" disabled>换一版</button><button class="button primary" id="solo-apply" type="button" disabled>套用单主体</button>
                  <a id="solo-credit" target="_blank" rel="noopener">素材来源</a></div>
                </details>
                <details class="journal-smart" hidden>
                  <summary>智能拼贴</summary>
                  <p class="style-note" id="journal-smart-status" role="status">导入或连入 1–7 张照片，即可预览排版。</p>
                  <label class="journal-smart-cutout"><input type="checkbox" id="journal-smart-cutout"> 尝试提取主体</label>
                  ${detailSlider('smart')}
                  <canvas id="journal-smart-preview" aria-label="智能拼贴预览" hidden></canvas>
                  <div class="journal-smart-actions">
                    <button id="journal-smart-generate" type="button" class="button outline">生成预览</button>
                    <button id="journal-smart-next" type="button" class="button outline" disabled>换一版</button>
                    <button id="journal-smart-apply" type="button" class="button primary" disabled>套用智能拼贴</button>
                  </div>
                </details>
                <section id="glyph-studio" aria-label="九宫拼贴" hidden>
                  <div class="trip-header"><div><strong>九宫拼贴</strong><span id="grid-count"></span></div>
                    <button type="button" id="grid-next" class="button compact">换一版</button>
                  </div>
                  <div class="grid-picks grid-cities" role="group" aria-label="九宫拼贴方式">
                    <button type="button" data-grid-style="essay">影像手记</button>
                    <button type="button" data-grid-style="type">字形九宫</button>
                  </div>
                  <div id="essay-controls">
                    <div class="grid-choices essay-choices" role="group" aria-label="拼贴复杂度预设">
                      ${[[0,'air','留白手记'],[50,'mix','错落拼贴'],[100,'dense','满版叠放']].map(([n,file,title])=>`<button type="button" data-density="${n}"><img src="${assetRoot}essay-${file}.webp" alt="">${title}</button>`).join('')}
                    </div>
                    <label class="grid-quantity"><span>复杂度</span>${complexityTrack('<input id="essay-density" type="range" min="0" max="100" value="100">')}<output for="essay-density" id="essay-level">100%</output></label>
                    <label class="essay-notes"><input id="essay-notes" type="checkbox" checked>手记文字</label>
                  </div>
                  <div id="glyph-controls" hidden>
                  <div class="grid-picks grid-cities" role="group" aria-label="北海道地名">
                    ${Object.keys(destinations).map(word=>`<button type="button" data-grid-city="${word}">${word}</button>`).join('')}
                  </div>
                  <div class="grid-picks grid-readings" role="group" aria-label="地名写法" hidden></div>
                  <div class="grid-choices" role="group" aria-label="字形方式">
                    <button type="button" data-grid-mode="photo"><img alt="" src="${assetRoot}grid-photo.webp">照片成字</button>
                    <button type="button" data-grid-mode="space"><img alt="" src="${assetRoot}grid-space.webp">留白成字</button>
                  </div>
                  ${detailSlider('type')}
                  <div class="trip-pair">
                    <label>地名或自定义字形<input id="grid-word" type="text" maxlength="8" value="札幌"></label>
                    <label>题字<input id="grid-caption" type="text" maxlength="28" value="SAPPORO"></label>
                  </div>
                  <div class="grid-picks" role="group" aria-label="背景"><span>背景</span>
                    <button type="button" data-grid-bg="white">纯白</button>
                    <button type="button" data-grid-bg="blur">照片虚化</button>
                  </div>
                  </div>
                  <label class="grid-quantity"><span>取图张数</span><input type="range" min="1" max="12" value="11" id="grid-quantity"><output for="grid-quantity" id="grid-used">11 张</output></label>
                  <div id="grid-thumbs" aria-label="照片预览"></div>
                  <div class="grid-actions">
                    <button type="button" class="button outline compact" id="grid-import">导入照片 · 可多选</button>
                    <button type="button" class="button compact" id="grid-regions">九宫格编辑</button>
                  </div>
                  <p><span id="grid-help">可在画布上移动照片，在九宫格编辑中按编号导出。</span><a href="${assetRoot}sapporo/SOURCES.txt" target="_blank" rel="noopener">样片来源</a></p>
                </section>
                <section id="travel-studio" aria-label="日本旅行" hidden>
                  <div class="trip-header">
                    <img id="trip-cover" alt="" width="48" height="60">
                    <div><strong>日本旅行</strong><span id="trip-variant" aria-live="polite"></span></div>
                    <button type="button" id="trip-next" class="button compact primary">换一版</button>
                  </div>
                  ${detailSlider('travel')}
                  <div class="trip-source">
                    <img alt="" id="trip-preview">
                    <select id="trip-photo" aria-label="旅行照片"></select>
                    <button class="button compact outline" type="button" id="trip-import">导入照片</button>
                  </div>
                  <div class="trip-pair">
                    <label>目的地<select id="trip-place">${places.map(([en,ja],i)=>`<option value="${i}">${ja} · ${en}</option>`).join('')}<option value="-1">自定义</option></select></label>
                    <label>英文地名<input data-trip-field="latin" maxlength="26" type="text"></label>
                    <label data-trip-for="sun quiet flight">中文 / 日文<input data-trip-field="local" maxlength="16" type="text"></label>
                    <label data-trip-for="sun quiet flight">旅行日期<input data-trip-field="date" type="date"></label>
                    <label class="trip-wide">题记<input type="text" data-trip-field="caption" maxlength="48"></label>
                    <label data-trip-for="sun">左侧竖排<input type="text" data-trip-field="left" maxlength="16"></label>
                    <label data-trip-for="sun">右侧竖排<input type="text" data-trip-field="right" maxlength="16"></label>
                    <label data-trip-for="flight">出发机场<input type="text" data-trip-field="from" maxlength="5"></label>
                    <label data-trip-for="flight">到达机场<input type="text" data-trip-field="route" maxlength="5"></label>
                  </div>
                  <div class="trip-switches">
                    <label><input type="checkbox" data-trip-field="depth">前景遮挡标题</label>
                    <label data-trip-for="sun">题字颜色<input type="color" data-trip-field="accent"></label>
                  </div>
                  <div id="trip-status" role="status"></div>
                  ${[['position','标题位置',31,69],['size','标题大小',66,116],['shade','照片压暗',0,50],['focusX','水平取景',0,100],['focusY','垂直取景',0,100]].map(([key,name,min,max])=>
                    `<label class="trip-range">${name}<input type="range" data-trip-field="${key}" min="${min}" max="${max}"><output></output></label>`).join('')}
                </section>
                <section id="art-studio" aria-label="艺术拼贴" hidden>
                  <div class="art-row">
                    <strong>艺术拼贴</strong><span id="art-count"></span>
                    <button type="button" id="art-import" class="button compact outline">导入照片</button>
                    <button type="button" id="art-shuffle" class="button compact primary">换一版</button>
                  </div>
                  <div class="art-choices" role="group" aria-label="选择拼贴模板">
                    <button type="button" id="art-apply"><canvas width="150" height="200"></canvas>几何重组</button>
                    <button type="button" id="art-poster"><canvas width="150" height="200"></canvas>网格海报</button>
                  </div>
                  <div class="art-settings">
                    <label for="art-level">复杂度</label>
                    ${complexityTrack('<input type="range" id="art-level" min="0" max="100" value="12">')}
                    <output for="art-level" id="art-value">12%</output>
                    <button type="button" id="art-auto" aria-pressed="true" class="button compact outline">自动</button>
                    <label for="art-fade">渐隐</label>
                    <input type="range" id="art-fade" min="0" max="100" value="0">
                    <output for="art-fade" id="art-fade-value">0%</output>
                    <button type="button" id="art-clear-fade" class="button compact outline">归零</button>
                  </div>
                  <div class="art-fx" role="group" aria-label="可叠加效果">
                    <button type="button" data-art-fx="color" class="button compact outline" aria-pressed="false">局部留彩</button>
                    <button type="button" id="art-box-color" aria-label="框选局部留彩" class="button compact outline" aria-pressed="false">框选</button>
                    <button type="button" id="art-reset-color" class="button compact outline" aria-label="恢复局部留彩自动范围">自动范围</button>
                    <div class="art-list" id="art-list-color" role="group" aria-label="留彩选框"></div>
                    <button type="button" data-art-fx="lines" class="button compact outline" aria-pressed="false">轮廓线</button>
                    <button type="button" id="art-box-lines" aria-label="框选轮廓线" class="button compact outline" aria-pressed="false">框选</button>
                    <button type="button" id="art-reset-lines" class="button compact outline" aria-label="恢复轮廓线自动范围">自动范围</button>
                    <div class="art-list" id="art-list-lines" role="group" aria-label="轮廓线选框"></div>
                  </div>
                  <div id="art-ranges" hidden>
                    <button type="button" class="button compact outline" id="art-remove" hidden>删除选框</button>
                    <button type="button" class="button compact primary" id="art-done">完成</button>
                  </div>
                  <div id="art-tip" role="status" hidden></div>
                  <button type="button" id="art-print" data-art-fx="signal" class="button compact outline" aria-pressed="false" disabled>切片后效 · 复杂度 70% 起启用</button>
                </section>
                <div id="template-choices" hidden>
                  <div class="journal-layout-bar">
                    <span id="journal-current" role="status">选择手记版式</span>
                    <button id="journal-next" type="button" class="button compact primary" disabled>换一版</button>
                  </div>
                  ${detailSlider('journal')}
                  <ul aria-label="摄影手记版式"></ul></div>
                <p id="template-guide" class="style-note" hidden><span id="template-guide-text" role="status"></span>
                  <button class="button outline" type="button" id="journal-import">载入本机样片包</button>
                  <input type="file" id="journal-pack" accept=".journal" hidden>
                  <a id="template-photo-credits" target="_blank" rel="noopener">素材来源</a>
                </p>
              </section>
            </div>
            <div class="inspector-panel region-panel" id="panel-regions" role="tabpanel" aria-labelledby="tab-regions" hidden>
              <label class="region-count" for="region-count">选区数量
                <select id="region-count">${Array.from({length:9}, (_, i) => `<option value="${i+1}">${i+1} 个</option>`).join('')}</select>
              </label>
              <div id="region-map" class="region-map" role="group" aria-label="选择要导出的选区"></div>
              <p class="region-hint">选区共用图层。选中编号后可单独导出，也可在顶部导出整张。</p>
              <button id="export-region" class="button compact outline" type="button"><svg aria-hidden="true"><use href="#i-download"/></svg><span>导出选区 1</span></button>
            </div>
            <div class="inspector-panel" id="panel-layers" role="tabpanel" aria-labelledby="tab-layers">
              <div class="panel-title"><h2>图层设置</h2><div class="add-layer-actions"><button type="button" class="text-button" id="add-type"><svg><use href="#i-plus"/></svg> 文字</button><button type="button" class="text-button" id="add-shape"><svg><use href="#i-plus"/></svg> 色纸</button></div></div>
              <details class="journal-layer-tools">
                <summary>添加手记元素</summary>
                <div>
                  <button type="button" class="text-button" id="journal-add-edge">破边印记</button>
                  <button type="button" class="text-button" id="journal-add-fill">填充印纹</button>
                  <button type="button" class="text-button" id="journal-add-type">手记文字</button>
                </div>
              </details>
              <p id="layer-controls-empty" class="layer-controls-empty" hidden>选中画布或右栏中的图层，即可调整不透明度、裁切和变换。</p>
              <div id="layer-controls">
                <div class="layer-actions" aria-label="所选图层操作">
                  <button type="button" class="icon-button" id="layer-up" aria-label="向上一层" title="向上一层"><svg><use href="#i-up"/></svg></button>
                  <button type="button" class="icon-button" id="layer-down" aria-label="向下一层" title="向下一层"><svg><use href="#i-down"/></svg></button>
                  <button type="button" class="icon-button" id="layer-toggle" aria-label="显示或隐藏" title="显示或隐藏"><svg><use href="#i-eye"/></svg></button>
                  <button type="button" class="icon-button" id="layer-copy" aria-label="复制图层" title="复制副本（Ctrl/⌘+D）"><svg><use href="#i-copy"/></svg></button>
                  <button type="button" class="icon-button" id="layer-delete" aria-label="删除图层" title="删除图层"><svg><use href="#i-trash"/></svg></button>
                </div>
                <label class="range-label" for="opacity">不透明度 <output id="opacity-value"></output></label>
                <input type="range" id="opacity" min="0" max="100" step="1">
                <div class="layer-selects">
                  <label>裁切<select id="mask"><option value="rect">矩形</option><option value="tear">撕纸</option><option value="cut">斜切</option><option value="circle">椭圆</option><option value="polygon" hidden disabled>模板轮廓</option></select></label>
                  <label>混合<select id="blend"><option value="source-over">正常</option><option value="multiply">正片叠底</option><option value="screen">滤色</option><option value="overlay">叠加</option></select></label>
                </div>
                <details class="layer-transform-fields">
                  <summary>图层变换</summary>
                <div class="transform-inputs" role="group" aria-label="图层变换">
                  <label for="rotation">旋转
                    <span class="editor-number"><input type="number" id="rotation" value="0" step="any" inputmode="decimal"><span aria-hidden="true">°</span></span>
                  </label>
                  <output class="sr-only" id="rotation-value" for="rotation"></output>
                  <label for="scale">整体缩放
                    <span class="editor-number"><input type="number" id="scale" value="100" step="any" inputmode="decimal"><span aria-hidden="true">%</span></span>
                  </label>
                  <output class="sr-only" id="scale-value" for="scale"></output>
                  <label for="width-scale">横向缩放
                    <span class="editor-number"><input type="number" id="width-scale" value="100" step="any" inputmode="decimal"><span aria-hidden="true">%</span></span>
                  </label>
                  <output class="sr-only" id="width-scale-value" for="width-scale"></output>
                  <label for="height-scale">纵向缩放
                    <span class="editor-number"><input type="number" id="height-scale" value="100" step="any" inputmode="decimal"><span aria-hidden="true">%</span></span>
                  </label>
                  <output class="sr-only" id="height-scale-value" for="height-scale"></output>
                </div>
                </details>
                <label class="color-row" id="text-row" hidden>文字内容<textarea rows="2" id="layer-text" maxlength="72"></textarea></label>
                <label class="color-row" id="font-row" hidden>字体<select id="layer-font"></select></label>
                <label class="color-row" id="color-row" hidden>纸片颜色<input type="color" id="layer-color"></label>
                <label class="color-row" id="tone-row">图片色调<select id="tone"><option value="original">原色</option><option value="mono">黑白</option><option value="warm">暖褐</option><option value="negative">负片</option></select></label>
                <label class="color-row" id="fade-row" hidden>渐隐方向<select id="fadeDirection"><option value="up">向上</option><option value="down">向下</option><option value="left">向左</option><option value="right">向右</option></select></label>
                <label class="color-row" id="fade-amount" hidden>渐隐强度
                  <input id="fadeStrength" type="range" min="0" max="100" value="0"><output id="fadeStrength-value" for="fadeStrength"></output>
                </label>
                <label class="color-row" id="journal-pattern-row" hidden>印纹样式
                  <select id="journal-pattern"></select>
                </label>
                <div id="text-path-row" class="text-path-row" hidden>
                  <button type="button" id="text-path-edit" class="button compact outline" aria-pressed="false">绘制文字路径</button>
                  <button type="button" id="text-path-clear" class="text-button" hidden>恢复直排</button>
                </div>
                <button id="layer-replace" class="button outline compact layer-replace" type="button" hidden><svg aria-hidden="true"><use href="#i-image"/></svg>替换图片</button>
                <label id="stock-edge-row" class="color-row" hidden>描边宽度
                  <input id="stock-edge" type="range" min="0" max="24" step="1"><output id="stock-edge-value" for="stock-edge"></output>
                </label>
                <div id="rim-tools" hidden>
                  <div class="color-row"><label for="rimColor">描边颜色</label>
                    <div class="rim-palette">
                      <div id="rim-inks" role="group" aria-label="随形速写常用色" hidden>
                        <button type="button" data-rim-ink="ivory" title="暖白" aria-label="暖白"></button>
                        <button type="button" data-rim-ink="gold" title="金黄" aria-label="金黄"></button>
                      </div>
                      <input type="color" id="rimColor" title="自定义颜色">
                    </div>
                  </div>
                  <div class="color-row">
                    <label for="rimPattern">纹样</label>
                    <div class="rim-palette">
                      <button type="button" id="rim-redraw" class="button compact outline" hidden>换笔迹</button>
                      <select id="rimPattern"><option value="plain">实线</option><option value="hand">手绘</option><option value="double">随形速写</option></select>
                    </div>
                  </div>
                  <label class="color-row" style="display:grid;grid-template-columns:max-content minmax(0,1fr) 4ch">起伏幅度<input style="min-width:0;width:100%" type="range" id="rimWave" min="0" max="100"><output></output></label>
                  <label class="color-row" style="display:grid;grid-template-columns:max-content minmax(0,1fr) 4ch">毛刺强度<input style="min-width:0;width:100%" type="range" id="rimStrength" min="0" max="100"><output></output></label>
                  <label class="color-row" style="display:grid;grid-template-columns:max-content minmax(0,1fr) 4ch">描边透明度<input style="min-width:0;width:100%" type="range" id="rimTransparency" min="0" max="100"><output></output></label>
                </div>
                <button type="button" class="button outline" id="add-spark" hidden>＋ 星星点缀</button>
                <div id="signal-tools" hidden>
                  <label id="stock-ascii-row" class="color-row">ASCII 像素替换<input id="stock-ascii" type="checkbox"></label>
                  <div id="signal-grid" hidden>
                    <label class="color-row">替换区域<select id="asciiMode">
                      <option value="right">右侧破型</option><option value="left">左侧破型</option>
                      <option value="top">上沿破型</option><option value="bottom">下沿破型</option><option value="random">随机方向</option><option value="band">横向切片</option><option value="all">整个素材</option>
                    </select></label>
                    <button type="button" class="button outline compact" id="ascii-reroll">随机换方向</button>
                    <label class="color-row">字符不透明度<input type="range" id="asciiOpacity" min="0" max="100"><output for="asciiOpacity"></output></label>
                    <label class="color-row" id="row-asciiRough">边缘起伏<input type="range" id="asciiRough" min="0" max="100"><output></output></label>
                    <label class="color-row" id="row-asciiFeather">边缘羽化<input type="range" id="asciiFeather" min="0" max="100"><output></output></label>
                    <label class="color-row" id="row-asciiAmount">覆盖范围<input type="range" id="asciiAmount" min="1" max="100"><output for="asciiAmount"></output></label>
<label class="color-row" id="row-asciiDensity">字符密度<input type="range" id="asciiDensity" min="0" max="100"><output for="asciiDensity"></output></label>
                  </div>
                  <details id="signal-trails"><summary>拖影与分色</summary>
                    <label class="color-row" id="row-trail">横向拖拽<input type="range" id="trail" min="0" max="100"><output for="trail"></output></label>
<label class="color-row" id="row-echo">轮廓残影<input type="range" id="echo" min="0" max="100"><output for="echo"></output></label>
<label class="color-row" id="row-split">RGB 分离<input type="range" id="split" min="0" max="100"><output for="split"></output></label>
                    <label class="color-row">向左拖影<input id="reverseTrail" type="checkbox"></label>
                  </details>
                </div>
                <label id="journal-mask-row" class="color-row" hidden>收紧蒙版边缘
                  <input id="journal-mask-edge" type="range" min="0" max="125" value="0">
                </label>
                <input id="layer-image-input" type="file" accept="image/*" hidden>
              </div>
            </div>
          </div>
        </aside>
        <aside class="atelier-browser" id="collage-browser" aria-label="图层和素材">
          <section class="atelier-layer-browser" aria-labelledby="layer-browser-title">
            <div class="atelier-pane-heading"><h2 id="layer-browser-title">图层 <span id="layer-count"></span></h2></div>
            <ul id="layer-list" aria-label="从前景到背景的图层"></ul>
            <p id="layer-empty" hidden>导入照片或抠图后，素材会出现在图层中。</p>
          </section>
          <section class="materials" aria-labelledby="material-browser-title">
            <div class="atelier-pane-heading"><h2 id="material-browser-title">素材盘</h2>
              <select id="material-group" aria-label="素材分类">
                <option value="all">全部素材</option><option value="mine">我的照片</option>
                <option value="accents">辅助元素</option>
                <option value="props">抠图道具</option><option value="paper">纸张纹理</option><option value="full">完整照片</option>
              </select></div>
            <div id="solo-extras" hidden>
              <button class="button outline compact" type="button" id="solo-swap">随机替换辅助</button>
              <button class="button outline compact" type="button" id="solo-add">＋ 随机添加</button>
            </div>
            <div class="material-list" id="material-list" aria-label="当前可用素材"></div>
            <div class="material-actions">
              <button type="button" class="button compact outline" id="atelier-cutout" aria-expanded="false" aria-controls="cutouts"><svg aria-hidden="true"><use href="#i-cut"/></svg>AI 抠图</button>
              <button type="button" class="text-button sample-button" id="restore">载入示例</button>
            </div>
          </section>
        </aside>
      </div>
    </section>
    <section id="cutouts" class="editorial cutout-workspace" aria-labelledby="cutout-title" hidden>
      <div class="section-intro cutout-intro"><h2 id="cutout-title" tabindex="-1">AI 抠图</h2><button type="button" id="cutout-hide" class="text-button">收起抠图</button></div>
      <p id="cutout-load-status" class="status" role="status"></p>
      <button id="cutout-retry-load" type="button" class="button compact outline" hidden>重试加载</button>
      <div id="cutout-content"></div>
    </section>
    <section id="journal" class="editorial journal-section" aria-labelledby="journal-title">
      <div class="section-intro journal-intro">
        <div><h2 id="journal-title" tabindex="-1">手记排版选项</h2></div>
        <p>上传照片，自动排成 3∶4 野外手记。主景、双语批注和印纹都可以在画布里调整。</p>
      </div>
      <div class="journal-board">
        <div class="journal-controls">
          <button type="button" class="journal-pick" id="journal-pick" aria-describedby="journal-status">
            <svg aria-hidden="true"><use href="#i-upload"/></svg>
            <span><strong>上传照片并排版</strong><small>选择或拖放 2–5 张照片</small></span>
          </button>
          <input id="journal-files" type="file" accept="image/*" multiple hidden>
          <div class="journal-options" role="group" aria-label="手记排版偏好">
            <label for="journal-layout">版式
              <select id="journal-layout">
                <option value="auto">智能匹配</option><option value="banner">上图下记</option><option value="column">纵向主景</option><option value="drift">错落散页</option>
              </select>
            </label>
            <label for="journal-density">密度
              <select id="journal-density">
                <option value="quiet">留白</option><option value="balanced" selected>均衡</option><option value="rich">繁密</option>
              </select>
            </label>
            <label for="journal-hero">主照片
              <select id="journal-hero"><option value="auto">自动选择</option></select>
            </label>
            <label for="journal-print">填充印纹
              <select id="journal-print">
                <option value="auto">自动变化</option><option value="code">字码纹样</option><option value="coordinates">坐标</option><option value="contours">等高线</option><option value="grid">测绘网格</option><option value="halftone">半调点阵</option>
                <option value="crop-left">左裁切角标</option><option value="crop-right">右裁切角标</option>
              </select>
            </label>
          </div>
          <button type="button" class="button outline journal-regenerate" id="journal-regenerate"><svg aria-hidden="true"><use href="#i-shuffle"/></svg>再排一版</button>
          <p id="journal-status" role="status" aria-live="polite">可先点选样例查看排版效果。</p>
        </div>
      </div>
      <ul class="journal-rules" aria-label="手记构图要点">
        <li><strong>先看照片</strong><p>让一张图领起版面，其余照片用作近景或细节。</p></li>
        <li><strong>局部破边</strong><p>让印记掠过一段照片边缘，留出完整的主景轮廓。</p></li>
        <li><strong>双语有主次</strong><p>中文标题承接主景，英文小字像档案标签一样退到旁边。</p></li>
        <li><strong>淡纹留白</strong><p>用浅色网格、点阵或线条把照片与批注连在一起。</p></li>
      </ul>
    </section>
    <details class="atelier-reference"><summary>灵感图鉴与构图手册</summary>
    <section id="archive" class="editorial" aria-labelledby="archive-title">
      <div class="section-intro">
        <div><h2 id="archive-title">灵感图鉴</h2></div>
        <p>沿着四件作品，看图像如何被剪开、排列，再获得新的含义。</p>
      </div>
      <div class="reference-grid" id="references"></div>
    </section>
    <section id="handbook" class="editorial" aria-labelledby="handbook-title">
      <div class="section-intro">
        <div><h2 id="handbook-title">构图手册</h2></div>
        <p>每条规则都可以在工作台里试一遍，也可以从样片开始逐层改写。</p>
      </div>
      <div class="rule-list" id="rules"></div>
      <details class="image-credits"><summary>可编辑样例的素材出处</summary><div id="image-credits"></div></details>
      <div class="source-area" id="repositories">
        <h3><svg><use href="#i-github"/></svg> 编辑器参考</h3>
        <div class="repo-grid">
          <article><h4>Ultra Collage</h4><p>考察自由图层、素材盘和画布变换。工作台采用独立图层，先由规则排布，再逐片编辑。</p><a href="https://github.com/viceduong/ultra-collage" target="_blank" rel="noopener noreferrer">查看仓库</a></article>
          <article><h4>web-collage</h4><p>考察斜切接缝与图片合成。这里把切口做成逐层可选的蒙版，和撕纸、椭圆一起使用。</p><a href="https://github.com/ongxeno/web-collage" target="_blank" rel="noopener noreferrer">查看仓库</a></article>
          <article><h4>Images to Montage</h4><p>考察浏览器内解码、画布合成与导出。工作台用 Canvas 2D 合成，图像处理在设备内完成。</p><a href="https://github.com/html-js/images-to-montage" target="_blank" rel="noopener noreferrer">查看仓库</a></article>
          <article><h4>Konva Transformer</h4><p>参考角点缩放、等比切换和角外旋转区。画布上的手柄以图层自身坐标计算。</p><a href="https://konvajs.org/api/Konva.Transformer.html" target="_blank" rel="noopener noreferrer">查看交互参考</a></article>
          <article><h4>Pointer Events</h4><p>用同一套指针事件处理鼠标、手指和触控笔，把每条笔迹保存成独立图层。</p><a href="https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Using_Pointer_Events" target="_blank" rel="noopener noreferrer">查看画布示例</a></article>
          <article><h4>Canvas 路径裁切</h4><p>用锯齿轮廓裁切胶带的半透明底色和纤维。胶带长度和撕口深度各自计算。</p><a href="https://html.spec.whatwg.org/multipage/canvas.html#dom-context-2d-clip" target="_blank" rel="noopener noreferrer">查看裁切规范</a></article>
        </div>
      </div>
    </section>
    </details>
    <section id="templates" class="editorial template-library" aria-labelledby="template-tools-title">
      <div class="section-intro">
        <div><h2 id="template-tools-title" tabindex="-1">构图工具</h2></div>
        <p>选择模板开始构图。想换一张图时，在画布里选中对应图层，再点「替换图片」。</p>
      </div>
      <div id="template-groups" class="template-groups"><p class="status" role="status">正在准备构图模板…</p></div>
      <div id="styles" class="style-grid" aria-label="艺术手法"></div>
      <p class="style-note" id="style-note"></p>
      <label class="range-label" for="variation">构图变化 <output id="variation-value" for="variation">38%</output></label>
      <input type="range" id="variation" min="0" max="100" value="38">
      <button type="button" id="remix" class="button outline remix"><svg><use href="#i-shuffle"/></svg> 重组构图</button>
      <template id="montage-composer-template">
        <form id="montage-rules" class="montage-rules" aria-labelledby="montage-title">
          <header>
            <h4 id="montage-title">按规则生成</h4>
            <p>先选同题材的主体和整体造型，再选剪影、细节与点缀色。</p>
          </header>
          <div class="montage-options">
            <label>主体素材<select name="theme"></select></label>
            <label>整体造型<select name="shape"></select></label>
            <label>跨界元素一<select name="first"></select></label>
            <label>跨界元素二<select name="second"></select></label>
            <label>点线面与纹理<select name="detail"></select></label>
            <label>配色<select name="palette"></select></label>
          </div>
          <div class="montage-input">
            <label><input type="checkbox" name="uploads" disabled> 用素材盘里的上传图片做主体</label>
            <span id="montage-materials" role="status"></span>
            <button type="button" class="text-button" id="montage-cutouts" aria-controls="cutouts">AI 抠图</button>
          </div>
          <button class="button primary" type="submit">生成可编辑拼贴</button>
        </form>
      </template>
    </section>
  </main>

  <dialog id="export-dialog">
    <form method="dialog" class="dialog-inner">
      <div class="dialog-heading"><h2>导出作品</h2><button type="submit" class="icon-button" value="cancel" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
      <label id="export-area-row" hidden>导出范围<select id="export-area"><option value="whole">整张画布</option></select></label>
      <label>文件格式<select id="file-format"><option value="png">PNG</option><option value="jpg">JPG</option></select></label>
      <label>输出倍率<select id="resolution"><option value="1">1×</option><option value="2" selected>2×</option><option value="3">3×</option></select></label>
      <p id="export-size"></p>
      <button type="button" class="button primary" id="download"><svg><use href="#i-download"/></svg> 下载图片</button>
    </form>
  </dialog>
  <dialog id="view-dialog">
    <form method="dialog" class="preview-dialog"><button class="icon-button" aria-label="关闭预览" value="cancel"><svg><use href="#i-close"/></svg></button><canvas id="preview-canvas" aria-label="作品全图"></canvas></form>
  </dialog></div>`;
}
