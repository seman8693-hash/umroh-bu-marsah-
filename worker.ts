import { handleCloudflareRequest } from './src/cloudflare/handler.ts';
import type { CfEnv } from './src/cloudflare/handler.ts';

export default {
  async fetch(request: Request, env: CfEnv): Promise<Response> {
    const apiResponse = await handleCloudflareRequest(request, env);
    if (apiResponse) {
      return apiResponse;
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding not configured.', { status: 404 });
  },
};
