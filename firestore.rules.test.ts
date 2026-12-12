/**
 * Payload-First Security TDD Test Suite for firestore.rules
 * Validates the Dirty Dozen adversarial payloads against the Firebase Emulator.
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import fs from 'fs';

let testEnv: RulesTestEnvironment;

export async function runSecurityTests() {
  testEnv = await initializeTestEnvironment({
    projectId: 'umroh-ibu-marsah-test',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });

  const adminCtx = testEnv.authenticatedContext('owner_uid', {
    email: 'seman8693@gmail.com',
    email_verified: true,
  });
  const unverifiedSpoofCtx = testEnv.authenticatedContext('spoof_uid', {
    email: 'seman8693@gmail.com',
    email_verified: false,
  });
  const userACtx = testEnv.authenticatedContext('user_a', {
    email: 'keluarga_a@example.com',
    email_verified: true,
  });
  const userBCtx = testEnv.authenticatedContext('user_b', {
    email: 'keluarga_b@example.com',
    email_verified: true,
  });
  const anonCtx = testEnv.unauthenticatedContext();

  // Seed initial published + draft records via admin
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'memories', 'm_draft'), {
      title: 'Draft Rahasia',
      mediaType: 'photo',
      mediaUrl: '/img.jpg',
      thumbnailUrl: '',
      location: 'Madinah',
      dayNumber: 1,
      capturedDate: '3 Des 2026',
      caption: 'Draft caption',
      cameraNote: '',
      isFeatured: false,
      isPublished: false,
      authorId: 'owner_uid',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'prayers', 'p_user_a'), {
      senderName: 'Ahmad',
      relation: 'Putra',
      message: 'Semoga menjadi umroh mabrurah.',
      isPublished: true,
      authorId: 'user_a',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    await setDoc(doc(db, 'users', 'user_a', 'private', 'info'), {
      email: 'keluarga_a@example.com',
      updatedAt: Timestamp.now(),
    });
  });

  // 1. Shadow Field Injection
  await assertFails(setDoc(doc(adminCtx.firestore(), 'memories', 'm1'), {
    title: 'Masjid Nabawi', mediaType: 'photo', mediaUrl: '/x.jpg', thumbnailUrl: '',
    location: 'Madinah', dayNumber: 1, capturedDate: '3 Des 2026', caption: 'Suasana pagi',
    cameraNote: '', isFeatured: true, isPublished: true, authorId: 'owner_uid',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), isVerifiedAdmin: true,
  }));

  // 2. Email Spoofing Admin Bypass (email_verified: false)
  await assertFails(setDoc(doc(unverifiedSpoofCtx.firestore(), 'albumSettings', 'main'), {
    title: 'Hacked', subtitle: 'Sub', tagline: 'Tag', description: 'Desc here',
    travelPartner: 'Travel', departureRange: '3-11 Des', hijriYear: '1448 H',
    coverImageUrl: '/x.jpg', isPublished: true, updatedBy: 'spoof_uid',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  // 3. Client Timestamp Forgery
  await assertFails(setDoc(doc(userACtx.firestore(), 'prayers', 'p_forge'), {
    senderName: 'Ahmad', relation: 'Putra', message: 'Doa tulus',
    isPublished: true, authorId: 'user_a',
    createdAt: Timestamp.fromMillis(1577836800000), updatedAt: serverTimestamp(),
  }));

  // 4. Author Spoofing on Prayer Create
  await assertFails(setDoc(doc(userACtx.firestore(), 'prayers', 'p_spoof'), {
    senderName: 'Ahmad', relation: 'Putra', message: 'Doa tulus',
    isPublished: true, authorId: 'user_b',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  // 5. Non-Admin Draft Enumeration
  await assertFails(getDocs(collection(anonCtx.firestore(), 'memories')));
  await assertFails(getDoc(doc(userACtx.firestore(), 'memories', 'm_draft')));

  // 6. Self-Admin Privilege Escalation
  await assertFails(setDoc(doc(userACtx.firestore(), 'admins', 'user_a'), {
    displayName: 'Hacker', email: 'keluarga_a@example.com', grantedBy: 'user_a',
    createdAt: serverTimestamp(),
  }));

  // 7. ID Poisoning Attack
  await assertFails(setDoc(doc(userACtx.firestore(), 'prayers', 'a'.repeat(129)), {
    senderName: 'Ahmad', relation: 'Putra', message: 'Doa tulus',
    isPublished: true, authorId: 'user_a',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  // 8. Oversized String DoW Attack
  await assertFails(setDoc(doc(adminCtx.firestore(), 'memories', 'm_big'), {
    title: 'Big', mediaType: 'photo', mediaUrl: '/x.jpg', thumbnailUrl: '',
    location: 'Madinah', dayNumber: 1, capturedDate: '3 Des 2026', caption: 'x'.repeat(1001),
    cameraNote: '', isFeatured: false, isPublished: true, authorId: 'owner_uid',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  // 9. Immutable Field Tampering
  await assertFails(updateDoc(doc(userACtx.firestore(), 'prayers', 'p_user_a'), {
    authorId: 'user_b', updatedAt: serverTimestamp(),
  }));

  // 10. PII Scraping on Private Subcollection
  await assertFails(getDoc(doc(userBCtx.firestore(), 'users', 'user_a', 'private', 'info')));

  // 11. Non-Admin Memory Creation
  await assertFails(setDoc(doc(userACtx.firestore(), 'memories', 'm_unauth'), {
    title: 'Foto', mediaType: 'photo', mediaUrl: '/x.jpg', thumbnailUrl: '',
    location: 'Madinah', dayNumber: 1, capturedDate: '3 Des 2026', caption: 'Test',
    cameraNote: '', isFeatured: false, isPublished: true, authorId: 'user_a',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  // 12. Prayer Moderation Bypass by Non-Admin
  await assertFails(updateDoc(doc(userACtx.firestore(), 'prayers', 'p_user_a'), {
    isPublished: false, updatedAt: serverTimestamp(),
  }));

  // Valid admin create must succeed
  await assertSucceeds(setDoc(doc(adminCtx.firestore(), 'memories', 'm_valid'), {
    title: 'Masjid Nabawi Pagi', mediaType: 'photo', mediaUrl: '/img.jpg', thumbnailUrl: '',
    location: 'Madinah', dayNumber: 2, capturedDate: '4 Des 2026', caption: 'Payung terbuka di pagi hari.',
    cameraNote: '35mm', isFeatured: true, isPublished: true, authorId: 'owner_uid',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));

  await testEnv.cleanup();
}
