import type { ProjectOptions } from './project.ts';

import { loadProject, print, projectOptions } from './project.ts';

export const list = {
  command: 'list <input>',
  describe: 'List layers and component IDs',
  builder: projectOptions,
  handler: async (options: ProjectOptions) => {
    const result = await loadProject(options, 'list');
    if (!result) return;
    const { valid, issues, pages, project } = result;
    const scenes = pages.map((p) => ({ page: p, scene: project.pageScene(p.id) }));
    print({
      valid,
      issues,
      pages: scenes.map(({ page, scene }) => ({
        id: page.id,
        name: page.name,
        nodes: [...scene.byId.values()].map((n) => ({
          id: n.id,
          name: n.source.name,
          type: n.source.type,
          parent: n.parent?.id,
          component: n.component?.name
        }))
      }))
    });
  }
};
