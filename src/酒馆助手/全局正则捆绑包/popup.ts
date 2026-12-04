import { createScriptIdDiv, teleportStyle } from '@util/script';
import type { Component } from 'vue';

export async function confirmWithVue<M extends Record<string, any>>(
  component: Component,
  props: Record<string, any>,
  models: M = {} as M,
): Promise<M | null> {
  const state = reactive(klona(models)) as M;
  const app = createApp({
    render: () =>
      h(component, {
        ...props,
        ..._.fromPairs(
          Object.keys(state).flatMap(key => [
            [key, state[key]],
            [`onUpdate:${key}`, (value: any) => ((state as Record<string, any>)[key] = value)],
          ]),
        ),
      }),
  }).use(getActivePinia()!);

  const $app = createScriptIdDiv();
  app.mount($app[0]);
  const { destroy } = teleportStyle();

  try {
    const result = await SillyTavern.callGenericPopup($app, SillyTavern.POPUP_TYPE.CONFIRM, '', {
      okButton: '确定',
      cancelButton: '取消',
      leftAlign: true,
      allowVerticalScrolling: true,
    });
    return result === SillyTavern.POPUP_RESULT.AFFIRMATIVE ? klona(toRaw(state)) : null;
  } finally {
    app.unmount();
    $app.remove();
    destroy();
  }
}
