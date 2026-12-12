export function createTemplateGallery(root, assetRoot) {
  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function preview(source, description) {
    const image = element('img', 'template-preview');
    image.src = source;
    image.alt = description;
    image.decoding = 'async';
    image.loading = 'lazy';
    return image;
  }

  function create({designs, onPick}) {
    const gallery = root.getElementById('template-groups');
    const shelf = root.querySelector('#template-choices ul');
    for (const design of designs) {
      const item = element('li', '');
      const button = element('button', 'journal-example');
      button.type = 'button';
      const journal = design.group === 'journal';
      if (journal) button.dataset.journalLayout = design.id;
      else button.dataset.templateId = design.id;
      button.dataset.templateGroup = journal ? 'journal' : design.group === 'film' ? 'film' : 'art';
      button.setAttribute('aria-pressed', 'false');
      const frame = element('span', 'journal-image-mat');
      frame.append(preview(assetRoot + 'study-' + design.id + '.webp', ''));
      button.append(frame, element('span', 'journal-example-title', design.name));
      button.addEventListener('click', () => onPick(design.id, journal));
      item.append(button);
      shelf.append(item);
    }
    gallery.replaceChildren(root.getElementById('montage-composer-template').content.cloneNode(true));
  }


  return {create};
}
