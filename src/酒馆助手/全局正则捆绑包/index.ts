import { importRegexes, initButtons } from './buttons';
import { useBundleStore } from './store';

async function init() {
  const store = useBundleStore();
  $(window).on('pagehide', store.disableBoundRegexes);
  initButtons();
  await importRegexes('全局正则中缺少捆绑包的部分正则, 是否导入?', true);
}

setActivePinia(getActivePinia() ?? createPinia());

$(() => {
  errorCatched(init)();
});
