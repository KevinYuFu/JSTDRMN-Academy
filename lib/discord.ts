import { appUrl } from "./config";
import { env } from "./env";

export type DiscordSyncResult =
  | { ok: true; skipped: true; reason: string }
  | { ok: true; skipped: false; action: "add" | "remove" }
  | { ok: false; error: string };

export function discordBotConfigured() {
  const { DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_HEADLINER_ROLE_ID } = env();
  return Boolean(DISCORD_BOT_TOKEN && DISCORD_GUILD_ID && DISCORD_HEADLINER_ROLE_ID);
}

export function discordOAuthConfigured() {
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET } = env();
  return Boolean(DISCORD_CLIENT_ID && DISCORD_CLIENT_SECRET);
}

export function headlinerInviteUrl() {
  return env().DISCORD_HEADLINER_INVITE_URL ?? null;
}

export function discordRedirectUri() {
  return env().DISCORD_REDIRECT_URI || `${appUrl}/api/discord/callback`;
}

export function discordAuthorizeUrl(state: string) {
  const clientId = env().DISCORD_CLIENT_ID;
  if (!clientId) return null;
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    scope: "identify",
    redirect_uri: discordRedirectUri(),
    state,
    prompt: "consent",
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

/**
 * Adds or removes the Headliner role. No-ops when the bot env is unset or the member has not connected Discord.
 * The HTTP call only runs when DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, and DISCORD_HEADLINER_ROLE_ID are all set.
 */
export async function syncHeadlinerRole(input: {
  discordUserId: string | null;
  active: boolean;
}): Promise<DiscordSyncResult> {
  if (!discordBotConfigured()) {
    return { ok: true, skipped: true, reason: "Discord bot env is not set" };
  }
  if (!input.discordUserId) {
    return { ok: true, skipped: true, reason: "Member has not connected Discord" };
  }
  const { DISCORD_GUILD_ID: guildId, DISCORD_HEADLINER_ROLE_ID: roleId, DISCORD_BOT_TOKEN: token } = env();
  const url = `https://discord.com/api/v10/guilds/${guildId}/members/${input.discordUserId}/roles/${roleId}`;
  const response = await fetch(url, {
    method: input.active ? "PUT" : "DELETE",
    headers: { Authorization: `Bot ${token}` },
  });
  if (!response.ok && response.status !== 204) {
    return { ok: false, error: `Discord responded ${response.status}` };
  }
  return { ok: true, skipped: false, action: input.active ? "add" : "remove" };
}

/**
 * Posts to a channel. Without DISCORD_BOT_TOKEN this skips so the caller can log the message instead.
 */
export async function postChannelMessage(input: { channelId: string; content: string }): Promise<
  { ok: true; skipped: true; reason: string } | { ok: true; skipped: false } | { ok: false; error: string }
> {
  const token = env().DISCORD_BOT_TOKEN;
  if (!token) return { ok: true, skipped: true, reason: "Discord bot env is not set" };
  const response = await fetch(`https://discord.com/api/v10/channels/${input.channelId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ content: input.content.slice(0, 2000) }),
  });
  if (!response.ok) return { ok: false, error: `Discord responded ${response.status}` };
  return { ok: true, skipped: false };
}
