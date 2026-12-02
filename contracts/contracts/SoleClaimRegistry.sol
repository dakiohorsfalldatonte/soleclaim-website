// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title SoleClaim register (testnet demo)
/// @notice One asset. One claim. A shared register that lets each registered charge be
///         pledged to only one lender at a time. A second pledge of the same charge is not
///         sealed: it is recorded, with the borrower's own signature, as permanent evidence.
/// @dev    Demo for IB99W0 Group 5 on the Sepolia testnet. No real money, fictional parties.
///         Only keyed fingerprints are stored, never names, addresses or amounts.
///         There is no upgrade function and no delete function: fixes ship as a new contract.
contract SoleClaimRegistry is EIP712, Ownable {
    // ---------------------------------------------------------------------
    // Types and storage
    // ---------------------------------------------------------------------

    enum ReleaseRoute {
        HoldingLender, // the lender holding the pledge releases it
        BorrowerRequest, // borrower asked, holding lender did not object within 10 days
        Refinance // released and re-pledged to a new lender in one step
    }

    struct Pledge {
        address lender; // holding lender (zero address = not pledged)
        address borrower; // borrower that signed consent
        uint64 sealedAt; // block timestamp when sealed
    }

    /// @dev Consent the borrower signs off-chain (EIP-712) for one pledge to one lender.
    bytes32 public constant PLEDGE_TYPEHASH = keccak256(
        "Pledge(bytes32 fingerprint,address lender,address borrower,uint256 nonce,uint256 deadline)"
    );

    uint256 public constant OBJECTION_WINDOW = 10 days;
    uint256 public constant MAX_PAUSE = 14 days;

    mapping(bytes32 fingerprint => Pledge) private _pledges;
    mapping(address lender => bool) public approvedLender;
    mapping(address borrower => uint256) public nonces;
    mapping(bytes32 fingerprint => uint256) public attemptCount;
    mapping(bytes32 softFingerprint => uint256) public chargesOnTitle;
    mapping(bytes32 fingerprint => uint256) public releaseRequestedAt;

    uint256 public pausedAt;
    uint256 public totalSealed;
    uint256 public totalAttempts;
    uint256 public totalReleased;

    /// @notice Append-only history kept in contract storage, so anyone can read the whole register
    ///         with a free call, without relying on an indexer or on a node's event-log history.
    enum RecordKind {
        Sealed,
        DoublePledgeAttempt,
        Released
    }

    struct Record {
        RecordKind kind;
        uint64 at;
        address lender; // sealing lender, attempting lender, or releasing lender
        address borrower;
        bytes32 fingerprint;
    }

    Record[] private _history;

    // ---------------------------------------------------------------------
    // Events (the public, permanent record)
    // ---------------------------------------------------------------------

    event LenderApproved(address indexed lender, bool approved);
    event Pledged(
        bytes32 indexed fingerprint,
        address indexed lender,
        address indexed borrower,
        bytes32 softFingerprint,
        uint256 earlierChargesOnTitle
    );
    /// @notice Evidence of a second pledge of an already-pledged charge. Carries the
    ///         borrower's signature, so the attempt can be proven later.
    event DoublePledgeAttempt(
        bytes32 indexed fingerprint,
        address indexed holdingLender,
        address indexed attemptingLender,
        address borrower,
        bytes borrowerSignature
    );
    event ReleaseRequested(bytes32 indexed fingerprint, address indexed borrower, uint256 releasableFrom);
    event ReleaseObjected(bytes32 indexed fingerprint, address indexed lender);
    event Released(bytes32 indexed fingerprint, address indexed lender, ReleaseRoute route);
    event Paused(uint256 until);
    event Unpaused();

    // ---------------------------------------------------------------------
    // Errors
    // ---------------------------------------------------------------------

    error NotAMember();
    error NoConsent();
    error ConsentExpired();
    error RegistrationsPaused();
    error NotPledged();
    error NotHoldingLender();
    error NotBorrower();
    error NoReleaseRequest();
    error ObjectionWindowOpen();
    error EmptyFingerprint();

    constructor(address[] memory initialLenders) EIP712("SoleClaim", "1") Ownable(msg.sender) {
        for (uint256 i = 0; i < initialLenders.length; i++) {
            approvedLender[initialLenders[i]] = true;
            emit LenderApproved(initialLenders[i], true);
        }
    }

    // ---------------------------------------------------------------------
    // Register: three checks, one rule
    // ---------------------------------------------------------------------

    /// @notice A lender registers a pledge of the charge behind `fingerprint`.
    /// @param fingerprint      Keyed hash of UKCHARGE | title number | charge date (made off-chain).
    /// @param softFingerprint  Keyed hash of the title number only (warns about other charges), or 0.
    /// @param borrower         The borrower that signed consent.
    /// @param deadline         Consent expiry (unix time).
    /// @param signature        Borrower's EIP-712 signature over the Pledge struct.
    /// @return isSealed        True if sealed; false if recorded as a double-pledge attempt.
    function registerPledge(
        bytes32 fingerprint,
        bytes32 softFingerprint,
        address borrower,
        uint256 deadline,
        bytes calldata signature
    ) external returns (bool isSealed) {
        if (paused()) revert RegistrationsPaused();
        // Check 1: is the caller an approved lender?
        if (!approvedLender[msg.sender]) revert NotAMember();
        // Check 2: did the borrower sign this exact pledge?
        _useConsent(fingerprint, msg.sender, borrower, deadline, signature);

        // Check 3: is the fingerprint unused?
        Pledge storage existing = _pledges[fingerprint];
        if (existing.lender != address(0)) {
            // Not sealed. A reverted transaction would leave no trace, so record it instead.
            attemptCount[fingerprint] += 1;
            totalAttempts += 1;
            _record(RecordKind.DoublePledgeAttempt, msg.sender, borrower, fingerprint);
            emit DoublePledgeAttempt(fingerprint, existing.lender, msg.sender, borrower, signature);
            return false;
        }

        _seal(fingerprint, softFingerprint, msg.sender, borrower);
        return true;
    }

    // ---------------------------------------------------------------------
    // Release: three fixed, recorded routes. Nothing expires automatically.
    // ---------------------------------------------------------------------

    /// @notice Route 1: the holding lender releases its pledge (e.g. loan repaid).
    function release(bytes32 fingerprint) external {
        Pledge storage p = _pledges[fingerprint];
        if (p.lender == address(0)) revert NotPledged();
        if (p.lender != msg.sender) revert NotHoldingLender();
        _release(fingerprint, ReleaseRoute.HoldingLender);
    }

    /// @notice Route 2a: the borrower asks for release. The lender has 10 days to object.
    function requestRelease(bytes32 fingerprint) external {
        Pledge storage p = _pledges[fingerprint];
        if (p.lender == address(0)) revert NotPledged();
        if (p.borrower != msg.sender) revert NotBorrower();
        releaseRequestedAt[fingerprint] = block.timestamp;
        emit ReleaseRequested(fingerprint, msg.sender, block.timestamp + OBJECTION_WINDOW);
    }

    /// @notice Route 2b: the holding lender objects (e.g. the loan is not repaid).
    function objectToRelease(bytes32 fingerprint) external {
        Pledge storage p = _pledges[fingerprint];
        if (p.lender != msg.sender) revert NotHoldingLender();
        if (releaseRequestedAt[fingerprint] == 0) revert NoReleaseRequest();
        delete releaseRequestedAt[fingerprint];
        emit ReleaseObjected(fingerprint, msg.sender);
    }

    /// @notice Route 2c: anyone can finalise a borrower request once the window has passed.
    function finaliseRelease(bytes32 fingerprint) external {
        uint256 requested = releaseRequestedAt[fingerprint];
        if (requested == 0) revert NoReleaseRequest();
        if (block.timestamp < requested + OBJECTION_WINDOW) revert ObjectionWindowOpen();
        _release(fingerprint, ReleaseRoute.BorrowerRequest);
    }

    /// @notice Route 3: the holding lender hands the pledge to a new lender in one step,
    ///         so the charge is never unpledged in between. The borrower signs consent
    ///         for the new lender.
    function refinance(
        bytes32 fingerprint,
        address newLender,
        uint256 deadline,
        bytes calldata signature
    ) external {
        if (paused()) revert RegistrationsPaused();
        Pledge storage p = _pledges[fingerprint];
        if (p.lender == address(0)) revert NotPledged();
        if (p.lender != msg.sender) revert NotHoldingLender();
        if (!approvedLender[newLender]) revert NotAMember();
        address borrower = p.borrower;
        _useConsent(fingerprint, newLender, borrower, deadline, signature);

        _release(fingerprint, ReleaseRoute.Refinance);
        _seal(fingerprint, bytes32(0), newLender, borrower);
    }

    // ---------------------------------------------------------------------
    // Reads (free for anyone)
    // ---------------------------------------------------------------------

    /// @notice Is this charge pledged, to whom, since when, and how many attempts were blocked?
    function checkPledge(bytes32 fingerprint)
        external
        view
        returns (bool pledged, address lender, address borrower, uint64 sealedAt, uint256 attempts)
    {
        Pledge storage p = _pledges[fingerprint];
        return (p.lender != address(0), p.lender, p.borrower, p.sealedAt, attemptCount[fingerprint]);
    }

    /// @notice The EIP-712 digest a borrower signs for a pledge (helper for apps and tests).
    function consentDigest(bytes32 fingerprint, address lender, address borrower, uint256 nonce, uint256 deadline)
        public
        view
        returns (bytes32)
    {
        return _hashTypedDataV4(keccak256(abi.encode(PLEDGE_TYPEHASH, fingerprint, lender, borrower, nonce, deadline)));
    }

    /// @notice Number of entries in the register's history.
    function historyLength() external view returns (uint256) {
        return _history.length;
    }

    /// @notice Read `count` history entries starting at `start` (oldest first). Out-of-range is trimmed.
    function getHistory(uint256 start, uint256 count) external view returns (Record[] memory page) {
        uint256 len = _history.length;
        if (start >= len) return new Record[](0);
        uint256 end = start + count > len ? len : start + count;
        page = new Record[](end - start);
        for (uint256 i = start; i < end; i++) {
            page[i - start] = _history[i];
        }
    }

    function paused() public view returns (bool) {
        return pausedAt != 0 && block.timestamp < pausedAt + MAX_PAUSE;
    }

    // ---------------------------------------------------------------------
    // Administration: membership and an emergency pause. No power over records.
    // ---------------------------------------------------------------------

    function setLender(address lender, bool approved) external onlyOwner {
        approvedLender[lender] = approved;
        emit LenderApproved(lender, approved);
    }

    /// @notice Stops new registrations only. Lapses on its own after 14 days.
    function pause() external onlyOwner {
        pausedAt = block.timestamp;
        emit Paused(block.timestamp + MAX_PAUSE);
    }

    function unpause() external onlyOwner {
        pausedAt = 0;
        emit Unpaused();
    }

    // ---------------------------------------------------------------------
    // Internals
    // ---------------------------------------------------------------------

    function _useConsent(
        bytes32 fingerprint,
        address lender,
        address borrower,
        uint256 deadline,
        bytes calldata signature
    ) private {
        if (fingerprint == bytes32(0)) revert EmptyFingerprint();
        if (block.timestamp > deadline) revert ConsentExpired();
        bytes32 digest = consentDigest(fingerprint, lender, borrower, nonces[borrower], deadline);
        (address signer, ECDSA.RecoverError err,) = ECDSA.tryRecover(digest, signature);
        if (err != ECDSA.RecoverError.NoError || signer != borrower || borrower == address(0)) revert NoConsent();
        nonces[borrower] += 1; // each signature works once
    }

    function _seal(bytes32 fingerprint, bytes32 softFingerprint, address lender, address borrower) private {
        _pledges[fingerprint] = Pledge({lender: lender, borrower: borrower, sealedAt: uint64(block.timestamp)});
        uint256 earlier = 0;
        if (softFingerprint != bytes32(0)) {
            earlier = chargesOnTitle[softFingerprint];
            chargesOnTitle[softFingerprint] = earlier + 1;
        }
        totalSealed += 1;
        _record(RecordKind.Sealed, lender, borrower, fingerprint);
        emit Pledged(fingerprint, lender, borrower, softFingerprint, earlier);
    }

    function _release(bytes32 fingerprint, ReleaseRoute route) private {
        Pledge memory p = _pledges[fingerprint];
        delete _pledges[fingerprint];
        delete releaseRequestedAt[fingerprint];
        totalReleased += 1;
        _record(RecordKind.Released, p.lender, p.borrower, fingerprint);
        emit Released(fingerprint, p.lender, route);
    }

    function _record(RecordKind kind, address lender, address borrower, bytes32 fingerprint) private {
        _history.push(Record({kind: kind, at: uint64(block.timestamp), lender: lender, borrower: borrower, fingerprint: fingerprint}));
    }
}
