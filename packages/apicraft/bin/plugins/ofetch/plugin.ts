import { createGroupedHandler } from '../helpers';
import { classHandler } from './class/plugin';
import { composedHandler } from './composed/plugin';
import { standaloneHandler } from './standalone/plugin';

export const handler = createGroupedHandler({
  class: classHandler,
  composed: composedHandler,
  standalone: standaloneHandler
});
