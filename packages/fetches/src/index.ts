export type BaseUrl = string;

export type ResponseParseFunction = (data: unknown) => Promise<unknown>;
export type ResponseParseMode = 'arrayBuffer' | 'blob' | 'formData' | 'json' | 'raw' | 'text';
export type ResponseParse = ResponseParseFunction | ResponseParseMode;

export type RequestMethod = 'DELETE' | 'GET' | 'HEAD' | 'PATCH' | 'POST' | 'PUT';
export type RequestBody = BodyInit | Record<string, any> | null | undefined;
export interface RequestSearchParams {
  [key: string]: boolean | number | string | number[] | string[] | null | undefined;
}

export type ValidateStatus = (status: number) => boolean;

export const DEFAULT_VALIDATE_STATUS: ValidateStatus = (status) => status >= 200 && status < 300;

export interface FetchesRequestOptions<Body extends RequestBody = RequestBody> extends Omit<
  RequestInit,
  'body' | 'method'
> {
  baseURL?: BaseUrl;
  body?: Body;
  context?: Record<string, any>;
  headers?: Record<string, string>;
  onRequestFailure?: FailureRequestFunction;
  onRequestSuccess?: SuccessRequestFunction;
  onResponseFailure?: FailureResponseFunction;
  onResponseSuccess?: SuccessResponseFunction;
  parse?: ResponseParse;
  query?: RequestSearchParams;
}

export type RequestConfig = RequestInit & {
  url: string;
  _retry?: boolean;
  method: RequestMethod;
  headers?: Record<string, string>;
  query?: RequestSearchParams;
  parse?: ResponseParse;
};

export interface FetchesParams {
  baseURL?: BaseUrl;
  headers?: Record<string, string>;
  parse?: ResponseParse;
  validateStatus?: ValidateStatus;
}

export interface FetchesResponse<Data> {
  config: RequestConfig;
  data: Data;
  headers: Headers;
  options: FetchesRequestOptions;
  status: number;
  statusText: string;
  url: string;
}

export type SuccessResponseFunction = <Data = any>(
  response: FetchesResponse<Data>
) => FetchesResponse<Data> | Promise<FetchesResponse<Data>>;
export type SuccessRequestFunction = (
  config: RequestConfig
) => Promise<RequestConfig> | RequestConfig;

export class ResponseError extends Error {
  response: FetchesResponse<any>;
  request: RequestConfig;

  constructor(
    message: string,
    options: { request: RequestConfig; response: FetchesResponse<any> }
  ) {
    super(message, { cause: options });
    this.response = options.response;
    this.request = options.request;
  }
}

export type FailureResponseFunction = (error: ResponseError) => any;
export type FailureRequestFunction = (error: ResponseError) => any;

export interface RequestInterceptor {
  onFailure?: FailureRequestFunction;
  onSuccess?: SuccessRequestFunction;
}

export interface ResponseInterceptor {
  onFailure?: FailureResponseFunction;
  onSuccess?: SuccessResponseFunction;
}
export interface Interceptors {
  request?: RequestInterceptor[];
  response?: ResponseInterceptor[];
}

export type FetchesRequestConfig<Params = undefined> = Params extends undefined
  ? { params?: undefined; config?: FetchesRequestOptions }
  : { params: Params; config?: FetchesRequestOptions };

export type ApiFetchesRequest<Params, Response = any> = (
  Params extends { [K in keyof Params]: undefined extends Params[K] ? never : any }[keyof Params]
    ? true
    : false
) extends true
  ? (requestConfig: FetchesRequestConfig<Params>) => Promise<Response>
  : (requestConfig?: FetchesRequestConfig<Params>) => Promise<Response>;

const appendFields = (fields: object, target: FormData | URLSearchParams) => {
  const parents = new Set<object>();

  const visit = (key: string, value: unknown) => {
    if (value == null) return;
    if (value instanceof Blob) {
      if (!(target instanceof FormData)) throw new TypeError(`Files require FormData: ${key}`);
      target.append(key, value);
      return;
    }
    if (value instanceof Date) {
      target.append(key, value.toISOString());
      return;
    }
    if (typeof value !== 'object') {
      if (!['boolean', 'number', 'string'].includes(typeof value)) {
        throw new TypeError(`Unsupported field: ${key}`);
      }
      target.append(key, String(value));
      return;
    }
    if (!Array.isArray(value) && Object.prototype.toString.call(value) !== '[object Object]') {
      throw new TypeError(`Unsupported field: ${key}`);
    }
    if (parents.has(value)) throw new TypeError(`Circular reference at ${key}`);
    parents.add(value);
    if (Array.isArray(value)) {
      const indexed = value.some(
        (item) =>
          item != null &&
          typeof item === 'object' &&
          !(item instanceof Blob) &&
          !(item instanceof Date)
      );
      value.forEach((item, index) => visit(indexed ? `${key}[${index}]` : key, item));
    } else {
      for (const [name, item] of Object.entries(value)) {
        visit(`${key}[${name}]`, item);
      }
    }
    parents.delete(value);
  };

  for (const [key, value] of Object.entries(fields)) visit(key, value);
};

export const toFormData = <Fields extends object>(fields: Fields) => {
  const form = new FormData();
  appendFields(fields, form);
  return form;
};

export const toURLSearchParams = <Fields extends object>(fields: Fields) => {
  const params = new URLSearchParams();
  appendFields(fields, params);
  return params;
};

class Fetches {
  readonly baseURL: BaseUrl;

  public headers: Record<string, string>;
  public parse?: ResponseParse;
  public validateStatus: ValidateStatus;

  readonly interceptorHandlers: Interceptors;

  readonly interceptors: {
    request: {
      use: (
        onSuccess?: SuccessRequestFunction,
        onFailure?: FailureRequestFunction
      ) => RequestInterceptor;
      eject: (interceptor: RequestInterceptor) => void;
    };
    response: {
      use: (
        onSuccess?: SuccessResponseFunction,
        onFailure?: FailureResponseFunction
      ) => ResponseInterceptor;
      eject: (interceptor: ResponseInterceptor) => void;
    };
  };

  constructor(params?: FetchesParams) {
    const {
      baseURL = '',
      headers = {},
      parse,
      validateStatus = DEFAULT_VALIDATE_STATUS
    } = params ?? {};
    this.baseURL = baseURL ?? '';
    this.headers = headers;
    this.parse = parse;
    this.validateStatus = validateStatus;
    this.interceptorHandlers = { request: [], response: [] };

    this.interceptors = {
      request: {
        use: (onSuccess, onFailure) => {
          const interceptor = { onSuccess, onFailure };
          this.interceptorHandlers.request?.push(interceptor);
          return interceptor;
        },
        eject: (interceptor) => {
          this.interceptorHandlers.request = this.interceptorHandlers.request?.filter(
            (interceptorLink) => interceptorLink !== interceptor
          );
        }
      },
      response: {
        use: (onSuccess, onFailure) => {
          const interceptor = { onSuccess, onFailure };
          this.interceptorHandlers.response?.push(interceptor);
          return interceptor;
        },
        eject: (interceptor) => {
          this.interceptorHandlers.response = this.interceptorHandlers.response?.filter(
            (interceptorLink) => interceptorLink !== interceptor
          );
        }
      }
    };
  }

  private mergeHeaders(overrides?: Record<string, string>) {
    const headers: Record<string, string> = {};
    for (const source of [this.headers, overrides ?? {}]) {
      for (const [name, value] of Object.entries(source)) {
        headers[name.toLowerCase()] = value;
      }
    }
    return headers;
  }

  setHeaders(headers: Record<string, string>) {
    this.headers = this.mergeHeaders(headers);
  }

  setParse(parse: ResponseParse) {
    this.parse = parse;
  }

  setValidateStatus(validateStatus: ValidateStatus) {
    this.validateStatus = validateStatus;
  }

  private prepareRequest(body: RequestBody, overrides?: Record<string, string>) {
    const headers = this.mergeHeaders(overrides);

    if (body == null) return { headers };

    if (body instanceof FormData || body instanceof URLSearchParams) {
      delete headers['content-type'];
      return { body, headers };
    }

    if (body instanceof ReadableStream) {
      return { body, headers, duplex: 'half' as const };
    }

    if (
      typeof body === 'string' ||
      body instanceof Blob ||
      body instanceof ArrayBuffer ||
      ArrayBuffer.isView(body)
    ) {
      return { body: body as BodyInit, headers };
    }

    headers['content-type'] ??= 'application/json';
    return { body: JSON.stringify(body), headers };
  }

  private async parseResponse<Data>(
    response: Response,
    parse?: ResponseParse
  ): Promise<Data | undefined> {
    if (!response.body) return undefined;

    if (typeof parse === 'function') {
      return (await parse(response.body)) as Data;
    }

    const parseMethods = {
      raw: {
        parse: () => response.body,
        match: 'raw'
      },
      text: {
        parse: () => response.text(),
        match: /text/
      },
      json: {
        parse: () => response.json(),
        match: /json/
      },
      blob: {
        parse: () => response.blob(),
        match: /(octet-stream|zip|pdf|image)/
      },
      formData: {
        parse: () => response.formData(),
        match: /form-data/
      },
      arrayBuffer: {
        parse: () => response.arrayBuffer(),
        match: /array-buffer/
      }
    };

    if (parse) {
      const parser = parseMethods[parse];
      return (await parser.parse()) as Data;
    }

    const contentType = response.headers.get('content-type');
    if (!contentType) return (await response.text()) as Data;

    const parser = Object.values(parseMethods).find((entry) => contentType.match(entry.match));

    if (!parser) return response.body as Data;

    return (await parser.parse()) as Data;
  }

  private async runResponseInterceptors<Data>(
    initialResponse: Response,
    initialConfig: RequestConfig,
    requestOptions: FetchesRequestOptions
  ) {
    const data = await this.parseResponse<Data>(initialResponse, initialConfig.parse);
    let response = {
      data,
      url: initialResponse.url,
      headers: initialResponse.headers,
      status: initialResponse.status,
      statusText: initialResponse.statusText,
      config: initialConfig,
      options: requestOptions
    } as FetchesResponse<Data>;

    if (!this.interceptorHandlers.response?.length) {
      if (!this.validateStatus(initialResponse.status)) {
        const errorResponse = {
          data,
          url: response.url,
          headers: response.headers,
          status: response.status,
          statusText: response.statusText,
          config: initialConfig,
          options: requestOptions
        } as FetchesResponse<Data>;

        throw new ResponseError(response.statusText, {
          request: initialConfig,
          response: errorResponse
        });
      }

      return response;
    }

    for (const { onSuccess, onFailure } of [
      ...this.interceptorHandlers.response,
      ...(requestOptions.onResponseSuccess || requestOptions.onResponseFailure
        ? [
            {
              onSuccess: requestOptions.onResponseSuccess,
              onFailure: requestOptions.onResponseFailure
            }
          ]
        : [])
    ]) {
      try {
        if (!this.validateStatus(initialResponse.status))
          throw new ResponseError(initialResponse.statusText, {
            request: initialConfig,
            response
          });
        if (!onSuccess) continue;
        response = await onSuccess(response);
      } catch (error) {
        (error as any).config = initialConfig;
        (error as any).response = response;
        if (onFailure) {
          response = await onFailure(error as ResponseError);
        } else Promise.reject(error);
      }
    }

    return response;
  }

  private async runRequestInterceptors(
    initialConfig: RequestConfig,
    requestOptions: FetchesRequestOptions
  ) {
    let config = initialConfig;

    if (!this.interceptorHandlers.request?.length) return config;

    for (const { onSuccess, onFailure } of [
      ...this.interceptorHandlers.request,
      ...(requestOptions.onRequestSuccess || requestOptions.onRequestFailure
        ? [
            {
              onSuccess: requestOptions.onRequestSuccess,
              onFailure: requestOptions.onRequestFailure
            }
          ]
        : [])
    ]) {
      try {
        if (!onSuccess) continue;
        config = await onSuccess(config);
      } catch (error) {
        (error as any).config = initialConfig;
        if (onFailure) {
          await onFailure(error as ResponseError);
        } else Promise.reject(error);
      }
    }

    return config;
  }

  private async request<Data, R = FetchesResponse<Data>>(
    endpoint: string,
    method: RequestMethod,
    options: FetchesRequestOptions = {}
  ) {
    const { body, query, parse, baseURL, ...rest } = options;
    let url = `${baseURL ?? this.baseURL}${endpoint}`;

    if (query && Object.keys(query).length) {
      const params = toURLSearchParams(query);
      if (params.size) url += `?${params}`;
    }

    const defaultConfig: RequestConfig = {
      ...rest,
      ...this.prepareRequest(body, options.headers),
      url,
      method,
      parse: parse ?? this.parse
    };

    const config = await this.runRequestInterceptors(defaultConfig, options);

    const response: Response = await fetch(config.url, config);

    return this.runResponseInterceptors<Data>(response, config, options) as R;
  }

  get<Data, Response = FetchesResponse<Data>>(
    endpoint: string,
    options: Omit<FetchesRequestOptions, 'body'> = {}
  ) {
    return this.request<Data, Response>(endpoint, 'GET', options);
  }

  head<Data, Response = FetchesResponse<Data>>(
    endpoint: string,
    options: Omit<FetchesRequestOptions, 'body'> = {}
  ) {
    return this.request<Data, Response>(endpoint, 'HEAD', options);
  }

  delete<Data, Response = FetchesResponse<Data>>(
    endpoint: string,
    options: Omit<FetchesRequestOptions, 'body'> = {}
  ) {
    return this.request<Data, Response>(endpoint, 'DELETE', options);
  }

  post<Data, Body extends RequestBody = RequestBody, Response = FetchesResponse<Data>>(
    endpoint: string,
    body?: Body,
    options: FetchesRequestOptions<Body> = {}
  ) {
    options.body = body;
    return this.request<Data, Response>(endpoint, 'POST', options);
  }

  put<Data, Body extends RequestBody = RequestBody, Response = FetchesResponse<Data>>(
    endpoint: string,
    body?: Body,
    options: FetchesRequestOptions<Body> = {}
  ) {
    options.body = body;
    return this.request<Data, Response>(endpoint, 'PUT', options);
  }

  patch<Data, Body extends RequestBody = RequestBody, Response = FetchesResponse<Data>>(
    endpoint: string,
    body?: Body,
    options: FetchesRequestOptions<Body> = {}
  ) {
    options.body = body;
    return this.request<Data, Response>(endpoint, 'PATCH', options);
  }

  call<Data, Body extends RequestBody = RequestBody, Response = FetchesResponse<Data>>(
    method: RequestMethod,
    url: string,
    options?: FetchesRequestOptions<Body>
  ) {
    return this.request<Data, Response>(url, method, options);
  }
}

interface Instance extends Fetches {
  Fetches: typeof Fetches;
  create: (params?: FetchesParams) => Fetches;
}

const fetches = new Fetches() as Instance;
fetches.Fetches = Fetches;
fetches.create = (params?: FetchesParams) => new Fetches(params);
export const create = fetches.create;
export type FetchesInstance = ReturnType<typeof fetches.create>;

export default fetches;
