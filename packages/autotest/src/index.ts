import type { Page } from '@playwright/test';
import type {
  GraphQLRequestConfig,
  MockServerComponent,
  RestRequestConfig
} from 'mock-config-server';

import { cookie } from '@siberiacancode/playwright';

export interface CaseStep {
  action: string | string[];
  comments?: string | string[];
  expected?: string[];
  testData?: string | string[];
}

export interface Automation {
  path: string;
  test: string;
}

export type TestCasePriority = 'High' | 'Low' | 'Medium';
export type TestCaseState = 'NeedsWork' | 'NotReady' | 'Ready';

export interface TestCase {
  automation?: { references: Automation[] };
  description?: string | string[];
  name: string;
  parameters?: Array<Record<string, boolean | number | string | null>>;
  postconditions?: CaseStep[];
  preconditions?: CaseStep[];
  priority?: TestCasePriority;
  state?: TestCaseState;
  steps: CaseStep[];
}

export const createTestCases = <const T extends TestCase[]>(testCases: T): T => testCases;

type MergedCase<T extends TestCase> = T & { id: string };
type MergedCases<T extends readonly (readonly TestCase[])[]> = {
  [Name in T[number][number]['name']]: Extract<MergedCase<T[number][number]>, { name: Name }>;
};

export const mergeCases = <const T extends readonly (readonly TestCase[])[]>(
  ...groups: T
): MergedCases<T> => {
  const names = new Set<string>();

  const entries = groups.flat().map((testCase, index) => {
    if (names.has(testCase.name)) {
      throw new Error(`duplicate test case name "${testCase.name}"`);
    }

    names.add(testCase.name);

    return [testCase.name, { ...testCase, id: String(index + 1) }];
  });

  return Object.fromEntries(entries) as MergedCases<T>;
};

export const createPreconditions = <const T extends Record<string, CaseStep>>(
  preconditions: T
): T => preconditions;

export interface CreateTestCaseMockParams extends Omit<MockServerComponent, 'configs'> {
  caseId: string;
  configs: Array<GraphQLRequestConfig | RestRequestConfig>;
  cookieName?: string;
}

export const DEFAULT_TEST_CASE_COOKIE_NAME = 'test-case';

export const createTestCaseMock = ({
  caseId,
  cookieName = DEFAULT_TEST_CASE_COOKIE_NAME,
  configs,
  baseUrl = '/api/tester',
  name = `case/${caseId}`,
  interceptors = []
}: CreateTestCaseMockParams): MockServerComponent => ({
  baseUrl,
  name,
  configs: configs.map((config) => ({
    ...config,
    routes: config.routes.map((route) => {
      const cookies = route.entities?.cookies;

      if (typeof cookies === 'function') {
        throw new TypeError('createTestCaseMock cannot extend a cookies comparator');
      }

      return {
        ...route,
        entities: {
          ...route.entities,
          cookies: {
            ...cookies,
            [cookieName]: caseId
          }
        }
      };
    })
  })) as Array<GraphQLRequestConfig | RestRequestConfig>,
  interceptors
});

export const setTestCase = async (
  page: Page,
  caseId: string,
  cookieName = DEFAULT_TEST_CASE_COOKIE_NAME
) =>
  cookie.setItem(page, cookieName, caseId, {
    domain: 'localhost',
    path: '/'
  });
