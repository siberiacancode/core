// @vitest-environment node
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import type { FetchesResponse } from './index';

import fetches, {
  create,
  DEFAULT_VALIDATE_STATUS,
  ResponseError,
  toFormData,
  toURLSearchParams
} from './index';

interface User {
  id: number;
}

interface CreateUserBody {
  name: string;
}

const Fetches = fetches.Fetches;

const createMockResponse = (
  data: unknown = {},
  init: { status?: number; statusText?: string; headers?: Record<string, string> } = {}
) => {
  const body = typeof data === 'string' ? data : JSON.stringify(data);
  return new Response(body, {
    status: init.status ?? 200,
    statusText: init.statusText ?? 'OK',
    headers: new Headers(init.headers ?? {})
  });
};

const mockedFetch = vi.fn();

const getSentRequest = () => {
  const [[url, config]] = mockedFetch.mock.calls;
  return new Request(new URL(url, 'https://example.com'), config);
};

beforeEach(() => {
  vi.stubGlobal('fetch', mockedFetch);
});

describe('Exports and instance', () => {
  it('Should export fetches', () => {
    expect(fetches).toBeDefined();
    expect(create).toBe(fetches.create);
    expect(typeof fetches.get).toBe('function');
    expect(Fetches).toBeDefined();
  });

  it('Should create instance with default options', async () => {
    const api = fetches.create();
    mockedFetch.mockResolvedValueOnce(createMockResponse({ ok: true }));

    expect(api.baseURL).toBe('');
    expect(api.headers).toEqual({});
    expect(api.parse).toBeUndefined();
    expect(api.validateStatus).toBe(DEFAULT_VALIDATE_STATUS);

    await api.get('/');
    expect(mockedFetch).toHaveBeenCalledWith('/', expect.any(Object));
  });

  it('Should create instance with custom options', async () => {
    const customValidate = vi.fn(() => true);
    const api = fetches.create({
      baseURL: '/api',
      headers: { 'x-custom': 'a' },
      parse: 'json',
      validateStatus: customValidate
    });
    mockedFetch.mockResolvedValueOnce(createMockResponse({ id: 1 }));

    expect(api.baseURL).toBe('/api');
    expect(api.headers).toEqual({ 'x-custom': 'a' });
    expect(api.parse).toBe('json');
    expect(api.validateStatus).toBe(customValidate);

    await api.get('/users');
    expect(mockedFetch).toHaveBeenCalledWith(
      '/api/users',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-custom': 'a' })
      })
    );
    expect(customValidate).toHaveBeenCalledWith(200);
  });
});

describe('baseURL and request URL', () => {
  it('Should combine instance baseURL and path', async () => {
    const api = fetches.create({ baseURL: '/api' });
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/users');
    expect(mockedFetch).toHaveBeenCalledWith('/api/users', expect.any(Object));
  });

  it('Should override instance baseURL with request option baseURL', async () => {
    const api = fetches.create({ baseURL: '/api' });
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/users', { baseURL: '/new-api' });
    expect(mockedFetch).toHaveBeenCalledWith('/new-api/users', expect.any(Object));
  });

  it('Should append query params to URL', async () => {
    const api = fetches.create();
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/search', { query: { a: '1', b: 2, c: undefined, d: null } });
    const [[url]] = mockedFetch.mock.calls;

    expect(url).toContain('a=1');
    expect(url).toContain('b=2');
    expect(url).not.toContain('c=');
    expect(url).not.toContain('d=');
    expect(url).toMatch(/\?.*/);
  });

  it('Should append query array values (multiple same key)', async () => {
    const api = fetches.create();
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/', { query: { ids: [1, 2] } });
    const [[url]] = mockedFetch.mock.calls;
    expect(url).toContain('ids=1');
    expect(url).toContain('ids=2');
  });

  it('Should omit query null/undefined from URL', async () => {
    const api = fetches.create();
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/', { query: { a: '1', b: null, c: undefined } });
    const [[url]] = mockedFetch.mock.calls;
    expect(url).toContain('a=1');
    expect(url).not.toContain('b=');
    expect(url).not.toContain('c=');
  });
});

describe('Request types', () => {
  it('Should type request bodies independently of responses', () => {
    const post = fetches.post<User, CreateUserBody>;
    expectTypeOf(post).parameter(1).toEqualTypeOf<CreateUserBody | undefined>();
    expectTypeOf(post).returns.toEqualTypeOf<Promise<FetchesResponse<User>>>();
    expectTypeOf(fetches.put<User, CreateUserBody, User>).returns.toEqualTypeOf<Promise<User>>();
    expectTypeOf(fetches.patch<User, CreateUserBody>)
      .parameter(1)
      .toEqualTypeOf<CreateUserBody | undefined>();
    const call = fetches.call<User, CreateUserBody>;
    expectTypeOf(call)
      .parameter(2)
      .exclude<undefined>()
      .toHaveProperty('body')
      .toEqualTypeOf<CreateUserBody | undefined>();
    expectTypeOf(toFormData<CreateUserBody>)
      .parameter(0)
      .toEqualTypeOf<CreateUserBody>();
    expectTypeOf(toURLSearchParams<CreateUserBody>)
      .parameter(0)
      .toEqualTypeOf<CreateUserBody>();
  });
});

describe('Methods and body', () => {
  it('Should call fetch with method GET', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.get('/');
    expect(mockedFetch).toHaveBeenCalledWith('/', expect.objectContaining({ method: 'GET' }));
  });

  it('Should call fetch with method HEAD', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.head('/');
    expect(mockedFetch).toHaveBeenCalledWith('/', expect.objectContaining({ method: 'HEAD' }));
  });

  it('Should call fetch with method DELETE', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.delete('/');
    expect(mockedFetch).toHaveBeenCalledWith('/', expect.objectContaining({ method: 'DELETE' }));
  });

  it('Should call fetch with method POST', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.post('/', { foo: 1 });
    expect(mockedFetch).toHaveBeenCalledWith(
      '/',
      expect.objectContaining({
        method: 'POST',
        body: '{"foo":1}',
        headers: expect.objectContaining({ 'content-type': 'application/json' })
      })
    );
  });

  it('Should call fetch with method PUT', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.put('/', { bar: 2 });
    expect(mockedFetch).toHaveBeenCalledWith(
      '/',
      expect.objectContaining({
        method: 'PUT',
        body: '{"bar":2}',
        headers: expect.objectContaining({ 'content-type': 'application/json' })
      })
    );
  });

  it('Should call fetch with method PATCH', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.patch('/', { baz: 3 });
    expect(mockedFetch).toHaveBeenCalledWith(
      '/',
      expect.objectContaining({
        method: 'PATCH',
        body: '{"baz":3}'
      })
    );
  });

  it('Should pass FormData body', async () => {
    const formData = new FormData();
    formData.set('foo', 'bar');
    mockedFetch.mockResolvedValueOnce(createMockResponse());

    await fetches.post('/', formData);
    const [[url, config]] = mockedFetch.mock.calls;

    expect(url).toBe('/');
    expect(config.body).toBeInstanceOf(FormData);
    expect(config.headers['content-type']).toBeUndefined();
  });

  it('Should pass string body through', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.post('/', 'plain');
    const [[url, config]] = mockedFetch.mock.calls;

    expect(url).toBe('/');
    expect(config.body).toBe('plain');
    expect(config.headers['content-type']).toBeUndefined();
  });

  it('Should call fetch', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await fetches.call('GET', '/custom');
    expect(mockedFetch).toHaveBeenCalledWith('/custom', expect.objectContaining({ method: 'GET' }));
  });
  it('Should let fetch generate the multipart boundary and preserve files', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    const api = fetches.create({ headers: { 'Content-Type': 'application/json' } });
    const file = new File(['hello'], 'hello.txt');
    const body = toFormData({ file, tags: ['a', 'b'], age: 0, active: false, skipped: null });
    await api.post('/', body, { headers: { 'content-type': 'multipart/form-data' } });
    const sent = getSentRequest();
    expect(sent.headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=/);
    const form = await sent.formData();
    expect(await (form.get('file') as File).text()).toBe('hello');
    expect(form.getAll('tags')).toEqual(['a', 'b']);
    expect(form.get('age')).toBe('0');
    expect(form.get('active')).toBe('false');
    expect(form.has('skipped')).toBe(false);
    expect(api.headers['Content-Type']).toBe('application/json');
  });

  it('Should encode form fields using the same rules as query parameters', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    const fields = { q: 'a & b', ids: [1, 2], active: false, missing: undefined };
    const api = fetches.create({ headers: { 'Content-Type': 'application/json' } });
    await api.post('/', toURLSearchParams(fields), { query: fields });
    const sent = getSentRequest();
    expect(sent.headers.get('content-type')).toContain('application/x-www-form-urlencoded');
    const encoded = 'q=a+%26+b&ids=1&ids=2&active=false';
    expect(await sent.text()).toBe(encoded);
    expect(sent.url).toContain(`?${encoded}`);
  });

  it.each([
    { name: 'ArrayBuffer', body: new ArrayBuffer(4) },
    { name: 'Uint8Array subarray', body: new Uint8Array([1, 2]).subarray(1) },
    { name: 'DataView', body: new DataView(new ArrayBuffer(2)) },
    { name: 'Blob', body: new Blob() },
    { name: 'ReadableStream', body: new ReadableStream() },
    { name: 'empty string', body: '' }
  ])('Should pass $name through without JSON serialization', async ({ body }) => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    const response = await fetches.patch('/', body);
    expect(response.config.body).toBe(body);
    expect(getSentRequest().headers.get('content-type')).not.toBe('application/json');
  });
});

describe('Form serialization', () => {
  it('Should use brackets for nested objects and index arrays of objects', () => {
    interface Payload {
      items: { id: number; note?: string | null }[];
      user: { address: { city: string }; tags: string[] };
    }
    const fields: Payload = {
      user: { address: { city: 'Moscow' }, tags: ['a', 'b'] },
      items: [{ id: 1, note: null }, { id: 2 }]
    };
    const entries = [
      ['user[address][city]', 'Moscow'],
      ['user[tags]', 'a'],
      ['user[tags]', 'b'],
      ['items[0][id]', '1'],
      ['items[1][id]', '2']
    ];
    expect(Array.from(toFormData<Payload>(fields).entries())).toEqual(entries);
    expect(Array.from(toURLSearchParams<Payload>(fields).entries())).toEqual(entries);
  });

  it('Should preserve nested files', () => {
    const avatar = new File(['hello'], 'avatar.txt');
    expect(toFormData({ user: { avatar } }).get('user[avatar]')).toBe(avatar);
  });

  it('Should serialize dates as ISO strings under repeated keys', () => {
    const dates = [new Date(0), new Date(1000)];
    const expected = ['1970-01-01T00:00:00.000Z', '1970-01-01T00:00:01.000Z'];
    expect(toFormData({ dates }).getAll('dates')).toEqual(expected);
    expect(toURLSearchParams({ dates }).getAll('dates')).toEqual(expected);
  });

  it('Should reject files in URL search parameters', () => {
    expect(() => toURLSearchParams({ avatar: new Blob() })).toThrow(
      'Files require FormData: avatar'
    );
  });

  it('Should identify unsupported nested fields', () => {
    expect(() => toFormData({ user: { tags: new Set() } })).toThrow(
      'Unsupported field: user[tags]'
    );
    expect(() => toURLSearchParams({ callback: () => true })).toThrow(
      'Unsupported field: callback'
    );
  });

  it('Should reject circular references', () => {
    interface Item {
      child?: Item;
    }
    const item: Item = {};
    item.child = item;
    expect(() => toURLSearchParams({ item })).toThrow(/Circular reference/);
  });
});

describe('Headers', () => {
  it('Should send instance headers on every request', async () => {
    const api = fetches.create({ headers: { 'x-custom': 'a' } });
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/');

    expect(mockedFetch).toHaveBeenCalledWith(
      '/',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-custom': 'a' })
      })
    );
  });

  it('Should merge request headers with instance headers (request overrides)', async () => {
    const api = fetches.create({ headers: { 'x-custom': 'instance' } });
    mockedFetch.mockResolvedValueOnce(createMockResponse());

    await api.get('/', { headers: { 'x-custom': 'request' } });
    expect(mockedFetch).toHaveBeenCalledWith(
      '/',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-custom': 'request' })
      })
    );
  });

  it('Should respect a request content type regardless of casing', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    const api = fetches.create({ headers: { 'content-type': 'application/json' } });
    await api.post<User, CreateUserBody>(
      '/',
      { name: 'Ivan' },
      {
        headers: { 'Content-Type': 'application/vnd.api+json' }
      }
    );
    expect(getSentRequest().headers.get('content-type')).toBe('application/vnd.api+json');
  });

  it('Should merge all header names case-insensitively', async () => {
    const api = fetches.create({ headers: { Authorization: 'initial', Accept: 'text/plain' } });
    api.setHeaders({ AUTHORIZATION: 'updated' });
    mockedFetch.mockResolvedValueOnce(createMockResponse());

    await api.get('/', { headers: { aCcEpT: 'application/json' } });

    expect(mockedFetch.mock.calls[0][1].headers).toEqual({
      authorization: 'updated',
      accept: 'application/json'
    });
    expect(api.headers).toEqual({ authorization: 'updated', accept: 'text/plain' });
  });

  it('Should merge setHeaders into instance headers', async () => {
    const api = fetches.create({ headers: { 'x-custom': '1' } });
    api.setHeaders({ 'x-key': '2' });

    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/');
    expect(mockedFetch).toHaveBeenCalledWith(
      '/',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-custom': '1', 'x-key': '2' })
      })
    );
  });
});

describe('Parse', () => {
  it('Should use instance parse when request parse is not set', async () => {
    const api = fetches.create({ baseURL: '', parse: 'json' });
    const data = { x: 1 };
    mockedFetch.mockResolvedValueOnce(createMockResponse(data));
    const response = await api.get('/');
    expect(response.data).toEqual(data);
  });

  it('Should parse response via response.json() when parse is "json"', async () => {
    const data = { id: 1, name: 'test' };
    mockedFetch.mockResolvedValueOnce(createMockResponse(data));
    const response = await fetches.get('/', { parse: 'json' });
    expect(response.data).toEqual(data);
  });

  it('Should use response.text() when parse is "text"', async () => {
    const text = 'hello';
    mockedFetch.mockResolvedValueOnce(createMockResponse(text));
    const response = await fetches.get('/', { parse: 'text' });
    expect(response.data).toBe(text);
  });

  it('Should return response.body when parse is "raw"', async () => {
    const mockRes = createMockResponse('ignored');
    mockedFetch.mockResolvedValueOnce(mockRes);
    const response = await fetches.get('/', { parse: 'raw' });
    expect(response.data).toBe(mockRes.body);
  });

  it('Should call custom parse function and put result in response.data', async () => {
    const customParse = vi.fn().mockResolvedValue({ parsed: true });
    mockedFetch.mockResolvedValueOnce(createMockResponse('body'));
    const response = await fetches.get('/', { parse: customParse });
    expect(customParse).toHaveBeenCalled();
    expect(response.data).toEqual({ parsed: true });
  });

  it('Should trigger json parse by Content-Type application/json when parse not set', async () => {
    mockedFetch.mockResolvedValueOnce(
      createMockResponse({ a: 1 }, { headers: { 'content-type': 'application/json' } })
    );
    const response = await fetches.get('/');
    expect(response.data).toEqual({ a: 1 });
  });
});

describe('validateStatus', () => {
  it('Should treat 2xx as success and throw on 4xx/5xx without interceptors', async () => {
    mockedFetch.mockResolvedValueOnce(
      createMockResponse({}, { status: 404, statusText: 'Not Found' })
    );
    await expect(fetches.get('/')).rejects.toThrow(ResponseError);
  });

  it('Should change behavior for next requests when using setValidateStatus', async () => {
    const api = fetches.create();
    api.setValidateStatus((status) => status >= 200 && status < 400);

    mockedFetch.mockResolvedValueOnce(createMockResponse({}, { status: 301, statusText: 'Moved' }));

    const response = await api.get('/');
    expect(response.status).toBe(301);
  });
});

describe('ResponseError', () => {
  it('Should throw ResponseError with response and request on invalid status without interceptors', async () => {
    mockedFetch.mockResolvedValueOnce(
      createMockResponse(
        { error: 'bad' },
        { status: 500, statusText: 'Server Error', headers: { 'content-type': 'application/json' } }
      )
    );
    try {
      await fetches.get('/');
    } catch (err: any) {
      const error = err as ResponseError;
      expect(error).toBeInstanceOf(ResponseError);
      expect(error.response).toBeDefined();
      expect(error.response.status).toBe(500);
      expect(error.response.data).toEqual({ error: 'bad' });
      expect(error.request).toBeDefined();
      expect(error.request.url).toBe('/');
      expect(error.request.method).toBe('GET');
      expect(error.message).toBe('Server Error');
    }
  });
});

describe('Request interceptors', () => {
  it('Should use returned config for fetch when onSuccess receives config', async () => {
    const api = fetches.create();

    api.interceptors.request.use((config) => {
      config.headers!.authorization = 'Bearer token';
      return config;
    });

    mockedFetch.mockResolvedValueOnce(createMockResponse());

    await api.get('/users');

    expect(mockedFetch).toHaveBeenCalledWith(
      '/users',
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: 'Bearer token' })
      })
    );
  });

  it('Should trigger failure callback', async () => {
    const api = fetches.create();
    const onFailure = vi.fn();

    api.interceptors.request.use(() => {
      throw new Error('req err');
    }, onFailure);

    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/');

    expect(onFailure).toHaveBeenCalled();
  });

  it('Should remove interceptor when using eject', async () => {
    const api = fetches.create();

    const addHeader = vi.fn((config) => {
      config.headers = { ...config.headers, 'x-injected': 'yes' };
      return config;
    });

    const interceptor = api.interceptors.request.use(addHeader);
    mockedFetch.mockResolvedValueOnce(createMockResponse());

    await api.get('/');

    expect(addHeader).toHaveBeenCalledTimes(1);
    expect(mockedFetch).toHaveBeenLastCalledWith(
      '/',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-injected': 'yes' })
      })
    );
    api.interceptors.request.eject(interceptor);
    mockedFetch.mockResolvedValueOnce(createMockResponse());

    await api.get('/');

    expect(addHeader).toHaveBeenCalledTimes(1);
    expect(mockedFetch).toHaveBeenLastCalledWith(
      '/',
      expect.not.objectContaining({
        headers: expect.objectContaining({ 'x-injected': 'yes' })
      })
    );
  });
});

describe('Response interceptors', () => {
  it('Should use success return value as request result', async () => {
    const api = fetches.create();

    api.interceptors.response.use(
      (response) => ({ ...response, data: { wrapped: response.data } }) as typeof response
    );

    mockedFetch.mockResolvedValueOnce(
      createMockResponse({ id: 1 }, { headers: { 'content-type': 'application/json' } })
    );

    const response = await api.get('/');

    expect(response.data).toEqual({ wrapped: { id: 1 } });
  });

  it('Should return data from failure callback', async () => {
    const api = fetches.create();

    api.interceptors.response.use(
      undefined,
      (error) => ({ ...error.response, data: { recovered: true } }) as typeof error.response
    );

    mockedFetch.mockResolvedValueOnce(
      createMockResponse({ err: 'x' }, { status: 500, statusText: 'Error' })
    );

    const response = await api.get('/');

    expect(response.data).toEqual({ recovered: true });
    expect(response.status).toBe(500);
  });

  it('Should trigger failure callback', async () => {
    const api = fetches.create();
    const onFailure = vi.fn();

    api.interceptors.response.use(() => {
      throw new Error('res err');
    }, onFailure);

    mockedFetch.mockResolvedValueOnce(createMockResponse());
    await api.get('/');

    expect(onFailure).toHaveBeenCalled();
  });

  it('Should remove response interceptor when using eject', async () => {
    const api = fetches.create();

    const transform = vi.fn((response) => ({ ...response, data: 'transformed' }));
    const interceptor = api.interceptors.response.use(transform);

    mockedFetch.mockResolvedValueOnce(
      createMockResponse({ original: true }, { headers: { 'content-type': 'application/json' } })
    );

    await api.get('/');

    expect(transform).toHaveBeenCalledTimes(1);

    api.interceptors.response.eject(interceptor);
    mockedFetch.mockResolvedValueOnce(
      createMockResponse({ original: true }, { headers: { 'content-type': 'application/json' } })
    );

    const response = await api.get('/');

    expect(transform).toHaveBeenCalledTimes(1);
    expect(response.data).toEqual({ original: true });
  });
});

describe('Context', () => {
  it('Should match response.options.context with request context', async () => {
    mockedFetch.mockResolvedValueOnce(createMockResponse());
    const response = await fetches.get('/', { context: { some: 'data' } });
    expect(response.options.context).toEqual({ some: 'data' });
  });
});

describe('Signal', () => {
  it('Should pass options.signal to fetch', async () => {
    const abortController = new AbortController();
    const signal = abortController.signal;

    mockedFetch.mockResolvedValueOnce(createMockResponse());

    await fetches.get('/', { signal: abortController.signal });
    expect(mockedFetch).toHaveBeenCalledWith('/', expect.objectContaining({ signal }));
  });
});
