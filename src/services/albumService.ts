import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, PRIMARY_OWNER_EMAIL } from '../firebase';
import {
  DEFAULT_ALBUM_SETTINGS,
  DEFAULT_ITINERARY,
  DEFAULT_MEMORIES,
  DEFAULT_PRAYERS,
  DEFAULT_STORIES,
} from '../data/defaultAlbumData';
import {
  AdminMember,
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MemoryItem,
  SCHEMA_LIMITS,
  StoryChapter,
} from '../types';

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function syncSignedInUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const existing = await getDoc(userRef);
    const displayName = clampString(user.displayName || 'Anggota Keluarga', 100);
    const photoUrl = clampString(user.photoURL || '', 500);

    if (!existing.exists()) {
      await setDoc(userRef, {
        displayName,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        photoUrl,
        updatedAt: serverTimestamp(),
      });
    }

    if (user.email) {
      await setDoc(privateRef, {
        email: clampString(user.email, 160),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === PRIMARY_OWNER_EMAIL) return true;
  try {
    const adminDoc = await getDoc(doc(db, 'admins', user.uid));
    return adminDoc.exists();
  } catch {
    return false;
  }
}

export async function fetchAlbumSettings(isAdmin: boolean): Promise<AlbumSettings | null> {
  try {
    if (isAdmin) {
      const snap = await getDoc(doc(db, 'albumSettings', 'main'));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as AlbumSettings;
    }
    const q = query(
      collection(db, 'albumSettings'),
      where('isPublished', '==', true),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const first = snap.docs[0];
    return { id: first.id, ...first.data() } as AlbumSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'albumSettings');
  }
}

export async function fetchMemories(isAdmin: boolean): Promise<MemoryItem[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'memories'), orderBy('dayNumber', 'asc'), limit(100))
      : query(
          collection(db, 'memories'),
          where('isPublished', '==', true),
          limit(100)
        );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MemoryItem);
    return items.sort((a, b) => a.dayNumber - b.dayNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'memories');
  }
}

export async function fetchStories(isAdmin: boolean): Promise<StoryChapter[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'stories'), orderBy('chapterNumber', 'asc'), limit(50))
      : query(
          collection(db, 'stories'),
          where('isPublished', '==', true),
          limit(50)
        );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as StoryChapter);
    return items.sort((a, b) => a.chapterNumber - b.chapterNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stories');
  }
}

export async function fetchItinerary(isAdmin: boolean): Promise<ItineraryDay[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'itinerary'), orderBy('dayNumber', 'asc'), limit(30))
      : query(
          collection(db, 'itinerary'),
          where('isPublished', '==', true),
          limit(30)
        );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ItineraryDay);
    return items.sort((a, b) => a.dayNumber - b.dayNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'itinerary');
  }
}

export async function fetchPrayers(isAdmin: boolean): Promise<FamilyPrayer[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'prayers'), limit(100))
      : query(
          collection(db, 'prayers'),
          where('isPublished', '==', true),
          limit(100)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FamilyPrayer);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'prayers');
  }
}

export async function fetchAdminMembers(): Promise<AdminMember[]> {
  try {
    const q = query(collection(db, 'admins'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AdminMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function saveAlbumSettings(
  data: Omit<AlbumSettings, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  uid: string
): Promise<void> {
  const path = 'albumSettings/main';
  const ref = doc(db, 'albumSettings', 'main');
  const payload = {
    title: clampString(data.title, SCHEMA_LIMITS.albumSettings.titleMax),
    subtitle: clampString(data.subtitle, SCHEMA_LIMITS.albumSettings.subtitleMax),
    tagline: clampString(data.tagline, SCHEMA_LIMITS.albumSettings.taglineMax),
    description: clampString(data.description, SCHEMA_LIMITS.albumSettings.descriptionMax),
    travelPartner: clampString(data.travelPartner, SCHEMA_LIMITS.albumSettings.travelPartnerMax),
    departureRange: clampString(data.departureRange, SCHEMA_LIMITS.albumSettings.departureRangeMax),
    hijriYear: clampString(data.hijriYear, SCHEMA_LIMITS.albumSettings.hijriYearMax),
    coverImageUrl: clampString(data.coverImageUrl, SCHEMA_LIMITS.albumSettings.coverImageUrlMax),
    isPublished: Boolean(data.isPublished),
    updatedBy: uid,
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertMemory(
  data: Omit<MemoryItem, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
  uid: string,
  existingId?: string
): Promise<string> {
  const id = existingId && SCHEMA_LIMITS.idPattern.test(existingId) ? existingId : makeDocId('mem');
  const path = `memories/${id}`;
  const ref = doc(db, 'memories', id);
  const clampedDay = Math.min(
    SCHEMA_LIMITS.memory.dayMax,
    Math.max(SCHEMA_LIMITS.memory.dayMin, Number(data.dayNumber) || 1)
  );

  const sharedFields = {
    title: clampString(data.title, SCHEMA_LIMITS.memory.titleMax),
    mediaType: data.mediaType,
    mediaUrl: clampString(data.mediaUrl, SCHEMA_LIMITS.memory.mediaUrlMax),
    thumbnailUrl: clampString(data.thumbnailUrl || '', SCHEMA_LIMITS.memory.thumbnailUrlMax),
    location: data.location,
    dayNumber: clampedDay,
    capturedDate: clampString(data.capturedDate, SCHEMA_LIMITS.memory.capturedDateMax),
    caption: clampString(data.caption, SCHEMA_LIMITS.memory.captionMax),
    cameraNote: clampString(data.cameraNote || '', SCHEMA_LIMITS.memory.cameraNoteMax),
    isFeatured: Boolean(data.isFeatured),
    isPublished: Boolean(data.isPublished),
  };

  try {
    if (existingId) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          ...sharedFields,
          updatedAt: serverTimestamp(),
        });
        return id;
      }
    }
    await setDoc(ref, {
      ...sharedFields,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeMemory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `memories/${id}`);
  }
}

export async function upsertStory(
  data: Omit<StoryChapter, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
  uid: string,
  existingId?: string
): Promise<string> {
  const id = existingId && SCHEMA_LIMITS.idPattern.test(existingId) ? existingId : makeDocId('story');
  const path = `stories/${id}`;
  const ref = doc(db, 'stories', id);
  const chapter = Math.min(
    SCHEMA_LIMITS.story.chapterMax,
    Math.max(SCHEMA_LIMITS.story.chapterMin, Number(data.chapterNumber) || 1)
  );

  const sharedFields = {
    chapterNumber: chapter,
    title: clampString(data.title, SCHEMA_LIMITS.story.titleMax),
    location: clampString(data.location, SCHEMA_LIMITS.story.locationMax),
    dayRange: clampString(data.dayRange, SCHEMA_LIMITS.story.dayRangeMax),
    excerpt: clampString(data.excerpt, SCHEMA_LIMITS.story.excerptMax),
    content: clampString(data.content, SCHEMA_LIMITS.story.contentMax),
    coverImageUrl: clampString(data.coverImageUrl, SCHEMA_LIMITS.story.coverImageUrlMax),
    isPublished: Boolean(data.isPublished),
  };

  try {
    if (existingId) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          ...sharedFields,
          updatedAt: serverTimestamp(),
        });
        return id;
      }
    }
    await setDoc(ref, {
      ...sharedFields,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeStory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stories/${id}`);
  }
}

export async function upsertItineraryDay(
  data: Omit<ItineraryDay, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
  uid: string,
  existingId?: string
): Promise<string> {
  const id = existingId && SCHEMA_LIMITS.idPattern.test(existingId) ? existingId : makeDocId('day');
  const path = `itinerary/${id}`;
  const ref = doc(db, 'itinerary', id);
  const day = Math.min(
    SCHEMA_LIMITS.itinerary.dayMax,
    Math.max(SCHEMA_LIMITS.itinerary.dayMin, Number(data.dayNumber) || 1)
  );

  const sharedFields = {
    dayNumber: day,
    dateLabel: clampString(data.dateLabel, SCHEMA_LIMITS.itinerary.dateLabelMax),
    hijriLabel: clampString(data.hijriLabel, SCHEMA_LIMITS.itinerary.hijriLabelMax),
    city: clampString(data.city, SCHEMA_LIMITS.itinerary.cityMax),
    title: clampString(data.title, SCHEMA_LIMITS.itinerary.titleMax),
    activities: clampString(data.activities, SCHEMA_LIMITS.itinerary.activitiesMax),
    reflection: clampString(data.reflection || '', SCHEMA_LIMITS.itinerary.reflectionMax),
    isPublished: Boolean(data.isPublished),
  };

  try {
    if (existingId) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          ...sharedFields,
          updatedAt: serverTimestamp(),
        });
        return id;
      }
    }
    await setDoc(ref, {
      ...sharedFields,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeItineraryDay(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'itinerary', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `itinerary/${id}`);
  }
}

export async function createPrayer(
  data: { senderName: string; relation: string; message: string },
  uid: string
): Promise<string> {
  const id = makeDocId('prayer');
  const path = `prayers/${id}`;
  try {
    await setDoc(doc(db, 'prayers', id), {
      senderName: clampString(data.senderName, SCHEMA_LIMITS.prayer.senderNameMax),
      relation: clampString(data.relation, SCHEMA_LIMITS.prayer.relationMax),
      message: clampString(data.message, SCHEMA_LIMITS.prayer.messageMax),
      isPublished: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePrayerPublishStatus(id: string, isPublished: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'prayers', id), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `prayers/${id}`);
  }
}

export async function removePrayer(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'prayers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `prayers/${id}`);
  }
}

export async function grantAdminAccess(
  targetUid: string,
  displayName: string,
  email: string,
  grantedByUid: string
): Promise<void> {
  if (!SCHEMA_LIMITS.idPattern.test(targetUid)) {
    throw new Error('UID tidak valid');
  }
  try {
    await setDoc(doc(db, 'admins', targetUid), {
      displayName: clampString(displayName, 100),
      email: clampString(email, 160),
      grantedBy: grantedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${targetUid}`);
  }
}

export async function revokeAdminAccess(targetUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${targetUid}`);
  }
}

/**
 * Explicit user-triggered seed to persist the curated initial collection to Firestore.
 */
export async function seedStarterCollectionToFirestore(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);

    const settingsRef = doc(db, 'albumSettings', 'main');
    batch.set(settingsRef, {
      title: DEFAULT_ALBUM_SETTINGS.title,
      subtitle: DEFAULT_ALBUM_SETTINGS.subtitle,
      tagline: DEFAULT_ALBUM_SETTINGS.tagline,
      description: DEFAULT_ALBUM_SETTINGS.description,
      travelPartner: DEFAULT_ALBUM_SETTINGS.travelPartner,
      departureRange: DEFAULT_ALBUM_SETTINGS.departureRange,
      hijriYear: DEFAULT_ALBUM_SETTINGS.hijriYear,
      coverImageUrl: DEFAULT_ALBUM_SETTINGS.coverImageUrl,
      isPublished: true,
      updatedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const mem of DEFAULT_MEMORIES) {
      batch.set(doc(db, 'memories', mem.id), {
        title: mem.title,
        mediaType: mem.mediaType,
        mediaUrl: mem.mediaUrl,
        thumbnailUrl: mem.thumbnailUrl,
        location: mem.location,
        dayNumber: mem.dayNumber,
        capturedDate: mem.capturedDate,
        caption: mem.caption,
        cameraNote: mem.cameraNote,
        isFeatured: mem.isFeatured,
        isPublished: mem.isPublished,
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const story of DEFAULT_STORIES) {
      batch.set(doc(db, 'stories', story.id), {
        chapterNumber: story.chapterNumber,
        title: story.title,
        location: story.location,
        dayRange: story.dayRange,
        excerpt: story.excerpt,
        content: story.content,
        coverImageUrl: story.coverImageUrl,
        isPublished: story.isPublished,
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const day of DEFAULT_ITINERARY) {
      batch.set(doc(db, 'itinerary', day.id), {
        dayNumber: day.dayNumber,
        dateLabel: day.dateLabel,
        hijriLabel: day.hijriLabel,
        city: day.city,
        title: day.title,
        activities: day.activities,
        reflection: day.reflection,
        isPublished: day.isPublished,
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const prayer of DEFAULT_PRAYERS) {
      batch.set(doc(db, 'prayers', prayer.id), {
        senderName: prayer.senderName,
        relation: prayer.relation,
        message: prayer.message,
        isPublished: prayer.isPublished,
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}
