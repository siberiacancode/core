import { createContext, useContext } from 'react';

export const ViewerRootContext = createContext<ShadowRoot | null>(null);
// eslint-disable-next-line react/no-use-context -- The public component also supports React 18.
export const useViewerRoot = () => useContext(ViewerRootContext) ?? document;
