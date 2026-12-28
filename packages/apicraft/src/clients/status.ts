export type ApicraftApiData<Data, _Status = number> = Data;
export type ApicraftApiError<Error, _Status = number> = Error;
export type ApicraftApiResponse<Response> = Response;

type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type StatusGroup = 1 | 2 | 3 | 4 | 5;

type StatusRange<Group extends StatusGroup> =
  `${Group}${Digit}${Digit}` extends `${infer Code extends number}` ? Code : never;

type DeclaredStatuses<Key> = Key extends `${infer Group extends StatusGroup}XX`
  ? StatusRange<Group>
  : Key;

export type ResolveStatus<Status, Keys> = Status extends number
  ? Status
  : Status extends 'default'
    ? Exclude<StatusRange<StatusGroup>, DeclaredStatuses<Keys>>
    : Status extends `${infer Group extends StatusGroup}XX`
      ? Exclude<StatusRange<Group>, Keys>
      : number;

export type ApicraftStatusMap = Record<number, unknown>;
export type EmptyMap = Record<never, never>;

type StatusResponse<Responses> = keyof Responses extends never
  ? { status: number; data: unknown }
  : {
      [Status in keyof Responses]: {
        status: ResolveStatus<Status, keyof Responses>;
        data: Responses[Status];
      };
    }[keyof Responses];

export type ApicraftResponse<
  Responses,
  Errors extends ApicraftStatusMap | undefined = undefined
> = Errors extends undefined ? StatusResponse<Responses> : StatusResponse<Responses & Errors>;
