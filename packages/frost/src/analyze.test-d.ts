import { describe, expectTypeOf, it } from 'vitest';

import type { AnalysisReport, AnalyzeOptions, ProjectFiles, Severity } from './index';

import { analyze } from './index';

describe('analyze types', () => {
  it('Should accept local directories and complete in-memory projects', () => {
    expectTypeOf(analyze).toBeCallableWith();
    expectTypeOf(analyze).toBeCallableWith({ cwd: './app', production: true });
    expectTypeOf<ProjectFiles>().toExtend<AnalyzeOptions>();
    expectTypeOf(analyze).returns.toEqualTypeOf<Promise<AnalysisReport>>();
  });
  it('Should preserve the report schema and severity types', () => {
    expectTypeOf<AnalysisReport['schemaVersion']>().toEqualTypeOf<1>();
    expectTypeOf<AnalysisReport['vulnerabilities'][number]['severity']>().toEqualTypeOf<Severity>();
    expectTypeOf<AnalysisReport['summary']['dependencies']['total']>().toBeNumber();
  });
});
