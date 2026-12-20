import '../ui/GuideTheme';
import './style.css';
import { requestCloseEmbeddedGuide, setupGuidePage } from '../platform/guideBridge';
import { setupAppShell } from '../platform/shell';
import { catalog, FILTERS, matches, relicCard, type Filter } from './catalog';

const filters = document.getElementById('filters')!;
const search = document.querySelector<HTMLInputElement>('#search')!;
const list = document.getElementById('relics')!;
const count = document.getElementById('count')!;
let active: Filter = '全部';

list.innerHTML = catalog.map(relicCard).join('');
const cards = list.querySelectorAll('li');
const buttons = FILTERS.map(filter => {
  const button = document.createElement('button');
  button.textContent = filter;
  button.onclick = () => {
    active = filter;
    update();
  };
  return button;
});
filters.replaceChildren(...buttons);

function update(): void {
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(FILTERS[i] === active)));
  let visible = 0;
  cards.forEach((card, i) => {
    card.hidden = !matches(catalog[i], active, search.value);
    if (!card.hidden) visible++;
  });
  count.textContent = visible ? `${visible} / ${catalog.length} 件` : '没有匹配的遗物';
}

search.oninput = update;
update();

const disposeGuide = setupGuidePage();
const disposeShell = setupAppShell({
  onBack: () => {
    if (!requestCloseEmbeddedGuide()) window.location.href = './index.html';
    return true;
  },
});
function dispose(): void {
  disposeGuide();
  disposeShell();
  window.removeEventListener('pagehide', hide);
}
function hide(event: PageTransitionEvent): void {
  if (!event.persisted) dispose();
}
window.addEventListener('pagehide', hide);
if (import.meta.hot) import.meta.hot.dispose(dispose);
