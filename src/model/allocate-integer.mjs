export function allocateInteger(total, weights) {
  const denominator = weights.reduce(
    (sum, { weight }) => sum + BigInt(weight),
    0n,
  );
  if (denominator <= 0n) {
    throw new RangeError("Allocation requires a positive total weight");
  }

  const shares = weights.map(({ id, weight }) => {
    const numerator = BigInt(total) * BigInt(weight);
    return {
      id,
      amount: Number(numerator / denominator),
      remainder: numerator % denominator,
    };
  });
  const remaining = total - shares.reduce((sum, { amount }) => sum + amount, 0);
  const largestFirst = [...shares].sort((left, right) => {
    if (left.remainder !== right.remainder) {
      return left.remainder > right.remainder ? -1 : 1;
    }
    if (left.id === right.id) {
      return 0;
    }
    return left.id < right.id ? -1 : 1;
  });

  for (const share of largestFirst.slice(0, remaining)) {
    share.amount += 1;
  }
  return shares.map(({ amount }) => amount);
}
