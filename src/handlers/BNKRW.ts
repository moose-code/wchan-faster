import { BNKRW, type Account } from "generated";

const ZERO = 0n;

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

BNKRW.Transfer.handler(async ({ event, context }) => {
  const fromId = event.params.from;
  const toId = event.params.to;
  const value = event.params.value;

  const fromAccount = await getOrCreateAccount(fromId, context);
  context.Account.set({
    ...fromAccount,
    bnkrwBalance: fromAccount.bnkrwBalance - value,
  });

  const toAccount = await getOrCreateAccount(toId, context);
  context.Account.set({
    ...toAccount,
    bnkrwBalance: toAccount.bnkrwBalance + value,
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.BnkrwTransfer.set({
    id: eventId,
    from_id: fromId,
    to_id: toId,
    value,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

BNKRW.Approval.handler(async ({ event, context }) => {
  const ownerId = event.params.owner;
  const spenderId = event.params.spender;

  await getOrCreateAccount(ownerId, context);
  await getOrCreateAccount(spenderId, context);

  const approvalId = `${ownerId}_${spenderId}`;
  context.BnkrwApproval.set({
    id: approvalId,
    owner_id: ownerId,
    spender_id: spenderId,
    amount: event.params.value,
  });
});
