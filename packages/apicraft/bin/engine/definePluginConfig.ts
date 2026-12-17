import type { ClientPlugin, PluginContext } from './types';

export const definePluginConfig =
  <Options extends object>(plugin: {
    name: string;
    handler: (context: PluginContext<Options>) => void;
  }) =>
  (options: Options & { exportFromIndex?: boolean }): ClientPlugin => ({
    name: plugin.name,
    exportFromIndex: options.exportFromIndex,
    handler: (context) => plugin.handler({ ...context, config: { ...context.config, ...options } })
  });
