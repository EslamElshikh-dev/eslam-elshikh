import { createHandler } from '../src/google-business/server.mjs';

const handle = createHandler(process.env);

export const GET = handle;
export const HEAD = handle;
export const POST = handle;
