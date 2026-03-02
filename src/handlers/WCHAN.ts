import { WCHAN, type Account } from "generated";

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

WCHAN.Transfer.handler(async ({ event, context }) => {
  const fromId = event.params.from;
  const toId = event.params.to;
  const value = event.params.value;

  const fromAccount = await getOrCreateAccount(fromId, context);
  context.Account.set({
    ...fromAccount,
    wchanBalance: fromAccount.wchanBalance - value,
  });

  const toAccount = await getOrCreateAccount(toId, context);
  context.Account.set({
    ...toAccount,
    wchanBalance: toAccount.wchanBalance + value,
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.WchanTransfer.set({
    id: eventId,
    from_id: fromId,
    to_id: toId,
    value,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHAN.Approval.handler(async ({ event, context }) => {
  const ownerId = event.params.owner;
  const spenderId = event.params.spender;

  await getOrCreateAccount(ownerId, context);
  await getOrCreateAccount(spenderId, context);

  const approvalId = `${ownerId}_${spenderId}`;
  context.WchanApproval.set({
    id: approvalId,
    owner_id: ownerId,
    spender_id: spenderId,
    amount: event.params.value,
  });
});

WCHAN.Wrap.handler(async ({ event, context }) => {
  const senderId = event.params.sender;
  const amount = event.params.amount;

  const sender = await getOrCreateAccount(senderId, context);
  context.Account.set({
    ...sender,
    totalWchanWrapped: sender.totalWchanWrapped + amount,
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.WrapEvent.set({
    id: eventId,
    sender_id: senderId,
    amount,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHAN.UnWrap.handler(async ({ event, context }) => {
  const senderId = event.params.sender;
  const amount = event.params.amount;

  const sender = await getOrCreateAccount(senderId, context);
  context.Account.set({
    ...sender,
    totalWchanUnwrapped: sender.totalWchanUnwrapped + amount,
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.UnwrapEvent.set({
    id: eventId,
    sender_id: senderId,
    amount,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHAN.DelegateChanged.handler(async ({ event, context }) => {
  const delegatorId = event.params.delegator;
  const fromDelegateId = event.params.fromDelegate;
  const toDelegateId = event.params.toDelegate;

  const delegator = await getOrCreateAccount(delegatorId, context);
  context.Account.set({
    ...delegator,
    delegateTo_id: toDelegateId,
  });

  await getOrCreateAccount(fromDelegateId, context);
  await getOrCreateAccount(toDelegateId, context);

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.DelegationChange.set({
    id: eventId,
    delegator_id: delegatorId,
    fromDelegate_id: fromDelegateId,
    toDelegate_id: toDelegateId,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHAN.DelegateVotesChanged.handler(async ({ event, context }) => {
  const delegateId = event.params.delegate;
  const newBalance = event.params.newBalance;

  const delegate = await getOrCreateAccount(delegateId, context);
  context.Account.set({
    ...delegate,
    votingPower: newBalance,
  });

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.DelegateVotesChange.set({
    id: eventId,
    delegate_id: delegateId,
    previousBalance: event.params.previousBalance,
    newBalance,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHAN.AuthorizationUsed.handler(async ({ event, context }) => {
  const authorizerId = event.params.authorizer;
  await getOrCreateAccount(authorizerId, context);

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.AuthorizationUsedEvent.set({
    id: eventId,
    authorizer_id: authorizerId,
    nonce: event.params.nonce,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});

WCHAN.AuthorizationCanceled.handler(async ({ event, context }) => {
  const authorizerId = event.params.authorizer;
  await getOrCreateAccount(authorizerId, context);

  const eventId = `${event.chainId}_${event.block.number}_${event.logIndex}`;
  context.AuthorizationCanceledEvent.set({
    id: eventId,
    authorizer_id: authorizerId,
    nonce: event.params.nonce,
    blockNumber: BigInt(event.block.number),
    blockTimestamp: BigInt(event.block.timestamp),
    transactionHash: event.transaction.hash,
  });
});
