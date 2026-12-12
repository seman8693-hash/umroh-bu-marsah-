import { handleCloudflareRequest } from '../src/cloudflare/handler.ts';
import type { CfEnv } from '../src/cloudflare/handler.ts';

interface PagesContext {
  request: Request;
  env: CfEnv;
  next: () => Promise<Response>;
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const apiResponse = await handleCloudflareRequest(context.request, context.env);
  if (apiResponse) {
    return apiResponse;
  }
  return context.next();
}
