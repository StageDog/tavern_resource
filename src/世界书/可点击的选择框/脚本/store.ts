import { compare } from 'compare-versions';
import default_css from './络络扁平化暗色紧凑列表.scss?raw';

const Config = z.object({
  世界书名称: z.string().prefault('【可点击的选择框】'),
  输入方式: z.enum(['直接发送', '覆盖输入', '尾附输入']).prefault('直接发送'),
  样式: z.string().prefault(default_css),
});
type Config = z.infer<typeof Config>;

export const useConfigStore = defineStore(
  '可点击的选择框',
  errorCatched(() => {
    const config = ref<Config>(Config.parse({}));
    const reloadConfig = async () => {
      const 世界书名称 = config.value.世界书名称;
      const worldbook = await getWorldbook(世界书名称);
      const old_confg = config.value;
      const new_config = Config.parse({
        世界书名称,
        输入方式: _(worldbook)
          .filter(entry => entry.enabled && entry.name.startsWith('设置-'))
          .map(entry => entry.name.replace('设置-', ''))
          .first(),
        样式: _(worldbook)
          .filter(entry => entry.enabled && entry.name.startsWith('样式-'))
          .map(entry => entry.content.replace('<style>', '').replace('</style>', ''))
          .first(),
      });
      if (!_.isEqual(new_config, old_confg)) {
        config.value = klona(new_config);
      }
    };
    const _wait_init = (async () => {
      if (compare(await getTavernHelperVersion(), '4.13.0', '>=')) {
        config.value.世界书名称 = Config.shape.世界书名称.parse(getScriptWorldbookName() ?? undefined);
      }
      await reloadConfig();
    })();
    eventOn(
      tavern_events.WORLDINFO_UPDATED,
      errorCatched(async lorebook => {
        if (lorebook === config.value.世界书名称) {
          await reloadConfig();
        }
      }),
    );

    return { config: readonly(config), _wait_init };
  }),
);
