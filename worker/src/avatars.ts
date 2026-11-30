import type { Env } from "./env";
import { HttpError } from "./http";

export const AVATAR_CHOICES = ["github", "custom", "initials"] as const;
export type AvatarChoice = (typeof AVATAR_CHOICES)[number];

/** Clients send 128x128 pictures, which come to a few kilobytes; this leaves room for a plain PNG. */
const MAX_AVATAR_BYTES = 64 * 1024;

/** The first bytes each accepted type starts with (WebP: "RIFF", then "WEBP" at offset 8). */
const SIGNATURES: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/webp": (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP",
};

export interface Avatar {
  type: string;
  base64: string;
}

const decode = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/** `{ "image": "data:image/webp;base64,..." }`, checked for type, size and the type's real signature. */
export function parseAvatar(body: unknown): Avatar {
  const image = (body as { image?: unknown } | null)?.image;
  const match = typeof image === "string" ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(image) : null;
  if (!match?.[1] || !match[2]) throw new HttpError(400, "bad_avatar", "Send a PNG, JPEG or WebP picture as a base64 data URL.");
  const [, type, base64] = match;
  let bytes: Uint8Array;
  try {
    bytes = decode(base64);
  } catch {
    throw new HttpError(400, "bad_avatar", "The picture is not valid base64.");
  }
  if (bytes.byteLength > MAX_AVATAR_BYTES) throw new HttpError(413, "avatar_too_large", "The picture must be 64 KB or smaller.");
  if (!SIGNATURES[type]!(bytes)) throw new HttpError(400, "bad_avatar", `The picture is not a ${type.slice(6).toUpperCase()} file.`);
  return { type, base64 };
}

export interface AvatarRow {
  id: number;
  avatar_url: string | null;
  avatar_choice: string;
  avatar_version: number;
}

/** The picture an account shows: an uploaded one from this server, its GitHub avatar, or none (initials). */
export function avatarUrlOf(origin: string, row: AvatarRow): string | null {
  if (row.avatar_choice === "initials") return null;
  if (row.avatar_choice === "custom") return `${origin}/v1/avatars/${row.id}?v=${row.avatar_version}`;
  return row.avatar_url;
}

export async function saveAvatar(env: Env, userId: number, avatar: Avatar, nowMs: number): Promise<void> {
  await env.DB.prepare(
    `UPDATE users SET custom_avatar = ?2, custom_avatar_type = ?3, avatar_choice = 'custom', avatar_version = ?4, updated_at = ?4
     WHERE id = ?1`,
  ).bind(userId, avatar.base64, avatar.type, nowMs).run();
}

/** Forgets an uploaded picture; an account that showed it goes back to its GitHub avatar. */
export async function deleteAvatar(env: Env, userId: number, nowMs: number): Promise<void> {
  await env.DB.prepare(
    `UPDATE users SET custom_avatar = NULL, custom_avatar_type = NULL,
       avatar_choice = CASE WHEN avatar_choice = 'custom' THEN 'github' ELSE avatar_choice END, updated_at = ?2
     WHERE id = ?1`,
  ).bind(userId, nowMs).run();
}

/** An account's uploaded picture while it shows it, else null. */
export async function readAvatar(env: Env, userId: number): Promise<{ type: string; bytes: Uint8Array } | null> {
  const row = await env.DB.prepare(
    "SELECT custom_avatar, custom_avatar_type FROM users WHERE id = ?1 AND avatar_choice = 'custom' AND custom_avatar IS NOT NULL",
  ).bind(userId).first<{ custom_avatar: string; custom_avatar_type: string }>();
  return row ? { type: row.custom_avatar_type, bytes: decode(row.custom_avatar) } : null;
}

