# Verifying SoleClaimRegistry on Etherscan (no API key needed)

The contract at `0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb` (Sepolia) is verified on **Etherscan (exact match,
2 Dec 2026, through the web form below)**, Sourcify (exact match), Blockscout and Routescan. These files let anyone
repeat the Etherscan verification, or check it themselves.

- `SoleClaimRegistry.standard-input.json`: the exact compiler input, downloaded from Sourcify's exact match
  (solc 0.8.34, optimizer **off**, 15 source files).
- `constructor-args.txt`: the ABI-encoded constructor arguments (the two lender addresses). Checked against the end of
  the deployment transaction's input data.

## Steps

1. Open <https://sepolia.etherscan.io/verifyContract?a=0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb>.
2. **Compiler Type:** `Solidity (Standard-Json-Input)` · **Compiler Version:** `v0.8.34+commit.80d5c536` ·
   **Open Source License:** `MIT`. Click **Continue**.
3. Upload `SoleClaimRegistry.standard-input.json`.
4. If Etherscan asks for constructor arguments, paste the contents of `constructor-args.txt` (no `0x`).
5. Complete the "I'm not a robot" check and click **Verify and Publish**. It usually takes under a minute.
