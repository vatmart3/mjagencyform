import { LEVELS, type Member } from "@/lib/community-shared";

const SIZES = {
  xs: "size-7 text-[10px]",
  sm: "size-[34px] text-[12px]",
  md: "size-10 text-[14px]",
  lg: "size-12 text-[16px]",
} as const;

export type AvatarMember = Pick<Member, "id" | "first_name" | "last_initial" | "role" | "level_rank">;

const initials = (m: AvatarMember) =>
  `${m.first_name.charAt(0)}${m.last_initial.charAt(0)}`.toUpperCase() || "·";

/**
 * Pastille aux initiales. Le badge en bas à droite donne le niveau de
 * maîtrise (chiffre bleu) ou signale l'équipe MJ FORM (« MJ » noir).
 */
export function Avatar({
  member,
  size = "md",
  badge = true,
  me = false,
  ring = false,
}: {
  member: AvatarMember;
  size?: keyof typeof SIZES;
  badge?: boolean;
  me?: boolean;
  ring?: boolean;
}) {
  const tone = me
    ? "bg-ink text-white"
    : member.role === "admin"
      ? "bg-ink text-white"
      : member.first_name.charCodeAt(0) % 2
        ? "bg-blue-soft text-blue-deep"
        : "bg-[#e9e9ee] text-ink";
  const team = member.role === "admin";

  return (
    <span className="relative inline-block flex-none leading-none">
      <span
        aria-hidden="true"
        className={`grid place-items-center rounded-full font-semibold ${SIZES[size]} ${tone} ${ring ? "shadow-[0_0_0_2px_#fff]" : ""}`}
      >
        {initials(member)}
      </span>
      {badge && (team || member.level_rank > 0) && (
        <span
          title={team ? "Équipe MJ FORM" : `Niveau ${member.level_rank} · ${LEVELS[member.level_rank] ?? ""}`}
          className={`absolute -right-1 -bottom-[3px] h-[19px] min-w-[19px] rounded-full px-1 text-center text-[10px] leading-[19px] font-semibold text-white shadow-[0_0_0_2px_#fff] ${
            team ? "bg-ink" : "bg-blue"
          }`}
        >
          {team ? "MJ" : member.level_rank}
        </span>
      )}
    </span>
  );
}
