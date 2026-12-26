import { resolveFeatures } from '../features';

export const localServer = import.meta.env.DEV || import.meta.env.MODE === 'package';
export const features = resolveFeatures(localServer ? 'ui' : 'build');
