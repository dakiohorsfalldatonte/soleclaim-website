import { pledge } from "./_lib/relayer.js";

export function POST(request: Request) {
  return pledge(request);
}
