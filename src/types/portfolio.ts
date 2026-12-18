export interface SocialLink {
  label: string;
  url: string;
}

export interface SiteSettingsDTO {
  welcomeLetter: string;
  aboutHeadline: string;
  aboutBio: string;
  aboutFocus: string;
  resumeUrl: string;
  socialLinks: SocialLink[];
}

export interface ProjectDTO {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  techStack: string;
  liveUrl: string;
  githubUrl: string;
  thumbnailUrl: string;
  planetSlot: string;
  planetAccentColor: string;
  orbitRadius: number;
  orbitSpeed: number;
  displayOrder: number;
  isPublished: boolean;
}

export interface SkillNodeDTO {
  id: string;
  name: string;
  category: string;
  proficiency: string;
  notes: string;
  posX: number;
  posY: number;
  posZ: number;
  connectedTo: string;
}

export interface JourneyMilestoneDTO {
  id: string;
  period: string;
  title: string;
  organization: string;
  description: string;
  category: string;
  displayOrder: number;
}

export interface ContactMessageDTO {
  id: string;
  senderName: string;
  senderEmail: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface PortfolioPayload {
  settings: SiteSettingsDTO;
  projects: ProjectDTO[];
  skills: SkillNodeDTO[];
  journey: JourneyMilestoneDTO[];
}
