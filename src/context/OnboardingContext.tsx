import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { db } from '../lib/firebase';
import { ONBOARDING_TOURS, type OnboardingTourId } from '../data/onboardingTours';

export interface OnboardingProgress {
  introDismissed: boolean;
  completedTours: OnboardingTourId[];
  dismissedTours: OnboardingTourId[];
  activeTourId: OnboardingTourId | null;
  activeStepIndex: number;
  dismissedChecklistItems: string[];
  contextualTipsEnabled: boolean;
  guidedToursEnabled: boolean;
  preferredLanguage: 'en' | 'hi' | 'bn';
  lastActivityAt: string;
}

const DEFAULT_PROGRESS: OnboardingProgress = {
  introDismissed: false,
  completedTours: [],
  dismissedTours: [],
  activeTourId: null,
  activeStepIndex: 0,
  dismissedChecklistItems: [],
  contextualTipsEnabled: true,
  guidedToursEnabled: true,
  preferredLanguage: 'en',
  lastActivityAt: new Date().toISOString(),
};

function storageKeyForUid(uid?: string | null): string {
  return uid ? `civictrack_onboarding_${uid}` : 'civictrack_onboarding_visitor';
}

function readLocalProgress(uid?: string | null): OnboardingProgress {
  try {
    const raw = window.localStorage.getItem(storageKeyForUid(uid));
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<OnboardingProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      completedTours: Array.isArray(parsed.completedTours) ? parsed.completedTours : [],
      dismissedTours: Array.isArray(parsed.dismissedTours) ? parsed.dismissedTours : [],
      dismissedChecklistItems: Array.isArray(parsed.dismissedChecklistItems)
        ? parsed.dismissedChecklistItems
        : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

function writeLocalProgress(uid: string | null | undefined, progress: OnboardingProgress) {
  try {
    window.localStorage.setItem(storageKeyForUid(uid), JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

interface OnboardingContextValue {
  progress: OnboardingProgress;
  recommendedTourId: OnboardingTourId;
  paused: boolean;
  justCompletedTourId: OnboardingTourId | null;
  startTour: (tourId: OnboardingTourId, stepIndex?: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  closeTour: () => void;
  pauseTour: () => void;
  resumeTour: () => void;
  clearCompletedCelebration: () => void;
  dismissIntro: () => void;
  restartIntro: () => void;
  resetOnboarding: () => void;
  toggleContextualTips: (enabled: boolean) => void;
  toggleGuidedTours: (enabled: boolean) => void;
  dismissChecklistItem: (itemId: string) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, profile, authorityMember } = useAuth();
  const uid = firebaseUser?.uid ?? null;

  const [progress, setProgress] = useState<OnboardingProgress>(() => readLocalProgress(uid));
  const [paused, setPaused] = useState(false);
  const [justCompletedTourId, setJustCompletedTourId] = useState<OnboardingTourId | null>(null);

  const recommendedTourId: OnboardingTourId = !firebaseUser
    ? 'visitor'
    : profile?.role === 'admin'
      ? 'admin'
      : profile?.role === 'authority'
        ? authorityMember?.authorityLevel === 'field_officer' ||
          profile?.authorityLevel === 'field_officer'
          ? 'field_officer'
          : authorityMember?.authorityLevel === 'department_head' ||
              profile?.authorityLevel === 'department_head'
            ? 'department_head'
            : 'authority'
        : 'citizen';

  const persistProgress = useCallback(
    (next: OnboardingProgress) => {
      const stamped: OnboardingProgress = {
        ...next,
        lastActivityAt: new Date().toISOString(),
      };
      setProgress(stamped);
      writeLocalProgress(uid, stamped);

      if (uid) {
        const ref = doc(db, 'users', uid, 'private', 'onboarding');
        void setDoc(
          ref,
          {
            uid,
            introDismissed: stamped.introDismissed,
            completedTours: stamped.completedTours.slice(0, 20),
            dismissedTours: stamped.dismissedTours.slice(0, 20),
            activeTourId: stamped.activeTourId ?? '',
            activeStepIndex: stamped.activeStepIndex,
            dismissedChecklistItems: stamped.dismissedChecklistItems.slice(0, 40),
            contextualTipsEnabled: stamped.contextualTipsEnabled,
            guidedToursEnabled: stamped.guidedToursEnabled,
            preferredLanguage: stamped.preferredLanguage,
            lastActivityAt: stamped.lastActivityAt,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => null);
      }
    },
    [uid]
  );

  // Hydrate from localStorage + Firestore when user changes
  useEffect(() => {
    const local = readLocalProgress(uid);
    setProgress(local);
    if (!uid) return;

    let active = true;
    getDoc(doc(db, 'users', uid, 'private', 'onboarding'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const d = snap.data() as Record<string, unknown>;
        const merged: OnboardingProgress = {
          ...local,
          introDismissed:
            typeof d.introDismissed === 'boolean' ? d.introDismissed : local.introDismissed,
          completedTours: Array.isArray(d.completedTours)
            ? (d.completedTours as OnboardingTourId[])
            : local.completedTours,
          dismissedTours: Array.isArray(d.dismissedTours)
            ? (d.dismissedTours as OnboardingTourId[])
            : local.dismissedTours,
          activeTourId:
            typeof d.activeTourId === 'string' && d.activeTourId in ONBOARDING_TOURS
              ? (d.activeTourId as OnboardingTourId)
              : null,
          activeStepIndex: typeof d.activeStepIndex === 'number' ? d.activeStepIndex : 0,
          dismissedChecklistItems: Array.isArray(d.dismissedChecklistItems)
            ? d.dismissedChecklistItems.map(String)
            : local.dismissedChecklistItems,
          contextualTipsEnabled:
            typeof d.contextualTipsEnabled === 'boolean'
              ? d.contextualTipsEnabled
              : local.contextualTipsEnabled,
          guidedToursEnabled:
            typeof d.guidedToursEnabled === 'boolean'
              ? d.guidedToursEnabled
              : local.guidedToursEnabled,
        };
        setProgress(merged);
        writeLocalProgress(uid, merged);
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [uid]);

  const startTour = useCallback(
    (tourId: OnboardingTourId, stepIndex = 0) => {
      setPaused(false);
      setJustCompletedTourId(null);
      persistProgress({
        ...progress,
        guidedToursEnabled: true,
        activeTourId: tourId,
        activeStepIndex: Math.max(0, stepIndex),
      });
    },
    [persistProgress, progress]
  );

  const nextStep = useCallback(() => {
    if (!progress.activeTourId) return;
    const tour = ONBOARDING_TOURS[progress.activeTourId];
    if (!tour) return;

    if (progress.activeStepIndex + 1 >= tour.steps.length) {
      const completed = Array.from(new Set([...progress.completedTours, tour.id]));
      setPaused(false);
      setJustCompletedTourId(tour.id);
      persistProgress({
        ...progress,
        completedTours: completed,
        activeTourId: null,
        activeStepIndex: 0,
      });
    } else {
      persistProgress({
        ...progress,
        activeStepIndex: progress.activeStepIndex + 1,
      });
    }
  }, [persistProgress, progress]);

  const prevStep = useCallback(() => {
    if (!progress.activeTourId) return;
    persistProgress({
      ...progress,
      activeStepIndex: Math.max(0, progress.activeStepIndex - 1),
    });
  }, [persistProgress, progress]);

  const skipTour = useCallback(() => {
    if (!progress.activeTourId) return;
    const dismissed = Array.from(new Set([...progress.dismissedTours, progress.activeTourId]));
    setPaused(false);
    persistProgress({
      ...progress,
      dismissedTours: dismissed,
      activeTourId: null,
      activeStepIndex: 0,
    });
  }, [persistProgress, progress]);

  const closeTour = useCallback(() => {
    setPaused(false);
    persistProgress({
      ...progress,
      activeTourId: null,
    });
  }, [persistProgress, progress]);

  const pauseTour = useCallback(() => setPaused(true), []);
  const resumeTour = useCallback(() => setPaused(false), []);
  const clearCompletedCelebration = useCallback(() => setJustCompletedTourId(null), []);

  const dismissIntro = useCallback(() => {
    persistProgress({
      ...progress,
      introDismissed: true,
    });
  }, [persistProgress, progress]);

  const restartIntro = useCallback(() => {
    persistProgress({
      ...progress,
      introDismissed: false,
      guidedToursEnabled: true,
      activeTourId: 'visitor',
      activeStepIndex: 0,
    });
  }, [persistProgress, progress]);

  const resetOnboarding = useCallback(() => {
    persistProgress({
      ...DEFAULT_PROGRESS,
    });
  }, [persistProgress]);

  const toggleContextualTips = useCallback(
    (enabled: boolean) => {
      persistProgress({
        ...progress,
        contextualTipsEnabled: enabled,
      });
    },
    [persistProgress, progress]
  );

  const toggleGuidedTours = useCallback(
    (enabled: boolean) => {
      persistProgress({
        ...progress,
        guidedToursEnabled: enabled,
        activeTourId: enabled ? progress.activeTourId : null,
      });
    },
    [persistProgress, progress]
  );

  const dismissChecklistItem = useCallback(
    (itemId: string) => {
      persistProgress({
        ...progress,
        dismissedChecklistItems: Array.from(
          new Set([...progress.dismissedChecklistItems, itemId])
        ),
      });
    },
    [persistProgress, progress]
  );

  return (
    <OnboardingContext.Provider
      value={{
        progress,
        recommendedTourId,
        paused,
        justCompletedTourId,
        startTour,
        nextStep,
        prevStep,
        skipTour,
        closeTour,
        pauseTour,
        resumeTour,
        clearCompletedCelebration,
        dismissIntro,
        restartIntro,
        resetOnboarding,
        toggleContextualTips,
        toggleGuidedTours,
        dismissChecklistItem,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used inside OnboardingProvider');
  }
  return ctx;
}
