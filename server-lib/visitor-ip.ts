import { isIPv6 } from "node:net";

type HeaderValue = string | string[] | undefined;

function first(value: HeaderValue): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.split(",")[0].trim() : "";
}

/**
 * The visitor's own address. Vercel sets x-real-ip and x-forwarded-for itself, so on the live site a
 * caller cannot choose these. Elsewhere the socket address is the fallback.
 */
export function visitorIp(req: { headers?: Record<string, HeaderValue>; ip?: string; socket?: { remoteAddress?: string } }): string {
  return first(req.headers?.["x-real-ip"])
    || first(req.headers?.["x-forwarded-for"])
    || req.ip
    || req.socket?.remoteAddress
    || "unknown";
}

/** One bucket per visitor. An IPv6 visitor holds a whole /64, so the last four groups are dropped. */
export function visitorKey(req: Parameters<typeof visitorIp>[0]): string {
  const ip = visitorIp(req);
  if (!isIPv6(ip)) return ip;
  if (ip.toLowerCase().startsWith("::ffff:")) return ip.slice(7);
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return `${groups.slice(0, 4).join(":")}::/64`;
}
