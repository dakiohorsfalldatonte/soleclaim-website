# Deploying the SoleClaim demo contract on Sepolia (Remix + MetaMask)

About 15 minutes. This is the same flow as the Week 8 "Set up your own on-chain app" workshop.
Your private keys never leave MetaMask, and nobody (including Claude) needs them for this step.

## 0. Wallets you need

Make all of these **new MetaMask accounts** (MetaMask → account menu → *Add account*).
Never use anyone's main wallet. These hold Sepolia test ETH only.

| Role in the demo | MetaMask account name | Needs Sepolia ETH? | Why |
|---|---|---|---|
| Owner (deploys the contract, approves members) | `SoleClaim Owner` (your existing Sepolia account is fine) | About 0.02–0.03 | Pays for the deployment (about 20M gas on Sepolia; it cost 0.0199 at a 1 gwei tip) |
| Northgate Capital (lender A) | `SC Northgate` | 0.01–0.02 | Sends pledges and releases in the demo |
| Elm Street Credit (lender B) | `SC Elm Street` | 0.01–0.02 | Sends the blocked second pledge |

No faucet needed if one account already has SepoliaETH: in MetaMask (on Sepolia) use **Send** and pick the other
account under "Your accounts". Costs depend on Sepolia's gas price: on 2 Dec 2026 it was close to zero, but on a
busy day the tip goes up. Measured on 2 Dec: the deployment used about 20M gas, and one `registerPledge` about 1M gas. The demo relayer tips only 0.05 gwei, so 0.02 lasts hundreds of runs. If MetaMask shows a high
fee, wait and try later. Faucets if you need more: Google Cloud Web3, Alchemy, QuickNode, Infura, Chainlink.

No borrower wallets are needed: on the website, each visitor's browser makes a throwaway borrower key for that run
and signs consent itself, which is how "the borrower approves on its own device" works.

## 1. Open the contract in Remix

1. Go to <https://remix.ethereum.org>.
2. In the File explorer, create `contracts/SoleClaimRegistry.sol`.
3. Paste the whole of [`contracts/contracts/SoleClaimRegistry.sol`](../contracts/contracts/SoleClaimRegistry.sol) from this repo.
   Remix fetches the OpenZeppelin imports automatically.

## 2. Compile

Solidity compiler tab:

- **Compiler:** `0.8.28`
- **Advanced configurations:** EVM version **`cancun`**, Optimization **enabled**, runs **200**
- Click **Compile SoleClaimRegistry.sol**. You should see a green tick.

These settings must match exactly, or Etherscan verification fails later.

## 3. Deploy

Deploy & run transactions tab:

1. **Environment:** *Injected Provider – MetaMask*. MetaMask must show **Sepolia** and the **SoleClaim Owner** account.
2. **Contract:** `SoleClaimRegistry`.
3. Next to **Deploy**, fill `initialLenders` with the two lender addresses, in this exact format:
   ```
   ["0xNORTHGATE_ADDRESS","0xELMSTREET_ADDRESS"]
   ```
4. Click **Deploy** and confirm in MetaMask. (Do not use *At Address*: that is for the instructor's contract.)
5. Copy the new contract address from *Deployed Contracts*.

## 4. Check it worked (free calls, no gas)

Expand the deployed contract in Remix:

- `approvedLender` with the Northgate address → `true`
- `approvedLender` with the Elm Street address → `true`
- `approvedLender` with the Owner address → `false`
- `totalSealed` → `0`
- `historyLength` → `0`
- `owner` → the SoleClaim Owner address

Then open `https://sepolia.etherscan.io/address/<contract address>`. You should see the creation transaction.

## 5. Verify the source on Etherscan (so anyone can read it)

Option A (recommended): Remix **Plugin manager** → activate **Contract Verification** → choose the deployed
contract → tick **Sourcify** (no account needed) and **Etherscan** (needs a free Etherscan API key; type it into
Remix yourself, never into chat) → **Verify**.

Option B: in Remix, right-click the file → **Flatten**, then on Etherscan use *Verify & Publish* →
*Solidity (Single file)* with compiler `v0.8.28`, optimization **Yes / 200**, EVM **cancun**, licence **MIT**.

## 6. Send these to Claude (public information only)

- Contract address and the deployment transaction hash
- The two public lender addresses: Northgate and Elm Street

**Never send private keys or seed phrases** to anyone, in chat or in this repo. The two lender keys go into Vercel
as environment secrets, which you paste in yourselves: see [VERCEL-SETUP.md](VERCEL-SETUP.md).

## 7. After deployment

- Once the contract is live, the team updates the deck's slide 6 "not deployed" wording themselves.
- Re-deploying is fine if something goes wrong: the website reads the address from one config value.
