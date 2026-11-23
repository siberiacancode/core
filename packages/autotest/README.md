# 🧪 autotest

Typed test-case helpers and automation utilities.

## Installation

```bash
npm install @siberiacancode/autotest
```

## Test cases

```ts
import { createTestCases } from '@siberiacancode/autotest';

export const cases = createTestCases([
  {
    name: 'Авторизация пользователя',
    priority: 'High',
    state: 'Ready',
    steps: [{ action: 'Открыть страницу входа', expected: ['Страница открыта'] }]
  }
]);
```

`createTestCases` and `createPreconditions` validate the shape without widening keys and literal values.

`mergeCases` объединяет группы кейсов в объект с ключами по именам. Функция назначает ID
по порядку, начиная с `1`, и выбрасывает ошибку при повторении имени:

```ts
import { createTestCases, mergeCases } from '@siberiacancode/autotest';

const casesByName = mergeCases(
  createTestCases([{ name: 'Авторизация пользователя', steps: [] }]),
  createTestCases([{ name: 'Профиль пользователя', steps: [] }])
);
const authCase = casesByName['Авторизация пользователя'];
// authCase.id === '1'
```

## Test case runtime

Create a mock-server component whose REST and GraphQL routes are selected by the test case cookie:

```ts
import { createTestCaseMock } from '@siberiacancode/autotest';

export default createTestCaseMock({
  caseId: '42',
  cookieName: 'project-test-case',
  configs: [usersRestConfig, usersGraphQLConfig]
});
```

Set the same cookie in Playwright before opening the tested page:

```ts
import { setTestCase } from '@siberiacancode/autotest';

await setTestCase(page, '42', 'project-test-case');
```

The cookie name is optional. Both helpers use the exported `DEFAULT_TEST_CASE_COOKIE_NAME` string
(`test-case`) by default.
