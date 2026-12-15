import { CATEGORY_MAP } from "./categories";

export function NotificationCategoryIcon({
  type,
  size = 15,
}: {
  type?: string | null;
  size?: number;
}) {
  const meta = (type && CATEGORY_MAP[type]) || CATEGORY_MAP.SYSTEM;
  const Icon = meta.Icon;

  return (
    <div className="w-8 h-8 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0">
      <Icon size={size} className={meta.iconClass} />
    </div>
  );
}
