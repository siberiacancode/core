const node = (id, type, children = [], x = 0) => ({
  id,
  type,
  name: id,
  children,
  absoluteBoundingBox: { x, y: 0, width: 360, height: 200 }
});
const page = (id, ...children) => ({ id, type: 'CANVAS', name: id, children });
const file = (...children) => ({
  document: { id: 'root', name: 'Test', type: 'DOCUMENT', children }
});
const surface = 'VariableID:surface';
const panel = (id, x, children = []) => ({
  ...node(id, 'FRAME', children, x),
  fills: [
    {
      type: 'SOLID',
      color: { r: 1, g: 1, b: 1 },
      boundVariables: { color: { type: 'VARIABLE_ALIAS', id: surface } }
    }
  ]
});
export const meta = {
  variables: {
    [surface]: {
      id: surface,
      name: 'surface',
      resolvedType: 'COLOR',
      variableCollectionId: 'theme',
      valuesByMode: {
        '1:0': { r: 1, g: 1, b: 1, a: 1 },
        '1:1': { r: 23 / 255, g: 25 / 255, b: 28 / 255, a: 1 }
      }
    }
  },
  variableCollections: {
    theme: {
      id: 'theme',
      name: 'Theme',
      defaultModeId: '1:0',
      modes: [
        { modeId: '1:0', name: 'Light' },
        { modeId: '1:1', name: 'Dark' }
      ],
      variableIds: [surface]
    }
  }
};
export const data = file(
  page(
    '0:1',
    panel('left', 0, [node('card', 'FRAME', [{ ...node('text', 'TEXT'), characters: 'Test' }])]),
    panel('right', 368)
  ),
  page('0:2', node('master', 'COMPONENT', [node('child', 'FRAME')]), {
    ...node('copy', 'INSTANCE', [], 365),
    componentId: 'master'
  })
);
export const comments = {
  version: 1,
  comments: [
    {
      id: 'one',
      author: 'Test',
      message: 'Test',
      status: 'open',
      target: { type: 'NODE', pageId: '0:1', nodeId: 'card', position: { x: 0.98, y: 0.14 } },
      createdAt: '2026-01-01T00:00:00Z',
      replies: []
    }
  ]
};
const variants = ['secondary', 'primary'];
const buttons = variants.map((variant, i) => {
  const label = i ? 'OK' : 'Отмена';
  return {
    ...node(`button${i}`, 'INSTANCE', [{ ...node(`label${i}`, 'TEXT'), characters: label }]),
    componentId: variant,
    componentProperties: {
      Variant: { type: 'VARIANT', value: variant },
      Label: { type: 'TEXT', value: label }
    }
  };
});
export const header = file(
  page('actions', node('header', 'FRAME', buttons)),
  page(
    'components',
    node(
      'Button',
      'COMPONENT_SET',
      variants.map((v) => ({ ...node(v, 'COMPONENT'), name: `Variant=${v}` }))
    )
  )
);
export const images = {
  ...file(
    page(
      'images',
      node(
        'container',
        'FRAME',
        ['a', 'b', 'c', 'a'].map((imageKey, i) => ({ ...node(`image${i}`, 'RECTANGLE'), imageKey }))
      )
    )
  ),
  images: {
    a: './images/a.png',
    b: './images/b.png',
    c: './images/c.png'
  }
};
