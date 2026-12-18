import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Compass,
  Cpu,
  ImagePlus,
  Languages,
  Loader2,
  MapPin,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  ThumbsUp,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicMap } from '../components/CivicMap';
import { EmergencyNotice } from '../components/EmergencyNotice';
import { IndiaLocationSelector, type IndiaLocationValue } from '../components/IndiaLocationSelector';
import { VoiceDictationControl } from '../components/VoiceDictationControl';
import { FormField } from '../components/UiPrimitives';
import { PriorityIndicator } from '../components/StatusAndPriority';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  aiAnalyzeIssue,
  aiAssistComplaintWriting,
  geocodeAddress,
  reverseGeocodeCoords,
  uploadIssueImage,
} from '../services/apiClient';
import {
  createCivicIssue,
  fetchCategories,
  fetchIssuesWithSource,
  runAndPersistIssueAiEnrichment,
  toggleIssueSupport,
} from '../services/civicService';
import {
  DEFAULT_CATEGORIES,
  ISSUE_PRIORITIES,
  validateReportStep,
} from '../utils/civicLogic';
import {
  INDIA_DEFAULT_CENTER,
  INDIA_DEFAULT_ZOOM,
  findStateUtByName,
  formatIndianAddress,
  type IndianMunicipalityType,
} from '../utils/indiaGeo';
import { formatIstDate } from '../utils/indiaFormat';
import {
  compressImageFile,
  getOriginProvenanceLabel,
  readPhotoExifGps,
  type PhotoEvidenceOrigin,
} from '../utils/mediaCapture';
import {
  createEmptyDraftId,
  deleteUserOfflineDraft,
  listUserOfflineDrafts,
  loadOfflinePhotoBlob,
  saveOfflinePhotoBlob,
  saveUserOfflineDraft,
  type OfflineComplaintDraft,
} from '../utils/offlineDrafts';
import type {
  AiTriageAnalysis,
  AiWritingAssistResponse,
  CivicIssue,
  GeocodeSuggestion,
  IssueCategory,
  IssuePriority,
} from '../types/civic';

interface LocalPhotoItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption: string;
  origin: PhotoEvidenceOrigin;
  capturedAt: string;
  exifLatitude?: number;
  exifLongitude?: number;
  uploadedUrl?: string;
  previewUrl?: string;
  uploadState: 'uploaded' | 'queued_offline' | 'failed' | 'uploading';
  errorMsg?: string;
}

const EMPTY_LOCATION: IndiaLocationValue = {
  stateUt: '',
  district: '',
  cityTown: '',
  municipalityType: '',
  areaWard: '',
  pinCode: '',
  houseNumber: '',
  locationAddress: '',
  landmark: '',
};

export default function ReportIssuePage() {
  const [searchParams] = useSearchParams();
  const { firebaseUser, profile, privateInfo } = useAuth();
  const { language, t, translateCategoryName, translateCategoryDescription } = useLanguage();
  const { pushToast } = useToast();

  const uidKey = firebaseUser?.uid ?? 'guest';
  const requestedDraftId = searchParams.get('draftId');

  const [draftId, setDraftId] = useState<string>(() => requestedDraftId || createEmptyDraftId());
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [existingIssues, setExistingIssues] = useState<CivicIssue[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [resumableDrafts, setResumableDrafts] = useState<OfflineComplaintDraft[]>([]);

  // Step 1: Category & Subcategory
  const [categoryId, setCategoryId] = useState(DEFAULT_CATEGORIES[0].id);
  const [subcategory, setSubcategory] = useState('');

  // Step 2: Photographs & Geotag Evidence
  const [photos, setPhotos] = useState<LocalPhotoItem[]>([]);
  const [exifCandidate, setExifCandidate] = useState<{
    lat: number;
    lng: number;
    fileName: string;
  } | null>(null);
  const [exifFeedback, setExifFeedback] = useState<string>('');
  const [processingPhoto, setProcessingPhoto] = useState(false);

  // Step 3: Details, Voice & Gemini Assist
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<IssuePriority>('Medium');
  const [description, setDescription] = useState('');
  const [writingAssistLoading, setWritingAssistLoading] = useState(false);
  const [writingAssistLang, setWritingAssistLang] = useState<'en' | 'hi'>(language);
  const [writingAssist, setWritingAssist] = useState<AiWritingAssistResponse | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiTriageAnalysis | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [duplicateDecision, setDuplicateDecision] = useState<'undecided' | 'submit_separate'>(
    'undecided'
  );
  const [supportingDupId, setSupportingDupId] = useState<string | null>(null);
  const [supportedExisting, setSupportedExisting] = useState<{
    id: string;
    complaintNumber: string;
  } | null>(null);

  // Step 4: India Location Hierarchy & Map Pin
  const [locationVal, setLocationVal] = useState<IndiaLocationValue>(EMPTY_LOCATION);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationSource, setLocationSource] = useState<PhotoEvidenceOrigin>('manual_address');
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);

  const [addressQuery, setAddressQuery] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [reverseLoading, setReverseLoading] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Validation & Submission
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submittedRecord, setSubmittedRecord] = useState<{
    id: string;
    complaintNumber: string;
    aiStatus: 'completed' | 'processing' | 'pending' | 'failed';
  } | null>(null);
  const [savedOfflineNotice, setSavedOfflineNotice] = useState<string | null>(null);

  // Connectivity tracking
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchIssuesWithSource()]).then(([cats, res]) => {
      setCategories(cats);
      if (cats.length > 0 && !cats.some((c) => c.id === categoryId)) {
        setCategoryId(cats[0].id);
      }
      setExistingIssues(res.issues);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Prefill State/City/PIN softly from user profile private info if location is empty
  useEffect(() => {
    if (!privateInfo) return;
    setLocationVal((prev) => {
      if (prev.stateUt || prev.cityTown || prev.pinCode) return prev;
      return {
        ...prev,
        stateUt: privateInfo.stateUt ?? '',
        district: privateInfo.district ?? '',
        cityTown: privateInfo.cityTown ?? '',
        pinCode: privateInfo.pinCode ?? '',
      };
    });
    if (!coords && privateInfo.stateUt) {
      const stateObj = findStateUtByName(privateInfo.stateUt);
      if (stateObj) {
        setFlyToTarget({ ...stateObj.center, zoom: stateObj.zoom });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [privateInfo?.uid]);

  // Load saved drafts & optionally resume ?draftId=
  useEffect(() => {
    const allDrafts = listUserOfflineDrafts(uidKey).filter((d) => d.status !== 'submitted');
    setResumableDrafts(allDrafts);
    if (requestedDraftId) {
      const match = allDrafts.find((d) => d.draftId === requestedDraftId);
      if (match) {
        void restoreDraftIntoForm(match);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uidKey, requestedDraftId]);

  const restoreDraftIntoForm = async (draft: OfflineComplaintDraft) => {
    setDraftId(draft.draftId);
    setCategoryId(draft.categoryId || DEFAULT_CATEGORIES[0].id);
    setSubcategory(draft.subcategory || '');
    setTitle(draft.title || '');
    setPriority(draft.priority || 'Medium');
    setDescription(draft.description || '');
    setLocationVal({
      stateUt: draft.stateUt || '',
      district: draft.district || '',
      cityTown: draft.cityTown || '',
      municipalityType: draft.municipalityType || '',
      areaWard: draft.areaWard || '',
      pinCode: draft.pinCode || '',
      houseNumber: draft.houseNumber || '',
      locationAddress: draft.locationAddress || '',
      landmark: draft.landmark || '',
    });
    if (typeof draft.latitude === 'number' && typeof draft.longitude === 'number') {
      setCoords({ lat: draft.latitude, lng: draft.longitude });
      setFlyToTarget({ lat: draft.latitude, lng: draft.longitude, zoom: 15 });
    }
    setLocationSource(draft.locationSource || 'manual_address');
    setStep(draft.step || 1);

    const hydratedPhotos: LocalPhotoItem[] = await Promise.all(
      draft.photos.map(async (p) => {
        if (p.uploadedUrl) {
          return {
            ...p,
            uploadState: 'uploaded' as const,
            previewUrl: p.uploadedUrl,
          };
        }
        const blob = await loadOfflinePhotoBlob({
          uid: draft.uid,
          draftId: draft.draftId,
          photoId: p.id,
        });
        return {
          ...p,
          uploadState: blob ? ('queued_offline' as const) : ('failed' as const),
          previewUrl: blob ? URL.createObjectURL(blob) : undefined,
          errorMsg: blob ? undefined : 'Local file cache cleared; please re-attach photo.',
        };
      })
    );
    setPhotos(hydratedPhotos);
    pushToast({ title: 'Restored saved report draft', variant: 'info' });
  };

  const selectedCategory =
    categories.find((c) => c.id === categoryId) ?? categories[0] ?? DEFAULT_CATEGORIES[0];

  const currentDraftForValidation = {
    title,
    priority,
    categoryId,
    description,
    locationAddress: locationVal.locationAddress,
    areaWard: locationVal.areaWard,
    latitude: coords?.lat ?? null,
    longitude: coords?.lng ?? null,
    stateUt: locationVal.stateUt,
    district: locationVal.district,
    cityTown: locationVal.cityTown,
    pinCode: locationVal.pinCode,
  };

  const persistLocalDraft = (
    status: OfflineComplaintDraft['status'] = 'draft',
    extraError?: string
  ) => {
    const nowIso = new Date().toISOString();
    const draftObj: OfflineComplaintDraft = {
      draftId,
      uid: uidKey,
      status,
      categoryId,
      subcategory,
      title,
      priority,
      description,
      stateUt: locationVal.stateUt,
      district: locationVal.district,
      cityTown: locationVal.cityTown,
      municipalityType:
        (locationVal.municipalityType as IndianMunicipalityType) || 'Urban Local Body',
      areaWard: locationVal.areaWard,
      pinCode: locationVal.pinCode,
      landmark: locationVal.landmark,
      houseNumber: locationVal.houseNumber,
      locationAddress: locationVal.locationAddress,
      latitude: coords?.lat ?? null,
      longitude: coords?.lng ?? null,
      locationSource,
      photos: photos.map((p) => ({
        id: p.id,
        fileName: p.fileName,
        mimeType: p.mimeType,
        sizeBytes: p.sizeBytes,
        caption: p.caption,
        origin: p.origin,
        capturedAt: p.capturedAt,
        exifLatitude: p.exifLatitude,
        exifLongitude: p.exifLongitude,
        uploadedUrl: p.uploadedUrl,
      })),
      step,
      lastError: extraError,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextList = saveUserOfflineDraft(draftObj);
    setResumableDrafts(nextList.filter((d) => d.status !== 'submitted'));
  };

  const handleNextStep = () => {
    const check = validateReportStep(step, currentDraftForValidation);
    if (!check.valid) {
      setStepErrors(check.errors);
      return;
    }
    setStepErrors({});
    persistLocalDraft('draft');
    setStep((prev) => Math.min(5, prev + 1) as 1 | 2 | 3 | 4 | 5);
  };

  const handlePhotoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    captureMode: 'camera' | 'gallery'
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = Math.max(0, 5 - photos.length);
    if (remaining === 0) {
      pushToast({ title: 'Maximum of 5 photographs allowed per complaint', variant: 'info' });
      return;
    }

    setProcessingPhoto(true);
    setExifFeedback('');

    for (const rawFile of files.slice(0, remaining)) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(rawFile.type)) {
        pushToast({
          title: `Unsupported format: ${rawFile.name}`,
          message: 'Please attach JPEG, PNG, or WebP photographs.',
          variant: 'error',
        });
        continue;
      }

      const photoId = `ph-${crypto.randomUUID().slice(0, 10)}`;

      // 1. Read EXIF GPS from original file BEFORE canvas compression strips metadata
      const exif = await readPhotoExifGps(rawFile);
      let resolvedOrigin: PhotoEvidenceOrigin =
        exif.status === 'found'
          ? captureMode === 'camera'
            ? 'camera_gps'
            : 'exif_photo'
          : captureMode === 'camera'
          ? 'camera_gps'
          : locationSource;

      if (exif.status === 'found' && exif.latitude !== null && exif.longitude !== null) {
        setExifCandidate({
          lat: exif.latitude,
          lng: exif.longitude,
          fileName: rawFile.name,
        });
        setExifFeedback(
          `Detected photo EXIF GPS (${exif.latitude.toFixed(5)}, ${exif.longitude.toFixed(5)}) from ${rawFile.name}.`
        );
      } else {
        setExifFeedback(
          exif.reason ||
            'No EXIF GPS metadata found in this photo. You can capture browser GPS or pin the spot on the India map in Step 4.'
        );
      }

      // 2. Compress photograph for reliable mobile 3G/4G upload
      const compressed = await compressImageFile(rawFile);
      const previewUrl = URL.createObjectURL(compressed.file);

      // Persist blob in IndexedDB so even an offline reload or retry keeps the photo intact
      await saveOfflinePhotoBlob({
        uid: uidKey,
        draftId,
        photoId,
        file: compressed.file,
      });

      const baseItem: LocalPhotoItem = {
        id: photoId,
        fileName: compressed.file.name,
        mimeType: compressed.file.type,
        sizeBytes: compressed.compressedBytes,
        caption: '',
        origin: resolvedOrigin,
        capturedAt: new Date().toISOString(),
        exifLatitude: exif.status === 'found' && exif.latitude !== null ? exif.latitude : undefined,
        exifLongitude:
          exif.status === 'found' && exif.longitude !== null ? exif.longitude : undefined,
        previewUrl,
        uploadState: isOnline && firebaseUser ? 'uploading' : 'queued_offline',
      };

      setPhotos((prev) => [...prev, baseItem]);

      if (!isOnline || !firebaseUser) {
        pushToast({
          title: 'Photo cached locally',
          message: !isOnline
            ? 'Saved offline in browser storage until connectivity returns.'
            : 'Sign in on Step 5 (or now) to upload cached photos to server.',
          variant: 'info',
        });
        continue;
      }

      try {
        const uploaded = await uploadIssueImage(compressed.file);
        setPhotos((prev) =>
          prev.map((item) =>
            item.id === photoId
              ? { ...item, uploadedUrl: uploaded.url, uploadState: 'uploaded', errorMsg: undefined }
              : item
          )
        );
      } catch (err) {
        setPhotos((prev) =>
          prev.map((item) =>
            item.id === photoId
              ? {
                  ...item,
                  uploadState: 'failed',
                  errorMsg:
                    err instanceof Error
                      ? err.message
                      : 'Upload failed — cached locally for retry.',
                }
              : item
          )
        );
      }
    }

    setProcessingPhoto(false);
  };

  const handleRetryPhotoUpload = async (photo: LocalPhotoItem) => {
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required to upload photographs', variant: 'info' });
      return;
    }
    const cachedFile = await loadOfflinePhotoBlob({
      uid: uidKey,
      draftId,
      photoId: photo.id,
    });
    if (!cachedFile) {
      pushToast({
        title: 'Cached photo unavailable',
        message: 'Remove this tile and select the photo again.',
        variant: 'error',
      });
      return;
    }
    setPhotos((prev) =>
      prev.map((p) => (p.id === photo.id ? { ...p, uploadState: 'uploading', errorMsg: undefined } : p))
    );
    try {
      const uploaded = await uploadIssueImage(cachedFile);
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photo.id
            ? { ...p, uploadedUrl: uploaded.url, uploadState: 'uploaded', errorMsg: undefined }
            : p
        )
      );
      pushToast({ title: 'Photo uploaded successfully', variant: 'success' });
    } catch (err) {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photo.id
            ? {
                ...p,
                uploadState: 'failed',
                errorMsg: err instanceof Error ? err.message : 'Upload retry failed.',
              }
            : p
        )
      );
    }
  };

  const applyExifCoordinates = () => {
    if (!exifCandidate) return;
    const next = { lat: exifCandidate.lat, lng: exifCandidate.lng };
    setCoords(next);
    setFlyToTarget({ ...next, zoom: 16 });
    setLocationSource('exif_photo');
    void handleReverseLookup(next.lat, next.lng);
    pushToast({
      title: 'Applied EXIF GPS coordinates to complaint location',
      variant: 'success',
    });
  };

  const handleReverseLookup = async (lat: number, lng: number) => {
    setReverseLoading(true);
    setLocationNotice(null);
    try {
      const resolved = await reverseGeocodeCoords(lat, lng);
      setLocationVal((prev) => ({
        ...prev,
        stateUt: resolved.stateUt || prev.stateUt,
        district: resolved.district || prev.district,
        cityTown: resolved.cityTown || prev.cityTown,
        pinCode: resolved.pinCode || prev.pinCode,
        areaWard: resolved.areaWard || prev.areaWard,
        locationAddress: resolved.locationAddress || prev.locationAddress,
      }));
      setLocationNotice(`Address resolved from OpenStreetMap pin: ${resolved.locationAddress}`);
    } catch {
      setLocationNotice('Coordinates updated. Verify or enter street/ward details below.');
    } finally {
      setReverseLoading(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setLocationNotice('Geolocation is not supported in this browser.');
      return;
    }
    setLocationNotice('Requesting device GPS position...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(next);
        setFlyToTarget({ ...next, zoom: 16 });
        setLocationSource('device_gps');
        void handleReverseLookup(next.lat, next.lng);
        pushToast({ title: 'Live device GPS coordinates captured', variant: 'success' });
      },
      () => {
        setLocationNotice(
          'Location permission denied or unavailable. Search a locality below or click directly on the India map.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSearchAddress = async () => {
    if (addressQuery.trim().length < 3) {
      setLocationNotice('Enter at least 3 characters (locality, landmark, PIN, or city).');
      return;
    }
    setSearchingAddress(true);
    setLocationNotice(null);
    try {
      const results = await geocodeAddress(addressQuery, 5);
      setAddressSuggestions(results);
      if (results.length === 0) {
        setLocationNotice('No matching places found in OpenStreetMap. Click on the map directly.');
      }
    } catch (err) {
      setLocationNotice(err instanceof Error ? err.message : 'Location lookup unavailable.');
    } finally {
      setSearchingAddress(false);
    }
  };

  const handleRunWritingAssist = async () => {
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required for AI writing assistant', variant: 'info' });
      return;
    }
    if (title.trim().length < 3 && description.trim().length < 6) {
      setAiError('Type or dictate a few words about the issue before running AI writing help.');
      return;
    }
    setWritingAssistLoading(true);
    setAiError(null);
    try {
      const res = await aiAssistComplaintWriting({
        title: title.trim() || selectedCategory.name,
        description: description.trim() || title.trim(),
        locationAddress: locationVal.locationAddress,
        areaWard: locationVal.areaWard,
        targetLanguage: writingAssistLang,
        categories,
      });
      setWritingAssist(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI writing assistant unavailable.');
    } finally {
      setWritingAssistLoading(false);
    }
  };

  const handleRunAiAnalysis = async () => {
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required for duplicate & severity check', variant: 'info' });
      return;
    }
    if (title.trim().length < 3 || description.trim().length < 8) {
      setAiError('Enter a title and clear description before scanning for nearby duplicates.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await aiAnalyzeIssue({
        title,
        description,
        locationAddress: formatIndianAddress({
          streetOrLocality: locationVal.locationAddress,
          areaWard: locationVal.areaWard,
          cityTown: locationVal.cityTown,
          stateUt: locationVal.stateUt,
          pinCode: locationVal.pinCode,
        }),
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        selectedCategoryId: categoryId,
        categories,
        existingIssues,
      });
      setAiResult(result);
      setDuplicateDecision(
        result.potentialDuplicates.length > 0 ? 'undecided' : 'submit_separate'
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI duplicate scan unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSupportDuplicate = async (dupId: string, complaintNumber: string) => {
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required to support an existing report', variant: 'info' });
      return;
    }
    const existing = existingIssues.find((i) => i.id === dupId);
    if (!existing) return;
    if (existing.isDemoSeed) {
      pushToast({
        title: 'Demonstration sample',
        message: 'Endorsements are persisted on live Firestore complaints.',
        variant: 'info',
      });
      return;
    }
    setSupportingDupId(dupId);
    try {
      await toggleIssueSupport({
        issueId: dupId,
        uid: firebaseUser.uid,
        currentlySupported: false,
        currentCount: existing.supportCount,
      });
      setSupportedExisting({ id: dupId, complaintNumber });
      pushToast({ title: `Endorsed ${complaintNumber}`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not endorse report',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSupportingDupId(null);
    }
  };

  const handleSaveOfflineQueue = () => {
    persistLocalDraft('pending_upload');
    setSavedOfflineNotice(
      'Saved locally in your browser offline queue (no fake complaint number issued yet). Open Citizen Dashboard or return here once online to upload & submit.'
    );
    pushToast({ title: 'Draft queued in browser local storage', variant: 'info' });
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const check = validateReportStep(5, currentDraftForValidation);
    if (!check.valid) {
      setStepErrors(check.errors);
      pushToast({
        title: 'Complete required fields before submitting',
        message: Object.values(check.errors)[0],
        variant: 'error',
      });
      return;
    }

    if (!isOnline) {
      handleSaveOfflineQueue();
      return;
    }

    if (!firebaseUser || !profile) {
      persistLocalDraft('pending_upload', 'Sign in required before submission.');
      pushToast({ title: 'Sign in required to submit report (draft saved locally)', variant: 'info' });
      return;
    }

    if (!firebaseUser.emailVerified) {
      persistLocalDraft('pending_upload', 'Email verification required before submission.');
      pushToast({
        title: 'Email verification required',
        message: 'Verify your email in Profile Settings, then click Retry from Dashboard.',
        variant: 'error',
      });
      return;
    }

    if (!coords) return;

    submittingRef.current = true;
    setSubmitting(true);

    try {
      // Upload any locally cached queued photos right before Firestore commit
      const finalPhotos: LocalPhotoItem[] = [];
      for (const p of photos) {
        if (p.uploadedUrl) {
          finalPhotos.push(p);
          continue;
        }
        const cachedBlob = await loadOfflinePhotoBlob({
          uid: uidKey,
          draftId,
          photoId: p.id,
        });
        if (!cachedBlob) {
          throw new Error(`Cached photo "${p.fileName}" is missing. Remove or re-attach it.`);
        }
        const uploaded = await uploadIssueImage(cachedBlob);
        finalPhotos.push({ ...p, uploadedUrl: uploaded.url, uploadState: 'uploaded' });
      }
      setPhotos(finalPhotos);

      const safeUrls = finalPhotos
        .map((p) => p.uploadedUrl)
        .filter((u): u is string => Boolean(u));

      const idempotentId = `issue-${draftId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)}`;
      const fullFormattedAddr =
        formatIndianAddress({
          houseNumber: locationVal.houseNumber,
          streetOrLocality: locationVal.locationAddress,
          landmark: locationVal.landmark,
          areaWard: locationVal.areaWard,
          cityTown: locationVal.cityTown,
          district: locationVal.district,
          stateUt: locationVal.stateUt,
          pinCode: locationVal.pinCode,
        }) || locationVal.locationAddress;

      const created = await createCivicIssue({
        idempotentId,
        title,
        description,
        categoryId: selectedCategory.id,
        categoryName: selectedCategory.name,
        subcategory: subcategory || undefined,
        citizenId: firebaseUser.uid,
        citizenName: profile.fullName,
        latitude: coords.lat,
        longitude: coords.lng,
        locationAddress: fullFormattedAddr,
        areaWard: locationVal.areaWard,
        country: 'India',
        stateUt: locationVal.stateUt || undefined,
        district: locationVal.district || undefined,
        cityTown: locationVal.cityTown || undefined,
        municipalityType:
          (locationVal.municipalityType as IndianMunicipalityType) || undefined,
        pinCode: locationVal.pinCode || undefined,
        landmark: locationVal.landmark || undefined,
        houseNumber: locationVal.houseNumber || undefined,
        priority,
        imageUrls: safeUrls,
        photoEvidence: finalPhotos
          .filter((p) => Boolean(p.uploadedUrl))
          .map((p) => ({
            url: p.uploadedUrl!,
            ...(p.caption.trim() ? { caption: p.caption.trim() } : {}),
            origin: p.origin,
            capturedAt: p.capturedAt,
            ...(typeof p.exifLatitude === 'number' ? { exifLatitude: p.exifLatitude } : {}),
            ...(typeof p.exifLongitude === 'number' ? { exifLongitude: p.exifLongitude } : {}),
          })),
        locationSource,
        aiExplainabilitySummary: aiResult
          ? `${aiResult.summaryAnalysis} (AI suggested ${aiResult.suggestedCategoryName}, ${aiResult.recommendedPriority} priority)`
          : undefined,
        aiAnalysis: aiResult,
        aiAnalysisStatus: aiResult ? 'completed' : 'pending',
      });

      await deleteUserOfflineDraft(uidKey, draftId);
      setResumableDrafts((prev) => prev.filter((d) => d.draftId !== draftId));

      const initialAiStatus = aiResult ? 'completed' : 'processing';
      setSubmittedRecord({ ...created, aiStatus: initialAiStatus });
      pushToast({
        title: `Report ${created.complaintNumber} submitted`,
        variant: 'success',
      });

      if (!aiResult) {
        const draftIssue: CivicIssue = {
          id: created.id,
          complaintNumber: created.complaintNumber,
          title,
          description,
          categoryId: selectedCategory.id,
          categoryName: selectedCategory.name,
          subcategory: subcategory || undefined,
          citizenId: firebaseUser.uid,
          citizenName: profile.fullName,
          latitude: coords.lat,
          longitude: coords.lng,
          locationAddress: fullFormattedAddr,
          areaWard: locationVal.areaWard,
          country: 'India',
          stateUt: locationVal.stateUt || undefined,
          district: locationVal.district || undefined,
          cityTown: locationVal.cityTown || undefined,
          pinCode: locationVal.pinCode || undefined,
          priority,
          status: 'Submitted',
          supportCount: 0,
          imageUrls: safeUrls,
          citizenVerified: false,
          isDemoSeed: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        void runAndPersistIssueAiEnrichment({
          issue: draftIssue,
          categories,
          existingIssues,
        }).then((outcome) => {
          setSubmittedRecord((prev) =>
            prev
              ? {
                  ...prev,
                  aiStatus:
                    outcome.status === 'completed'
                      ? 'completed'
                      : outcome.status === 'failed'
                      ? 'failed'
                      : 'pending',
                }
              : prev
          );
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save complaint.';
      persistLocalDraft('failed', msg);
      pushToast({
        title: 'Submission failed — draft saved locally for retry',
        message: msg,
        variant: 'error',
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const stepsMeta = [
    { id: 1 as const, label: t.reportStep1Title },
    { id: 2 as const, label: t.reportStep2Title },
    { id: 3 as const, label: t.reportStep3Title },
    { id: 4 as const, label: t.reportStep4Title },
    { id: 5 as const, label: t.reportStep5Title },
  ];

  const provenanceMeta = getOriginProvenanceLabel(locationSource);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
              {t.reportPageTitle}
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">{t.reportPageSubtitle}</p>
          </div>
          {!submittedRecord && !supportedExisting && (
            <button
              type="button"
              onClick={handleSaveOfflineQueue}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5 text-[#14532D]" />
              <span>Save Draft Locally</span>
            </button>
          )}
        </div>

        <div className="mt-5 space-y-3">
          <EmergencyNotice compact />

          {!isOnline && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">
                  You appear to be offline — Draft &amp; Photos are Cached Locally
                </p>
                <p className="mt-0.5 text-amber-900">
                  Keep adding photos, voice notes, and address details. Save to your local browser
                  queue and submit once online (no background service-worker sync is required).
                </p>
              </div>
            </div>
          )}

          {savedOfflineNotice && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
              {savedOfflineNotice}
            </div>
          )}

          {!firebaseUser && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <span>
                You are previewing the 5-step India workflow. Sign in with a verified account to
                upload photos, run Gemini writing &amp; duplicate checks, and submit.
              </span>
              <Link
                to="/login?redirect=/report"
                className="rounded-lg bg-[#14532D] px-3.5 py-1.5 font-semibold text-white"
              >
                Sign In
              </Link>
            </div>
          )}

          {resumableDrafts.length > 0 && !submittedRecord && !requestedDraftId && (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
              <p className="font-semibold text-[#111827]">
                Unsent Local Drafts in This Browser ({resumableDrafts.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {resumableDrafts.slice(0, 3).map((d) => (
                  <button
                    key={d.draftId}
                    type="button"
                    onClick={() => restoreDraftIntoForm(d)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#111827] hover:bg-emerald-50"
                  >
                    <span>{d.title || 'Untitled Draft'}</span>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      ({formatIstDate(d.updatedAt)})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {supportedExisting ? (
          <section className="mt-6 rounded-xl border border-emerald-200 bg-white p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
            <p className="mt-3 font-mono text-sm font-semibold text-[#14532D]">
              {supportedExisting.complaintNumber}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">
              Supported Existing Complaint
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
              Instead of duplicating an existing municipal ticket, your endorsement raised community
              priority on the live complaint.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={`/issues/${supportedExisting.id}`}
                className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]"
              >
                Open Existing Complaint
              </Link>
              <button
                type="button"
                onClick={() => setSupportedExisting(null)}
                className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-slate-50"
              >
                Return to Draft
              </button>
            </div>
          </section>
        ) : submittedRecord ? (
          <section className="mt-6 rounded-xl border border-emerald-200 bg-white p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
            <p className="mt-3 font-mono text-sm font-semibold text-[#14532D]">
              {submittedRecord.complaintNumber}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">
              Civic Complaint Registered
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
              Your issue has been saved to Firestore and logged for municipal review. AI enrichment
              status:{' '}
              <span className="font-mono font-semibold text-[#111827]">
                {submittedRecord.aiStatus}
              </span>
              .
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={`/issues/${submittedRecord.id}`}
                className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]"
              >
                View Issue Tracking Page
              </Link>
              <Link
                to="/dashboard"
                className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-slate-50"
              >
                Go to Citizen Dashboard
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* 5-Step Photo-First Progress Bar */}
            <nav aria-label="Reporting workflow steps" className="mt-6 grid grid-cols-5 gap-2">
              {stepsMeta.map((s) => {
                const active = s.id === step;
                const completed = s.id < step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (s.id < step) setStep(s.id);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-[#14532D] bg-[#14532D] text-white'
                        : completed
                        ? 'border-emerald-200 bg-emerald-50 text-[#14532D]'
                        : 'border-slate-200 bg-white text-[#64748B]'
                    }`}
                  >
                    <span className="block font-mono text-[11px] opacity-80">0{s.id}</span>
                    <span className="hidden truncate font-medium sm:block">{s.label}</span>
                  </button>
                );
              })}
            </nav>

            <section className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
              {/* STEP 1: CATEGORY & SUBCATEGORY */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#111827]">
                      Step 1: {t.reportStep1Title}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Choose the civic category that best matches the issue you want your Urban
                      Local Body / municipality to resolve.
                    </p>
                  </div>

                  {stepErrors.categoryId && (
                    <p className="text-xs font-medium text-[#DC2626]">{stepErrors.categoryId}</p>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {categories.map((cat) => {
                      const active = cat.id === categoryId;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCategoryId(cat.id);
                            setSubcategory('');
                          }}
                          className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                            active
                              ? 'border-[#14532D] bg-emerald-50/70'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                          }`}
                        >
                          <span
                            className={`text-sm font-semibold ${
                              active ? 'text-[#14532D]' : 'text-[#111827]'
                            }`}
                          >
                            {translateCategoryName(cat.id, cat.name)}
                          </span>
                          <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#64748B]">
                            {translateCategoryDescription(cat.id, cat.description)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedCategory.subcategories && selectedCategory.subcategories.length > 0 && (
                    <FormField
                      label="Specific Subcategory (Optional)"
                      htmlFor="report-subcategory"
                    >
                      <select
                        id="report-subcategory"
                        value={subcategory}
                        onChange={(e) => setSubcategory(e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#14532D] focus:outline-none"
                      >
                        <option value="">General — {selectedCategory.name}</option>
                        {selectedCategory.subcategories.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  )}
                </div>
              )}

              {/* STEP 2: PHOTOGRAPHS & GEOTAG EVIDENCE */}
              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#111827]">
                      Step 2: {t.reportStep2Title}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Attach up to 5 clear photographs (JPEG, PNG, or WebP, max 5 MB each).
                      Large camera photos are automatically compressed before upload. Note: short
                      video upload is not currently enabled in this deployment.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#14532D]/50 bg-emerald-50/40 px-4 py-7 text-center transition-colors hover:border-[#14532D]">
                      <Camera className="h-6 w-6 text-[#14532D]" />
                      <span className="mt-2 text-sm font-semibold text-[#111827]">
                        Capture Photo with Camera
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#64748B]">
                        Opens rear device camera on mobile devices
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        capture="environment"
                        disabled={processingPhoto}
                        onChange={(e) => handlePhotoSelect(e, 'camera')}
                        className="sr-only"
                      />
                    </label>

                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-7 text-center transition-colors hover:border-[#14532D]">
                      <ImagePlus className="h-6 w-6 text-[#14532D]" />
                      <span className="mt-2 text-sm font-semibold text-[#111827]">
                        Choose from Gallery / Files
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#64748B]">
                        JPEG, PNG, or WebP · Checks JPEG EXIF GPS if present
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        disabled={processingPhoto}
                        onChange={(e) => handlePhotoSelect(e, 'gallery')}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {processingPhoto && (
                    <div className="flex items-center gap-2 text-xs font-medium text-[#14532D]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Reading EXIF metadata, compressing image &amp; uploading...</span>
                    </div>
                  )}

                  {exifFeedback && (
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#111827]">{exifFeedback}</span>
                        {exifCandidate && (
                          <button
                            type="button"
                            onClick={applyExifCoordinates}
                            className="rounded-md bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534]"
                          >
                            Apply Photo EXIF GPS to Location
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {photos.length > 0 && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {photos.map((p, idx) => {
                        const origLabel = getOriginProvenanceLabel(p.origin);
                        return (
                          <div
                            key={p.id}
                            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                          >
                            <div className="relative">
                              <img
                                src={p.uploadedUrl || p.previewUrl}
                                alt={`Evidence ${idx + 1}: ${p.fileName}`}
                                className="h-40 w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotos((prev) => prev.filter((item) => item.id !== p.id))
                                }
                                aria-label={`Remove photograph ${idx + 1}`}
                                className="absolute right-2 top-2 rounded-md bg-white/95 p-1.5 text-[#DC2626] shadow-sm hover:bg-white"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="space-y-2 p-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-[#111827]">
                                  {language === 'hi' ? origLabel.hiLabel : origLabel.label}
                                </span>
                                <span className="font-mono text-[11px] text-[#64748B]">
                                  {p.uploadState === 'uploaded'
                                    ? 'Uploaded'
                                    : p.uploadState === 'uploading'
                                    ? 'Uploading...'
                                    : p.uploadState === 'queued_offline'
                                    ? 'Cached offline'
                                    : 'Failed'}
                                </span>
                              </div>
                              <input
                                type="text"
                                value={p.caption}
                                onChange={(e) =>
                                  setPhotos((prev) =>
                                    prev.map((item) =>
                                      item.id === p.id ? { ...item, caption: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Optional photo caption (e.g. Facing East gate)"
                                className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-[#14532D] focus:outline-none"
                              />
                              {p.uploadState === 'failed' && (
                                <div className="flex items-center justify-between gap-2 text-[11px] text-[#DC2626]">
                                  <span className="truncate">{p.errorMsg || 'Upload failed'}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRetryPhotoUpload(p)}
                                    className="inline-flex shrink-0 items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 font-semibold text-[#DC2626]"
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                    Retry
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: DETAILS, VOICE & GEMINI WRITING ASSIST / DUPLICATE CHECK */}
              {step === 3 && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Step 3: {t.reportStep3Title}
                  </h2>

                  <FormField
                    label="Issue Title"
                    htmlFor="report-title"
                    required
                    error={stepErrors.title}
                    hint="Keep it specific, e.g. 'Broken stormwater cover outside Metro Gate 2'"
                  >
                    <input
                      id="report-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Summarize the civic infrastructure problem"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
                    />
                  </FormField>

                  <FormField
                    label="Citizen Severity / Priority Assessment"
                    required
                    error={stepErrors.priority}
                  >
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {ISSUE_PRIORITIES.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setPriority(lvl)}
                          className={`flex min-h-[42px] items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                            priority === lvl
                              ? 'border-[#14532D] bg-emerald-50 text-[#14532D]'
                              : 'border-slate-200 bg-white text-[#64748B] hover:bg-slate-50'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </FormField>

                  <VoiceDictationControl
                    onAppendTranscript={(spoken) =>
                      setDescription((prev) =>
                        prev.trim() ? `${prev.trim()} ${spoken}` : spoken
                      )
                    }
                  />

                  <FormField
                    label="Detailed Description"
                    htmlFor="report-desc"
                    required
                    error={stepErrors.description}
                    hint="Include hazard scale, landmark proximity, and how long it has remained unresolved."
                  >
                    <textarea
                      id="report-desc"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what you observed and any impact on pedestrians, two-wheelers, school zones, or sanitation..."
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
                    />
                  </FormField>

                  {/* Gemini Writing & Translation Assistant */}
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#14532D]" />
                        <span className="text-sm font-semibold text-[#111827]">
                          AI Writing, Translation &amp; Clarity Helper
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="AI writing target language"
                          value={writingAssistLang}
                          onChange={(e) =>
                            setWritingAssistLang(e.target.value === 'hi' ? 'hi' : 'en')
                          }
                          className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-[#111827]"
                        >
                          <option value="en">Polish in English</option>
                          <option value="hi">अनुवाद / हिन्दी में लिखें</option>
                        </select>
                        <button
                          type="button"
                          disabled={writingAssistLoading}
                          onClick={handleRunWritingAssist}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#14532D] bg-white px-3 text-xs font-semibold text-[#14532D] hover:bg-emerald-50 disabled:opacity-50"
                        >
                          {writingAssistLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Languages className="h-3.5 w-3.5" />
                          )}
                          <span>Improve &amp; Translate Draft</span>
                        </button>
                      </div>
                    </div>

                    {writingAssist && (
                      <div className="space-y-2.5 rounded-lg border border-emerald-200 bg-white p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#14532D]">
                            Suggested Title: {writingAssist.suggestedTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setTitle(writingAssist.suggestedTitle);
                              setDescription(writingAssist.improvedDescription);
                              const matched = categories.find(
                                (c) => c.id === writingAssist.suggestedCategoryId
                              );
                              if (matched) setCategoryId(matched.id);
                              setPriority(writingAssist.recommendedPriority);
                              pushToast({
                                title: 'Applied AI draft suggestions',
                                variant: 'success',
                              });
                            }}
                            className="rounded-md bg-[#14532D] px-2.5 py-1 font-semibold text-white hover:bg-[#166534]"
                          >
                            Apply Draft
                          </button>
                        </div>
                        <p className="text-[#111827]">{writingAssist.improvedDescription}</p>
                        {writingAssist.translatedText && (
                          <p className="rounded-md bg-slate-50 p-2 text-[#111827]">
                            <strong>Translation preview:</strong> {writingAssist.translatedText}
                          </p>
                        )}
                        {writingAssist.missingDetailsChecklist.length > 0 && (
                          <div>
                            <p className="font-semibold text-[#64748B]">
                              Details you may want to verify:
                            </p>
                            <ul className="mt-1 list-disc pl-4 text-[#64748B]">
                              {writingAssist.missingDetailsChecklist.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <p className="text-[11px] text-[#64748B]">{writingAssist.advisoryNotice}</p>
                      </div>
                    )}
                  </div>

                  {/* Gemini Duplicate & Severity Advisory */}
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Cpu className="h-4 w-4 text-[#14532D]" />
                        <span className="text-sm font-semibold text-[#111827]">
                          Duplicate Check &amp; Priority Triage (Advisory)
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={handleRunAiAnalysis}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#111827] hover:bg-slate-50 disabled:opacity-50"
                      >
                        {aiLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{aiLoading ? 'Checking...' : 'Check Duplicates & Triage'}</span>
                      </button>
                    </div>

                    {aiError && <p className="text-xs text-[#DC2626]">{aiError}</p>}

                    {aiResult && (
                      <div className="space-y-2.5 border-t border-slate-200 pt-3 text-xs">
                        <p className="text-[#111827]">
                          AI proposes <strong>{aiResult.suggestedCategoryName}</strong> ·{' '}
                          <strong>{aiResult.recommendedPriority}</strong> priority —{' '}
                          {aiResult.summaryAnalysis}
                        </p>

                        {aiResult.potentialDuplicates.length > 0 && (
                          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                            <p className="flex items-center gap-1.5 font-semibold text-amber-900">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Similar Active Reports Found Nearby
                            </p>
                            {aiResult.potentialDuplicates.map((dup) => (
                              <div
                                key={dup.id}
                                className="rounded-md border border-amber-200 bg-white p-2.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <Link
                                    to={`/issues/${dup.id}`}
                                    className="font-mono font-semibold text-[#14532D] underline"
                                  >
                                    {dup.complaintNumber}
                                  </Link>
                                  <span className="font-mono text-[11px] text-[#64748B]">
                                    {Math.round(dup.similarityScore * 100)}% match
                                    {typeof dup.geographicDistanceMeters === 'number'
                                      ? ` · ${dup.geographicDistanceMeters}m away`
                                      : ''}
                                  </span>
                                </div>
                                <p className="mt-1 font-medium text-[#111827]">{dup.title}</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={supportingDupId === dup.id}
                                    onClick={() =>
                                      handleSupportDuplicate(dup.id, dup.complaintNumber)
                                    }
                                    className="inline-flex items-center gap-1 rounded bg-[#14532D] px-2.5 py-1 text-[11px] font-semibold text-white"
                                  >
                                    <ThumbsUp className="h-3 w-3" />
                                    <span>Support Existing Instead</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDuplicateDecision('submit_separate')}
                                    className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                                      duplicateDecision === 'submit_separate'
                                        ? 'border-[#14532D] bg-emerald-50 text-[#14532D]'
                                        : 'border-slate-200 bg-white text-[#111827]'
                                    }`}
                                  >
                                    Submit Separately
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 4: INDIA LOCATION SELECTION & MAP PIN */}
              {step === 4 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[#111827]">
                        Step 4: {t.reportStep4Title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Country is India. Select State/UT, 6-digit PIN code, Ward/Zone, and confirm
                        the exact location on the map.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUseGps}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D] bg-white px-3.5 py-2 text-xs font-semibold text-[#14532D] hover:bg-emerald-50"
                    >
                      <Compass className="h-4 w-4" />
                      <span>Use Current GPS Location</span>
                    </button>
                  </div>

                  {/* OpenStreetMap Address / PIN Search */}
                  <div className="relative flex gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                      <input
                        type="text"
                        value={addressQuery}
                        onChange={(e) => setAddressQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSearchAddress();
                          }
                        }}
                        placeholder="Search Indian landmark, street, city, or 6-digit PIN..."
                        className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm focus:border-[#14532D] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={searchingAddress}
                      onClick={handleSearchAddress}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
                    >
                      {searchingAddress && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Search</span>
                    </button>

                    {addressSuggestions.length > 0 && (
                      <ul className="absolute left-0 right-0 top-full z-[500] mt-1 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-lg">
                        {addressSuggestions.map((s, idx) => (
                          <li key={`${s.latitude}-${idx}`}>
                            <button
                              type="button"
                              onClick={() => {
                                setCoords({ lat: s.latitude, lng: s.longitude });
                                setFlyToTarget({ lat: s.latitude, lng: s.longitude, zoom: 16 });
                                setLocationSource('map_pin');
                                setLocationVal((prev) => ({
                                  ...prev,
                                  stateUt: s.stateUt || prev.stateUt,
                                  district: s.district || prev.district,
                                  cityTown: s.cityTown || prev.cityTown,
                                  pinCode: s.pinCode || prev.pinCode,
                                  areaWard: s.areaWard || prev.areaWard,
                                  locationAddress: s.shortLabel || prev.locationAddress,
                                }));
                                setAddressQuery(s.shortLabel);
                                setAddressSuggestions([]);
                              }}
                              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                            >
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532D]" />
                              <div>
                                <p className="font-semibold text-[#111827]">{s.shortLabel}</p>
                                <p className="line-clamp-1 text-[11px] text-[#64748B]">
                                  {s.displayName}
                                </p>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <CivicMap
                    pickerMode
                    center={
                      coords ? [coords.lat, coords.lng] : INDIA_DEFAULT_CENTER
                    }
                    zoom={coords ? 15 : INDIA_DEFAULT_ZOOM}
                    flyToTarget={flyToTarget}
                    pickedCoords={coords}
                    onPickCoords={(next) => {
                      setCoords(next);
                      setLocationSource('map_pin');
                      void handleReverseLookup(next.lat, next.lng);
                    }}
                    heightClass="h-[320px]"
                  />

                  {stepErrors.coordinates && (
                    <p className="text-xs font-medium text-[#DC2626]">{stepErrors.coordinates}</p>
                  )}

                  {locationNotice && (
                    <p className="text-xs text-[#0369A1]">
                      {reverseLoading ? 'Looking up Indian street & PIN address...' : locationNotice}
                    </p>
                  )}

                  {coords && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs">
                      <span className="font-mono text-[#111827] tabular-nums">
                        Pin: {coords.lat}, {coords.lng}
                      </span>
                      <span className="rounded-md bg-white px-2.5 py-1 font-medium text-[#14532D] border border-slate-200">
                        Source: {language === 'hi' ? provenanceMeta.hiLabel : provenanceMeta.label}
                      </span>
                    </div>
                  )}

                  <IndiaLocationSelector
                    value={locationVal}
                    onChange={(next) => {
                      setLocationVal(next);
                      if (!coords && next.stateUt) {
                        setLocationSource('manual_address');
                      }
                    }}
                    onCenterStateMap={(centerTarget) => setFlyToTarget(centerTarget)}
                    errors={{
                      areaWard: stepErrors.areaWard,
                      pinCode: stepErrors.pinCode,
                      locationAddress: stepErrors.locationAddress,
                    }}
                  />
                </div>
              )}

              {/* STEP 5: REVIEW & SUBMIT */}
              {step === 5 && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Step 5: {t.reportStep5Title}
                  </h2>

                  <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 text-sm">
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#64748B]">Category</dt>
                      <dd className="font-semibold text-[#111827]">
                        {translateCategoryName(selectedCategory.id, selectedCategory.name)}
                        {subcategory ? ` · ${subcategory}` : ''}
                      </dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#64748B]">Title &amp; Priority</dt>
                      <dd className="flex flex-wrap items-center gap-2 font-semibold text-[#111827]">
                        <span>{title}</span>
                        <PriorityIndicator priority={priority} />
                      </dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#64748B]">India Location</dt>
                      <dd className="max-w-md text-right text-[#111827]">
                        {formatIndianAddress({
                          houseNumber: locationVal.houseNumber,
                          streetOrLocality: locationVal.locationAddress,
                          landmark: locationVal.landmark,
                          areaWard: locationVal.areaWard,
                          cityTown: locationVal.cityTown,
                          district: locationVal.district,
                          stateUt: locationVal.stateUt,
                          pinCode: locationVal.pinCode,
                        }) || locationVal.locationAddress}
                        {coords && (
                          <span className="mt-0.5 block font-mono text-[11px] text-[#64748B]">
                            {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} · {provenanceMeta.label}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="py-3">
                      <dt className="text-[#64748B]">Description</dt>
                      <dd className="mt-1 whitespace-pre-line text-[#111827]">{description}</dd>
                    </div>
                    <div className="flex justify-between py-3">
                      <dt className="text-[#64748B]">Photographs Ready</dt>
                      <dd className="font-mono text-[#111827]">
                        {photos.length} attached ({photos.filter((p) => p.uploadState === 'uploaded').length}{' '}
                        uploaded, {photos.filter((p) => p.uploadState !== 'uploaded').length} cached)
                      </dd>
                    </div>
                  </dl>

                  <p className="text-xs text-[#64748B]">
                    {t.dpdpNoticeBody}
                  </p>
                </div>
              )}

              <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4 | 5)}
                  className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50 disabled:opacity-40"
                >
                  Previous
                </button>

                {step < 5 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="min-h-[42px] rounded-lg bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#14532D] px-6 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {!isOnline
                        ? 'Queue Offline in Browser'
                        : submitting
                        ? 'Submitting Report...'
                        : 'Submit Official Report'}
                    </span>
                  </button>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
