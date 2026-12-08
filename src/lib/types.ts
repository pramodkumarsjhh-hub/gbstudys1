export interface AppItem {
  id: string;
  name: string;
  label: string;
  description: string;
  logo_url: string | null;
  app_url: string | null;
  app_url_2: string | null;
  app_url_3: string | null;
  app_url_4: string | null;
  tone: string;
  ring_color?: string | null;
  open_in_new_tab?: boolean;
  sort_order: number;
  vip_text: string;
  open_text: string;
  is_active: boolean;
  created_at: string;
}

export interface SliderPhoto {
  id: string;
  image_data: string;
  sort_order: number;
  created_at: string;
}

export interface AdminMessage {
  id: string;
  title: string;
  body: string;
  likes: number;
  is_permanent?: boolean;
  created_at: string;
  updated_at: string;
}

export interface SiteStats {
  totalUniqueUsers: number;
  todayUniqueUsers: number;
  activeNow: number;
  totalVisits: number;
}

export interface TelegramStats {
  subscribers: number | null;
  formatted: string | null;
  isLive: boolean;
  username: string | null;
}

export type SocialPlatform = 'telegram' | 'youtube' | 'whatsapp' | 'instagram' | 'apk';

export type SocialLinksMap = Partial<Record<SocialPlatform, string>>;
