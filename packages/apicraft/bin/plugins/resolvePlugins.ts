import type { ClientPlugin, ResolvePlugins } from '../engine/types';
import type { ApicraftOption } from '../schemas';

type PluginFactory = (option: ApicraftOption) => ClientPlugin | undefined;

const registry: PluginFactory[] = [];

export const resolvePlugins: ResolvePlugins = (option) =>
  registry.map((create) => create(option)).filter((plugin) => plugin !== undefined);
