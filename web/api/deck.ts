// Reads Group 5's page-11 submission from the course contract on Ethereum Sepolia.
// Used by "Verify our deck" when the public node in the browser no longer keeps that history.
// Set SEPOLIA_RPC_URL (e.g. a free Alchemy or Infura key) for full history.
import { createPublicClient, decodeEventLog, http, isHex, parseAbi, type Hex } from "viem";
import { sepolia } from "viem/chains";

const INSTRUCTOR_CONTRACT = "0x8b29809c26f94a80f63892c1c87b0df9ad1eebe4";
const abi = parseAbi(["event Submitted(uint256 groupId, uint8 week, string onedriveUrl, uint256 at, address sender)"]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });

export async function GET(request: Request) {
  const tx = new URL(request.url).searchParams.get("tx") ?? "";
  if (!isHex(tx) || tx.length !== 66) return json({ error: "Give a 66-character transaction hash." }, 400);
  const env = (k: string) => (process.env[k] ?? "").trim();
  const rpc = env("SEPOLIA_RPC_URL") || (env("CHAIN") !== "local" && env("RPC_URL")) || "https://ethereum-sepolia-rpc.publicnode.com";
  const client = createPublicClient({ chain: sepolia, transport: http(rpc, { timeout: 10_000 }) });
  try {
    const r = await client.getTransactionReceipt({ hash: tx as Hex });
    const submissions = r.logs
      .filter((l) => l.address.toLowerCase() === INSTRUCTOR_CONTRACT)
      .flatMap((l) => {
        try {
          const { args } = decodeEventLog({ abi, data: l.data, topics: l.topics });
          return [{
            groupId: args.groupId.toString(),
            week: Number(args.week),
            value: args.onedriveUrl,
            at: Number(args.at),
            sender: args.sender,
            block: r.blockNumber.toString(),
            txHash: tx,
          }];
        } catch {
          return [];
        }
      });
    return json({ submissions });
  } catch (e) {
    const pruned = /pruned|not found|could not be found/i.test(String(e));
    return json(
      {
        error: pruned
          ? "Couldn't find that transaction on Sepolia. Check the hash, or open it on Etherscan (some nodes no longer keep older transactions)."
          : "Couldn't reach Sepolia just now.",
      },
      pruned ? 404 : 503,
    );
  }
}
