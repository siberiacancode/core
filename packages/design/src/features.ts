export type ViewerMode = 'build' | 'ui';

export interface ViewerFeatures {
  comments: boolean;
  liveReload: boolean;
}

export const resolveFeatures = (
  mode: ViewerMode,
  overrides?: Partial<ViewerFeatures>
): ViewerFeatures => ({
  comments: mode === 'ui',
  liveReload: mode === 'ui',
  ...overrides
});
