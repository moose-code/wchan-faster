import { describe, it, expect } from "vitest";
import { TestHelpers, type Account, type VaultState } from "generated";
import "./handlers/WCHAN.js";
import "./handlers/BNKRW.js";
import "./handlers/WCHANVault.js";

const { MockDb, WCHAN, WCHANVault, Addresses } = TestHelpers;

describe("WCHAN Transfer", () => {
  it("creates accounts with correct wchanBalance", async () => {
    const mockDb = MockDb.createMockDb();

    const sender = Addresses.mockAddresses[0]!;
    const receiver = Addresses.mockAddresses[1]!;

    const senderAccount: Account = {
      id: sender,
      wchanBalance: 1000n,
      bnkrwBalance: 0n,
      vaultShareBalance: 0n,
      totalWchanWrapped: 0n,
      totalWchanUnwrapped: 0n,
      totalVaultDeposited: 0n,
      totalVaultWithdrawn: 0n,
      totalRewardsClaimed: 0n,
      totalPenaltiesPaid: 0n,
      delegateTo_id: undefined,
      votingPower: 0n,
    };

    const db = mockDb.entities.Account.set(senderAccount);

    const mockTransfer = WCHAN.Transfer.createMockEvent({
      from: sender,
      to: receiver,
      value: 300n,
    });

    const dbAfter = await WCHAN.Transfer.processEvent({
      event: mockTransfer,
      mockDb: db,
    });

    const senderAfter = dbAfter.entities.Account.get(sender);
    expect(senderAfter?.wchanBalance).toBe(700n);

    const receiverAfter = dbAfter.entities.Account.get(receiver);
    expect(receiverAfter?.wchanBalance).toBe(300n);
  });
});

describe("VaultDeposit", () => {
  it("updates Account totals and VaultState singleton", async () => {
    const mockDb = MockDb.createMockDb();

    const depositor = Addresses.mockAddresses[0]!;

    const depositorAccount: Account = {
      id: depositor,
      wchanBalance: 0n,
      bnkrwBalance: 0n,
      vaultShareBalance: 0n,
      totalWchanWrapped: 0n,
      totalWchanUnwrapped: 0n,
      totalVaultDeposited: 0n,
      totalVaultWithdrawn: 0n,
      totalRewardsClaimed: 0n,
      totalPenaltiesPaid: 0n,
      delegateTo_id: undefined,
      votingPower: 0n,
    };

    const vaultState: VaultState = {
      id: "vault_state",
      totalAssets: 0n,
      totalShares: 0n,
      totalDeposited: 0n,
      totalWithdrawn: 0n,
      totalRewardsClaimed: 0n,
      totalPenalties: 0n,
      totalBurned: 0n,
      totalDonated: 0n,
      totalRewardDonated: 0n,
      depositCount: 0n,
      withdrawalCount: 0n,
      lastUpdatedBlock: 0n,
    };

    const db = mockDb.entities.Account.set(depositorAccount)
      .entities.VaultState.set(vaultState);

    const mockDeposit = WCHANVault.Deposit.createMockEvent({
      sender: depositor,
      owner: depositor,
      assets: 500n,
      shares: 500n,
    });

    const dbAfter = await WCHANVault.Deposit.processEvent({
      event: mockDeposit,
      mockDb: db,
    });

    const accountAfter = dbAfter.entities.Account.get(depositor);
    expect(accountAfter?.totalVaultDeposited).toBe(500n);

    const vaultAfter = dbAfter.entities.VaultState.get("vault_state");
    expect(vaultAfter?.totalAssets).toBe(500n);
    expect(vaultAfter?.totalShares).toBe(500n);
    expect(vaultAfter?.depositCount).toBe(1n);
  });
});

describe("EarlyWithdrawPenalty", () => {
  it("sets authoritative VaultState values from event", async () => {
    const mockDb = MockDb.createMockDb();

    const owner = Addresses.mockAddresses[0]!;

    const ownerAccount: Account = {
      id: owner,
      wchanBalance: 0n,
      bnkrwBalance: 0n,
      vaultShareBalance: 0n,
      totalWchanWrapped: 0n,
      totalWchanUnwrapped: 0n,
      totalVaultDeposited: 0n,
      totalVaultWithdrawn: 0n,
      totalRewardsClaimed: 0n,
      totalPenaltiesPaid: 0n,
      delegateTo_id: undefined,
      votingPower: 0n,
    };

    const vaultState: VaultState = {
      id: "vault_state",
      totalAssets: 1000n,
      totalShares: 1000n,
      totalDeposited: 1000n,
      totalWithdrawn: 0n,
      totalRewardsClaimed: 0n,
      totalPenalties: 0n,
      totalBurned: 0n,
      totalDonated: 0n,
      totalRewardDonated: 0n,
      depositCount: 1n,
      withdrawalCount: 0n,
      lastUpdatedBlock: 0n,
    };

    const db = mockDb.entities.Account.set(ownerAccount)
      .entities.VaultState.set(vaultState);

    const mockPenalty = WCHANVault.EarlyWithdrawPenalty.createMockEvent({
      owner,
      penaltyAmount: 100n,
      burnedAmount: 50n,
      retainedAmount: 50n,
      totalAssets: 800n,  // authoritative value
      totalShares: 900n,  // authoritative value
    });

    const dbAfter = await WCHANVault.EarlyWithdrawPenalty.processEvent({
      event: mockPenalty,
      mockDb: db,
    });

    const ownerAfter = dbAfter.entities.Account.get(owner);
    expect(ownerAfter?.totalPenaltiesPaid).toBe(100n);

    const vaultAfter = dbAfter.entities.VaultState.get("vault_state");
    // Authoritative values override the incremental tracking
    expect(vaultAfter?.totalAssets).toBe(800n);
    expect(vaultAfter?.totalShares).toBe(900n);
    expect(vaultAfter?.totalPenalties).toBe(100n);
    expect(vaultAfter?.totalBurned).toBe(50n);
  });
});
