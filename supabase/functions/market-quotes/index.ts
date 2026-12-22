import { quotes } from './handler.ts';
Deno.serve((req: Request) =>
  quotes(req, Deno.env.get('FINNHUB_API_KEY'), Deno.env.get('COINGECKO_DEMO_KEY')),
);
