import { research } from './handler.ts';
Deno.serve((req: Request) => research(req, Deno.env.get('FINNHUB_API_KEY')));
