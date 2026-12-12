// Ethereum sign-in (EIP-191 personal_sign), without a full Ethereum library.
// @noble/curves and @noble/hashes already ship with @solana/web3.js.
import { secp256k1 } from "@noble/curves/secp256k1";
import { keccak_256 } from "@noble/hashes/sha3";

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
export const isEvmAddress = (a: unknown): a is string => typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);

/** EIP-55 checksummed address. */
export function checksum(addr: string): string {
  const a = addr.toLowerCase().replace(/^0x/, ""), h = hex(keccak_256(a));
  return "0x" + [...a].map((c, i) => (parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c)).join("");
}

/** Address that signed `message` with personal_sign, or null. */
export function recoverPersonalSign(message: string, signature: string): string | null {
  try {
    const sig = Buffer.from(signature.replace(/^0x/, ""), "hex");
    if (sig.length !== 65) return null;
    let v = sig[64]; if (v >= 27) v -= 27; if (v !== 0 && v !== 1) return null;
    const msg = Buffer.from(message, "utf8");
    const hash = keccak_256(Buffer.concat([Buffer.from(`\x19Ethereum Signed Message:\n${msg.length}`, "utf8"), msg]));
    const pub = secp256k1.Signature.fromCompact(sig.subarray(0, 64)).addRecoveryBit(v).recoverPublicKey(hash).toRawBytes(false);
    return checksum("0x" + hex(keccak_256(pub.subarray(1))).slice(-40));
  } catch { return null; }
}
