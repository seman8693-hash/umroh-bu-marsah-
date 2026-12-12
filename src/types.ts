export type MediaType = 'photo' | 'video';

export type MemoryLocation = 'Madinah' | 'Makkah' | 'Thaif' | 'Jeddah' | 'Perjalanan';

export const MEMORY_LOCATIONS: MemoryLocation[] = [
  'Madinah',
  'Makkah',
  'Thaif',
  'Jeddah',
  'Perjalanan',
];

export const SCHEMA_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  albumSettings: {
    brandNameMax: 60,
    titleMax: 120,
    subtitleMax: 120,
    taglineMax: 200,
    descriptionMax: 1000,
    travelPartnerMax: 120,
    departureRangeMax: 100,
    hijriYearMax: 40,
    routeSummaryMax: 120,
    coverImageUrlMax: 600,
    heroPrimaryCtaMax: 60,
    heroSecondaryCtaMax: 60,
    galleryEyebrowMax: 120,
    galleryTitleMax: 160,
    galleryIntroMax: 600,
    storyEyebrowMax: 120,
    storyTitleMax: 160,
    storyIntroMax: 600,
    itineraryEyebrowMax: 120,
    itineraryTitleMax: 160,
    itineraryIntroMax: 600,
    prayerEyebrowMax: 120,
    prayerTitleMax: 160,
    prayerIntroMax: 600,
    prayerListTitleMax: 120,
    footerNoteMax: 200,
    narrativeHeadingMax: 160,
    narrativeBodyMax: 3000,
    maxNarratives: 20,
  },
  memory: {
    titleMax: 140,
    mediaUrlMax: 600,
    thumbnailUrlMax: 600,
    capturedDateMax: 40,
    captionMax: 1000,
    cameraNoteMax: 120,
    dayMin: 1,
    dayMax: 30,
  },
  story: {
    titleMax: 160,
    locationMax: 80,
    dayRangeMax: 60,
    excerptMax: 400,
    contentMax: 8000,
    coverImageUrlMax: 600,
    chapterMin: 1,
    chapterMax: 99,
  },
  itinerary: {
    dateLabelMax: 60,
    hijriLabelMax: 60,
    cityMax: 80,
    titleMax: 160,
    activitiesMax: 1500,
    reflectionMax: 600,
    dayMin: 1,
    dayMax: 30,
  },
  prayer: {
    senderNameMax: 80,
    relationMax: 80,
    messageMax: 800,
  },
} as const;

export interface NarrativeBlock {
  id: string;
  eyebrow: string;
  heading: string;
  body: string;
}

export interface AlbumSettings {
  id: string;
  brandName: string;
  title: string;
  subtitle: string;
  tagline: string;
  description: string;
  travelPartner: string;
  departureRange: string;
  hijriYear: string;
  routeSummary: string;
  coverImageUrl: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  galleryEyebrow: string;
  galleryTitle: string;
  galleryIntro: string;
  storyEyebrow: string;
  storyTitle: string;
  storyIntro: string;
  itineraryEyebrow: string;
  itineraryTitle: string;
  itineraryIntro: string;
  prayerEyebrow: string;
  prayerTitle: string;
  prayerIntro: string;
  prayerListTitle: string;
  footerNote: string;
  narratives: NarrativeBlock[];
  isPublished: boolean;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemoryItem {
  id: string;
  title: string;
  mediaType: MediaType;
  mediaUrl: string;
  thumbnailUrl: string;
  location: MemoryLocation;
  dayNumber: number;
  capturedDate: string;
  caption: string;
  cameraNote: string;
  isFeatured: boolean;
  isPublished: boolean;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoryChapter {
  id: string;
  chapterNumber: number;
  title: string;
  location: string;
  dayRange: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  isPublished: boolean;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ItineraryDay {
  id: string;
  dayNumber: number;
  dateLabel: string;
  hijriLabel: string;
  city: string;
  title: string;
  activities: string;
  reflection: string;
  isPublished: boolean;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyPrayer {
  id: string;
  senderName: string;
  relation: string;
  message: string;
  isPublished: boolean;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminMember {
  id: string;
  displayName: string;
  email: string;
  grantedBy: string;
  createdAt?: unknown;
}
