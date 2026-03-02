import { WCHANVault, type Account, type VaultState } from "generated";

const ZERO = 0n;
const VAULT_STATE_ID = "vault_state";

async function getOrCreateAccount(
  id: string,
  context: any
): Promise<Account> {
  const existing = await context.Account.get(id);
  if (existing) return existing;
  const account: Account = {
    id,
    wchanBalance: ZERO,
    bnkrwBalance: ZERO,
    vaultShareBalance: ZERO,
    totalWchanWrapped: ZERO,
    totalWchanUnwrapped: ZERO,
    totalVaultDeposited: ZERO,
    totalVaultWithdrawn: ZERO,
    totalRewardsClaimed: ZERO,
    totalPenaltiesPaid: ZERO,
    delegateTo_id: undefined,
    votingPower: ZERO,
  };
  context.Account.set(account);
  return account;
}

async function getOrCreateVaultState(context: any): Promise<VaultState> {
  const existing = await context.VaultState.get(VAULT_STATE_ID);
  if (existing) return existing;
  const state: VaultState = {
    id: VAULT_STATE_ID,
    totalAssets: ZERO,
    totalShares: ZERO,
    totalDeposited: ZERO,
    totalWithdrawn: ZERO,
    totalRewardsClaimed: ZERO,
    totalPenalties: ZERO,
    totalBurned: ZERO,
    totalDonated: ZERO,
    totalRewardDonated: ZERO,
    depositCount: ZERO,
    withdrawalCount: ZERO,
    lastUpdatedBlock: ZERO,
  };
  context.VaultState.set(state);
  return state;
}

WCHANVault.Deposit.handler(async ({ event, context }) => {
  const senderId = event.params.sender;
  const ownerId = event.params.owner;
  const assets = event.params.assets;
  const shares = event.params.shares;

  await getOrCreateAccount(senderId, context);
  const owner = await getOrCreateAccount(ownerId, context);
  context.Account.set({
    ...owner,
    totalVaultDeposited: owner.totalVaultDeposited + assets,
  });

  const vaultState = await getOrCreateVaultState(context);
  context.VaultState.set({
    ...vaultState,
    totalAssets: vaultState.totalAssets + assets,
    totalShares: vaultState.totalShares + shares,
    totalDeposited: vaultState.totalDeposited + assets,
    depositCount: vaultState.depositCount + 1n,
    lastUpdatedBlock: BigInt(event.block.number),
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.VaultDeposit.set({
    id: eventId,
    sender_id: senderId,
    owner_id: ownerId,
    assets,
    shares,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHANVault.Withdraw.handler(async ({ event, context }) => {
  const senderId = event.params.sender;
  const receiverId = event.params.receiver;
  const ownerId = event.params.owner;
  const assets = event.params.assets;
  const shares = event.params.shares;

  await getOrCreateAccount(senderId, context);
  await getOrCreateAccount(receiverId, context);
  const owner = await getOrCreateAccount(ownerId, context);
  context.Account.set({
    ...owner,
    totalVaultWithdrawn: owner.totalVaultWithdrawn + assets,
  });

  const vaultState = await getOrCreateVaultState(context);
  context.VaultState.set({
    ...vaultState,
    totalAssets: vaultState.totalAssets - assets,
    totalShares: vaultState.totalShares - shares,
    totalWithdrawn: vaultState.totalWithdrawn + assets,
    withdrawalCount: vaultState.withdrawalCount + 1n,
    lastUpdatedBlock: BigInt(event.block.number),
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.VaultWithdrawal.set({
    id: eventId,
    sender_id: senderId,
    receiver_id: receiverId,
    owner_id: ownerId,
    assets,
    shares,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHANVault.RewardsClaimed.handler(async ({ event, context }) => {
  const accountId = event.params.account;
  const amount = event.params.amount;

  const account = await getOrCreateAccount(accountId, context);
  context.Account.set({
    ...account,
    totalRewardsClaimed: account.totalRewardsClaimed + amount,
  });

  const vaultState = await getOrCreateVaultState(context);
  context.VaultState.set({
    ...vaultState,
    totalRewardsClaimed: vaultState.totalRewardsClaimed + amount,
    lastUpdatedBlock: BigInt(event.block.number),
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.RewardClaim.set({
    id: eventId,
    account_id: accountId,
    amount,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHANVault.EarlyWithdrawPenalty.handler(async ({ event, context }) => {
  const ownerId = event.params.owner;
  const penaltyAmount = event.params.penaltyAmount;
  const burnedAmount = event.params.burnedAmount;
  const retainedAmount = event.params.retainedAmount;
  const totalAssets = event.params.totalAssets;
  const totalShares = event.params.totalShares;

  const owner = await getOrCreateAccount(ownerId, context);
  context.Account.set({
    ...owner,
    totalPenaltiesPaid: owner.totalPenaltiesPaid + penaltyAmount,
  });

  const vaultState = await getOrCreateVaultState(context);
  context.VaultState.set({
    ...vaultState,
    totalAssets, // authoritative from event
    totalShares, // authoritative from event
    totalPenalties: vaultState.totalPenalties + penaltyAmount,
    totalBurned: vaultState.totalBurned + burnedAmount,
    lastUpdatedBlock: BigInt(event.block.number),
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.EarlyWithdrawPenaltyEvent.set({
    id: eventId,
    owner_id: ownerId,
    penaltyAmount,
    burnedAmount,
    retainedAmount,
    totalAssets,
    totalShares,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHANVault.Donate.handler(async ({ event, context }) => {
  const senderId = event.params.sender;
  const amount = event.params.amount;
  const totalAssets = event.params.totalAssets;
  const totalShares = event.params.totalShares;

  await getOrCreateAccount(senderId, context);

  const vaultState = await getOrCreateVaultState(context);
  context.VaultState.set({
    ...vaultState,
    totalAssets, // authoritative from event
    totalShares, // authoritative from event
    totalDonated: vaultState.totalDonated + amount,
    lastUpdatedBlock: BigInt(event.block.number),
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.VaultDonation.set({
    id: eventId,
    sender_id: senderId,
    amount,
    totalAssets,
    totalShares,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHANVault.DonateReward.handler(async ({ event, context }) => {
  const senderId = event.params.sender;
  const amount = event.params.amount;
  const totalAssets = event.params.totalAssets;
  const totalShares = event.params.totalShares;

  await getOrCreateAccount(senderId, context);

  const vaultState = await getOrCreateVaultState(context);
  context.VaultState.set({
    ...vaultState,
    totalAssets, // authoritative from event
    totalShares, // authoritative from event
    totalRewardDonated: vaultState.totalRewardDonated + amount,
    lastUpdatedBlock: BigInt(event.block.number),
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.VaultRewardDonation.set({
    id: eventId,
    sender_id: senderId,
    amount,
    totalAssets,
    totalShares,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHANVault.VaultTransfer.handler(async ({ event, context }) => {
  const fromId = event.params.from;
  const toId = event.params.to;
  const value = event.params.value;

  const fromAccount = await getOrCreateAccount(fromId, context);
  context.Account.set({
    ...fromAccount,
    vaultShareBalance: fromAccount.vaultShareBalance - value,
  });

  const toAccount = await getOrCreateAccount(toId, context);
  context.Account.set({
    ...toAccount,
    vaultShareBalance: toAccount.vaultShareBalance + value,
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.VaultShareTransfer.set({
    id: eventId,
    from_id: fromId,
    to_id: toId,
    value,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHANVault.VaultApproval.handler(async ({ event, context }) => {
  const ownerId = event.params.owner;
  const spenderId = event.params.spender;

  await getOrCreateAccount(ownerId, context);
  await getOrCreateAccount(spenderId, context);

  const approvalId = `${ownerId}_${spenderId}`;
  context.VaultApprovalEntity.set({
    id: approvalId,
    owner_id: ownerId,
    spender_id: spenderId,
    amount: event.params.value,
  });
});
