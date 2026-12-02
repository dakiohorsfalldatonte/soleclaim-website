import { status } from "./_lib/relayer.js";

export function GET() {
  return status();
}
