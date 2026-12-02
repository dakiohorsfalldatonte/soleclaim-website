import { loanEndpoint } from "./_lib/loans.js";

export function GET(request: Request) {
  return loanEndpoint(request);
}

export function POST(request: Request) {
  return loanEndpoint(request);
}
