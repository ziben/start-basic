import {
  ArrowUpRight,
  CircleHelp,
  FileText,
  House,
  LayoutPanelTop,
  MessageSquare,
  Mic,
  RefreshCcw,
  Settings,
  TrendingUp,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

export const navIcons: Record<string, LucideIcon> = {
  home: House,
  site: LayoutPanelTop,
  posts: FileText,
  audio: Mic,
  chat: MessageSquare,
  people: UserRound,
  growth: TrendingUp,
  analytics: RefreshCcw,
  help: CircleHelp,
  settings: Settings,
}

export { ArrowUpRight }
