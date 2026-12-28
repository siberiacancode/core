import fetches from '@siberiacancode/fetches';

export const instance = fetches.create();

export type ApicraftApiData<Data, Status> = Status extends 201 ? { data: Data } : Data;
