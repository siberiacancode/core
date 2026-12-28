import type { ProjectOptions } from './project.ts';

import { loadProject, print, projectOptions } from './project.ts';

export const validate = {
  command: 'validate <input>',
  describe: 'Validate a design document, variables and image fills',
  builder: projectOptions,
  handler: async (options: ProjectOptions) => {
    const result = await loadProject(options, 'validate');
    if (!result) return;
    const { valid, issues, pages } = result;
    print({ valid, issues, pages: pages.map(({ id, name }) => ({ id, name })) });
  }
};
