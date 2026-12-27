import type { Layer, SceneNode } from '../engine/scene.ts';
import type { Issue } from '../engine/validate.ts';

import { animations } from './animations.ts';

interface PluginResult {
  issues?: { path: PropertyKey[]; message: string }[];
  apply?: (node: SceneNode) => void;
}

interface DesignPlugin {
  name: string;
  parse: (data: unknown) => PluginResult;
}

const plugins: DesignPlugin[] = [animations];

// Instances share their master's parsed settings for the lifetime of the project.
export function createPluginResolver() {
  const resolvers = plugins.map(({ name, parse }) => {
    const cache = new WeakMap<Layer, PluginResult>();
    return (
      node: SceneNode,
      layer: Layer,
      master: Layer | undefined,
      issues: Map<string, Issue>
    ) => {
      const owner = layer.sharedPluginData?.[name] === undefined ? master : layer;
      const data = owner?.sharedPluginData?.[name];
      if (!owner || data === undefined) return;
      let result = cache.get(owner);
      if (!result) {
        result = parse(data);
        cache.set(owner, result);
      }
      result.apply?.(node);
      for (const issue of result.issues ?? []) {
        const path = ['sharedPluginData', name, ...issue.path].join('.');
        issues.set(JSON.stringify([owner.id, path]), {
          severity: 'warning',
          nodeId: owner.id,
          path,
          message: `Invalid ${name} data on ${owner.id}: ${issue.message}`,
          plugin: name
        });
      }
    };
  });
  return (node: SceneNode, layer: Layer, master: Layer | undefined, issues: Map<string, Issue>) => {
    if (!layer.sharedPluginData && !master?.sharedPluginData) return;
    for (const resolve of resolvers) resolve(node, layer, master, issues);
  };
}
