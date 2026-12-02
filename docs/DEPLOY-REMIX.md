# Deploying the SoleClaim demo contract on Sepolia (Remix + MetaMask)

About 15 minutes. This is the same flow as the Week 8 "Set up your own on-chain app" workshop.
Your private keys never leave MetaMask, and nobody (including Claude) needs them for this step.

## 0. Wallets you need

Make all of these **new MetaMask accounts** (MetaMask → account menu → *Add account*).
Never use anyone's main wallet. These hold Sepolia test ETH only.

| Role in the demo | MetaMask account name | Needs Sepolia ETH? | Why |
|---|---|---|---|
| Owner (deploys the contract, approves members) | `SoleClaim Owner` (your existing Sepolia account is fine) | Yes, about 0.05 | Pays for the deployment |
| Northgate Capital (lender A) | `SC Northgate` | Yes, about 0.03 | Sends pledges in the demo |
| Elm Street Credit (lender B) | `SC Elm Street` | Yes, about 0.03 | Sends the blocked second pledge |
| Harbour Bridging (honest borrower) | `SC Harbour` | No | Only signs consent |
| Brightwater (Victor, the fraudster) | `SC Brightwater` | No | Only signs consent |

Send the test ETH from your funded account to `SC Northgate` and `SC Elm Street` in MetaMask.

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
- `approvedLender` with the Harbour address → `false`
- `totalSealed` → `0`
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
- The four public addresses: Northgate, Elm Street, Harbour, Brightwater

**Never send private keys or seed phrases** to anyone, in chat or in this repo. Later, the two lender keys and two
borrower keys go into Vercel as environment secrets. You paste them into Vercel yourselves (instructions will come
with the relayer).

## 7. After deployment

- Once the contract is live, the team updates the deck's slide 6 "not deployed" wording themselves.
- Re-deploying is fine if something goes wrong: the website reads the address from one config value.
