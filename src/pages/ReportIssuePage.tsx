import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Compass,
  Construction,
  Cpu,
  Droplets,
  Footprints,
  ImagePlus,
  Languages,
  Lightbulb,
  Loader2,
  MapPin,
  PawPrint,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  TrafficCone,
  Trash2,
  Trees,
  Waves,
  WifiOff,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicComplaintReceiptButton } from '../components/CivicReportPrintView';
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
  deleteUploadedImage,
  fetchCloudDraftsApi,
  geocodeAddress,
  reverseGeocodeCoords,
  saveCloudDraftApi,
  uploadIssueImage,
  validateIssueDraftApi,
} from '../services/apiClient';
import {
  createCivicIssue,
  fetchCategories,
  fetchIssuesWithSource,
  runAndPersistIssueAiEnrichment,
  toggleIssueSupport,
} from '../services/civicService';
import {
  computeDescriptionQualityScore,
  DEFAULT_CATEGORIES,
  getCategoryPromptHints,
  ISSUE_PRIORITIES,
  validateReportStep,
} from '../utils/civicLogic';
import { isValidCoordinatePair } from '../utils/geoLogic';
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

const REPORT_CATEGORY_ICONS: Record<string, typeof Construction> = {
  Construction,
  Trash2,
  Lightbulb,
  Waves,
  Droplets,
  Sparkles,
  Trees,
  Footprints,
  TrafficCone,
  Building2,
  PawPrint,
  ShieldAlert,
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
  const [categorySearch, setCategorySearch] = useState('');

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
  const [whenStarted, setWhenStarted] = useState('2_3_days');
  const [isOngoing, setIsOngoing] = useState(true);
  const [writingAssistLoading, setWritingAssistLoading] = useState(false);
  const [writingAssistLang, setWritingAssistLang] = useState<'en' | 'hi'>(
    language === 'hi' ? 'hi' : 'en'
  );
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
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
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

  // Prefill from ?lat=&lng=&source=map_pin when clicked from the Public India Map
  useEffect(() => {
    if (requestedDraftId) return;
    const rawLat = searchParams.get('lat');
    const rawLng = searchParams.get('lng');
    if (rawLat === null || rawLng === null) return;
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (!isValidCoordinatePair(lat, lng)) return;

    const srcParam = searchParams.get('source');
    const resolvedSource: PhotoEvidenceOrigin =
      srcParam === 'exif_photo' || srcParam === 'camera_gps' || srcParam === 'device_gps'
        ? srcParam
        : 'map_pin';

    const rounded = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    setCoords(rounded);
    setFlyToTarget({ ...rounded, zoom: 16 });
    setLocationSource(resolvedSource);
    setLocationNotice(
      `Pre-selected location from India Map (${rounded.lat.toFixed(5)}, ${rounded.lng.toFixed(5)}). Resolving address...`
    );
    void handleReverseLookup(rounded.lat, rounded.lng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedDraftId, searchParams]);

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
    if (firebaseUser) {
      fetchCloudDraftsApi()
        .then((res) => {
          const cloudDrafts = (res.drafts || []) as unknown as OfflineComplaintDraft[];
          if (cloudDrafts.length === 0) return;
          setResumableDrafts((prev) => {
            const seen = new Set(prev.map((d) => d.draftId));
            const merged = [...prev];
            for (const cd of cloudDrafts) {
              if (cd.draftId && !seen.has(cd.draftId)) {
                merged.push(cd);
              }
            }
            return merged;
          });
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uidKey, requestedDraftId, firebaseUser]);

  const restoreDraftIntoForm = async (draft: OfflineComplaintDraft) => {
    setDraftId(draft.draftId);
    setCategoryId(draft.categoryId || DEFAULT_CATEGORIES[0].id);
    setSubcategory(draft.subcategory || '');
    setTitle(draft.title || '');
    setPriority(draft.priority || 'Medium');
    setDescription(draft.description || '');
    setWhenStarted(draft.whenStarted || '2_3_days');
    setIsOngoing(draft.isOngoing !== undefined ? draft.isOngoing : true);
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
      whenStarted,
      isOngoing,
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
    const saved = saveUserOfflineDraft(draftObj);
    if (firebaseUser && isOnline && status === 'draft' && (title.trim() || description.trim())) {
      void saveCloudDraftApi({
        draftId,
        categoryId,
        subcategory,
        title,
        priority,
        description,
        areaWard: locationVal.areaWard,
        locationAddress: locationVal.locationAddress,
        stateUt: locationVal.stateUt,
        district: locationVal.district,
        cityTown: locationVal.cityTown,
        pinCode: locationVal.pinCode,
        latitude: coords?.lat ?? undefined,
        longitude: coords?.lng ?? undefined,
        step,
      }).catch(() => {});
    }
    setResumableDrafts(saved.filter((d) => d.status !== 'submitted'));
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

  const handleRemovePhoto = (photo: LocalPhotoItem) => {
    setPhotos((prev) => prev.filter((item) => item.id !== photo.id));
    if (photo.uploadedUrl && firebaseUser && isOnline) {
      void deleteUploadedImage(photo.uploadedUrl).catch(() => {});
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
        setGpsAccuracyMeters(
          typeof pos.coords.accuracy === 'number' ? Math.round(pos.coords.accuracy) : null
        );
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
    if (title.trim().length < 5 && description.trim().length < 8) {
      setAiError('Type or dictate at least 8 characters describing the issue before running AI writing help.');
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

      const idempotentId = draftId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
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

      try {
        const preCheck = await validateIssueDraftApi({
          title,
          description,
          categoryId: selectedCategory.id,
          areaWard: locationVal.areaWard,
          pinCode: locationVal.pinCode || undefined,
          latitude: coords.lat,
          longitude: coords.lng,
          imageUrls: safeUrls,
          whenStarted: whenStarted.trim() || undefined,
          isOngoing,
        });
        if (preCheck && !preCheck.valid && preCheck.errors?.length) {
          throw new Error(preCheck.errors[0]);
        }
      } catch (validationErr) {
        if (
          validationErr instanceof Error &&
          !validationErr.message.includes('Failed to fetch') &&
          !validationErr.message.includes('status 5')
        ) {
          throw validationErr;
        }
      }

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
        whenStarted,
        isOngoing,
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
    <div className="ct-aurora-bg min-h-screen text-[var(--ct-ink)]">
      <Navbar />
      <main className="ct-animate-fade-in mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--ct-accent)]">
              Citizen Issue Intake
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-balance text-[var(--ct-ink)] sm:text-3xl">
              {t.reportPageTitle}
            </h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-slate-400">{t.reportPageSubtitle}</p>
          </div>
          {!submittedRecord && !supportedExisting && (
            <button
              type="button"
              onClick={handleSaveOfflineQueue}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
            >
              <Save className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
              <span>Save Draft Locally</span>
            </button>
          )}
        </div>

        <div className="mt-5 space-y-3">
          <EmergencyNotice compact />

          {coords && locationSource === 'map_pin' && !submittedRecord && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] px-4 py-2.5 text-xs text-[var(--ct-accent)] dark:border-[var(--color-selection-border)] dark:bg-[var(--color-selection-background)] dark:text-[var(--color-selection-text)]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Pinned coordinates pre-loaded:{' '}
                  <strong className="font-mono tabular-nums">
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </strong>
                  {locationVal.locationAddress ? ` — ${locationVal.locationAddress}` : ''}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="font-semibold underline"
              >
                Adjust Pin
              </button>
            </div>
          )}

          {!isOnline && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <div>
                <p className="font-semibold">
                  You appear to be offline — Draft &amp; Photos are Cached Locally
                </p>
                <p className="mt-0.5 text-amber-900 dark:text-amber-300">
                  Keep adding photos, voice notes, and address details. Save to your local browser
                  queue and submit once online (no background service-worker sync is required).
                </p>
              </div>
            </div>
          )}

          {savedOfflineNotice && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
              {savedOfflineNotice}
            </div>
          )}

          {!firebaseUser && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                You are previewing the 5-step India workflow. Sign in with a verified account to
                upload photos, run Gemini writing &amp; duplicate checks, and submit.
              </span>
              <Link
                to="/login?redirect=/report"
                className="rounded-lg bg-[var(--ct-brand)] px-3.5 py-1.5 font-semibold text-white dark:bg-[var(--ct-brand)]"
              >
                Sign In
              </Link>
            </div>
          )}

          {resumableDrafts.length > 0 && !submittedRecord && !requestedDraftId && (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                Unsent Local Drafts in This Browser ({resumableDrafts.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {resumableDrafts.slice(0, 3).map((d) => (
                  <button
                    key={d.draftId}
                    type="button"
                    onClick={() => restoreDraftIntoForm(d)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-2.5 py-1 font-medium text-[var(--ct-ink)] hover:bg-[var(--color-hover-background)] dark:bg-[var(--ct-surface-subtle)]"
                  >
                    <span>{d.title || 'Untitled Draft'}</span>
                    <span className="font-mono text-[10px] text-[#475569] dark:text-slate-400">
                      ({formatIstDate(d.updatedAt)})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {supportedExisting ? (
          <section className="mt-6 rounded-xl border border-[var(--color-selection-border)] bg-white p-8 text-center dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)]">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
            <p className="mt-3 font-mono text-sm font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
              {supportedExisting.complaintNumber}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-slate-100">
              Supported Existing Complaint
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#475569] dark:text-slate-400">
              Instead of duplicating an existing municipal ticket, your endorsement raised community
              priority on the live complaint.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={`/issues/${supportedExisting.id}`}
                className="rounded-lg bg-[var(--ct-brand)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
              >
                Open Existing Complaint
              </Link>
              <button
                type="button"
                onClick={() => setSupportedExisting(null)}
                className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
              >
                Return to Draft
              </button>
            </div>
          </section>
        ) : submittedRecord ? (
          <section className="mt-6 rounded-xl border border-[var(--color-selection-border)] bg-white p-8 text-center dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)]">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
            <p className="mt-3 font-mono text-sm font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
              {submittedRecord.complaintNumber}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-slate-100">
              Civic Complaint Registered
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#475569] dark:text-slate-400">
              Your issue has been saved to Firestore and logged for municipal review. AI enrichment
              status:{' '}
              <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100">
                {submittedRecord.aiStatus}
              </span>
              .
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={`/issues/${submittedRecord.id}`}
                className="rounded-lg bg-[var(--ct-brand)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
              >
                View Issue Tracking Page
              </Link>
              <Link
                to="/dashboard"
                className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
              >
                Go to Citizen Dashboard
              </Link>
              <CivicComplaintReceiptButton label="Print / Save Receipt PDF" />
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
                    className={`min-h-[48px] rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                      active
                        ? 'ct-brand-gradient border-transparent text-white shadow-sm'
                        : completed
                        ? 'ct-selected'
                        : 'border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-muted)] hover:bg-[var(--color-hover-background)]'
                    }`}
                  >
                    <span className="block font-mono text-[11px] tabular-nums opacity-80">
                      0{s.id}
                    </span>
                    <span className="hidden truncate font-semibold sm:block">{s.label}</span>
                  </button>
                );
              })}
            </nav>

            <section className="mt-6 rounded-xl border border-[var(--ct-border)] bg-white p-6 sm:p-8 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              {/* STEP 1: CATEGORY & SUBCATEGORY */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                      Step 1: {t.reportStep1Title}
                    </h2>
                    <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                      Choose the civic category that best matches the issue you want your Urban
                      Local Body / municipality to resolve.
                    </p>
                  </div>

                  {stepErrors.categoryId && (
                    <p className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                      {stepErrors.categoryId}
                    </p>
                  )}

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <input
                      type="text"
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      placeholder="Filter categories (e.g. pothole, drainage, streetlight, garbage)..."
                      aria-label="Filter civic issue categories"
                      className="h-10 w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] pl-9 pr-3 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:bg-white focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)] dark:focus:bg-[#16211E]"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {categories
                      .filter((cat) => {
                        const q = categorySearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          cat.name.toLowerCase().includes(q) ||
                          cat.description.toLowerCase().includes(q) ||
                          translateCategoryName(cat.id, cat.name).toLowerCase().includes(q)
                        );
                      })
                      .map((cat) => {
                        const active = cat.id === categoryId;
                        const CatIcon = REPORT_CATEGORY_ICONS[cat.icon] ?? Construction;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setCategoryId(cat.id);
                              setSubcategory('');
                            }}
                            className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all ${
                              active
                                ? 'ct-selected'
                                : 'border-[var(--ct-border)] bg-[var(--ct-surface)] hover:border-[var(--color-selection-border)] hover:bg-[var(--color-hover-background)] dark:bg-[var(--ct-surface-subtle)]'
                            }`}
                          >
                            <div
                              className={`mb-2 flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                                active
                                  ? 'ct-selected-icon'
                                  : 'border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-muted)]'
                              }`}
                            >
                              <CatIcon className="h-4 w-4" />
                            </div>
                            <span
                              className={`text-sm font-semibold ${
                                active
                                  ? 'text-[var(--color-selection-text)]'
                                  : 'text-[var(--ct-ink)]'
                              }`}
                            >
                              {translateCategoryName(cat.id, cat.name)}
                            </span>
                            <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#475569] dark:text-slate-400">
                              {translateCategoryDescription(cat.id, cat.description)}
                            </span>
                          </button>
                        );
                      })}
                  </div>

                  {/* Category-Specific Prompt Hint Card */}
                  <div className="rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                    <p className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                      Reporting Tip for {translateCategoryName(selectedCategory.id, selectedCategory.name)}
                    </p>
                    <p className="mt-1 text-[#475569] dark:text-slate-400">
                      Example title: &ldquo;{getCategoryPromptHints(selectedCategory.id).titleExample}&rdquo;
                    </p>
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
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)]"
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
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                      Step 2: {t.reportStep2Title}
                    </h2>
                    <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                      Attach up to 5 clear photographs (JPEG, PNG, or WebP, max 5 MB each).
                      Large camera photos are automatically compressed before upload.
                    </p>
                  </div>

                  {/* 3-Shot Photo Framing Guide */}
                  <div className="rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-3.5 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                    <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                      Recommended 3-Shot Evidence Guide
                    </p>
                    <ol className="mt-1.5 grid gap-2 sm:grid-cols-3">
                      {getCategoryPromptHints(selectedCategory.id).photoShots.map((shot, idx) => (
                        <li
                          key={shot}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-300"
                        >
                          <span className="font-mono font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                            0{idx + 1}.
                          </span>{' '}
                          {shot}
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-selection-border)]/45 bg-[var(--color-selection-background)]/40 px-4 py-7 text-center transition-colors hover:border-[var(--color-selection-border)] dark:border-[var(--color-selection-border)]/60 dark:bg-emerald-950/20 dark:hover:border-[var(--color-selection-border)]">
                      <Camera className="h-6 w-6 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                      <span className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Capture Photo with Camera
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">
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

                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[var(--ct-canvas)] px-4 py-7 text-center transition-colors hover:border-[var(--color-selection-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:hover:border-[var(--color-selection-border)]">
                      <ImagePlus className="h-6 w-6 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                      <span className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                        Choose from Gallery / Files
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">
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
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Reading EXIF metadata, compressing image &amp; uploading...</span>
                    </div>
                  )}

                  {exifFeedback && (
                    <div className="rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-3.5 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#0F172A] dark:text-slate-200">{exifFeedback}</span>
                        {exifCandidate && (
                          <button
                            type="button"
                            onClick={applyExifCoordinates}
                            className="rounded-md bg-[var(--ct-brand)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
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
                            className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                          >
                            <div className="relative">
                              <img
                                src={p.uploadedUrl || p.previewUrl}
                                alt={`Evidence ${idx + 1}: ${p.fileName}`}
                                className="h-40 w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(p)}
                                aria-label={`Remove photograph ${idx + 1}`}
                                className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg bg-white/95 text-[#DC2626] shadow-sm hover:bg-white dark:bg-[var(--ct-surface)]/95 dark:text-red-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="space-y-2 p-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                                <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                                  {language === 'hi' ? origLabel.hiLabel : origLabel.label}
                                </span>
                                <span className="font-mono text-[#475569] dark:text-slate-400">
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
                                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                              />
                              {p.uploadState === 'failed' && (
                                <div className="flex items-center justify-between gap-2 text-[11px] text-[#DC2626] dark:text-red-400">
                                  <span className="truncate">{p.errorMsg || 'Upload failed'}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRetryPhotoUpload(p)}
                                    className="inline-flex shrink-0 items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 font-semibold text-[#DC2626] dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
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
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)]"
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
                              ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:border-[var(--color-selection-border)] dark:bg-[var(--color-selection-background)] dark:text-[var(--color-selection-text)]'
                              : 'border-slate-200 bg-white text-[#475569] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400 dark:hover:bg-[var(--color-hover-background)]'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </FormField>

                  {priority === 'Critical' && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-red-400" />
                      <p>
                        <strong>Critical Safety Notice:</strong> If this involves exposed live power
                        cables, building collapse, gas leaks, or immediate danger to life, dial{' '}
                        <strong>112</strong> right away before submitting this municipal ticket.
                      </p>
                    </div>
                  )}

                  {/* Problem Duration & Recurrence */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="When did this issue start?" htmlFor="report-when-started">
                      <select
                        id="report-when-started"
                        value={whenStarted}
                        onChange={(e) => setWhenStarted(e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
                      >
                        <option value="today">Noticed today (last 24 hrs)</option>
                        <option value="2_3_days">2–3 days ago</option>
                        <option value="over_a_week">Over a week ago</option>
                        <option value="over_a_month">Over a month (chronic hazard)</option>
                      </select>
                    </FormField>
                    <div className="flex items-end pb-2">
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3.5 py-2.5 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={isOngoing}
                          onChange={(e) => setIsOngoing(e.target.checked)}
                          className="rounded border-slate-300 text-[var(--ct-accent)] focus:ring-[var(--color-focus-ring)]"
                        />
                        <span>Ongoing / active hazard right now</span>
                      </label>
                    </div>
                  </div>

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
                    hint={getCategoryPromptHints(selectedCategory.id).detailChecklist.join(' ')}
                  >
                    <textarea
                      id="report-desc"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what you observed and any impact on pedestrians, two-wheelers, school zones, or sanitation..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)]"
                    />
                  </FormField>

                  {/* Live Report Clarity & Quality Meter */}
                  {(() => {
                    const quality = computeDescriptionQualityScore({
                      title,
                      description,
                      photoCount: photos.length,
                      hasCoordinates: Boolean(coords),
                      whenStarted,
                    });
                    return (
                      <div className="rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-3.5 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                            Complaint Actionability Score: {quality.tier}
                          </span>
                          <span className="font-mono font-semibold text-[var(--ct-accent)] tabular-nums dark:text-[var(--ct-accent)]">
                            {quality.score}/100
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[var(--ct-canvas)]">
                          <div
                            className={`h-full transition-all ${
                              quality.score >= 80
                                ? 'bg-[#10B981]'
                                : quality.score >= 50
                                ? 'bg-amber-500'
                                : 'bg-slate-400'
                            }`}
                            style={{ width: `${quality.score}%` }}
                          />
                        </div>
                        {quality.missingTips.length > 0 && (
                          <p className="mt-2 text-[11px] text-[#475569] dark:text-slate-400">
                            Next helpful detail: {quality.missingTips[0]}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Gemini Writing & Translation Assistant */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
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
                          className="min-h-[40px] rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#0F172A] sm:min-h-[36px] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100"
                        >
                          <option value="en">Polish in English</option>
                          <option value="hi">अनुवाद / हिन्दी में लिखें</option>
                        </select>
                        <button
                          type="button"
                          disabled={writingAssistLoading}
                          onClick={handleRunWritingAssist}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-selection-border)] bg-white px-3 text-xs font-semibold text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] disabled:opacity-50 sm:min-h-[36px] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)] dark:text-[var(--color-selection-text)] dark:hover:bg-emerald-950/40"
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
                      <div className="space-y-2.5 rounded-lg border border-[var(--color-selection-border)] bg-white p-3.5 text-xs dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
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
                            className="rounded-md bg-[var(--ct-brand)] px-2.5 py-1 font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                          >
                            Apply Draft
                          </button>
                        </div>
                        <p className="text-[#0F172A] dark:text-slate-200">
                          {writingAssist.improvedDescription}
                        </p>
                        {writingAssist.translatedText && (
                          <p className="rounded-md bg-slate-50 p-2 text-[#0F172A] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-200">
                            <strong>Translation preview:</strong> {writingAssist.translatedText}
                          </p>
                        )}
                        {writingAssist.missingDetailsChecklist.length > 0 && (
                          <div>
                            <p className="font-semibold text-[#475569] dark:text-slate-400">
                              Details you may want to verify:
                            </p>
                            <ul className="mt-1 list-disc pl-4 text-[#475569] dark:text-slate-400">
                              {writingAssist.missingDetailsChecklist.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <p className="text-[11px] text-[#475569] dark:text-slate-400">
                          {writingAssist.advisoryNotice}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Gemini Duplicate & Severity Advisory */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Cpu className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                          Duplicate Check &amp; Priority Triage (Advisory)
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={handleRunAiAnalysis}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 disabled:opacity-50 sm:min-h-[36px] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
                      >
                        {aiLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{aiLoading ? 'Checking...' : 'Check Duplicates & Triage'}</span>
                      </button>
                    </div>

                    {aiError && <p className="text-xs text-[#DC2626] dark:text-red-400">{aiError}</p>}

                    {aiResult && (
                      <div className="space-y-2.5 border-t border-slate-200 pt-3 text-xs dark:border-[var(--ct-border)]">
                        <p className="text-[#0F172A] dark:text-slate-200">
                          AI proposes <strong>{aiResult.suggestedCategoryName}</strong> ·{' '}
                          <strong>{aiResult.recommendedPriority}</strong> priority —{' '}
                          {aiResult.summaryAnalysis}
                        </p>

                        {aiResult.potentialDuplicates.length > 0 && (
                          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
                            <p className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Similar Active Reports Found Nearby
                            </p>
                            {aiResult.potentialDuplicates.map((dup) => (
                              <div
                                key={dup.id}
                                className="rounded-md border border-amber-200 bg-white p-2.5 dark:border-amber-900/60 dark:bg-[var(--ct-surface)]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <Link
                                    to={`/issues/${dup.id}`}
                                    className="font-mono font-semibold text-[var(--ct-accent)] underline dark:text-[var(--ct-accent)]"
                                  >
                                    {dup.complaintNumber}
                                  </Link>
                                  <span className="font-mono text-[11px] text-[#475569] dark:text-slate-400">
                                    {Math.round(dup.similarityScore * 100)}% match
                                    {typeof dup.geographicDistanceMeters === 'number'
                                      ? ` · ${dup.geographicDistanceMeters}m away`
                                      : ''}
                                  </span>
                                </div>
                                <p className="mt-1 font-medium text-[#0F172A] dark:text-slate-100">
                                  {dup.title}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={supportingDupId === dup.id}
                                    onClick={() =>
                                      handleSupportDuplicate(dup.id, dup.complaintNumber)
                                    }
                                    className="inline-flex items-center gap-1 rounded bg-[var(--ct-brand)] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[var(--ct-brand)]"
                                  >
                                    <ThumbsUp className="h-3 w-3" />
                                    <span>Support Existing Instead</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDuplicateDecision('submit_separate')}
                                    className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                                      duplicateDecision === 'submit_separate'
                                        ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:border-[var(--color-selection-border)] dark:bg-[var(--color-selection-background)] dark:text-[var(--color-selection-text)]'
                                        : 'border-slate-200 bg-white text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-200'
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
                      <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                        Step 4: {t.reportStep4Title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                        Country is India. Select State/UT, 6-digit PIN code, Ward/Zone, and confirm
                        the exact location on the map.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUseGps}
                      className="inline-flex h-[36px] items-center gap-1.5 rounded-lg border border-[var(--color-selection-border)] bg-white px-3.5 text-xs font-semibold text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)] dark:text-[var(--color-selection-text)] dark:hover:bg-emerald-950/40"
                    >
                      <Compass className="h-4 w-4" />
                      <span>Use Current GPS Location</span>
                    </button>
                  </div>

                  {/* OpenStreetMap Address / PIN Search */}
                  <div className="relative flex gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569] dark:text-slate-400" />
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
                        className="w-full rounded-lg border border-slate-300 bg-[var(--ct-canvas)] py-2 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:bg-white focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)] dark:focus:bg-[#0B1110]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={searchingAddress}
                      onClick={handleSearchAddress}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                    >
                      {searchingAddress && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Search</span>
                    </button>

                    {addressSuggestions.length > 0 && (
                      <ul className="absolute left-0 right-0 top-full z-[500] mt-1 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-lg dark:divide-[var(--ct-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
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
                              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                            >
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                              <div>
                                <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                                  {s.shortLabel}
                                </p>
                                <p className="line-clamp-1 text-[11px] text-[#475569] dark:text-slate-400">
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
                    heightClass="h-[380px] lg:h-[480px]"
                  />

                  {stepErrors.coordinates && (
                    <p className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                      {stepErrors.coordinates}
                    </p>
                  )}

                  {locationNotice && (
                    <p className="text-xs text-[#0369A1] dark:text-sky-400">
                      {reverseLoading ? 'Looking up Indian street & PIN address...' : locationNotice}
                    </p>
                  )}

                  {coords && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3.5 py-2 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                      <span className="font-mono text-[#0F172A] tabular-nums dark:text-slate-100">
                        Pin: {coords.lat}, {coords.lng}
                        {gpsAccuracyMeters !== null ? ` (±${gpsAccuracyMeters} m)` : ''}
                      </span>
                      <span className="font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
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
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                    Step 5: {t.reportStep5Title}
                  </h2>

                  <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] px-4 text-sm dark:divide-[var(--ct-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#475569] dark:text-slate-400">Category</dt>
                      <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                        {translateCategoryName(selectedCategory.id, selectedCategory.name)}
                        {subcategory ? ` · ${subcategory}` : ''}
                      </dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#475569] dark:text-slate-400">Title &amp; Priority</dt>
                      <dd className="flex flex-wrap items-center gap-2 font-semibold text-[#0F172A] dark:text-slate-100">
                        <span>{title}</span>
                        <PriorityIndicator priority={priority} />
                      </dd>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 py-3">
                      <dt className="text-[#475569] dark:text-slate-400">India Location</dt>
                      <dd className="max-w-md text-right text-[#0F172A] dark:text-slate-100">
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
                          <span className="mt-0.5 block font-mono text-[11px] text-[#475569] dark:text-slate-400">
                            {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} · {provenanceMeta.label}
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="py-3">
                      <dt className="text-[#475569] dark:text-slate-400">Description</dt>
                      <dd className="mt-1 whitespace-pre-line text-[#0F172A] dark:text-slate-200">
                        {description}
                      </dd>
                    </div>
                    <div className="flex justify-between py-3">
                      <dt className="text-[#475569] dark:text-slate-400">Photographs Ready</dt>
                      <dd className="font-mono text-[#0F172A] dark:text-slate-100">
                        {photos.length} attached ({photos.filter((p) => p.uploadState === 'uploaded').length}{' '}
                        uploaded, {photos.filter((p) => p.uploadState !== 'uploaded').length} cached)
                      </dd>
                    </div>
                  </dl>

                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    {t.dpdpNoticeBody}
                  </p>
                </div>
              )}

              <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-[var(--ct-border)]">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4 | 5)}
                  className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-slate-50 disabled:opacity-40 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--color-hover-background)]"
                >
                  Previous
                </button>

                {step < 5 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="min-h-[42px] rounded-lg bg-[var(--ct-brand)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--ct-brand)] px-6 py-2 text-sm font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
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
