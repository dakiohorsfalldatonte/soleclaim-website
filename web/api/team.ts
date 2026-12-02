import { teamEndpoint } from "./_lib/loans.js";

export function GET(request: Request) {
  return teamEndpoint(request);
}

export function POST(request: Request) {
  return teamEndpoint(request);
}
