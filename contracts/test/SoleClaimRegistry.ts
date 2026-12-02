import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import { network } from "hardhat";
import { keccak256, toHex, zeroHash, getAddress, type Hex, type Address } from "viem";

const { viem, networkHelpers } = await network.create();

// Fingerprints in the real system are keyed hashes made off-chain. Plain keccak is fine here.
const fp = (title: string, chargeDate: string): Hex => keccak256(toHex(`UKCHARGE|${title}|${chargeDate}`));
const softFp = (title: string): Hex => keccak256(toHex(`UKTITLE|${title}`));

const QUAY = fp("TGL482193", "2026-03-03");
const QUAY_TITLE = softFp("TGL482193");
const QUAY_SECOND_CHARGE = fp("TGL482193", "2026-06-10");

describe("SoleClaimRegistry", () => {
  let registry: any;
  let publicClient: any;
  let owner: any, northgate: any, elmStreet: any, outsider: any, harbour: any, victor: any;

  async function sign(borrower: any, fingerprint: Hex, lender: Address, deadline?: bigint) {
    const nonce: bigint = await registry.read.nonces([borrower.account.address]);
    const chainId = await publicClient.getChainId();
    const dl = deadline ?? BigInt((await networkHelpers.time.latest()) + 3600);
    const signature = await borrower.signTypedData({
      domain: { name: "SoleClaim", version: "1", chainId, verifyingContract: registry.address },
      types: {
        Pledge: [
          { name: "fingerprint", type: "bytes32" },
          { name: "lender", type: "address" },
          { name: "borrower", type: "address" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" },
        ],
      },
      primaryType: "Pledge",
      message: { fingerprint, lender, borrower: borrower.account.address, nonce, deadline: dl },
    });
    return { signature: signature as Hex, deadline: dl };
  }

  async function register(lender: any, borrower: any, fingerprint: Hex, soft: Hex = zeroHash) {
    const { signature, deadline } = await sign(borrower, fingerprint, lender.account.address);
    const args = [fingerprint, soft, borrower.account.address, deadline, signature] as const;
    const { result } = await registry.simulate.registerPledge(args, { account: lender.account });
    const hash = await registry.write.registerPledge(args, { account: lender.account });
    await publicClient.waitForTransactionReceipt({ hash });
    return { sealed: result as boolean, signature };
  }

  async function events(name: string) {
    return publicClient.getContractEvents({ address: registry.address, abi: registry.abi, eventName: name, fromBlock: 0n });
  }

  beforeEach(async () => {
    [owner, northgate, elmStreet, outsider, harbour, victor] = await viem.getWalletClients();
    publicClient = await viem.getPublicClient();
    registry = await viem.deployContract("SoleClaimRegistry", [[northgate.account.address, elmStreet.account.address]]);
  });

  describe("register: three checks, one rule", () => {
    it("seals the first pledge when the lender is a member and the borrower consented", async () => {
      const { sealed } = await register(northgate, harbour, QUAY, QUAY_TITLE);
      assert.equal(sealed, true);
      const [pledged, lender, borrower, sealedAt, attempts] = await registry.read.checkPledge([QUAY]);
      assert.equal(pledged, true);
      assert.equal(getAddress(lender), getAddress(northgate.account.address));
      assert.equal(getAddress(borrower), getAddress(harbour.account.address));
      assert.ok(sealedAt > 0n);
      assert.equal(attempts, 0n);
      assert.equal(await registry.read.totalSealed(), 1n);
    });

    it("check 1: rejects a lender that is not a member", async () => {
      const { signature, deadline } = await sign(harbour, QUAY, outsider.account.address);
      await assert.rejects(
        registry.write.registerPledge([QUAY, zeroHash, harbour.account.address, deadline, signature], { account: outsider.account }),
        /NotAMember/,
      );
    });

    it("check 2: rejects a signature from someone other than the borrower", async () => {
      const { signature, deadline } = await sign(victor, QUAY, northgate.account.address);
      await assert.rejects(
        registry.write.registerPledge([QUAY, zeroHash, harbour.account.address, deadline, signature], { account: northgate.account }),
        /NoConsent/,
      );
    });

    it("check 2: rejects consent signed for a different lender", async () => {
      const { signature, deadline } = await sign(harbour, QUAY, elmStreet.account.address);
      await assert.rejects(
        registry.write.registerPledge([QUAY, zeroHash, harbour.account.address, deadline, signature], { account: northgate.account }),
        /NoConsent/,
      );
    });

    it("check 2: rejects expired consent", async () => {
      const past = BigInt((await networkHelpers.time.latest()) - 1);
      const { signature } = await sign(harbour, QUAY, northgate.account.address, past);
      await assert.rejects(
        registry.write.registerPledge([QUAY, zeroHash, harbour.account.address, past, signature], { account: northgate.account }),
        /ConsentExpired/,
      );
    });

    it("check 2: a consent signature can only be used once", async () => {
      const { signature, deadline } = await sign(harbour, QUAY, northgate.account.address);
      const args = [QUAY, zeroHash, harbour.account.address, deadline, signature] as const;
      await registry.write.registerPledge(args, { account: northgate.account });
      await assert.rejects(registry.write.registerPledge(args, { account: northgate.account }), /NoConsent/);
    });

    it("rejects an empty fingerprint", async () => {
      const { signature, deadline } = await sign(harbour, zeroHash, northgate.account.address);
      await assert.rejects(
        registry.write.registerPledge([zeroHash, zeroHash, harbour.account.address, deadline, signature], { account: northgate.account }),
        /EmptyFingerprint/,
      );
    });
  });

  describe("check 3: the double pledge", () => {
    it("does not seal a second pledge and records the attempt with the borrower's signature", async () => {
      await register(northgate, victor, QUAY);
      const { sealed, signature } = await register(elmStreet, victor, QUAY);
      assert.equal(sealed, false);

      const [, lender, , , attempts] = await registry.read.checkPledge([QUAY]);
      assert.equal(getAddress(lender), getAddress(northgate.account.address), "first lender keeps the pledge");
      assert.equal(attempts, 1n);
      assert.equal(await registry.read.totalAttempts(), 1n);

      const [attempt] = await events("DoublePledgeAttempt");
      assert.equal(attempt.args.fingerprint, QUAY);
      assert.equal(getAddress(attempt.args.holdingLender), getAddress(northgate.account.address));
      assert.equal(getAddress(attempt.args.attemptingLender), getAddress(elmStreet.account.address));
      assert.equal(getAddress(attempt.args.borrower), getAddress(victor.account.address));
      assert.equal(attempt.args.borrowerSignature, signature, "evidence carries the borrower's signature");
    });

    it("lets a genuine second charge on the same title through, and flags the earlier charge", async () => {
      await register(northgate, harbour, QUAY, QUAY_TITLE);
      const { sealed } = await register(elmStreet, harbour, QUAY_SECOND_CHARGE, QUAY_TITLE);
      assert.equal(sealed, true);
      const pledged = await events("Pledged");
      assert.equal(pledged[1].args.earlierChargesOnTitle, 1n, "soft fingerprint warns, it does not block");
      assert.equal(await registry.read.chargesOnTitle([QUAY_TITLE]), 2n);
    });
  });

  describe("release routes", () => {
    it("route 1: the holding lender releases; afterwards the charge can be pledged again", async () => {
      await register(northgate, harbour, QUAY);
      await assert.rejects(registry.write.release([QUAY], { account: elmStreet.account }), /NotHoldingLender/);
      await registry.write.release([QUAY], { account: northgate.account });
      const [pledged] = await registry.read.checkPledge([QUAY]);
      assert.equal(pledged, false);
      const { sealed } = await register(elmStreet, harbour, QUAY);
      assert.equal(sealed, true);
    });

    it("route 2: a borrower request is released after 10 days if the lender does not object", async () => {
      await register(northgate, harbour, QUAY);
      await assert.rejects(registry.write.requestRelease([QUAY], { account: victor.account }), /NotBorrower/);
      await registry.write.requestRelease([QUAY], { account: harbour.account });
      await assert.rejects(registry.write.finaliseRelease([QUAY], { account: outsider.account }), /ObjectionWindowOpen/);
      await networkHelpers.time.increase(10 * 24 * 60 * 60);
      await registry.write.finaliseRelease([QUAY], { account: outsider.account });
      const [pledged] = await registry.read.checkPledge([QUAY]);
      assert.equal(pledged, false);
      const [released] = await events("Released");
      assert.equal(released.args.route, 1, "BorrowerRequest route");
    });

    it("route 2: the holding lender can object within the window", async () => {
      await register(northgate, harbour, QUAY);
      await registry.write.requestRelease([QUAY], { account: harbour.account });
      await registry.write.objectToRelease([QUAY], { account: northgate.account });
      await networkHelpers.time.increase(11 * 24 * 60 * 60);
      await assert.rejects(registry.write.finaliseRelease([QUAY], { account: outsider.account }), /NoReleaseRequest/);
      const [pledged] = await registry.read.checkPledge([QUAY]);
      assert.equal(pledged, true);
    });

    it("route 3: refinancing moves the pledge to a new lender in one step", async () => {
      await register(northgate, harbour, QUAY);
      const { signature, deadline } = await sign(harbour, QUAY, elmStreet.account.address);
      await assert.rejects(
        registry.write.refinance([QUAY, elmStreet.account.address, deadline, signature], { account: elmStreet.account }),
        /NotHoldingLender/,
      );
      await registry.write.refinance([QUAY, elmStreet.account.address, deadline, signature], { account: northgate.account });
      const [pledged, lender] = await registry.read.checkPledge([QUAY]);
      assert.equal(pledged, true);
      assert.equal(getAddress(lender), getAddress(elmStreet.account.address));
    });
  });

  describe("administration", () => {
    it("only the owner manages membership", async () => {
      await assert.rejects(
        registry.write.setLender([outsider.account.address, true], { account: northgate.account }),
        /OwnableUnauthorizedAccount/,
      );
      await registry.write.setLender([outsider.account.address, true], { account: owner.account });
      assert.equal(await registry.read.approvedLender([outsider.account.address]), true);
    });

    it("the emergency pause stops new registrations only, and lapses after 14 days", async () => {
      await register(northgate, harbour, QUAY);
      await registry.write.pause({ account: owner.account });
      const { signature, deadline } = await sign(harbour, QUAY_SECOND_CHARGE, elmStreet.account.address, BigInt((await networkHelpers.time.latest()) + 30 * 86400));
      const args = [QUAY_SECOND_CHARGE, zeroHash, harbour.account.address, deadline, signature] as const;
      await assert.rejects(registry.write.registerPledge(args, { account: elmStreet.account }), /RegistrationsPaused/);
      // Releases still work while paused.
      await registry.write.release([QUAY], { account: northgate.account });
      await networkHelpers.time.increase(14 * 24 * 60 * 60);
      assert.equal(await registry.read.paused(), false);
      await registry.write.registerPledge(args, { account: elmStreet.account });
    });
  });

  describe("on-chain history", () => {
    it("records sealed, attempted and released entries in order, readable in pages", async () => {
      await register(northgate, victor, QUAY);
      await register(elmStreet, victor, QUAY);
      await registry.write.release([QUAY], { account: northgate.account });

      assert.equal(await registry.read.historyLength(), 3n);
      const all = await registry.read.getHistory([0n, 10n]);
      assert.deepEqual(all.map((r: any) => r.kind), [0, 1, 2], "Sealed, DoublePledgeAttempt, Released");
      assert.equal(getAddress(all[0].lender), getAddress(northgate.account.address));
      assert.equal(getAddress(all[1].lender), getAddress(elmStreet.account.address), "the attempting lender");
      assert.equal(getAddress(all[1].borrower), getAddress(victor.account.address));
      assert.equal(getAddress(all[2].lender), getAddress(northgate.account.address), "the releasing lender");
      assert.ok(all.every((r: any) => r.fingerprint === QUAY && r.at > 0n));

      const page = await registry.read.getHistory([1n, 1n]);
      assert.equal(page.length, 1);
      assert.equal(page[0].kind, 1);
      assert.equal((await registry.read.getHistory([5n, 10n])).length, 0, "out of range returns nothing");
    });

    it("records refinancing as a release followed by a new seal", async () => {
      await register(northgate, harbour, QUAY);
      const { signature, deadline } = await sign(harbour, QUAY, elmStreet.account.address);
      await registry.write.refinance([QUAY, elmStreet.account.address, deadline, signature], { account: northgate.account });
      const all = await registry.read.getHistory([0n, 10n]);
      assert.deepEqual(all.map((r: any) => r.kind), [0, 2, 0]);
      assert.equal(getAddress(all[2].lender), getAddress(elmStreet.account.address));
    });
  });
});
