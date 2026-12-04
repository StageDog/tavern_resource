import ListPanel from './ListPanel.vue';
import { confirmWithVue } from './popup';
import RebindPanel from './RebindPanel.vue';
import { Data, getGlobalRegexes, StatelessRegex, toStateless, useBundleStore, UUID_PREFIX } from './store';

const TOAST_TITLE = '全局正则捆绑包';

interface Button {
  name: string;
  function: (() => void) | (() => Promise<void>);
}

function loadSyncedData(): Data {
  const store = useBundleStore();
  store.syncFromGlobal(true);
  return klona(store.data);
}

function namePrefix(bundle_id: string): string {
  return `{${bundle_id}}`;
}

function stripPrefix(name: string, bundle_id: string): string {
  const prefix = namePrefix(bundle_id);
  return bundle_id && name.startsWith(prefix) ? name.slice(prefix.length) : name;
}

function parseOwnerBundleId(regex: Pick<TavernRegex, 'id' | 'script_name'>): string | undefined {
  if (!regex.id.startsWith(UUID_PREFIX) || !regex.script_name.startsWith('{')) {
    return undefined;
  }
  for (let end = regex.script_name.indexOf('}'); end !== -1; end = regex.script_name.indexOf('}', end + 1)) {
    const prefix = regex.script_name.slice(0, end + 1);
    if (regex.id.startsWith(`${UUID_PREFIX}${prefix}-`)) {
      return prefix.slice(1, -1);
    }
  }
  return undefined;
}

function makeUniqueId(base: string, used: Set<string>): string {
  let id = base;
  for (let i = 2; used.has(id); ++i) {
    id = `${base}-${i}`;
  }
  used.add(id);
  return id;
}

async function rebindRegexes() {
  const data = loadSyncedData();
  const globals = getGlobalRegexes();
  const global_ids = new Set(globals.map(regex => regex.id));
  const bound_ids = new Set(data.正则.map(regex => regex.id));
  const missing = data.正则.filter(regex => !global_ids.has(regex.id));
  const other_owners = new Map(
    globals
      .filter(regex => !bound_ids.has(regex.id))
      .flatMap(regex => {
        const owner = parseOwnerBundleId(regex);
        return owner === undefined ? [] : [[regex.id, owner] as const];
      }),
  );

  const result = await confirmWithVue(
    RebindPanel,
    {
      items: [
        ...globals.map(regex => ({
          id: regex.id,
          name: regex.script_name,
          owner: other_owners.get(regex.id),
          missing: false,
        })),
        ...missing.map(regex => ({ id: regex.id, name: regex.script_name, missing: true })),
      ],
    },
    { bundleId: data.捆绑包id, selected: [...bound_ids] },
  );
  if (result === null) {
    return;
  }

  const new_bundle_id = result.bundleId.trim();
  if (!new_bundle_id) {
    toastr.error('捆绑包 id 不能为空', TOAST_TITLE);
    return;
  }
  const selected = new Set(result.selected);
  const old_bundle_id = data.捆绑包id;

  const stolen = globals.filter(regex => selected.has(regex.id) && other_owners.has(regex.id));
  if (stolen.length > 0) {
    const confirmed = await confirmWithVue(ListPanel, {
      title: '以下正则已被其他捆绑包绑定',
      description: ['确认后将把它们改绑到本捆绑包:'],
      items: stolen.map(regex => ({
        id: regex.id,
        name: regex.script_name,
        note: `属于 {${other_owners.get(regex.id)}}`,
      })),
      footer: ['原捆绑包脚本中仍记录着这些正则, 启用它时会询问是否重新导入, 届时请选择取消.'],
    });
    if (confirmed === null) {
      return;
    }
  }

  const used_ids = new Set(
    globals.filter(regex => !selected.has(regex.id) && !bound_ids.has(regex.id)).map(regex => regex.id),
  );
  const originalName = (regex: StatelessRegex): string => {
    if (bound_ids.has(regex.id)) {
      return stripPrefix(regex.script_name, old_bundle_id);
    }
    const owner = other_owners.get(regex.id);
    return owner === undefined ? regex.script_name : stripPrefix(regex.script_name, owner);
  };
  const rebind = <T extends StatelessRegex>(regex: T): T => {
    const original_name = originalName(regex);
    return {
      ...regex,
      id: makeUniqueId(`${UUID_PREFIX}{${new_bundle_id}}-${original_name}`, used_ids),
      script_name: `${namePrefix(new_bundle_id)}${original_name}`,
    };
  };

  const new_data: Data = { 捆绑包id: new_bundle_id, 正则: [], 开关状态: {} };
  const new_globals = globals.map(regex => {
    if (selected.has(regex.id)) {
      const rebound = rebind(regex);
      new_data.正则.push(toStateless(rebound));
      new_data.开关状态[rebound.id] = rebound.enabled;
      return rebound;
    }
    if (bound_ids.has(regex.id)) {
      return { ...regex, id: SillyTavern.uuidv4(), script_name: stripPrefix(regex.script_name, old_bundle_id) };
    }
    return regex;
  });
  missing
    .filter(regex => selected.has(regex.id))
    .forEach(regex => {
      const rebound = rebind(regex);
      new_data.正则.push(rebound);
      new_data.开关状态[rebound.id] = data.开关状态[regex.id] ?? true;
    });

  await replaceTavernRegexes(new_globals, { type: 'global' });
  useBundleStore().data = new_data;
  toastr.success(`捆绑包 '${new_bundle_id}' 已绑定 ${new_data.正则.length} 个正则`, TOAST_TITLE);
}

export async function importRegexes(title: string, silent_if_complete: boolean) {
  const data = loadSyncedData();
  if (data.正则.length === 0) {
    if (!silent_if_complete) {
      toastr.info('捆绑包还没有绑定任何正则', TOAST_TITLE);
    }
    return;
  }

  const global_ids = new Set(getGlobalRegexes().map(regex => regex.id));
  const missing = data.正则.filter(regex => !global_ids.has(regex.id));
  if (missing.length === 0 && silent_if_complete) {
    return;
  }

  const confirmed = await confirmWithVue(ListPanel, {
    title,
    description: [`捆绑包 '${data.捆绑包id}' 绑定的正则依次为:`],
    items: data.正则.map(regex => ({
      id: regex.id,
      name: regex.script_name,
      note: global_ids.has(regex.id) ? '已存在' : undefined,
    })),
    footer: ['已存在的正则不会改动, 不存在的正则将添加到全局正则末尾'],
  });
  if (confirmed === null) {
    return;
  }
  if (missing.length === 0) {
    toastr.info('所有正则都已存在, 无需导入', TOAST_TITLE);
    return;
  }

  await updateTavernRegexesWith(
    regexes => [...regexes, ...missing.map(regex => ({ ...regex, enabled: data.开关状态[regex.id] ?? true }))],
    { type: 'global' },
  );
  toastr.success(`已导入 ${missing.length} 个正则`, TOAST_TITLE);
}

async function uninstallRegexes() {
  const data = loadSyncedData();
  const global_ids = new Set(getGlobalRegexes().map(regex => regex.id));
  const existing = data.正则.filter(regex => global_ids.has(regex.id));
  if (existing.length === 0) {
    toastr.info('全局正则中没有该捆绑包绑定的正则', TOAST_TITLE);
    return;
  }

  const confirmed = await confirmWithVue(ListPanel, {
    title: '卸载正则',
    description: ['将从全局正则中删除以下正则:'],
    items: existing.map(regex => ({ id: regex.id, name: regex.script_name })),
    footer: ['捆绑包仍会保留这些正则的数据, 之后可以通过"导入正则"重新导入'],
  });
  if (confirmed === null) {
    return;
  }

  const ids = new Set(existing.map(regex => regex.id));
  await updateTavernRegexesWith(regexes => regexes.filter(regex => !ids.has(regex.id)), { type: 'global' });
  toastr.success(`已删除 ${existing.length} 个正则`, TOAST_TITLE);
}

//----------------------------------------------------------------------------------------------------------------------
const rebind_regexes: Button = {
  name: '重绑正则',
  function: rebindRegexes,
};

const import_regexes: Button = {
  name: '导入正则',
  function: () => importRegexes('导入正则', false),
};

const uninstall_regexes: Button = {
  name: '卸载正则',
  function: uninstallRegexes,
};

const hide_buttons: Button = {
  name: '隐藏按钮',
  function: async () => {
    const confirmed = await confirmWithVue(ListPanel, {
      title: '隐藏按钮',
      description: [
        '确定要隐藏本脚本的所有按钮吗?',
        '之后可以在酒馆助手脚本库中编辑本脚本, 在按钮设置里重新启用这些按钮.',
      ],
    });
    if (confirmed === null) {
      return;
    }
    const names = buttons.map(button => button.name);
    updateScriptButtonsWith(buttons =>
      buttons.map(button => (names.includes(button.name) ? { ...button, visible: false } : button)),
    );
  },
};

const buttons: Button[] = [rebind_regexes, import_regexes, uninstall_regexes, hide_buttons];

//----------------------------------------------------------------------------------------------------------------------
function registerButtons(buttons: Button[]) {
  buttons.forEach(button => {
    eventClearEvent(getButtonEvent(button.name));
    eventOn(getButtonEvent(button.name), errorCatched(button.function));
  });
  appendInexistentScriptButtons(buttons.map(button => ({ name: button.name, visible: true })));
}

export function initButtons() {
  registerButtons(buttons);
}
