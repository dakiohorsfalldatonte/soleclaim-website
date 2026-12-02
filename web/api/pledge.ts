import { pledge } from "./_lib/relayer";

export function POST(request: Request) {
  return pledge(request);
}
