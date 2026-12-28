import axios from 'axios';

export const instance = axios.create();

export interface ApicraftApiData<Data, _Status> {
  result: Data;
}
export type ApicraftApiError<Error, Status> = Status extends 404
  ? Error & { notification: string }
  : Error;
export type ApicraftApiResponse<Response> = Response & { requestId: string };
