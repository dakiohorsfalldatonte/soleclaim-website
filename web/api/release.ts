import { release } from "./_lib/relayer.js";

export function POST(request: Request) {
  return release(request);
}
