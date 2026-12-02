import { release } from "./_lib/relayer";

export function POST(request: Request) {
  return release(request);
}
