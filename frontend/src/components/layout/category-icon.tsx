import {
  Car,
  Gamepad2,
  HardDrive,
  Headphones,
  LayoutGrid,
  Shield,
  Smartphone,
  Tablet,
  Watch,
  Zap,
  type LucideIcon,
} from 'lucide-react';

const icons: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  tablet: Tablet,
  watch: Watch,
  headphones: Headphones,
  zap: Zap,
  shield: Shield,
  car: Car,
  'hard-drive': HardDrive,
  'gamepad-2': Gamepad2,
};

export function CategoryIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (name && icons[name]) || LayoutGrid;
  return <Icon aria-hidden="true" className={className} strokeWidth={1.6} />;
}
