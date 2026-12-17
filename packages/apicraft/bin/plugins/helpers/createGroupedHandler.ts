import type { PluginContext } from '../../engine/types';
import type { RuntimeOptions } from '../../schemas';

import { getRequests } from './getRequestInfo';

type Context = PluginContext<RuntimeOptions>;
export type GroupedContext = Pick<Context, 'config' | 'createFile'> & {
  requests: ReturnType<typeof getRequests>;
};
type Handler = (context: GroupedContext) => void;

export const createGroupedHandler =
  (handlers: { class: Handler; composed: Handler; standalone: Handler }) => (plugin: Context) => {
    const { groupBy = 'standalone' } = plugin.config;
    const handler =
      groupBy === 'paths' || groupBy === 'tags' ? handlers.composed : handlers[groupBy];
    handler({
      config: plugin.config,
      createFile: plugin.createFile,
      requests: getRequests(plugin)
    });
  };
