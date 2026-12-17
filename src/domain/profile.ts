export const avatarThemes = [
  { id: "terracotta", label: "Terakota", bg: "#f4e2d6", fg: "#78281e" },
  { id: "forest", label: "Daun", bg: "#e5eee1", fg: "#2e624c" },
  { id: "ochre", label: "Kunyit", bg: "#f9ebc8", fg: "#7a4b0b" },
  { id: "indigo", label: "Nila", bg: "#e3e8f6", fg: "#263f7d" },
  { id: "plum", label: "Manggis", bg: "#f0e3ee", fg: "#672d5d" },
  { id: "espresso", label: "Kopi", bg: "#ebe3da", fg: "#4a3425" },
] as const;

export type AvatarColor = (typeof avatarThemes)[number]["id"];

export const defaultAvatarColor: AvatarColor = "terracotta";

export const avatarColorIds = avatarThemes.map((theme) => theme.id) as [AvatarColor, ...AvatarColor[]];

export function isAvatarColor(value: unknown): value is AvatarColor {
  return typeof value === "string" && avatarThemes.some((theme) => theme.id === value);
}

export function getAvatarTheme(color?: string | null) {
  return avatarThemes.find((theme) => theme.id === color) ?? avatarThemes[0];
}

export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
