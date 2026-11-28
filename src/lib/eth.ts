const DECIMALS = 18n;
const WEI_PER_ETH = 10n ** DECIMALS;

/**
 * Parses a decimal ETH string (e.g. "1.19", "0.005", "2") into wei as a bigint.
 * Throws if the input is not a valid non-negative decimal string.
 */
export function ethToWei(value: string): bigint {
  const trimmed = value.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid ETH decimal string: "${value}"`);
  }
  const [whole, frac = ''] = trimmed.split('.');
  const paddedFrac = (frac + '0'.repeat(18)).slice(0, 18);
  return BigInt(whole) * WEI_PER_ETH + BigInt(paddedFrac);
}

/**
 * Formats wei bigint back to a canonical decimal ETH string (at least 2 decimals, max 6 significant decimals).
 */
export function weiToEth(wei: bigint, minDecimals = 2, maxDecimals = 6): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const whole = abs / WEI_PER_ETH;
  const frac = abs % WEI_PER_ETH;
  const fracStr = frac.toString().padStart(18, '0').slice(0, maxDecimals);
  let trimmedFrac = fracStr.replace(/0+$/, '');
  if (trimmedFrac.length < minDecimals) {
    trimmedFrac = trimmedFrac.padEnd(minDecimals, '0');
  }
  const sign = negative ? '-' : '';
  return trimmedFrac.length > 0 ? `${sign}${whole.toString()}.${trimmedFrac}` : `${sign}${whole.toString()}`;
}

export function addEth(a: string, b: string): string {
  return weiToEth(ethToWei(a) + ethToWei(b));
}

export function subEth(a: string, b: string): string {
  const diff = ethToWei(a) - ethToWei(b);
  return weiToEth(diff < 0n ? 0n : diff);
}

export function mulEthInt(a: string, qty: number): string {
  if (!Number.isInteger(qty) || qty < 0) {
    throw new Error(`Quantity must be a non-negative integer, got: ${qty}`);
  }
  return weiToEth(ethToWei(a) * BigInt(qty));
}

export function percentOfEth(a: string, bps: number): string {
  // bps = basis points (e.g. 1000 = 10%, 250 = 2.5%)
  return weiToEth((ethToWei(a) * BigInt(bps)) / 10000n);
}

export function compareEth(a: string, b: string): -1 | 0 | 1 {
  const wa = ethToWei(a);
  const wb = ethToWei(b);
  if (wa < wb) return -1;
  if (wa > wb) return 1;
  return 0;
}

export function formatEthDisplay(value: string): string {
  return `${weiToEth(ethToWei(value))} ETH`;
}
