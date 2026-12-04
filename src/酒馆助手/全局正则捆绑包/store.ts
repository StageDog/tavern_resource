export const UUID_PREFIX = '捆绑包-';

export type StatelessRegex = Omit<TavernRegex, 'enabled' | 'scope'>;

export const Data = z
  .object({
    捆绑包id: z.string().default(''),
    正则: z
      .array(z.custom<StatelessRegex>(value => _.isPlainObject(value) && typeof _.get(value, 'id') === 'string'))
      .default([]),
    开关状态: z.record(z.string(), z.boolean()).default({}),
  })
  .prefault({});
export type Data = z.infer<typeof Data>;

export function getGlobalRegexes(): TavernRegex[] {
  return getTavernRegexes({ type: 'global' });
}

export function toStateless(regex: TavernRegex): StatelessRegex {
  return _.omit(klona(regex), ['enabled', 'scope']);
}

export const useBundleStore = defineStore('全局正则捆绑包', () => {
  const script_id = getScriptId();
  const data = ref(Data.parse(getVariables({ type: 'script', script_id })));

  watchEffect(() => {
    replaceVariables(klona(data.value), { type: 'script', script_id });
  });

  const bound_ids = computed(() => new Set(data.value.正则.map(regex => regex.id)));

  function syncFromGlobal(with_state: boolean) {
    const globals = _.keyBy(getGlobalRegexes(), 'id');
    data.value.正则 = data.value.正则.map(regex => {
      const global = globals[regex.id];
      if (!global) {
        return regex;
      }
      if (with_state) {
        data.value.开关状态[regex.id] = global.enabled;
      }
      return toStateless(global);
    });
  }

  function applyStates(get_enabled: (regex: TavernRegex) => boolean) {
    const globals = getGlobalRegexes();
    if (globals.every(regex => !bound_ids.value.has(regex.id) || regex.enabled === get_enabled(regex))) {
      return;
    }
    replaceTavernRegexes(
      globals.map(regex => (bound_ids.value.has(regex.id) ? { ...regex, enabled: get_enabled(regex) } : regex)),
      { type: 'global' },
    );
  }

  function disableBoundRegexes() {
    applyStates(() => false);
  }

  applyStates(regex => data.value.开关状态[regex.id] ?? regex.enabled);
  eventOn(tavern_events.CHAT_CHANGED, () => syncFromGlobal(true));

  return { data, bound_ids, syncFromGlobal, disableBoundRegexes };
});
