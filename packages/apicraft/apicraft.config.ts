import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([
  {
    input: 'example-apiV1.yaml',
    output: 'generated/axios-class',
    groupBy: 'class',
    plugins: ['faker']
  },
  {
    input: 'example-apiV1.yaml',
    output: 'generated/axios-class-runtime',
    instance: { name: 'axios' },
    baseUrl: '/api',
    nameBy: 'path',
    groupBy: 'class',
    plugins: ['tanstack']
  }
]);
