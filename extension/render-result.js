// Write untrusted URL-derived output as text, never as HTML.
export function renderReasons(list, factors) {
  const items = factors.map(({title, detail}) => {
    const li = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = title;
    li.append(label, ` ${detail}`);
    return li;
  });
  list.replaceChildren(...items);
}
