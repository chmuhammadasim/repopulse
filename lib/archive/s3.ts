import { createHash, createHmac } from "node:crypto";
import { env, isArchiveConfigured } from "@/lib/env";

export interface ArchiveS3Config {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  prefix: string;
}

export interface ArchiveTrafficPoint {
  date: string;
  views: number;
  uniqueViews: number;
  clones: number;
  uniqueClones: number;
}

export interface ArchivePayload {
  repository: {
    fullName: string;
    name: string;
    owner: string;
    private: boolean;
    stars: number;
    forks: number;
    language: string | null;
  };
  syncedAt: string;
  traffic: ArchiveTrafficPoint[];
  referrers: Array<{ referrer: string; count: number; uniques: number }>;
  paths: Array<{ path: string; title: string; count: number; uniques: number }>;
}

export interface ArchiveResult {
  archived: boolean;
  key?: string;
  reason?: "not_configured" | "failed";
}

export function getArchiveConfig(): ArchiveS3Config | null {
  if (!isArchiveConfigured()) return null;
  const endpoint = env.ARCHIVE_S3_ENDPOINT;
  const bucket = env.ARCHIVE_S3_BUCKET;
  const accessKeyId = env.ARCHIVE_S3_ACCESS_KEY_ID;
  const secretAccessKey = env.ARCHIVE_S3_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint: endpoint.replace(/\/+$/, ""),
    bucket,
    region: env.ARCHIVE_S3_REGION,
    accessKeyId,
    secretAccessKey,
    prefix: env.ARCHIVE_S3_PREFIX.replace(/^\/+|\/+$/g, ""),
  };
}

function sha256Hex(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac("sha256", key).update(value).digest();
}

export function amzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

function encodeKeyPath(key: string): string {
  return key
    .split("/")
    .map((segment) =>
      encodeURIComponent(segment).replace(
        /[!'()*]/g,
        (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
      ),
    )
    .join("/");
}

/**
 * Pure SigV4 header signer for S3 PutObject. Returns the headers (including
 * Authorization) needed for a path-style PUT against `endpoint/bucket/key`.
 */
export function signS3PutObject(
  config: ArchiveS3Config,
  key: string,
  body: string | Buffer,
  now: Date = new Date(),
  contentType = "application/json",
): { url: string; headers: Record<string, string> } {
  const base = new URL(config.endpoint);
  const basePath = base.pathname.replace(/\/+$/, "");
  const canonicalPath = `${basePath}/${encodeURIComponent(config.bucket)}/${encodeKeyPath(key)}`;
  const url = `${base.origin}${canonicalPath}`;
  const host = base.host;

  const { amzDate: timestamp, dateStamp } = amzDate(now);
  const payloadHash = sha256Hex(body);
  const headers: Record<string, string> = {
    "content-type": contentType,
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": timestamp,
  };
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${headers[name]}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    "PUT",
    canonicalPath,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", timestamp, scope, sha256Hex(canonicalRequest)].join(
    "\n",
  );
  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return {
    url,
    headers: {
      "content-type": contentType,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": timestamp,
      Authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

export function buildArchiveKey(
  prefix: string,
  owner: string,
  repoName: string,
  date: string,
): string {
  const safeSegment = (value: string) => value.replace(/[^A-Za-z0-9._-]/g, "_");
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, "");
  const parts = [cleanPrefix, safeSegment(owner), safeSegment(repoName), `${date}.json`].filter(
    Boolean,
  );
  return parts.join("/");
}

export async function putObject(
  config: ArchiveS3Config,
  key: string,
  body: string | Buffer,
  options: { now?: Date; contentType?: string; fetchImpl?: typeof fetch } = {},
): Promise<void> {
  const { url, headers } = signS3PutObject(
    config,
    key,
    body,
    options.now ?? new Date(),
    options.contentType ?? "application/json",
  );
  const response = await (options.fetchImpl ?? fetch)(url, {
    method: "PUT",
    headers,
    body: typeof body === "string" ? body : new Uint8Array(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`S3 archive PUT failed with status ${response.status}`);
  }
}

/** Archive one repository's latest traffic snapshot. Never throws. */
export async function archiveRepositorySnapshot(
  payload: ArchivePayload,
  options: { now?: Date; config?: ArchiveS3Config | null; fetchImpl?: typeof fetch } = {},
): Promise<ArchiveResult> {
  const config = options.config === undefined ? getArchiveConfig() : options.config;
  if (!config) return { archived: false, reason: "not_configured" };
  const now = options.now ?? new Date();
  const owner = payload.repository.owner || payload.repository.fullName.split("/")[0] || "unknown";
  const date = now.toISOString().slice(0, 10);
  const key = buildArchiveKey(config.prefix, owner, payload.repository.name, date);
  try {
    await putObject(config, key, JSON.stringify(payload), {
      now,
      fetchImpl: options.fetchImpl,
    });
    return { archived: true, key };
  } catch (error) {
    console.warn("[archive] S3 archival failed:", error instanceof Error ? error.name : "unknown");
    return { archived: false, reason: "failed" };
  }
}
