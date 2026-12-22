import { handleHealth } from './_lib/aiAdapter';

interface ReqLike {
  method?: string;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (payload: unknown) => void;
}

export default function handler(req: ReqLike, res: ResLike) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.status(200).json(handleHealth(process.env));
}
