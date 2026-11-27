/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Search,
  MapPin,
  X,
  Plus,
  Minus,
  Layers,
  Globe,
  LocateFixed,
  Menu,
  PenSquare,
  Tag,
  User as UserIcon,
  Settings,
  ArrowLeft,
  Check,
  Trash2,
  Calendar,
  Clock,
  DollarSign,
  Briefcase,
  Crosshair,
  LogIn,
  LogOut,
  Navigation,
  Star,
  Loader2,
  CheckCircle2,
  Volume2,
  VolumeX,
  Mail,
  ShieldCheck,
  Camera,
  RotateCcw,
  Building2,
  Wallet,
  Users,
  Copy,
  Share2,
  Link2,
  AlertCircle,
  ShoppingBag,
  Trophy,
  Sparkles,
  Eye,
  EyeOff,
  History,
  UserSearch,
  MessageCircle,
  Send,
  ImagePlus,
  CheckCheck,
  Wrench,
  Inbox,
  ChevronRight,
  Smile,
  CheckSquare,
  Square,
  Circle,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, OperationType, reportFirestoreError } from './firebase';
import { GeocodeResult, reverseGeocode, reverseGeocodeCountryCode, searchLocations } from './utils/geocode';
import {
  detectCountryFromBrowser,
  formatCurrencyAmount,
  formatCurrencyInputIfNumeric,
  formatCurrencySample,
  getCurrencyForCountry,
} from './utils/currency';
import {
  fetchNavigationRoute,
  formatDistance,
  formatDuration,
  haversineDistanceMeters,
  RouteInfo,
  sampleRouteArrowPoints,
} from './utils/routing';
import {
  playApplicantAlertSound,
  playCelebrationSound,
  playClickSound,
  unlockAudioContext,
} from './utils/sound';
import {
  extractErrorDetails,
  formatUserFriendlyError,
  recordToErrorConsole,
} from './utils/errorConsole';

type SearchResult = GeocodeResult;

interface LivePost {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoUrl: string;
  description: string;
  locationName: string;
  lat: number;
  lng: number;
  experiencesNeeded: string;
  budget: string;
  eventDate: string;
  eventTime: string;
  status: 'live' | 'in_progress' | 'completed';
  assignedUserId: string;
  assignedUserName: string;
  assignedUserPhotoUrl: string;
  assignedUserLat: number | null;
  assignedUserLng: number | null;
  rating: number;
  createdAtMs?: number;
}

interface PostApplication {
  id: string;
  postId: string;
  postAuthorId: string;
  applicantId: string;
  applicantName: string;
  applicantPhotoUrl: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAtMs?: number;
}

interface UserRating {
  id: string;
  postId: string;
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  stars: number;
  comment: string;
  createdAtMs?: number;
}

interface LiveListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerPhotoUrl: string;
  imageUrls?: string[];
  title: string;
  price: string;
  details: string;
  locationName: string;
  lat: number;
  lng: number;
  status: 'live' | 'sold';
  buyerId?: string;
  buyerName?: string;
  buyerPhotoUrl?: string;
  createdAtMs?: number;
}

interface ListingViewing {
  id: string;
  listingId: string;
  listingTitle: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerPhotoUrl: string;
  viewDate: string;
  viewTime: string;
  note: string;
  status: 'pending' | 'confirmed' | 'declined';
  createdAtMs?: number;
}

interface ListingBuyRequest {
  id: string;
  listingId: string;
  listingTitle: string;
  price: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerPhotoUrl: string;
  note: string;
  status: 'pending' | 'accepted' | 'declined';
  sellerTyping?: boolean;
  sellerTypingAtMs?: number;
  buyerTyping?: boolean;
  buyerTypingAtMs?: number;
  createdAtMs?: number;
}

interface ListingBuyMessage {
  id: string;
  requestId: string;
  listingId: string;
  sellerId: string;
  buyerId: string;
  senderId: string;
  senderName: string;
  senderRole: 'seller' | 'buyer';
  senderPhotoUrl: string;
  text: string;
  receivedByRecipient?: boolean;
  receivedAtMs?: number;
  createdAtMs?: number;
}

interface ItemOrder {
  id: string;
  listingId: string;
  listingTitle: string;
  price: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerPhotoUrl: string;
  locationName: string;
  lat: number;
  lng: number;
  status: 'purchased';
  createdAtMs?: number;
}

interface TenantAccount {
  ownerId: string;
  ownerName: string;
  referralCode: string;
  tenantSubProfit: number;
  userSubProfit: number;
  totalProfit: number;
}

interface TenantReferral {
  id: string;
  referrerId: string;
  referredUserId: string;
  referredUserName: string;
  referredUserPhotoUrl: string;
  joinedDate: string;
  createdAtMs?: number;
}

interface ServiceOffer {
  id: string;
  providerId: string;
  providerName: string;
  providerPhotoUrl: string;
  title: string;
  skills: string;
  rate: string;
  locationName: string;
  lat: number;
  lng: number;
  status: 'available' | 'paused' | 'in_progress' | 'completed';
  customStatus?: string;
  hiredByUserId: string;
  hiredByUserName: string;
  hiredByUserPhotoUrl: string;
  hirerLat: number | null;
  hirerLng: number | null;
  providerLat: number | null;
  providerLng: number | null;
  rating: number;
  createdAtMs?: number;
}

interface ServiceHireRequest {
  id: string;
  serviceId: string;
  serviceTitle: string;
  rate: string;
  providerId: string;
  providerName: string;
  hirerId: string;
  hirerName: string;
  hirerPhotoUrl: string;
  hirerLat: number | null;
  hirerLng: number | null;
  hireDate: string;
  hireTime: string;
  note: string;
  status: 'pending' | 'accepted' | 'declined' | 'completed';
  createdAtMs?: number;
}

interface ServiceRating {
  id: string;
  serviceId: string;
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  stars: number;
  comment: string;
  createdAtMs?: number;
}

type HistoryCategory = 'posts' | 'applications' | 'items' | 'services' | 'ratings' | 'referrals';
type HistoryFilter = 'all' | HistoryCategory;

interface HistoryEntry {
  id: string;
  category: HistoryCategory;
  title: string;
  subtitle: string;
  extra?: string;
  badge: string;
  badgeTone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
  timestampMs: number;
}

type CreateMenuSection = null | 'menu' | 'post' | 'sell' | 'profile' | 'history' | 'settings';

function extractTimestampMs(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: unknown }).toMillis;
    if (typeof fn === 'function') {
      try {
        return Number((value as { toMillis: () => number }).toMillis()) || 0;
      } catch {
        return 0;
      }
    }
  }
  return 0;
}

function formatHistoryDate(ms: number): string {
  if (!ms || ms <= 0) return '';
  try {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (char) => map[char]);
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultTimeString(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function isSafeImageSrc(url: string): boolean {
  return (
    url.startsWith('https://') ||
    url.startsWith('data:image/jpeg;base64,') ||
    url.startsWith('data:image/png;base64,') ||
    url.startsWith('data:image/webp;base64,')
  );
}

function getHttpsPhotoUrl(url: string | null | undefined): string {
  if (!url || !url.startsWith('https://')) return '';
  return url.slice(0, 500);
}

function isValidOptionalHttpsUrl(val: unknown): boolean {
  return typeof val === 'string' && val.length <= 500 && (val === '' || val.startsWith('https://'));
}

async function resizeSelfieToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = objectUrl;
    });

    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    const minSide = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - minSide) / 2;
    const sy = (img.naturalHeight - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function parseSafeImageUrls(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((u): u is string => typeof u === 'string' && u.length <= 200000 && isSafeImageSrc(u))
    .slice(0, 4);
}

async function resizeItemImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = objectUrl;
    });

    const attempts: Array<{ maxDim: number; quality: number }> = [
      { maxDim: 720, quality: 0.78 },
      { maxDim: 560, quality: 0.68 },
      { maxDim: 420, quality: 0.6 },
    ];

    for (const { maxDim, quality } of attempts) {
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 180000) {
        return dataUrl;
      }
    }
    throw new Error('Selected image is too large.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function buildUserLocationIcon(selfieUrl: string): L.DivIcon {
  if (selfieUrl && isSafeImageSrc(selfieUrl)) {
    return L.divIcon({
      className: 'custom-user-marker',
      html: `
        <div style="
          width: 30px;
          height: 30px;
          border: 2px solid #ffffff;
          border-radius: 50%;
          box-shadow: 0 3px 10px rgba(0,0,0,0.4), 0 0 0 2px #3b82f6;
          position: relative;
          background: #1e293b;
        ">
          <div style="
            position: absolute;
            top: -6px;
            left: -6px;
            right: -6px;
            bottom: -6px;
            border: 2px solid #3b82f6;
            border-radius: 50%;
            animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
            opacity: 0.7;
            pointer-events: none;
          "></div>
          <img
            src="${escapeHtml(selfieUrl)}"
            alt="Me"
            referrerpolicy="no-referrer"
            style="
              width: 100%;
              height: 100%;
              object-fit: cover;
              border-radius: 50%;
              display: block;
            "
          />
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
  }

  return L.divIcon({
    className: 'custom-user-marker',
    html: `
      <div style="
        width: 18px;
        height: 18px;
        background: #3b82f6;
        border: 2px solid #ffffff;
        border-radius: 50%;
        box-shadow: 0 0 8px rgba(0,0,0,0.3);
        position: relative;
      ">
        <div style="
          position: absolute;
          top: -6px;
          left: -6px;
          right: -6px;
          bottom: -6px;
          border: 2px solid #3b82f6;
          border-radius: 50%;
          animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
          opacity: 0.7;
        "></div>
      </div>
    `,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function buildAssignedWorkerIcon(photoUrl: string, name: string): L.DivIcon {
  const safePhoto = photoUrl && isSafeImageSrc(photoUrl) ? photoUrl : '';
  const initial = escapeHtml((name.trim().charAt(0) || 'U').toUpperCase());
  const shortName = escapeHtml(name.trim().slice(0, 18) || 'User');
  return L.divIcon({
    className: 'custom-assigned-worker-marker',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);pointer-events:auto;">
        <div style="
          margin-bottom:4px;
          background:#ffffff;
          color:#0f172a;
          border:1.5px solid #10b981;
          border-radius:9999px;
          padding:2px 8px;
          font-family:sans-serif;
          font-size:10px;
          font-weight:700;
          white-space:nowrap;
          box-shadow:0 3px 10px rgba(0,0,0,0.28);
        ">
          ${shortName} • On the way
        </div>
        <div style="
          width:34px;
          height:34px;
          border:2.5px solid #ffffff;
          border-radius:50%;
          box-shadow:0 4px 12px rgba(0,0,0,0.45), 0 0 0 2.5px #10b981;
          position:relative;
          background:#10b981;
          display:flex;
          align-items:center;
          justify-content:center;
          color:#ffffff;
          font-family:sans-serif;
          font-size:13px;
          font-weight:800;
        ">
          <div style="
            position:absolute;
            top:-6px;
            left:-6px;
            right:-6px;
            bottom:-6px;
            border:2px solid #10b981;
            border-radius:50%;
            animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;
            opacity:0.75;
            pointer-events:none;
          "></div>
          ${
            safePhoto
              ? `<img src="${escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;" />`
              : `<span>${initial}</span>`
          }
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function buildRoadArrowIcon(bearingDeg: number, color: string): L.DivIcon {
  return L.divIcon({
    className: 'custom-road-arrow-marker',
    html: `
      <div style="
        width: 20px;
        height: 20px;
        border-radius: 9999px;
        background: #ffffff;
        border: 2px solid ${color};
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
        transform: translate(-50%, -50%) rotate(${bearingDeg.toFixed(1)}deg);
        pointer-events: none;
      ">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 19V5" />
          <path d="m5 12 7-7 7 7" />
        </svg>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function buildOwnerDestinationIcon(
  color: string,
  label = 'Owner Destination'
): L.DivIcon {
  const safeLabel = escapeHtml(label);
  return L.divIcon({
    className: 'custom-owner-dest-marker',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
        <div style="
          margin-bottom:4px;
          background:#ffffff;
          color:#0f172a;
          border:1.5px solid ${color};
          border-radius:9999px;
          padding:2px 8px;
          font-family:sans-serif;
          font-size:10px;
          font-weight:700;
          white-space:nowrap;
          box-shadow:0 3px 10px rgba(0,0,0,0.28);
        ">
          ${safeLabel}
        </div>
        <div style="
          display: flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          background: ${color};
          color: #ffffff;
          border: 2px solid #ffffff;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 3px 10px rgba(0,0,0,0.4);
        ">
          <div style="transform: rotate(45deg); font-weight: bold; font-size: 11px;">★</div>
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function buildSeekerPostOriginIcon(
  photoUrl: string,
  name: string,
  label = 'Seeker Post'
): L.DivIcon {
  const safePhoto = photoUrl && isSafeImageSrc(photoUrl) ? photoUrl : '';
  const initial = escapeHtml((name || 'S').trim().charAt(0).toUpperCase());
  const safeLabel = escapeHtml(label);
  return L.divIcon({
    className: 'custom-owner-dest-marker',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
        <div style="
          margin-bottom:4px;
          background:#ffffff;
          color:#0f172a;
          border:1.5px solid #0891b2;
          border-radius:9999px;
          padding:2px 8px;
          font-family:sans-serif;
          font-size:10px;
          font-weight:700;
          white-space:nowrap;
          box-shadow:0 3px 10px rgba(0,0,0,0.28);
        ">
          ${safeLabel}
        </div>
        <div style="
          width:36px;
          height:36px;
          border-radius:50%;
          border:3px solid #ffffff;
          box-shadow:0 4px 12px rgba(0,0,0,0.45);
          background:#0891b2;
          display:flex;
          align-items:center;
          justify-content:center;
          color:#ffffff;
          font-family:sans-serif;
          font-size:13px;
          font-weight:800;
          overflow:hidden;
        ">
          ${
            safePhoto
              ? `<img src="${escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block;" />`
              : `<span>${initial}</span>`
          }
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function renderRouteWithRoadArrows(
  map: L.Map,
  layerGroupRef: React.MutableRefObject<L.LayerGroup | null>,
  coordinates: [number, number][],
  color: string
) {
  if (!layerGroupRef.current) {
    layerGroupRef.current = L.layerGroup().addTo(map);
  } else {
    layerGroupRef.current.clearLayers();
  }

  const group = layerGroupRef.current;

  L.polyline(coordinates, {
    color: '#ffffff',
    weight: 9,
    opacity: 0.92,
    lineCap: 'round',
    lineJoin: 'round',
  }).addTo(group);

  L.polyline(coordinates, {
    color,
    weight: 5,
    opacity: 0.96,
    lineCap: 'round',
    lineJoin: 'round',
  }).addTo(group);

  const arrowPoints = sampleRouteArrowPoints(coordinates);
  arrowPoints.forEach((pt) => {
    L.marker([pt.lat, pt.lng], {
      icon: buildRoadArrowIcon(pt.bearingDeg, color),
      interactive: false,
      zIndexOffset: 650,
    }).addTo(group);
  });
}

function extractProvinceAndLocation(locationName: string): { province: string; location: string } {
  const rawParts = locationName
    .split(',')
    .map((p) => p.trim())
    .filter(
      (p) =>
        Boolean(p) &&
        !p.includes('°') &&
        !/^\d{3,10}$/.test(p) &&
        !/^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i.test(p)
    );
  if (rawParts.length >= 3) {
    return {
      province: rawParts[rawParts.length - 2],
      location: rawParts[rawParts.length - 3],
    };
  }
  if (rawParts.length === 2) {
    return {
      province: rawParts[1],
      location: rawParts[0],
    };
  }
  if (rawParts.length === 1) {
    return {
      province: rawParts[0],
      location: rawParts[0],
    };
  }
  return { province: 'Other Area', location: 'Unspecified' };
}

function getSeekerTradeMeta(title: string, skills: string): { category: string; svgIcon: string } {
  const text = `${title} ${skills}`.toLowerCase();
  if (/plumb|repair|fix|handyman|mechanic|electri|carpenter|weld|build|paint/.test(text)) {
    return {
      category: 'Repair & Trade',
      svgIcon:
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    };
  }
  if (/deliver|courier|driver|mov|transport|haul|ride|truck/.test(text)) {
    return {
      category: 'Delivery & Moving',
      svgIcon:
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
    };
  }
  if (/clean|maid|wash|laundry|housekeep|care|nanny|babysit/.test(text)) {
    return {
      category: 'Home & Care',
      svgIcon:
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>',
    };
  }
  if (/tech|it|web|dev|code|software|design|computer|phone|tutor/.test(text)) {
    return {
      category: 'Tech & Digital',
      svgIcon:
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>',
    };
  }
  if (/cook|chef|food|bake|cater/.test(text)) {
    return {
      category: 'Food & Catering',
      svgIcon:
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
    };
  }
  return {
    category: 'Seeker Trade',
    svgIcon:
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg>',
  };
}

const SEEKER_LOGO_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><circle cx="11" cy="9" r="2"/><path d="M8.5 14.5c.6-1.2 1.5-1.8 2.5-1.8s1.9.6 2.5 1.8"/></svg>';

function SeekerLogo({
  className = 'w-5 h-5',
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="11"
        cy="11"
        r="7"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.28 : 0}
      />
      <path d="m21 21-4.3-4.3" />
      <circle cx="11" cy="9" r="2" fill={filled ? 'currentColor' : 'none'} />
      <path d="M8.5 14.5c.6-1.2 1.5-1.8 2.5-1.8s1.9.6 2.5 1.8" />
    </svg>
  );
}

function parsePostDoc(id: string, data: Record<string, unknown>): LivePost {
  const statusRaw = String(data.status ?? 'live');
  const status: LivePost['status'] =
    statusRaw === 'in_progress' || statusRaw === 'completed' ? statusRaw : 'live';
  return {
    id,
    authorId: String(data.authorId ?? ''),
    authorName: String(data.authorName ?? 'User'),
    authorPhotoUrl: String(data.authorPhotoUrl ?? ''),
    description: String(data.description ?? ''),
    locationName: String(data.locationName ?? ''),
    lat: Number(data.lat ?? 0),
    lng: Number(data.lng ?? 0),
    experiencesNeeded: String(data.experiencesNeeded ?? ''),
    budget: String(data.budget ?? ''),
    eventDate: String(data.eventDate ?? ''),
    eventTime: String(data.eventTime ?? ''),
    status,
    assignedUserId: String(data.assignedUserId ?? ''),
    assignedUserName: String(data.assignedUserName ?? ''),
    assignedUserPhotoUrl: String(data.assignedUserPhotoUrl ?? ''),
    assignedUserLat: typeof data.assignedUserLat === 'number' ? data.assignedUserLat : null,
    assignedUserLng: typeof data.assignedUserLng === 'number' ? data.assignedUserLng : null,
    rating: Number(data.rating ?? 0),
    createdAtMs: extractTimestampMs(data.createdAt),
  };
}

function parseServiceDoc(id: string, data: Record<string, unknown>): ServiceOffer {
  const st = String(data.status ?? 'available');
  const status: ServiceOffer['status'] =
    st === 'paused' || st === 'in_progress' || st === 'completed' ? st : 'available';
  return {
    id,
    providerId: String(data.providerId ?? ''),
    providerName: String(data.providerName ?? 'Provider'),
    providerPhotoUrl: String(data.providerPhotoUrl ?? ''),
    title: String(data.title ?? ''),
    skills: String(data.skills ?? ''),
    rate: String(data.rate ?? ''),
    locationName: String(data.locationName ?? ''),
    lat: Number(data.lat ?? 0),
    lng: Number(data.lng ?? 0),
    status,
    customStatus: String(data.customStatus ?? ''),
    hiredByUserId: String(data.hiredByUserId ?? ''),
    hiredByUserName: String(data.hiredByUserName ?? ''),
    hiredByUserPhotoUrl: String(data.hiredByUserPhotoUrl ?? ''),
    hirerLat: typeof data.hirerLat === 'number' ? data.hirerLat : null,
    hirerLng: typeof data.hirerLng === 'number' ? data.hirerLng : null,
    providerLat: typeof data.providerLat === 'number' ? data.providerLat : null,
    providerLng: typeof data.providerLng === 'number' ? data.providerLng : null,
    rating: Number(data.rating ?? 0),
    createdAtMs: extractTimestampMs(data.createdAt),
  };
}

function parseServiceHireRequestDoc(id: string, data: Record<string, unknown>): ServiceHireRequest {
  const st = String(data.status ?? 'pending');
  const status: ServiceHireRequest['status'] =
    st === 'accepted' || st === 'declined' || st === 'completed' ? st : 'pending';
  return {
    id,
    serviceId: String(data.serviceId ?? ''),
    serviceTitle: String(data.serviceTitle ?? 'Service'),
    rate: String(data.rate ?? ''),
    providerId: String(data.providerId ?? ''),
    providerName: String(data.providerName ?? 'Provider'),
    hirerId: String(data.hirerId ?? ''),
    hirerName: String(data.hirerName ?? 'User'),
    hirerPhotoUrl: String(data.hirerPhotoUrl ?? ''),
    hirerLat: typeof data.hirerLat === 'number' ? data.hirerLat : null,
    hirerLng: typeof data.hirerLng === 'number' ? data.hirerLng : null,
    hireDate: String(data.hireDate ?? ''),
    hireTime: String(data.hireTime ?? ''),
    note: String(data.note ?? ''),
    status,
    createdAtMs: extractTimestampMs(data.createdAt),
  };
}

export default function App() {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const searchMarkerRef = useRef<L.Marker | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const navDestMarkerRef = useRef<L.Marker | null>(null);
  const ownerRouteLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const ownerWorkerMarkerRef = useRef<L.Marker | null>(null);
  const ownerDestMarkerRef = useRef<L.Marker | null>(null);
  const serviceNavLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const serviceNavSeekerMarkerRef = useRef<L.Marker | null>(null);
  const serviceNavDestMarkerRef = useRef<L.Marker | null>(null);
  const hirerRouteLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const hirerProviderMarkerRef = useRef<L.Marker | null>(null);
  const hirerDestMarkerRef = useRef<L.Marker | null>(null);
  const itemRouteLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const itemDestMarkerRef = useRef<L.Marker | null>(null);
  const seekerPostNavLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const seekerPostNavOriginMarkerRef = useRef<L.Marker | null>(null);
  const seekerPostNavDestMarkerRef = useRef<L.Marker | null>(null);
  const postMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const listingMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const serviceMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const topSearchAbortRef = useRef<AbortController | null>(null);
  const lastFittedNavPostIdRef = useRef<string | null>(null);
  const prevActiveNavPostIdRef = useRef<string | null>(null);
  const lastFittedOwnerPostKeyRef = useRef<string | null>(null);
  const lastFittedNavServiceIdRef = useRef<string | null>(null);
  const prevActiveNavServiceIdRef = useRef<string | null>(null);
  const lastFittedHirerServiceKeyRef = useRef<string | null>(null);
  const lastFittedItemRouteIdRef = useRef<string | null>(null);
  const lastFittedSeekerPostNavKeyRef = useRef<string | null>(null);
  const navStartCoordsRef = useRef<{ key: string; lat: number; lng: number } | null>(null);
  const lastSyncedCoordsRef = useRef<{ postId: string; lat: number; lng: number; time: number } | null>(null);
  const lastSyncedServiceCoordsRef = useRef<{ serviceId: string; lat: number; lng: number; time: number } | null>(null);
  const selfieInputRef = useRef<HTMLInputElement | null>(null);
  const itemImageInputRef = useRef<HTMLInputElement | null>(null);
  const effectiveSelfieRef = useRef<string>('');

  // Top map search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  // Map view & location state
  const [isSatellite, setIsSatellite] = useState(true);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);

  // Firebase Auth & Live Data
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [isSendingVerification, setIsSendingVerification] = useState(false);
  const [isRefreshingVerification, setIsRefreshingVerification] = useState(false);

  const [publicLivePosts, setPublicLivePosts] = useState<LivePost[]>([]);
  const [ownerPosts, setOwnerPosts] = useState<LivePost[]>([]);
  const [assignedPosts, setAssignedPosts] = useState<LivePost[]>([]);
  const [myApplications, setMyApplications] = useState<PostApplication[]>([]);
  const [incomingApplications, setIncomingApplications] = useState<PostApplication[]>([]);
  const [myRatings, setMyRatings] = useState<UserRating[]>([]);
  const [givenRatings, setGivenRatings] = useState<UserRating[]>([]);
  const [liveListings, setLiveListings] = useState<LiveListing[]>([]);
  const [ownerListings, setOwnerListings] = useState<LiveListing[]>([]);
  const [myListingViewings, setMyListingViewings] = useState<ListingViewing[]>([]);
  const [incomingListingViewings, setIncomingListingViewings] = useState<ListingViewing[]>([]);
  const [myBuyRequests, setMyBuyRequests] = useState<ListingBuyRequest[]>([]);
  const [incomingBuyRequests, setIncomingBuyRequests] = useState<ListingBuyRequest[]>([]);
  const [myItemOrders, setMyItemOrders] = useState<ItemOrder[]>([]);
  const [sellerItemOrders, setSellerItemOrders] = useState<ItemOrder[]>([]);
  const [tenantAccount, setTenantAccount] = useState<TenantAccount | null>(null);
  const [myNetworkReferrals, setMyNetworkReferrals] = useState<TenantReferral[]>([]);
  const [publicServices, setPublicServices] = useState<ServiceOffer[]>([]);
  const [myServices, setMyServices] = useState<ServiceOffer[]>([]);
  const [hirerServices, setHirerServices] = useState<ServiceOffer[]>([]);
  const [myServiceHireRequests, setMyServiceHireRequests] = useState<ServiceHireRequest[]>([]);
  const [incomingServiceHireRequests, setIncomingServiceHireRequests] = useState<ServiceHireRequest[]>([]);
  const [myServiceRatings, setMyServiceRatings] = useState<ServiceRating[]>([]);
  const [givenServiceRatings, setGivenServiceRatings] = useState<ServiceRating[]>([]);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedListing, setSelectedListing] = useState<LiveListing | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null);
  const [ownerTrackingPostId, setOwnerTrackingPostId] = useState<string | null>(null);
  const [ownerRouteInfo, setOwnerRouteInfo] = useState<RouteInfo | null>(null);
  const [serviceNavRouteInfo, setServiceNavRouteInfo] = useState<RouteInfo | null>(null);
  const [hirerTrackingServiceId, setHirerTrackingServiceId] = useState<string | null>(null);
  const [hirerRouteInfo, setHirerRouteInfo] = useState<RouteInfo | null>(null);
  const [activeItemRoute, setActiveItemRoute] = useState<{
    id: string;
    title: string;
    locationName: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [itemRouteInfo, setItemRouteInfo] = useState<RouteInfo | null>(null);
  const [activeSeekerPostNav, setActiveSeekerPostNav] = useState<{
    serviceId: string;
    title: string;
    providerName: string;
    providerPhotoUrl: string;
    originLat: number;
    originLng: number;
    originName: string;
    destLat: number;
    destLng: number;
    destName: string;
  } | null>(null);
  const [pickingOwnerDestForService, setPickingOwnerDestForService] = useState<ServiceOffer | null>(null);
  const [seekerPostNavInfo, setSeekerPostNavInfo] = useState<RouteInfo | null>(null);
  const [navRecenterTick, setNavRecenterTick] = useState(0);

  // Tenant & Referrals modal state
  const [showTenantPopup, setShowTenantPopup] = useState(false);
  const [tenantCopied, setTenantCopied] = useState(false);
  const [showReferralsFullScreen, setShowReferralsFullScreen] = useState(false);
  const [referralsSearchQuery, setReferralsSearchQuery] = useState('');
  const [showSeekersFullScreen, setShowSeekersFullScreen] = useState(false);
  const [seekersSearchQuery, setSeekersSearchQuery] = useState('');
  const [seekersTab, setSeekersTab] = useState<'services' | 'seekers' | 'requests' | 'my_services'>('services');
  const [selectedSeekerProvince, setSelectedSeekerProvince] = useState<string>('all');
  const [selectedSeekerLocation, setSelectedSeekerLocation] = useState<string>('all');
  const [showOfferServiceModal, setShowOfferServiceModal] = useState(false);
  const [serviceTitle, setServiceTitle] = useState('');
  const [serviceSkills, setServiceSkills] = useState('');
  const [serviceRate, setServiceRate] = useState('');
  const [serviceLocationQuery, setServiceLocationQuery] = useState('');
  const [serviceLocationResults, setServiceLocationResults] = useState<SearchResult[]>([]);
  const [serviceCoords, setServiceCoords] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [serviceFormError, setServiceFormError] = useState<string | null>(null);
  const [isSubmittingService, setIsSubmittingService] = useState(false);
  const [processingServiceId, setProcessingServiceId] = useState<string | null>(null);
  const [hireTargetService, setHireTargetService] = useState<ServiceOffer | null>(null);
  const [hireDate, setHireDate] = useState(getTodayDateString);
  const [hireTime, setHireTime] = useState(getDefaultTimeString);
  const [hireNote, setHireNote] = useState('');
  const [hireFormError, setHireFormError] = useState<string | null>(null);
  const [isSubmittingHire, setIsSubmittingHire] = useState(false);
  const [processingHireRequestId, setProcessingHireRequestId] = useState<string | null>(null);

  // Country & local currency auto-detection
  const [userCountryCode, setUserCountryCode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('app_country_code');
      if (saved && /^[A-Z]{2}$/.test(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return detectCountryFromBrowser();
  });
  const [userCountryName, setUserCountryName] = useState<string>('');
  const hasDetectedGpsCountryRef = useRef(false);
  const userCurrency = useMemo(() => getCurrencyForCountry(userCountryCode), [userCountryCode]);
  const formatProfitCurrency = (amount: number): string =>
    formatCurrencyAmount(amount, userCurrency, userCountryCode);

  // Rating modal state (post owner or service hirer can complete & rate)
  const [ratingTargetPost, setRatingTargetPost] = useState<LivePost | null>(null);
  const [ratingTargetService, setRatingTargetService] = useState<ServiceOffer | null>(null);
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState<string>('');
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [congratulationInfo, setCongratulationInfo] = useState<{
    role: 'owner' | 'worker';
    contextLabel?: string;
    title: string;
    subtitle: string;
    stars: number;
    comment: string;
    partnerName: string;
  } | null>(null);

  // Create menu & pick-on-map mode
  const [activeOverlay, setActiveOverlay] = useState<CreateMenuSection>(null);
  const [showStartupSplash, setShowStartupSplash] = useState(true);
  const [pickingFor, setPickingFor] = useState<'post' | 'sell' | 'service' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isApplyingPostId, setIsApplyingPostId] = useState<string | null>(null);
  const [isQuickHiringServiceId, setIsQuickHiringServiceId] = useState<string | null>(null);
  const [processingAppId, setProcessingAppId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [deletingListingId, setDeletingListingId] = useState<string | null>(null);
  const [showViewingFormForListingId, setShowViewingFormForListingId] = useState<string | null>(null);
  const [viewingDate, setViewingDate] = useState(getTodayDateString);
  const [viewingTime, setViewingTime] = useState(getDefaultTimeString);
  const [viewingNote, setViewingNote] = useState('');
  const [viewingFormError, setViewingFormError] = useState<string | null>(null);
  const [isSubmittingViewing, setIsSubmittingViewing] = useState(false);
  const [processingViewingId, setProcessingViewingId] = useState<string | null>(null);
  const [confirmBuyListingId, setConfirmBuyListingId] = useState<string | null>(null);
  const [buyNote, setBuyNote] = useState('');
  const [buyingListingId, setBuyingListingId] = useState<string | null>(null);
  const [processingBuyRequestId, setProcessingBuyRequestId] = useState<string | null>(null);
  const [showBuyApplicantsFullScreen, setShowBuyApplicantsFullScreen] = useState(false);
  const [activeBuyChatRequestId, setActiveBuyChatRequestId] = useState<string | null>(null);
  const [buyChatMessagesByReqId, setBuyChatMessagesByReqId] = useState<Record<string, ListingBuyMessage[]>>({});
  const [buyChatInput, setBuyChatInput] = useState('');
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [selectedContactIds, setSelectedContactIds] = useState<Set<string>>(new Set());
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [deletingContactId, setDeletingContactId] = useState<string | null>(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isSendingBuyChat, setIsSendingBuyChat] = useState(false);
  const [buyChatError, setBuyChatError] = useState<string | null>(null);
  const [typingTick, setTypingTick] = useState(0);
  const dismissedBuyFullscreenIdsRef = useRef<Set<string>>(new Set());
  const buyChatEndRef = useRef<HTMLDivElement | null>(null);
  const typingStopTimeoutRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef<{ requestId: string; isTyping: boolean; sentAtMs: number } | null>(null);
  const ackedMessageIdsRef = useRef<Set<string>>(new Set());
  const chatMsgUnsubsRef = useRef<Map<string, () => void>>(new Map());
  const [formError, setFormError] = useState<string | null>(null);
  const [appNotice, setAppNotice] = useState<{
    type: 'error' | 'warning' | 'info' | 'success';
    title: string;
    message: string;
  } | null>(null);
  const [customSelfie, setCustomSelfie] = useState<string>('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('app_sound_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const effectiveSelfie = useMemo(() => {
    if (customSelfie && isSafeImageSrc(customSelfie)) return customSelfie;
    const googleUrl = currentUser?.photoURL ?? '';
    return isSafeImageSrc(googleUrl) ? googleUrl : '';
  }, [customSelfie, currentUser]);

  effectiveSelfieRef.current = effectiveSelfie;

  useEffect(() => {
    try {
      localStorage.setItem('app_sound_enabled', String(soundEnabled));
    } catch {
      // Ignore storage errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    const handleUnlock = () => {
      unlockAudioContext();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  const persistCustomSelfie = (value: string) => {
    setCustomSelfie(value);
    try {
      const storageKey = currentUser ? `app_user_selfie_${currentUser.uid}` : 'app_user_selfie';
      if (value) {
        localStorage.setItem(storageKey, value);
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    try {
      const storageKey = currentUser ? `app_user_selfie_${currentUser.uid}` : 'app_user_selfie';
      const saved = localStorage.getItem(storageKey) ?? '';
      setCustomSelfie(isSafeImageSrc(saved) ? saved : '');
    } catch {
      setCustomSelfie('');
    }
  }, [currentUser]);

  const handleSelfieUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeSelfieToDataUrl(file);
      if (isSafeImageSrc(dataUrl)) {
        persistCustomSelfie(dataUrl);
      }
    } catch (err) {
      console.warn('Selfie processing error:', err);
    }
  };

  const triggerClickSound = () => {
    playClickSound(soundEnabled);
  };

  useEffect(() => {
    if (!showStartupSplash) return;
    const timer = window.setTimeout(() => {
      setShowStartupSplash(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [showStartupSplash]);

  const handleMenuFeatureClick = (action: () => void) => {
    triggerClickSound();
    action();
  };

  // Create Post form fields
  const [postDescription, setPostDescription] = useState('');
  const [postLocationQuery, setPostLocationQuery] = useState('');
  const [postLocationResults, setPostLocationResults] = useState<SearchResult[]>([]);
  const [postCoords, setPostCoords] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [postExperiences, setPostExperiences] = useState('');
  const [postBudget, setPostBudget] = useState('');
  const [postDate, setPostDate] = useState(getTodayDateString);
  const [postTime, setPostTime] = useState(getDefaultTimeString);

  // Sell item form fields
  const [itemTitle, setItemTitle] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemImages, setItemImages] = useState<string[]>([]);
  const [isProcessingItemImages, setIsProcessingItemImages] = useState(false);
  const [selectedListingImageIndex, setSelectedListingImageIndex] = useState(0);
  const [itemLocationQuery, setItemLocationQuery] = useState('');
  const [itemLocationResults, setItemLocationResults] = useState<SearchResult[]>([]);
  const [itemCoords, setItemCoords] = useState<{ lat: number; lng: number; name: string } | null>(null);

  const handleItemImagesSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 4 - itemImages.length);
    if (remainingSlots === 0) {
      setFormError('You can upload up to 4 item images.');
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    setIsProcessingItemImages(true);
    setFormError(null);
    try {
      const processed: string[] = [];
      for (const file of filesToProcess) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await resizeItemImageToDataUrl(file);
        if (isSafeImageSrc(dataUrl)) {
          processed.push(dataUrl);
        }
      }
      if (processed.length > 0) {
        setItemImages((prev) => [...prev, ...processed].slice(0, 4));
      } else {
        setFormError('Could not process selected image(s). Please choose valid photo files.');
      }
      if (files.length > remainingSlots) {
        setFormError('Maximum 4 item images allowed per listing.');
      }
    } catch (err) {
      console.warn('Item image processing error:', err);
      setFormError('One or more images could not be processed. Try smaller photo files.');
    } finally {
      setIsProcessingItemImages(false);
    }
  };

  // Combined view of all posts relevant to map/user
  const allPostsById = useMemo(() => {
    const map = new Map<string, LivePost>();
    publicLivePosts.forEach((p) => map.set(p.id, p));
    ownerPosts.forEach((p) => map.set(p.id, p));
    assignedPosts.forEach((p) => map.set(p.id, p));
    return map;
  }, [publicLivePosts, ownerPosts, assignedPosts]);

  const selectedPost = selectedPostId ? allPostsById.get(selectedPostId) ?? null : null;

  useEffect(() => {
    if (selectedPost && selectedPost.status === 'completed') {
      setSelectedPostId(null);
    }
  }, [selectedPost]);

  // Active navigation post (user has been accepted and post is in_progress)
  const activeNavigationPost = useMemo(() => {
    if (!currentUser) return null;
    return (
      assignedPosts.find(
        (p) => p.status === 'in_progress' && p.assignedUserId === currentUser.uid
      ) ?? null
    );
  }, [assignedPosts, currentUser]);

  // Pending application for current user (waiting for post owner to accept)
  const pendingApplication = useMemo(() => {
    return myApplications.find((a) => a.status === 'pending') ?? null;
  }, [myApplications]);

  // Owner's active in-progress post(s) & pending incoming applications
  const ownerInProgressPosts = useMemo(() => {
    if (!currentUser) return [];
    return ownerPosts.filter(
      (p) => p.authorId === currentUser.uid && p.status === 'in_progress'
    );
  }, [ownerPosts, currentUser]);

  const activeOwnerTrackingPost = useMemo(() => {
    if (ownerInProgressPosts.length === 0) return null;
    if (ownerTrackingPostId) {
      const match = ownerInProgressPosts.find((p) => p.id === ownerTrackingPostId);
      if (match) return match;
    }
    return ownerInProgressPosts[0];
  }, [ownerInProgressPosts, ownerTrackingPostId]);

  const pendingIncomingApps = useMemo(() => {
    return incomingApplications.filter((a) => {
      if (a.status !== 'pending') return false;
      const post = allPostsById.get(a.postId);
      return Boolean(post && post.status === 'live');
    });
  }, [incomingApplications, allPostsById]);

  const liveListingsById = useMemo(() => {
    const map = new Map<string, LiveListing>();
    liveListings.forEach((l) => map.set(l.id, l));
    return map;
  }, [liveListings]);

  const pendingIncomingViewings = useMemo(() => {
    return incomingListingViewings.filter((v) => v.status === 'pending' && liveListingsById.has(v.listingId));
  }, [incomingListingViewings, liveListingsById]);

  const confirmedIncomingViewings = useMemo(() => {
    return incomingListingViewings.filter((v) => v.status === 'confirmed' && liveListingsById.has(v.listingId));
  }, [incomingListingViewings, liveListingsById]);

  const pendingIncomingBuyRequests = useMemo(() => {
    return incomingBuyRequests.filter((r) => r.status === 'pending' && liveListingsById.has(r.listingId));
  }, [incomingBuyRequests, liveListingsById]);

  const myPendingBuyRequests = useMemo(() => {
    return myBuyRequests.filter((r) => r.status === 'pending' && liveListingsById.has(r.listingId));
  }, [myBuyRequests, liveListingsById]);

  const allBuyChatRequests = useMemo(() => {
    const map = new Map<string, ListingBuyRequest>();
    incomingBuyRequests.forEach((r) => map.set(r.id, r));
    myBuyRequests.forEach((r) => map.set(r.id, r));
    const statusWeight = (status: ListingBuyRequest['status']) =>
      status === 'pending' ? 0 : status === 'accepted' ? 1 : 2;
    return Array.from(map.values()).sort((a, b) => {
      const diff = statusWeight(a.status) - statusWeight(b.status);
      if (diff !== 0) return diff;
      return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
    });
  }, [incomingBuyRequests, myBuyRequests]);

  const activeBuyChatRequest = useMemo(() => {
    if (!activeBuyChatRequestId) return null;
    return allBuyChatRequests.find((r) => r.id === activeBuyChatRequestId) ?? null;
  }, [activeBuyChatRequestId, allBuyChatRequests]);

  const buyChatMessages = useMemo(() => {
    if (!activeBuyChatRequest) return [];
    return buyChatMessagesByReqId[activeBuyChatRequest.id] ?? [];
  }, [activeBuyChatRequest, buyChatMessagesByReqId]);

  const myConfirmedViewings = useMemo(() => {
    return myListingViewings.filter((v) => v.status === 'confirmed' && liveListingsById.has(v.listingId));
  }, [myListingViewings, liveListingsById]);

  const allServicesById = useMemo(() => {
    const map = new Map<string, ServiceOffer>();
    publicServices.forEach((s) => map.set(s.id, s));
    myServices.forEach((s) => map.set(s.id, s));
    hirerServices.forEach((s) => map.set(s.id, s));
    return map;
  }, [publicServices, myServices, hirerServices]);

  const selectedService = selectedServiceId ? allServicesById.get(selectedServiceId) ?? null : null;

  const activeNavigationService = useMemo(() => {
    if (!currentUser) return null;
    return (
      myServices.find(
        (s) => s.status === 'in_progress' && s.providerId === currentUser.uid
      ) ?? null
    );
  }, [myServices, currentUser]);

  const pendingServiceHireRequest = useMemo(() => {
    return myServiceHireRequests.find((r) => r.status === 'pending') ?? null;
  }, [myServiceHireRequests]);

  const hirerInProgressServices = useMemo(() => {
    if (!currentUser) return [];
    return hirerServices.filter(
      (s) => s.hiredByUserId === currentUser.uid && s.status === 'in_progress'
    );
  }, [hirerServices, currentUser]);

  const activeHirerTrackingService = useMemo(() => {
    if (hirerInProgressServices.length === 0) return null;
    if (hirerTrackingServiceId) {
      const match = hirerInProgressServices.find((s) => s.id === hirerTrackingServiceId);
      if (match) return match;
    }
    return hirerInProgressServices[0];
  }, [hirerInProgressServices, hirerTrackingServiceId]);

  const pendingIncomingHireRequests = useMemo(() => {
    return incomingServiceHireRequests.filter((r) => {
      if (r.status !== 'pending') return false;
      const srv = allServicesById.get(r.serviceId);
      return !srv || srv.status === 'available';
    });
  }, [incomingServiceHireRequests, allServicesById]);

  const activeIncomingHireRequests = useMemo(() => {
    return incomingServiceHireRequests.filter(
      (r) => r.status === 'pending' || r.status === 'accepted'
    );
  }, [incomingServiceHireRequests]);

  const myHireRequestsByServiceId = useMemo(() => {
    const map = new Map<string, ServiceHireRequest>();
    myServiceHireRequests.forEach((req) => {
      map.set(req.serviceId, req);
    });
    return map;
  }, [myServiceHireRequests]);

  const selectedServiceHireReq = useMemo(() => {
    if (!selectedService || !currentUser) return null;
    return myServiceHireRequests.find((r) => r.serviceId === selectedService.id) ?? null;
  }, [selectedService, currentUser, myServiceHireRequests]);

  const selectedServiceIncomingReqs = useMemo(() => {
    if (
      !selectedService ||
      !currentUser ||
      selectedService.providerId !== currentUser.uid ||
      selectedService.status !== 'available'
    ) {
      return [];
    }
    return incomingServiceHireRequests.filter(
      (r) => r.serviceId === selectedService.id && r.status === 'pending'
    );
  }, [selectedService, currentUser, incomingServiceHireRequests]);

  // User profile average rating (posts + services)
  const averageRating = useMemo(() => {
    const totalCount = myRatings.length + myServiceRatings.length;
    if (totalCount === 0) return null;
    const sum =
      myRatings.reduce((acc, r) => acc + r.stars, 0) +
      myServiceRatings.reduce((acc, r) => acc + r.stars, 0);
    return (sum / totalCount).toFixed(1);
  }, [myRatings, myServiceRatings]);

  // Capture ?ref= tenant referral parameter from URL
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('ref')?.trim();
      if (ref && /^[a-zA-Z0-9_-]{1,128}$/.test(ref)) {
        localStorage.setItem('pending_tenant_ref', ref);
      }
    } catch {
      // Ignore URL/storage errors
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
      if (user) {
        setShowAuthModal(false);
        setAuthError(null);
      } else {
        setOwnerPosts([]);
        setAssignedPosts([]);
        setMyApplications([]);
        setIncomingApplications([]);
        setMyRatings([]);
        setGivenRatings([]);
        setOwnerListings([]);
        setMyListingViewings([]);
        setIncomingListingViewings([]);
        setMyBuyRequests([]);
        setIncomingBuyRequests([]);
        setMyItemOrders([]);
        setSellerItemOrders([]);
        setActiveItemRoute(null);
        setActiveSeekerPostNav(null);
        setPickingOwnerDestForService(null);
        setShowViewingFormForListingId(null);
        setConfirmBuyListingId(null);
        setBuyNote('');
        setCongratulationInfo(null);
        setTenantAccount(null);
        setMyNetworkReferrals([]);
        setMyServices([]);
        setHirerServices([]);
        setMyServiceHireRequests([]);
        setIncomingServiceHireRequests([]);
        setMyServiceRatings([]);
        setGivenServiceRatings([]);
        setSelectedServiceId(null);
        setHirerTrackingServiceId(null);
        setRatingTargetService(null);
        setShowOfferServiceModal(false);
        setHireTargetService(null);
        setShowBuyApplicantsFullScreen(false);
        setActiveBuyChatRequestId(null);
        setBuyChatMessagesByReqId({});
        setBuyChatInput('');
        setContactSearchQuery('');
        setBuyChatError(null);
        setItemImages([]);
        setSelectedListingImageIndex(0);
        ackedMessageIdsRef.current.clear();
        lastTypingSentRef.current = null;
        if (typingStopTimeoutRef.current !== null) {
          window.clearTimeout(typingStopTimeoutRef.current);
          typingStopTimeoutRef.current = null;
        }
        dismissedBuyFullscreenIdsRef.current.clear();
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore listener for all public live posts
  useEffect(() => {
    if (!authReady) return;
    const postsPath = 'posts';
    const postsQuery = query(collection(db, postsPath), where('status', '==', 'live'));

    const unsubscribe = onSnapshot(
      postsQuery,
      (snapshot) => {
        const loaded: LivePost[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parsePostDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setPublicLivePosts(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          postsPath,
          'App:publicLivePostsListener'
        );
        setAppNotice({ type: 'error', title: 'Live Posts Sync Error', message: userMessage });
      }
    );

    return () => unsubscribe();
  }, [authReady]);

  // Real-time listeners for signed-in user's posts, assigned posts, applications, and ratings
  useEffect(() => {
    if (!authReady || !currentUser) return;
    const uid = currentUser.uid;

    const unsubOwnerPosts = onSnapshot(
      query(collection(db, 'posts'), where('authorId', '==', uid)),
      (snapshot) => {
        const loaded: LivePost[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parsePostDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setOwnerPosts(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'posts',
          'App:ownerPostsListener'
        );
        setAppNotice({ type: 'error', title: 'My Posts Sync Error', message: userMessage });
      }
    );

    const unsubAssignedPosts = onSnapshot(
      query(collection(db, 'posts'), where('assignedUserId', '==', uid)),
      (snapshot) => {
        const loaded: LivePost[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parsePostDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setAssignedPosts(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'posts',
          'App:assignedPostsListener'
        );
        setAppNotice({ type: 'error', title: 'Assigned Posts Sync Error', message: userMessage });
      }
    );

    const unsubMyApps = onSnapshot(
      query(collection(db, 'applications'), where('applicantId', '==', uid)),
      (snapshot) => {
        const loaded: PostApplication[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const st = String(d.status ?? 'pending');
          loaded.push({
            id: docSnap.id,
            postId: String(d.postId ?? ''),
            postAuthorId: String(d.postAuthorId ?? ''),
            applicantId: String(d.applicantId ?? ''),
            applicantName: String(d.applicantName ?? 'User'),
            applicantPhotoUrl: String(d.applicantPhotoUrl ?? ''),
            status: st === 'accepted' || st === 'rejected' ? st : 'pending',
            createdAtMs: extractTimestampMs(d.createdAt),
          });
        });
        setMyApplications(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'applications',
          'App:myApplicationsListener'
        );
        setAppNotice({ type: 'error', title: 'Applications Sync Error', message: userMessage });
      }
    );

    let isInitialIncomingApps = true;
    const knownPendingAppIds = new Set<string>();
    const unsubIncomingApps = onSnapshot(
      query(collection(db, 'applications'), where('postAuthorId', '==', uid)),
      (snapshot) => {
        const loaded: PostApplication[] = [];
        let hasNewPendingApplicant = false;
        const nextPendingIds = new Set<string>();

        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const st = String(d.status ?? 'pending');
          const status: PostApplication['status'] =
            st === 'accepted' || st === 'rejected' ? st : 'pending';
          if (status === 'pending') {
            nextPendingIds.add(docSnap.id);
            if (!isInitialIncomingApps && !knownPendingAppIds.has(docSnap.id)) {
              hasNewPendingApplicant = true;
            }
          }
          loaded.push({
            id: docSnap.id,
            postId: String(d.postId ?? ''),
            postAuthorId: String(d.postAuthorId ?? ''),
            applicantId: String(d.applicantId ?? ''),
            applicantName: String(d.applicantName ?? 'User'),
            applicantPhotoUrl: String(d.applicantPhotoUrl ?? ''),
            status,
            createdAtMs: extractTimestampMs(d.createdAt),
          });
        });

        knownPendingAppIds.clear();
        nextPendingIds.forEach((id) => knownPendingAppIds.add(id));
        if (isInitialIncomingApps) {
          isInitialIncomingApps = false;
        } else if (hasNewPendingApplicant) {
          playApplicantAlertSound(soundEnabledRef.current);
        }
        setIncomingApplications(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'applications',
          'App:incomingApplicationsListener'
        );
        setAppNotice({ type: 'error', title: 'Applicant Updates Error', message: userMessage });
      }
    );

    let isInitialRatings = true;
    const knownRatingIds = new Set<string>();
    const unsubRatings = onSnapshot(
      query(collection(db, 'ratings'), where('toUserId', '==', uid)),
      (snapshot) => {
        const loaded: UserRating[] = [];
        let newestRating: UserRating | null = null;
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const ratingObj: UserRating = {
            id: docSnap.id,
            postId: String(d.postId ?? ''),
            fromUserId: String(d.fromUserId ?? ''),
            fromUserName: String(d.fromUserName ?? 'Owner'),
            toUserId: String(d.toUserId ?? ''),
            stars: Number(d.stars ?? 5),
            comment: String(d.comment ?? ''),
            createdAtMs: extractTimestampMs(d.createdAt),
          };
          loaded.push(ratingObj);
          if (!isInitialRatings && !knownRatingIds.has(docSnap.id)) {
            newestRating = ratingObj;
          }
          knownRatingIds.add(docSnap.id);
        });
        if (isInitialRatings) {
          isInitialRatings = false;
        } else if (newestRating) {
          const r: UserRating = newestRating;
          setCongratulationInfo({
            role: 'worker',
            title: 'Congratulations!',
            subtitle: `${r.fromUserName} marked your post completed and gave you a ${r.stars}-star rating!`,
            stars: r.stars,
            comment: r.comment,
            partnerName: r.fromUserName,
          });
          playCelebrationSound(soundEnabledRef.current);
        }
        setMyRatings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'ratings',
          'App:ratingsListener'
        );
        setAppNotice({ type: 'error', title: 'Ratings Sync Error', message: userMessage });
      }
    );

    const unsubGivenRatings = onSnapshot(
      query(collection(db, 'ratings'), where('fromUserId', '==', uid)),
      (snapshot) => {
        const loaded: UserRating[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          loaded.push({
            id: docSnap.id,
            postId: String(d.postId ?? ''),
            fromUserId: String(d.fromUserId ?? ''),
            fromUserName: String(d.fromUserName ?? 'Owner'),
            toUserId: String(d.toUserId ?? ''),
            stars: Number(d.stars ?? 5),
            comment: String(d.comment ?? ''),
            createdAtMs: extractTimestampMs(d.createdAt),
          });
        });
        setGivenRatings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'ratings',
          'App:givenRatingsListener'
        );
        setAppNotice({ type: 'error', title: 'Ratings History Error', message: userMessage });
      }
    );

    const unsubTenant = onSnapshot(
      doc(db, 'tenants', uid),
      (docSnap) => {
        if (docSnap.exists()) {
          const d = docSnap.data();
          setTenantAccount({
            ownerId: String(d.ownerId ?? uid),
            ownerName: String(d.ownerName ?? 'User'),
            referralCode: String(d.referralCode ?? uid),
            tenantSubProfit: Number(d.tenantSubProfit ?? 0),
            userSubProfit: Number(d.userSubProfit ?? 0),
            totalProfit: Number(d.totalProfit ?? 0),
          });
        } else {
          setTenantAccount(null);
        }
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.GET,
          `tenants/${uid}`,
          'App:tenantAccountListener'
        );
        setAppNotice({ type: 'error', title: 'Tenant Profile Sync Error', message: userMessage });
      }
    );

    const unsubReferrals = onSnapshot(
      query(collection(db, 'referrals'), where('referrerId', '==', uid)),
      (snapshot) => {
        const loaded: TenantReferral[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const createdTs = d.createdAt as { toDate?: () => Date } | undefined;
          const joinedDate =
            createdTs && typeof createdTs.toDate === 'function'
              ? createdTs.toDate().toLocaleDateString()
              : '';
          loaded.push({
            id: docSnap.id,
            referrerId: String(d.referrerId ?? ''),
            referredUserId: String(d.referredUserId ?? ''),
            referredUserName: String(d.referredUserName ?? 'User'),
            referredUserPhotoUrl: String(d.referredUserPhotoUrl ?? ''),
            joinedDate,
            createdAtMs: extractTimestampMs(d.createdAt),
          });
        });
        setMyNetworkReferrals(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'referrals',
          'App:referralsListener'
        );
        setAppNotice({ type: 'error', title: 'Referrals Sync Error', message: userMessage });
      }
    );

    // Ensure verified user's Tenant record exists and process any pending ?ref= invite
    void (async () => {
      if (!currentUser.emailVerified) return;
      const ownerName = (
        currentUser.displayName ||
        currentUser.email?.split('@')[0] ||
        'User'
      ).slice(0, 80);

      try {
        const tenantRef = doc(db, 'tenants', uid);
        const existingTenant = await getDoc(tenantRef);
        if (!existingTenant.exists()) {
          await setDoc(tenantRef, {
            ownerId: uid,
            ownerName,
            referralCode: uid,
            tenantSubProfit: 0,
            userSubProfit: 0,
            totalProfit: 0,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.WRITE,
          `tenants/${uid}`,
          'App:tenantInit'
        );
        setAppNotice({ type: 'error', title: 'Tenant Initialization Error', message: userMessage });
      }

      try {
        const pendingRef = localStorage.getItem('pending_tenant_ref')?.trim() ?? '';
        if (pendingRef && pendingRef !== uid && /^[a-zA-Z0-9_-]{1,128}$/.test(pendingRef)) {
          const referralRef = doc(db, 'referrals', uid);
          const existingReferral = await getDoc(referralRef);
          if (!existingReferral.exists()) {
            await setDoc(referralRef, {
              referrerId: pendingRef,
              referredUserId: uid,
              referredUserName: ownerName,
              referredUserPhotoUrl: getHttpsPhotoUrl(currentUser.photoURL),
              createdAt: serverTimestamp(),
            });
          }
          localStorage.removeItem('pending_tenant_ref');
        }
      } catch (err) {
        reportFirestoreError(
          err,
          OperationType.WRITE,
          `referrals/${uid}`,
          'App:referralInit',
          'Unable to apply referral code.'
        );
        try {
          localStorage.removeItem('pending_tenant_ref');
        } catch {
          // Ignore storage cleanup error
        }
      }
    })();

    return () => {
      unsubOwnerPosts();
      unsubAssignedPosts();
      unsubMyApps();
      unsubIncomingApps();
      unsubRatings();
      unsubGivenRatings();
      unsubTenant();
      unsubReferrals();
    };
  }, [authReady, currentUser]);

  // Real-time listeners for signed-in user's item viewings and item orders
  useEffect(() => {
    if (!authReady || !currentUser) return;
    const uid = currentUser.uid;

    const parseViewing = (id: string, d: Record<string, unknown>): ListingViewing => {
      const st = String(d.status ?? 'pending');
      return {
        id,
        listingId: String(d.listingId ?? ''),
        listingTitle: String(d.listingTitle ?? 'Item'),
        sellerId: String(d.sellerId ?? ''),
        sellerName: String(d.sellerName ?? 'Seller'),
        buyerId: String(d.buyerId ?? ''),
        buyerName: String(d.buyerName ?? 'Buyer'),
        buyerPhotoUrl: String(d.buyerPhotoUrl ?? ''),
        viewDate: String(d.viewDate ?? ''),
        viewTime: String(d.viewTime ?? ''),
        note: String(d.note ?? ''),
        status: st === 'confirmed' || st === 'declined' ? st : 'pending',
        createdAtMs: extractTimestampMs(d.createdAt),
      };
    };

    const parseOrder = (id: string, d: Record<string, unknown>): ItemOrder => ({
      id,
      listingId: String(d.listingId ?? ''),
      listingTitle: String(d.listingTitle ?? 'Item'),
      price: String(d.price ?? ''),
      sellerId: String(d.sellerId ?? ''),
      sellerName: String(d.sellerName ?? 'Seller'),
      buyerId: String(d.buyerId ?? ''),
      buyerName: String(d.buyerName ?? 'Buyer'),
      buyerPhotoUrl: String(d.buyerPhotoUrl ?? ''),
      locationName: String(d.locationName ?? ''),
      lat: Number(d.lat ?? 0),
      lng: Number(d.lng ?? 0),
      status: 'purchased',
      createdAtMs: extractTimestampMs(d.createdAt),
    });

    const parseBuyRequest = (id: string, d: Record<string, unknown>): ListingBuyRequest => {
      const st = String(d.status ?? 'pending');
      return {
        id,
        listingId: String(d.listingId ?? ''),
        listingTitle: String(d.listingTitle ?? 'Item'),
        price: String(d.price ?? ''),
        sellerId: String(d.sellerId ?? ''),
        sellerName: String(d.sellerName ?? 'Seller'),
        buyerId: String(d.buyerId ?? ''),
        buyerName: String(d.buyerName ?? 'Buyer'),
        buyerPhotoUrl: String(d.buyerPhotoUrl ?? ''),
        note: String(d.note ?? ''),
        status: st === 'accepted' || st === 'declined' ? st : 'pending',
        sellerTyping: Boolean(d.sellerTyping),
        sellerTypingAtMs: extractTimestampMs(d.sellerTypingAt),
        buyerTyping: Boolean(d.buyerTyping),
        buyerTypingAtMs: extractTimestampMs(d.buyerTypingAt),
        createdAtMs: extractTimestampMs(d.createdAt),
      };
    };

    const unsubMyViewings = onSnapshot(
      query(collection(db, 'listingViewings'), where('buyerId', '==', uid)),
      (snapshot) => {
        const loaded: ListingViewing[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parseViewing(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setMyListingViewings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'listingViewings',
          'App:myListingViewingsListener'
        );
        setAppNotice({ type: 'error', title: 'Viewing Requests Sync Error', message: userMessage });
      }
    );

    let isInitialIncomingViewings = true;
    const knownPendingViewingIds = new Set<string>();
    const unsubIncomingViewings = onSnapshot(
      query(collection(db, 'listingViewings'), where('sellerId', '==', uid)),
      (snapshot) => {
        const loaded: ListingViewing[] = [];
        let hasNewPendingViewing = false;
        const nextPendingIds = new Set<string>();

        snapshot.forEach((docSnap) => {
          const item = parseViewing(docSnap.id, docSnap.data() as Record<string, unknown>);
          loaded.push(item);
          if (item.status === 'pending') {
            nextPendingIds.add(item.id);
            if (!isInitialIncomingViewings && !knownPendingViewingIds.has(item.id)) {
              hasNewPendingViewing = true;
            }
          }
        });

        knownPendingViewingIds.clear();
        nextPendingIds.forEach((id) => knownPendingViewingIds.add(id));
        if (isInitialIncomingViewings) {
          isInitialIncomingViewings = false;
        } else if (hasNewPendingViewing) {
          playApplicantAlertSound(soundEnabledRef.current);
        }
        setIncomingListingViewings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'listingViewings',
          'App:incomingListingViewingsListener'
        );
        setAppNotice({ type: 'error', title: 'Seller Viewings Sync Error', message: userMessage });
      }
    );

    const unsubMyBuyRequests = onSnapshot(
      query(collection(db, 'listingBuyRequests'), where('buyerId', '==', uid)),
      (snapshot) => {
        const loaded: ListingBuyRequest[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parseBuyRequest(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setMyBuyRequests(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'listingBuyRequests',
          'App:myBuyRequestsListener'
        );
        setAppNotice({ type: 'error', title: 'Buy Requests Sync Error', message: userMessage });
      }
    );

    let isInitialIncomingBuyReqs = true;
    const knownPendingBuyIds = new Set<string>();
    const unsubIncomingBuyRequests = onSnapshot(
      query(collection(db, 'listingBuyRequests'), where('sellerId', '==', uid)),
      (snapshot) => {
        const loaded: ListingBuyRequest[] = [];
        let hasNewPendingBuy = false;
        const nextPendingIds = new Set<string>();

        snapshot.forEach((docSnap) => {
          const item = parseBuyRequest(docSnap.id, docSnap.data() as Record<string, unknown>);
          loaded.push(item);
          if (item.status === 'pending') {
            nextPendingIds.add(item.id);
            if (!isInitialIncomingBuyReqs && !knownPendingBuyIds.has(item.id)) {
              hasNewPendingBuy = true;
            }
          }
        });

        knownPendingBuyIds.clear();
        nextPendingIds.forEach((id) => knownPendingBuyIds.add(id));
        if (isInitialIncomingBuyReqs) {
          isInitialIncomingBuyReqs = false;
        } else if (hasNewPendingBuy) {
          playApplicantAlertSound(soundEnabledRef.current);
        }
        setIncomingBuyRequests(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'listingBuyRequests',
          'App:incomingBuyRequestsListener'
        );
        setAppNotice({ type: 'error', title: 'Buy Applicants Sync Error', message: userMessage });
      }
    );

    const unsubMyOrders = onSnapshot(
      query(collection(db, 'itemOrders'), where('buyerId', '==', uid)),
      (snapshot) => {
        const loaded: ItemOrder[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parseOrder(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setMyItemOrders(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'itemOrders',
          'App:myItemOrdersListener'
        );
        setAppNotice({ type: 'error', title: 'Purchases Sync Error', message: userMessage });
      }
    );

    const unsubSellerOrders = onSnapshot(
      query(collection(db, 'itemOrders'), where('sellerId', '==', uid)),
      (snapshot) => {
        const loaded: ItemOrder[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parseOrder(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setSellerItemOrders(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'itemOrders',
          'App:sellerItemOrdersListener'
        );
        setAppNotice({ type: 'error', title: 'Sales Sync Error', message: userMessage });
      }
    );

    const unsubOwnerListings = onSnapshot(
      query(collection(db, 'listings'), where('sellerId', '==', uid)),
      (snapshot) => {
        const loaded: LiveListing[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          const st = String(data.status ?? 'live');
          loaded.push({
            id: docSnap.id,
            sellerId: String(data.sellerId ?? ''),
            sellerName: String(data.sellerName ?? 'Seller'),
            sellerPhotoUrl: String(data.sellerPhotoUrl ?? ''),
            imageUrls: parseSafeImageUrls(data.imageUrls),
            title: String(data.title ?? ''),
            price: String(data.price ?? ''),
            details: String(data.details ?? ''),
            locationName: String(data.locationName ?? ''),
            lat: Number(data.lat ?? 0),
            lng: Number(data.lng ?? 0),
            status: st === 'sold' ? 'sold' : 'live',
            buyerId: data.buyerId ? String(data.buyerId) : undefined,
            buyerName: data.buyerName ? String(data.buyerName) : undefined,
            buyerPhotoUrl: data.buyerPhotoUrl ? String(data.buyerPhotoUrl) : undefined,
            createdAtMs: extractTimestampMs(data.createdAt),
          });
        });
        setOwnerListings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'listings',
          'App:ownerListingsListener'
        );
        setAppNotice({ type: 'error', title: 'My Listings History Error', message: userMessage });
      }
    );

    const unsubMyServices = onSnapshot(
      query(collection(db, 'services'), where('providerId', '==', uid)),
      (snapshot) => {
        const loaded: ServiceOffer[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parseServiceDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        loaded.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setMyServices(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'services',
          'App:myServicesListener'
        );
        setAppNotice({ type: 'error', title: 'My Services Sync Error', message: userMessage });
      }
    );

    const unsubMyHireRequests = onSnapshot(
      query(collection(db, 'serviceHireRequests'), where('hirerId', '==', uid)),
      (snapshot) => {
        const loaded: ServiceHireRequest[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(
            parseServiceHireRequestDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
          );
        });
        loaded.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setMyServiceHireRequests(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'serviceHireRequests',
          'App:myHireRequestsListener'
        );
        setAppNotice({ type: 'error', title: 'Hire Requests Sync Error', message: userMessage });
      }
    );

    let isInitialIncomingHireReqs = true;
    const knownPendingHireIds = new Set<string>();
    const unsubIncomingHireRequests = onSnapshot(
      query(collection(db, 'serviceHireRequests'), where('providerId', '==', uid)),
      (snapshot) => {
        const loaded: ServiceHireRequest[] = [];
        let hasNewPendingHire = false;
        const nextPendingIds = new Set<string>();

        snapshot.forEach((docSnap) => {
          const item = parseServiceHireRequestDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          );
          loaded.push(item);
          if (item.status === 'pending') {
            nextPendingIds.add(item.id);
            if (!isInitialIncomingHireReqs && !knownPendingHireIds.has(item.id)) {
              hasNewPendingHire = true;
            }
          }
        });

        knownPendingHireIds.clear();
        nextPendingIds.forEach((id) => knownPendingHireIds.add(id));
        if (isInitialIncomingHireReqs) {
          isInitialIncomingHireReqs = false;
        } else if (hasNewPendingHire) {
          playApplicantAlertSound(soundEnabledRef.current);
        }
        loaded.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setIncomingServiceHireRequests(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'serviceHireRequests',
          'App:incomingHireRequestsListener'
        );
        setAppNotice({ type: 'error', title: 'Service Bookings Sync Error', message: userMessage });
      }
    );

    const unsubHirerServices = onSnapshot(
      query(collection(db, 'services'), where('hiredByUserId', '==', uid)),
      (snapshot) => {
        const loaded: ServiceOffer[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parseServiceDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        loaded.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setHirerServices(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'services',
          'App:hirerServicesListener'
        );
        setAppNotice({ type: 'error', title: 'Hired Services Sync Error', message: userMessage });
      }
    );

    let isInitialServiceRatings = true;
    const knownServiceRatingIds = new Set<string>();
    const unsubServiceRatings = onSnapshot(
      query(collection(db, 'serviceRatings'), where('toUserId', '==', uid)),
      (snapshot) => {
        const loaded: ServiceRating[] = [];
        let newestRating: ServiceRating | null = null;
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const ratingObj: ServiceRating = {
            id: docSnap.id,
            serviceId: String(d.serviceId ?? ''),
            fromUserId: String(d.fromUserId ?? ''),
            fromUserName: String(d.fromUserName ?? 'Client'),
            toUserId: String(d.toUserId ?? ''),
            stars: Number(d.stars ?? 5),
            comment: String(d.comment ?? ''),
            createdAtMs: extractTimestampMs(d.createdAt),
          };
          loaded.push(ratingObj);
          if (!isInitialServiceRatings && !knownServiceRatingIds.has(docSnap.id)) {
            newestRating = ratingObj;
          }
          knownServiceRatingIds.add(docSnap.id);
        });
        if (isInitialServiceRatings) {
          isInitialServiceRatings = false;
        } else if (newestRating) {
          const r: ServiceRating = newestRating;
          setCongratulationInfo({
            role: 'worker',
            contextLabel: 'Service Completed',
            title: 'Congratulations!',
            subtitle: `${r.fromUserName} marked your service completed and gave you a ${r.stars}-star rating!`,
            stars: r.stars,
            comment: r.comment,
            partnerName: r.fromUserName,
          });
          playCelebrationSound(soundEnabledRef.current);
        }
        setMyServiceRatings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'serviceRatings',
          'App:serviceRatingsListener'
        );
        setAppNotice({ type: 'error', title: 'Service Ratings Sync Error', message: userMessage });
      }
    );

    const unsubGivenServiceRatings = onSnapshot(
      query(collection(db, 'serviceRatings'), where('fromUserId', '==', uid)),
      (snapshot) => {
        const loaded: ServiceRating[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          loaded.push({
            id: docSnap.id,
            serviceId: String(d.serviceId ?? ''),
            fromUserId: String(d.fromUserId ?? ''),
            fromUserName: String(d.fromUserName ?? 'Client'),
            toUserId: String(d.toUserId ?? ''),
            stars: Number(d.stars ?? 5),
            comment: String(d.comment ?? ''),
            createdAtMs: extractTimestampMs(d.createdAt),
          });
        });
        setGivenServiceRatings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          'serviceRatings',
          'App:givenServiceRatingsListener'
        );
        setAppNotice({ type: 'error', title: 'Service Rating History Error', message: userMessage });
      }
    );

    return () => {
      unsubMyViewings();
      unsubIncomingViewings();
      unsubMyBuyRequests();
      unsubIncomingBuyRequests();
      unsubMyOrders();
      unsubSellerOrders();
      unsubOwnerListings();
      unsubMyServices();
      unsubHirerServices();
      unsubMyHireRequests();
      unsubIncomingHireRequests();
      unsubServiceRatings();
      unsubGivenServiceRatings();
    };
  }, [authReady, currentUser]);

  // Real-time Firestore listener for all live listings on the map
  useEffect(() => {
    if (!authReady) return;
    const listingsPath = 'listings';
    const listingsQuery = query(collection(db, listingsPath), where('status', '==', 'live'));

    const unsubscribe = onSnapshot(
      listingsQuery,
      (snapshot) => {
        const loaded: LiveListing[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          loaded.push({
            id: docSnap.id,
            sellerId: String(data.sellerId ?? ''),
            sellerName: String(data.sellerName ?? 'Seller'),
            sellerPhotoUrl: String(data.sellerPhotoUrl ?? ''),
            imageUrls: parseSafeImageUrls(data.imageUrls),
            title: String(data.title ?? ''),
            price: String(data.price ?? ''),
            details: String(data.details ?? ''),
            locationName: String(data.locationName ?? ''),
            lat: Number(data.lat ?? 0),
            lng: Number(data.lng ?? 0),
            status: 'live',
          });
        });
        setLiveListings(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          listingsPath,
          'App:liveListingsListener'
        );
        setAppNotice({ type: 'error', title: 'Listings Sync Error', message: userMessage });
      }
    );

    return () => unsubscribe();
  }, [authReady]);

  // Real-time Firestore listener for all public available services (Seekers on the map & in Seekers view)
  useEffect(() => {
    if (!authReady) return;
    const servicesPath = 'services';
    const servicesQuery = query(
      collection(db, servicesPath),
      where('status', 'in', ['available', 'paused', 'in_progress', 'completed'])
    );

    const unsubscribe = onSnapshot(
      servicesQuery,
      (snapshot) => {
        const loaded: ServiceOffer[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(parseServiceDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        loaded.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setPublicServices(loaded);
      },
      (error) => {
        const { userMessage } = reportFirestoreError(
          error,
          OperationType.LIST,
          servicesPath,
          'App:publicServicesListener'
        );
        setAppNotice({ type: 'error', title: 'Services Sync Error', message: userMessage });
      }
    );

    return () => unsubscribe();
  }, [authReady]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapRef.current) return;

    const defaultLat = 51.505;
    const defaultLng = -0.09;

    const map = L.map(mapRef.current, {
      zoomControl: false,
      attributionControl: false,
    }).setView([defaultLat, defaultLng], 13);

    mapInstanceRef.current = map;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const accuracy = position.coords.accuracy;
          setUserCoords({ lat, lng, accuracy });
          updateUserLocation(lat, lng, accuracy, map, true);
        },
        (err) => {
          console.warn('Geolocation error:', err.message);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Auto-detect user's country & currency from GPS once coordinates resolve
  useEffect(() => {
    if (!userCoords || hasDetectedGpsCountryRef.current) return;
    hasDetectedGpsCountryRef.current = true;
    let cancelled = false;
    void reverseGeocodeCountryCode(userCoords.lat, userCoords.lng).then((res) => {
      if (cancelled || !res?.countryCode) return;
      setUserCountryCode(res.countryCode);
      if (res.countryName) {
        setUserCountryName(res.countryName);
      }
      try {
        localStorage.setItem('app_country_code', res.countryCode);
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userCoords]);

  // Direct accepted applicant straight to the map view on acceptance
  useEffect(() => {
    const nextId = activeNavigationPost?.id ?? null;
    if (nextId && prevActiveNavPostIdRef.current !== nextId) {
      setActiveOverlay(null);
      setPickingFor(null);
      setShowTenantPopup(false);
      setShowReferralsFullScreen(false);
      setShowSeekersFullScreen(false);
      setShowOfferServiceModal(false);
      setHireTargetService(null);
      setSelectedListing(null);
      setSelectedServiceId(null);
      setSelectedPostId(null);
      lastSyncedCoordsRef.current = null;
    }
    prevActiveNavPostIdRef.current = nextId;
  }, [activeNavigationPost]);

  // Direct service provider straight to the map view once hire request is accepted
  useEffect(() => {
    const nextId = activeNavigationService?.id ?? null;
    if (nextId && prevActiveNavServiceIdRef.current !== nextId) {
      setActiveOverlay(null);
      setPickingFor(null);
      setShowTenantPopup(false);
      setShowReferralsFullScreen(false);
      setShowSeekersFullScreen(false);
      setShowOfferServiceModal(false);
      setHireTargetService(null);
      setSelectedListing(null);
      setSelectedPostId(null);
      setSelectedServiceId(null);
      lastSyncedServiceCoordsRef.current = null;
    }
    prevActiveNavServiceIdRef.current = nextId;
  }, [activeNavigationService]);

  const activeNavPostId = activeNavigationPost?.id ?? null;
  const activeNavServiceId = activeNavigationService?.id ?? null;
  const activeSeekerPostNavId = activeSeekerPostNav?.serviceId ?? null;
  const isLiveNavigating = Boolean(activeNavPostId || activeNavServiceId || activeSeekerPostNavId);

  // Watch live GPS while accepted user or service provider is navigating to destination
  useEffect(() => {
    if (!isLiveNavigating || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracy = position.coords.accuracy;
        setUserCoords({ lat, lng, accuracy });
        if (mapInstanceRef.current) {
          updateUserLocation(lat, lng, accuracy, mapInstanceRef.current, false);
        }
      },
      (err) => {
        console.warn('Navigation GPS watch error:', err.message);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 3000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isLiveNavigating]);

  // Publish accepted user's live GPS coordinates to Firestore so the post owner sees them en route
  useEffect(() => {
    if (!activeNavigationPost || !currentUser || !currentUser.emailVerified || !userCoords) return;
    if (activeNavigationPost.assignedUserId !== currentUser.uid || activeNavigationPost.status !== 'in_progress') {
      return;
    }

    const { lat, lng } = userCoords;
    const now = Date.now();
    const prev = lastSyncedCoordsRef.current;
    if (
      prev &&
      prev.postId === activeNavigationPost.id &&
      now - prev.time < 1500 &&
      Math.abs(prev.lat - lat) < 0.00002 &&
      Math.abs(prev.lng - lng) < 0.00002
    ) {
      return;
    }

    lastSyncedCoordsRef.current = { postId: activeNavigationPost.id, lat, lng, time: now };
    const postId = activeNavigationPost.id;

    void (async () => {
      try {
        await updateDoc(doc(db, 'posts', postId), {
          assignedUserLat: lat,
          assignedUserLng: lng,
          assignedUserUpdatedAt: serverTimestamp(),
        });
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          try {
            const snap = await getDocFromServer(doc(db, 'posts', postId));
            if (snap.exists()) {
              const data = snap.data() as Record<string, unknown>;
              if (data.status === 'in_progress' && data.assignedUserId === currentUser.uid) {
                const { userMessage } = reportFirestoreError(
                  err,
                  OperationType.UPDATE,
                  `posts/${postId}`,
                  'App:liveLocationSync'
                );
                setAppNotice({ type: 'error', title: 'Location Share Error', message: userMessage });
              }
            }
          } catch (checkErr) {
            reportFirestoreError(
              checkErr,
              OperationType.GET,
              `posts/${postId}`,
              'App:liveLocationSyncCheck'
            );
          }
        } else {
          const { userMessage } = reportFirestoreError(
            err,
            OperationType.UPDATE,
            `posts/${postId}`,
            'App:liveLocationSync'
          );
          setAppNotice({ type: 'warning', title: 'GPS Sync Delayed', message: userMessage });
        }
      }
    })();
  }, [activeNavigationPost, currentUser, userCoords]);

  // Draw & update live navigation route with road arrows from seeker location to owner destination (Posts)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!activeNavigationPost) {
      if (routeLayerGroupRef.current) {
        map.removeLayer(routeLayerGroupRef.current);
        routeLayerGroupRef.current = null;
      }
      if (navDestMarkerRef.current) {
        map.removeLayer(navDestMarkerRef.current);
        navDestMarkerRef.current = null;
      }
      lastFittedNavPostIdRef.current = null;
      setRouteInfo(null);
      return;
    }

    const originLat =
      userCoords?.lat ?? activeNavigationPost.assignedUserLat ?? map.getCenter().lat;
    const originLng =
      userCoords?.lng ?? activeNavigationPost.assignedUserLng ?? map.getCenter().lng;
    const destLat = activeNavigationPost.lat;
    const destLng = activeNavigationPost.lng;

    const controller = new AbortController();

    void (async () => {
      try {
        const info = await fetchNavigationRoute(
          originLat,
          originLng,
          destLat,
          destLng,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setRouteInfo(info);
        renderRouteWithRoadArrows(map, routeLayerGroupRef, info.coordinates, '#2563eb');

        const destIcon = buildOwnerDestinationIcon('#10b981', 'Owner Destination');

        if (navDestMarkerRef.current) {
          navDestMarkerRef.current.setLatLng([destLat, destLng]);
          navDestMarkerRef.current.setIcon(destIcon);
        } else {
          navDestMarkerRef.current = L.marker([destLat, destLng], { icon: destIcon }).addTo(map);
        }

        if (lastFittedNavPostIdRef.current !== activeNavigationPost.id) {
          lastFittedNavPostIdRef.current = activeNavigationPost.id;
          const bounds = L.latLngBounds(info.coordinates);
          map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn('Navigation route error:', err);
        }
      }
    })();

    return () => controller.abort();
  }, [activeNavigationPost, userCoords, navRecenterTick]);

  // Draw & update live tracking markers & road-arrow route on the post owner's map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!activeOwnerTrackingPost) {
      if (ownerRouteLayerGroupRef.current) {
        map.removeLayer(ownerRouteLayerGroupRef.current);
        ownerRouteLayerGroupRef.current = null;
      }
      if (ownerWorkerMarkerRef.current) {
        map.removeLayer(ownerWorkerMarkerRef.current);
        ownerWorkerMarkerRef.current = null;
      }
      if (ownerDestMarkerRef.current) {
        map.removeLayer(ownerDestMarkerRef.current);
        ownerDestMarkerRef.current = null;
      }
      lastFittedOwnerPostKeyRef.current = null;
      setOwnerRouteInfo(null);
      return;
    }

    const destLat = activeOwnerTrackingPost.lat;
    const destLng = activeOwnerTrackingPost.lng;

    const ownerDestIcon = buildOwnerDestinationIcon('#e11d48', 'Owner Destination');

    if (ownerDestMarkerRef.current) {
      ownerDestMarkerRef.current.setLatLng([destLat, destLng]);
      ownerDestMarkerRef.current.setIcon(ownerDestIcon);
    } else {
      ownerDestMarkerRef.current = L.marker([destLat, destLng], { icon: ownerDestIcon }).addTo(map);
    }

    const workerLat = activeOwnerTrackingPost.assignedUserLat;
    const workerLng = activeOwnerTrackingPost.assignedUserLng;

    if (workerLat === null || workerLng === null) {
      if (ownerWorkerMarkerRef.current) {
        map.removeLayer(ownerWorkerMarkerRef.current);
        ownerWorkerMarkerRef.current = null;
      }
      if (ownerRouteLayerGroupRef.current) {
        map.removeLayer(ownerRouteLayerGroupRef.current);
        ownerRouteLayerGroupRef.current = null;
      }
      setOwnerRouteInfo(null);

      const destKey = `${activeOwnerTrackingPost.id}:dest`;
      if (
        lastFittedOwnerPostKeyRef.current !== destKey &&
        lastFittedOwnerPostKeyRef.current !== `${activeOwnerTrackingPost.id}:route`
      ) {
        lastFittedOwnerPostKeyRef.current = destKey;
        map.setView([destLat, destLng], 15, { animate: true });
      }
      return;
    }

    const workerIcon = buildAssignedWorkerIcon(
      activeOwnerTrackingPost.assignedUserPhotoUrl,
      activeOwnerTrackingPost.assignedUserName
    );
    if (ownerWorkerMarkerRef.current) {
      ownerWorkerMarkerRef.current.setLatLng([workerLat, workerLng]);
      ownerWorkerMarkerRef.current.setIcon(workerIcon);
    } else {
      ownerWorkerMarkerRef.current = L.marker([workerLat, workerLng], {
        icon: workerIcon,
        zIndexOffset: 900,
      }).addTo(map);
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const info = await fetchNavigationRoute(
          workerLat,
          workerLng,
          destLat,
          destLng,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setOwnerRouteInfo(info);
        renderRouteWithRoadArrows(map, ownerRouteLayerGroupRef, info.coordinates, '#10b981');

        const routeKey = `${activeOwnerTrackingPost.id}:route`;
        if (lastFittedOwnerPostKeyRef.current !== routeKey) {
          lastFittedOwnerPostKeyRef.current = routeKey;
          const bounds = L.latLngBounds(info.coordinates);
          map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn('Owner tracking route error:', err);
        }
      }
    })();

    return () => controller.abort();
  }, [activeOwnerTrackingPost, navRecenterTick]);

  // Publish service provider's live GPS coordinates while service is in_progress
  useEffect(() => {
    if (!activeNavigationService || !currentUser || !currentUser.emailVerified || !userCoords) return;
    if (activeNavigationService.providerId !== currentUser.uid || activeNavigationService.status !== 'in_progress') {
      return;
    }

    const { lat, lng } = userCoords;
    const now = Date.now();
    const prev = lastSyncedServiceCoordsRef.current;
    if (
      prev &&
      prev.serviceId === activeNavigationService.id &&
      now - prev.time < 1500 &&
      Math.abs(prev.lat - lat) < 0.00002 &&
      Math.abs(prev.lng - lng) < 0.00002
    ) {
      return;
    }

    lastSyncedServiceCoordsRef.current = { serviceId: activeNavigationService.id, lat, lng, time: now };
    const serviceId = activeNavigationService.id;

    void (async () => {
      try {
        await updateDoc(doc(db, 'services', serviceId), {
          providerLat: lat,
          providerLng: lng,
          providerUpdatedAt: serverTimestamp(),
        });
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          try {
            const snap = await getDocFromServer(doc(db, 'services', serviceId));
            if (snap.exists()) {
              const data = snap.data() as Record<string, unknown>;
              if (data.status === 'in_progress' && data.providerId === currentUser.uid) {
                const { userMessage } = reportFirestoreError(
                  err,
                  OperationType.UPDATE,
                  `services/${serviceId}`,
                  'App:serviceLiveLocationSync'
                );
                setAppNotice({ type: 'error', title: 'Location Share Error', message: userMessage });
              }
            }
          } catch (checkErr) {
            reportFirestoreError(
              checkErr,
              OperationType.GET,
              `services/${serviceId}`,
              'App:serviceLiveLocationSyncCheck'
            );
          }
        } else {
          const { userMessage } = reportFirestoreError(
            err,
            OperationType.UPDATE,
            `services/${serviceId}`,
            'App:serviceLiveLocationSync'
          );
          setAppNotice({ type: 'warning', title: 'GPS Sync Delayed', message: userMessage });
        }
      }
    })();
  }, [activeNavigationService, currentUser, userCoords]);

  // Draw & update live navigation route with road arrows from seeker location to owner destination (Seekers)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!activeNavigationService) {
      if (serviceNavLayerGroupRef.current) {
        map.removeLayer(serviceNavLayerGroupRef.current);
        serviceNavLayerGroupRef.current = null;
      }
      if (serviceNavSeekerMarkerRef.current) {
        map.removeLayer(serviceNavSeekerMarkerRef.current);
        serviceNavSeekerMarkerRef.current = null;
      }
      if (serviceNavDestMarkerRef.current) {
        map.removeLayer(serviceNavDestMarkerRef.current);
        serviceNavDestMarkerRef.current = null;
      }
      lastFittedNavServiceIdRef.current = null;
      setServiceNavRouteInfo(null);
      return;
    }

    const destLat =
      activeNavigationService.hirerLat ?? userCoords?.lat ?? activeNavigationService.lat;
    const destLng =
      activeNavigationService.hirerLng ?? userCoords?.lng ?? activeNavigationService.lng;

    const navKey = `srv:${activeNavigationService.id}`;
    if (userCoords && navStartCoordsRef.current?.key !== navKey) {
      navStartCoordsRef.current = { key: navKey, lat: userCoords.lat, lng: userCoords.lng };
    }
    const userMovedSinceStart =
      Boolean(
        userCoords &&
          navStartCoordsRef.current?.key === navKey &&
          haversineDistanceMeters(
            userCoords.lat,
            userCoords.lng,
            navStartCoordsRef.current.lat,
            navStartCoordsRef.current.lng
          ) > 3
      );

    const hasLiveUserOrigin = Boolean(
      userCoords &&
        (userMovedSinceStart ||
          haversineDistanceMeters(userCoords.lat, userCoords.lng, destLat, destLng) > 35)
    );
    const hasLiveProviderOrigin = Boolean(
      activeNavigationService.providerLat !== null &&
        activeNavigationService.providerLng !== null &&
        haversineDistanceMeters(
          activeNavigationService.providerLat,
          activeNavigationService.providerLng,
          destLat,
          destLng
        ) > 15
    );

    const originLat = hasLiveUserOrigin && userCoords
      ? userCoords.lat
      : hasLiveProviderOrigin && activeNavigationService.providerLat !== null
      ? activeNavigationService.providerLat
      : activeNavigationService.lat;
    const originLng = hasLiveUserOrigin && userCoords
      ? userCoords.lng
      : hasLiveProviderOrigin && activeNavigationService.providerLng !== null
      ? activeNavigationService.providerLng
      : activeNavigationService.lng;

    const isUsingLiveSeekerOrigin =
      haversineDistanceMeters(originLat, originLng, activeNavigationService.lat, activeNavigationService.lng) > 15;
    const seekerPostIcon = buildSeekerPostOriginIcon(
      activeNavigationService.providerPhotoUrl,
      activeNavigationService.providerName,
      isUsingLiveSeekerOrigin ? 'Seeker' : 'Seeker Post'
    );
    if (serviceNavSeekerMarkerRef.current) {
      serviceNavSeekerMarkerRef.current.setLatLng([originLat, originLng]);
      serviceNavSeekerMarkerRef.current.setIcon(seekerPostIcon);
    } else {
      serviceNavSeekerMarkerRef.current = L.marker([originLat, originLng], {
        icon: seekerPostIcon,
        zIndexOffset: 900,
      }).addTo(map);
    }

    const controller = new AbortController();

    void (async () => {
      try {
        const info = await fetchNavigationRoute(
          originLat,
          originLng,
          destLat,
          destLng,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setServiceNavRouteInfo(info);
        renderRouteWithRoadArrows(map, serviceNavLayerGroupRef, info.coordinates, '#0891b2');

        const destIcon = buildOwnerDestinationIcon('#10b981', 'Owner Destination');

        if (serviceNavDestMarkerRef.current) {
          serviceNavDestMarkerRef.current.setLatLng([destLat, destLng]);
          serviceNavDestMarkerRef.current.setIcon(destIcon);
        } else {
          serviceNavDestMarkerRef.current = L.marker([destLat, destLng], { icon: destIcon }).addTo(map);
        }

        if (lastFittedNavServiceIdRef.current !== activeNavigationService.id) {
          lastFittedNavServiceIdRef.current = activeNavigationService.id;
          const bounds = L.latLngBounds(info.coordinates);
          map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn('Service navigation route error:', err);
        }
      }
    })();

    return () => controller.abort();
  }, [activeNavigationService, userCoords, navRecenterTick]);

  // Draw & update live tracking markers & road-arrow route from seeker post to owner destination on owner's map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!activeHirerTrackingService) {
      if (hirerRouteLayerGroupRef.current) {
        map.removeLayer(hirerRouteLayerGroupRef.current);
        hirerRouteLayerGroupRef.current = null;
      }
      if (hirerProviderMarkerRef.current) {
        map.removeLayer(hirerProviderMarkerRef.current);
        hirerProviderMarkerRef.current = null;
      }
      if (hirerDestMarkerRef.current) {
        map.removeLayer(hirerDestMarkerRef.current);
        hirerDestMarkerRef.current = null;
      }
      lastFittedHirerServiceKeyRef.current = null;
      setHirerRouteInfo(null);
      return;
    }

    const destLat = activeHirerTrackingService.hirerLat ?? activeHirerTrackingService.lat;
    const destLng = activeHirerTrackingService.hirerLng ?? activeHirerTrackingService.lng;

    const hirerDestIcon = buildOwnerDestinationIcon('#0891b2', 'Owner Destination');

    if (hirerDestMarkerRef.current) {
      hirerDestMarkerRef.current.setLatLng([destLat, destLng]);
      hirerDestMarkerRef.current.setIcon(hirerDestIcon);
    } else {
      hirerDestMarkerRef.current = L.marker([destLat, destLng], { icon: hirerDestIcon }).addTo(map);
    }

    const provLat =
      activeHirerTrackingService.providerLat ?? activeHirerTrackingService.lat;
    const provLng =
      activeHirerTrackingService.providerLng ?? activeHirerTrackingService.lng;

    const isSeekerMoving =
      haversineDistanceMeters(
        provLat,
        provLng,
        activeHirerTrackingService.lat,
        activeHirerTrackingService.lng
      ) > 15;
    const providerIcon = buildSeekerPostOriginIcon(
      activeHirerTrackingService.providerPhotoUrl,
      activeHirerTrackingService.providerName,
      isSeekerMoving ? 'Seeker' : 'Seeker Post'
    );
    if (hirerProviderMarkerRef.current) {
      hirerProviderMarkerRef.current.setLatLng([provLat, provLng]);
      hirerProviderMarkerRef.current.setIcon(providerIcon);
    } else {
      hirerProviderMarkerRef.current = L.marker([provLat, provLng], {
        icon: providerIcon,
        zIndexOffset: 900,
      }).addTo(map);
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const info = await fetchNavigationRoute(
          provLat,
          provLng,
          destLat,
          destLng,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setHirerRouteInfo(info);
        renderRouteWithRoadArrows(map, hirerRouteLayerGroupRef, info.coordinates, '#10b981');

        const routeKey = `${activeHirerTrackingService.id}:route`;
        if (lastFittedHirerServiceKeyRef.current !== routeKey) {
          lastFittedHirerServiceKeyRef.current = routeKey;
          const bounds = L.latLngBounds(info.coordinates);
          map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn('Hirer tracking route error:', err);
        }
      }
    })();

    return () => controller.abort();
  }, [activeHirerTrackingService, navRecenterTick]);

  // Draw road-arrow route to selected item viewing/pickup owner destination
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (!activeItemRoute || activeNavigationPost || activeOwnerTrackingPost || activeNavigationService || activeHirerTrackingService) {
      if (itemRouteLayerGroupRef.current) {
        map.removeLayer(itemRouteLayerGroupRef.current);
        itemRouteLayerGroupRef.current = null;
      }
      if (itemDestMarkerRef.current) {
        map.removeLayer(itemDestMarkerRef.current);
        itemDestMarkerRef.current = null;
      }
      lastFittedItemRouteIdRef.current = null;
      setItemRouteInfo(null);
      return;
    }

    const originLat = userCoords?.lat ?? map.getCenter().lat;
    const originLng = userCoords?.lng ?? map.getCenter().lng;
    const controller = new AbortController();

    void (async () => {
      try {
        const info = await fetchNavigationRoute(
          originLat,
          originLng,
          activeItemRoute.lat,
          activeItemRoute.lng,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setItemRouteInfo(info);
        renderRouteWithRoadArrows(map, itemRouteLayerGroupRef, info.coordinates, '#059669');

        const destIcon = buildOwnerDestinationIcon('#059669', 'Owner Destination');

        if (itemDestMarkerRef.current) {
          itemDestMarkerRef.current.setLatLng([activeItemRoute.lat, activeItemRoute.lng]);
          itemDestMarkerRef.current.setIcon(destIcon);
        } else {
          itemDestMarkerRef.current = L.marker([activeItemRoute.lat, activeItemRoute.lng], {
            icon: destIcon,
          }).addTo(map);
        }

        if (lastFittedItemRouteIdRef.current !== activeItemRoute.id) {
          lastFittedItemRouteIdRef.current = activeItemRoute.id;
          const bounds = L.latLngBounds(info.coordinates);
          map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn('Item route error:', err);
        }
      }
    })();

    return () => controller.abort();
  }, [activeItemRoute, activeNavigationPost, activeOwnerTrackingPost, activeNavigationService, activeHirerTrackingService, userCoords, navRecenterTick]);

  // Draw road-arrow route from any Seeker Post to Owner Destination
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (
      !activeSeekerPostNav ||
      activeNavigationPost ||
      activeOwnerTrackingPost ||
      activeNavigationService ||
      activeHirerTrackingService
    ) {
      if (seekerPostNavLayerGroupRef.current) {
        map.removeLayer(seekerPostNavLayerGroupRef.current);
        seekerPostNavLayerGroupRef.current = null;
      }
      if (seekerPostNavOriginMarkerRef.current) {
        map.removeLayer(seekerPostNavOriginMarkerRef.current);
        seekerPostNavOriginMarkerRef.current = null;
      }
      if (seekerPostNavDestMarkerRef.current) {
        map.removeLayer(seekerPostNavDestMarkerRef.current);
        seekerPostNavDestMarkerRef.current = null;
      }
      lastFittedSeekerPostNavKeyRef.current = null;
      setSeekerPostNavInfo(null);
      return;
    }

    const liveSrv = allServicesById.get(activeSeekerPostNav.serviceId);
    const navKey = `postnav:${activeSeekerPostNav.serviceId}`;
    if (userCoords && navStartCoordsRef.current?.key !== navKey) {
      navStartCoordsRef.current = { key: navKey, lat: userCoords.lat, lng: userCoords.lng };
    }
    const isCurrentUserSeeker = Boolean(currentUser && liveSrv?.providerId === currentUser.uid);
    const seekerMovedLocally = Boolean(
      isCurrentUserSeeker &&
        userCoords &&
        navStartCoordsRef.current?.key === navKey &&
        haversineDistanceMeters(
          userCoords.lat,
          userCoords.lng,
          navStartCoordsRef.current.lat,
          navStartCoordsRef.current.lng
        ) > 3
    );

    const originLat =
      seekerMovedLocally && userCoords
        ? userCoords.lat
        : liveSrv &&
          liveSrv.providerLat !== null &&
          liveSrv.providerLng !== null &&
          haversineDistanceMeters(
            liveSrv.providerLat,
            liveSrv.providerLng,
            activeSeekerPostNav.destLat,
            activeSeekerPostNav.destLng
          ) > 15
        ? liveSrv.providerLat
        : activeSeekerPostNav.originLat;
    const originLng =
      seekerMovedLocally && userCoords
        ? userCoords.lng
        : liveSrv &&
          liveSrv.providerLat !== null &&
          liveSrv.providerLng !== null &&
          haversineDistanceMeters(
            liveSrv.providerLat,
            liveSrv.providerLng,
            activeSeekerPostNav.destLat,
            activeSeekerPostNav.destLng
          ) > 15
        ? liveSrv.providerLng
        : activeSeekerPostNav.originLng;

    const isMoving =
      haversineDistanceMeters(
        originLat,
        originLng,
        activeSeekerPostNav.originLat,
        activeSeekerPostNav.originLng
      ) > 15;
    const originIcon = buildSeekerPostOriginIcon(
      activeSeekerPostNav.providerPhotoUrl,
      activeSeekerPostNav.providerName,
      isMoving ? 'Seeker' : 'Seeker Post'
    );
    if (seekerPostNavOriginMarkerRef.current) {
      seekerPostNavOriginMarkerRef.current.setLatLng([originLat, originLng]);
      seekerPostNavOriginMarkerRef.current.setIcon(originIcon);
    } else {
      seekerPostNavOriginMarkerRef.current = L.marker([originLat, originLng], {
        icon: originIcon,
        zIndexOffset: 900,
      }).addTo(map);
    }

    const destIcon = buildOwnerDestinationIcon('#10b981', 'Owner Destination');
    if (seekerPostNavDestMarkerRef.current) {
      seekerPostNavDestMarkerRef.current.setLatLng([
        activeSeekerPostNav.destLat,
        activeSeekerPostNav.destLng,
      ]);
      seekerPostNavDestMarkerRef.current.setIcon(destIcon);
    } else {
      seekerPostNavDestMarkerRef.current = L.marker(
        [activeSeekerPostNav.destLat, activeSeekerPostNav.destLng],
        { icon: destIcon, zIndexOffset: 920 }
      ).addTo(map);
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const info = await fetchNavigationRoute(
          originLat,
          originLng,
          activeSeekerPostNav.destLat,
          activeSeekerPostNav.destLng,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setSeekerPostNavInfo(info);
        renderRouteWithRoadArrows(map, seekerPostNavLayerGroupRef, info.coordinates, '#0891b2');

        const routeKey = `${activeSeekerPostNav.serviceId}:${activeSeekerPostNav.destLat.toFixed(5)},${activeSeekerPostNav.destLng.toFixed(5)}`;
        if (lastFittedSeekerPostNavKeyRef.current !== routeKey) {
          lastFittedSeekerPostNavKeyRef.current = routeKey;
          const bounds = L.latLngBounds(info.coordinates);
          map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.warn('Seeker post navigation route error:', err);
        }
      }
    })();

    return () => controller.abort();
  }, [
    activeSeekerPostNav,
    activeNavigationPost,
    activeOwnerTrackingPost,
    activeNavigationService,
    activeHirerTrackingService,
    allServicesById,
    currentUser,
    userCoords,
    navRecenterTick,
  ]);

  // Toggle Satellite / Street View
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const newLayer = isSatellite
      ? L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19 }
        )
      : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
        });

    newLayer.addTo(map);
    tileLayerRef.current = newLayer;
  }, [isSatellite]);

  // Keep map user location marker avatar synced when selfie or user changes
  useEffect(() => {
    if (userMarkerRef.current) {
      userMarkerRef.current.setIcon(buildUserLocationIcon(effectiveSelfie));
    }
  }, [effectiveSelfie]);

  // Sync live post markers onto the map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const visibleMapPosts = publicLivePosts.filter((p) => p.status === 'live');
    const activeIds = new Set(visibleMapPosts.map((p) => p.id));
    postMarkersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        postMarkersRef.current.delete(id);
      }
    });

    visibleMapPosts.forEach((post) => {
      const displayPhoto =
        currentUser && post.authorId === currentUser.uid && effectiveSelfie
          ? effectiveSelfie
          : post.authorPhotoUrl;
      const safePhoto = displayPhoto && isSafeImageSrc(displayPhoto) ? displayPhoto : '';

      const postIcon = L.divIcon({
        className: 'custom-live-post-marker',
        html: `
          <div style="
            display: flex;
            align-items: center;
            gap: 4px;
            background: #e11d48;
            color: #ffffff;
            border: 1.5px solid #ffffff;
            border-radius: 9999px;
            padding: ${safePhoto ? '2px 7px 2px 2px' : '2px 8px'};
            font-family: sans-serif;
            font-size: 10px;
            font-weight: 700;
            box-shadow: 0 3px 9px rgba(0,0,0,0.35);
            white-space: nowrap;
            transform: translate(-50%, -100%);
          ">
            ${
              safePhoto
                ? `<img src="${escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" style="width:16px;height:16px;border-radius:50%;object-fit:cover;border:1px solid #ffffff;display:block;" />`
                : ''
            }
            <span>${escapeHtml(post.budget)}</span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const existingMarker = postMarkersRef.current.get(post.id);
      if (existingMarker) {
        existingMarker.setLatLng([post.lat, post.lng]);
        existingMarker.setIcon(postIcon);
        return;
      }

      const marker = L.marker([post.lat, post.lng], { icon: postIcon }).addTo(map);
      marker.on('click', () => {
        setSelectedListing(null);
        setSelectedServiceId(null);
        setSelectedPostId(post.id);
      });
      postMarkersRef.current.set(post.id, marker);
    });
  }, [publicLivePosts, currentUser, effectiveSelfie]);

  // Sync live listing markers onto the map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const activeIds = new Set(liveListings.map((l) => l.id));
    listingMarkersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        listingMarkersRef.current.delete(id);
      }
    });

    liveListings.forEach((listing) => {
      const displayPhoto =
        currentUser && listing.sellerId === currentUser.uid && effectiveSelfie
          ? effectiveSelfie
          : listing.sellerPhotoUrl;
      const primaryItemPhoto =
        listing.imageUrls && listing.imageUrls.length > 0 && isSafeImageSrc(listing.imageUrls[0])
          ? listing.imageUrls[0]
          : '';
      const markerPhoto = primaryItemPhoto || displayPhoto;
      const safePhoto = markerPhoto && isSafeImageSrc(markerPhoto) ? markerPhoto : '';

      const listingIcon = L.divIcon({
        className: 'custom-live-listing-marker',
        html: `
          <div style="
            display: flex;
            align-items: center;
            gap: 4px;
            background: #059669;
            color: #ffffff;
            border: 1.5px solid #ffffff;
            border-radius: 9999px;
            padding: ${safePhoto ? '2px 7px 2px 2px' : '2px 8px'};
            font-family: sans-serif;
            font-size: 10px;
            font-weight: 700;
            box-shadow: 0 3px 9px rgba(0,0,0,0.35);
            white-space: nowrap;
            transform: translate(-50%, -100%);
          ">
            ${
              safePhoto
                ? `<img src="${escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" style="width:16px;height:16px;border-radius:50%;object-fit:cover;border:1px solid #ffffff;display:block;" />`
                : ''
            }
            <span>${escapeHtml(listing.price)}</span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const existingMarker = listingMarkersRef.current.get(listing.id);
      if (existingMarker) {
        existingMarker.setLatLng([listing.lat, listing.lng]);
        existingMarker.setIcon(listingIcon);
        return;
      }

      const marker = L.marker([listing.lat, listing.lng], { icon: listingIcon }).addTo(map);
      marker.on('click', () => {
        setSelectedPostId(null);
        setSelectedServiceId(null);
        setSelectedListing(listing);
      });
      listingMarkersRef.current.set(listing.id, marker);
    });
  }, [liveListings, currentUser, effectiveSelfie]);

  // Sync live Seekers (offered services) markers onto the map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const activeIds = new Set(publicServices.map((s) => s.id));
    serviceMarkersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        serviceMarkersRef.current.delete(id);
      }
    });

    publicServices.forEach((srv) => {
      const displayPhoto =
        currentUser && srv.providerId === currentUser.uid && effectiveSelfie
          ? effectiveSelfie
          : srv.providerPhotoUrl;
      const safePhoto = displayPhoto && isSafeImageSrc(displayPhoto) ? displayPhoto : '';
      const shortTitle = srv.title.length > 14 ? `${srv.title.slice(0, 14)}…` : srv.title;

       const statusBadge = srv.customStatus
         ? srv.customStatus
         : srv.status === 'in_progress'
         ? 'Busy'
         : srv.status === 'paused'
         ? 'Paused'
         : srv.status === 'completed'
         ? 'Completed'
         : '';
       const tradeMeta = getSeekerTradeMeta(srv.title, srv.skills);
       const badgeAccent =
         srv.status === 'in_progress'
           ? '#d97706'
           : srv.status === 'paused'
           ? '#64748b'
           : srv.status === 'completed'
           ? '#059669'
           : '#0891b2';

      const serviceIcon = L.divIcon({
        className: 'custom-live-service-marker',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
            <div style="
              display: flex;
              align-items: center;
              gap: 5px;
              background: #ffffff;
              color: #0f172a;
              border: 2px solid ${badgeAccent};
              border-radius: 9999px;
              padding: 3px 8px 3px 4px;
              font-family: sans-serif;
              font-size: 10px;
              font-weight: 700;
              box-shadow: 0 4px 12px rgba(0,0,0,0.28);
              white-space: nowrap;
            ">
              ${
                safePhoto
                  ? `<div style="position:relative;width:18px;height:18px;flex-shrink:0;">
                      <img src="${escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" style="width:18px;height:18px;border-radius:50%;object-fit:cover;border:1px solid ${badgeAccent};display:block;" />
                      <span style="position:absolute;bottom:-2px;right:-2px;width:10px;height:10px;border-radius:50%;background:${badgeAccent};color:#ffffff;display:flex;align-items:center;justify-content:center;border:1px solid #ffffff;">
                        <svg width="6" height="6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
                      </span>
                    </div>`
                  : `<span style="width:18px;height:18px;border-radius:50%;background:${badgeAccent};color:#ffffff;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${SEEKER_LOGO_SVG.replace('width="16" height="16"', 'width="11" height="11"')}</span>`
              }
              <span style="color:${badgeAccent};display:flex;align-items:center;">${tradeMeta.svgIcon}</span>
              <span>${escapeHtml(shortTitle)} • <span style="color:#047857;">${escapeHtml(srv.rate)}</span>${statusBadge ? ` • <span style="color:${badgeAccent};">${escapeHtml(statusBadge)}</span>` : ''}</span>
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:5px solid ${badgeAccent};margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const existingMarker = serviceMarkersRef.current.get(srv.id);
      if (existingMarker) {
        existingMarker.setLatLng([srv.lat, srv.lng]);
        existingMarker.setIcon(serviceIcon);
        return;
      }

      const marker = L.marker([srv.lat, srv.lng], { icon: serviceIcon }).addTo(map);
      marker.on('click', () => {
        triggerClickSound();
        setSelectedPostId(null);
        setSelectedListing(null);
        setSelectedServiceId(srv.id);
      });
      serviceMarkersRef.current.set(srv.id, marker);
    });
  }, [publicServices, currentUser, effectiveSelfie]);

  // Handle "Pick on Map" clicks for post/sell location
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !pickingFor) return;

    const handleMapPick = async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const locationName = await reverseGeocode(lat, lng);

      if (pickingFor === 'post') {
        setPostCoords({ lat, lng, name: locationName });
        setPostLocationQuery(locationName);
        setPostLocationResults([]);
        setActiveOverlay('post');
      } else if (pickingFor === 'sell') {
        setItemCoords({ lat, lng, name: locationName });
        setItemLocationQuery(locationName);
        setItemLocationResults([]);
        setActiveOverlay('sell');
      } else {
        setServiceCoords({ lat, lng, name: locationName });
        setServiceLocationQuery(locationName);
        setServiceLocationResults([]);
        setShowSeekersFullScreen(true);
        setShowOfferServiceModal(true);
      }
      setPickingFor(null);
    };

    map.on('click', handleMapPick);
    return () => {
      map.off('click', handleMapPick);
    };
  }, [pickingFor]);

  // Handle "Pick Owner Destination on Map" clicks when starting navigation from a Seeker Post
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !pickingOwnerDestForService) return;

    const handlePickOwnerDestination = async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const srv = pickingOwnerDestForService;
      const destName = await reverseGeocode(lat, lng);
      lastFittedSeekerPostNavKeyRef.current = null;
      setNavRecenterTick((n) => n + 1);
      setActiveItemRoute(null);
      setActiveSeekerPostNav({
        serviceId: srv.id,
        title: srv.title,
        providerName: srv.providerName,
        providerPhotoUrl: srv.providerPhotoUrl,
        originLat: srv.lat,
        originLng: srv.lng,
        originName: srv.locationName,
        destLat: lat,
        destLng: lng,
        destName,
      });
      setPickingOwnerDestForService(null);
    };

    map.on('click', handlePickOwnerDestination);
    return () => {
      map.off('click', handlePickOwnerDestination);
    };
  }, [pickingOwnerDestForService]);

  const handleStartSeekerPostNavigation = (srv: ServiceOffer) => {
    triggerClickSound();
    setShowSeekersFullScreen(false);
    setActiveOverlay(null);
    setSelectedServiceId(null);
    setSelectedPostId(null);
    setSelectedListing(null);
    setActiveItemRoute(null);

    if (activeNavigationService && activeNavigationService.id === srv.id) {
      lastFittedNavServiceIdRef.current = null;
      setNavRecenterTick((n) => n + 1);
      return;
    }

    if (activeHirerTrackingService && activeHirerTrackingService.id === srv.id) {
      setHirerTrackingServiceId(srv.id);
      lastFittedHirerServiceKeyRef.current = null;
      setNavRecenterTick((n) => n + 1);
      return;
    }

    const hasValidHirerDest =
      typeof srv.hirerLat === 'number' &&
      typeof srv.hirerLng === 'number' &&
      haversineDistanceMeters(srv.lat, srv.lng, srv.hirerLat, srv.hirerLng) > 35;

    if (hasValidHirerDest && srv.hirerLat !== null && srv.hirerLng !== null) {
      lastFittedSeekerPostNavKeyRef.current = null;
      setNavRecenterTick((n) => n + 1);
      setActiveSeekerPostNav({
        serviceId: srv.id,
        title: srv.title,
        providerName: srv.providerName,
        providerPhotoUrl: srv.providerPhotoUrl,
        originLat: srv.lat,
        originLng: srv.lng,
        originName: srv.locationName,
        destLat: srv.hirerLat,
        destLng: srv.hirerLng,
        destName: `${srv.hiredByUserName || 'Owner'} Destination`,
      });
      return;
    }

    if (
      userCoords &&
      haversineDistanceMeters(srv.lat, srv.lng, userCoords.lat, userCoords.lng) > 35
    ) {
      lastFittedSeekerPostNavKeyRef.current = null;
      setNavRecenterTick((n) => n + 1);
      setActiveSeekerPostNav({
        serviceId: srv.id,
        title: srv.title,
        providerName: srv.providerName,
        providerPhotoUrl: srv.providerPhotoUrl,
        originLat: srv.lat,
        originLng: srv.lng,
        originName: srv.locationName,
        destLat: userCoords.lat,
        destLng: userCoords.lng,
        destName: 'Owner Destination',
      });
      return;
    }

    setPickingOwnerDestForService(srv);
    mapInstanceRef.current?.setView([srv.lat, srv.lng], 14, { animate: true });
  };

  // Close top search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const updateUserLocation = (
    lat: number,
    lng: number,
    accuracy: number,
    map: L.Map,
    shouldPan: boolean
  ) => {
    const customIcon = buildUserLocationIcon(effectiveSelfieRef.current);

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([lat, lng]);
      userMarkerRef.current.setIcon(customIcon);
    } else {
      userMarkerRef.current = L.marker([lat, lng], { icon: customIcon }).addTo(map);
    }

    if (circleRef.current) {
      circleRef.current.setLatLng([lat, lng]);
      circleRef.current.setRadius(accuracy);
    } else {
      circleRef.current = L.circle([lat, lng], {
        radius: accuracy,
        color: '#3b82f6',
        fillColor: '#3b82f6',
        fillOpacity: 0.15,
        weight: 1,
      }).addTo(map);
    }

    if (shouldPan) {
      map.setView([lat, lng], 15, { animate: true });
    }
  };

  // Top bar OpenStreetMap search
  const runSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }

    topSearchAbortRef.current?.abort();
    const controller = new AbortController();
    topSearchAbortRef.current = controller;

    setIsSearching(true);
    try {
      const data = await searchLocations(trimmed, 5, controller.signal);
      setSearchResults(data);
      setHasSearched(true);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setSearchResults([]);
        setHasSearched(true);
      }
    } finally {
      if (topSearchAbortRef.current === controller) {
        setIsSearching(false);
      }
    }
  };

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    void runSearch(searchQuery);
  };

  useEffect(() => {
    if (!searchFocused || !searchQuery.trim()) return;
    const timer = setTimeout(() => {
      void runSearch(searchQuery);
    }, 450);
    return () => clearTimeout(timer);
  }, [searchQuery, searchFocused]);

  const selectLocation = (result: SearchResult) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    const map = mapInstanceRef.current;

    if (!map) return;

    map.setView([lat, lon], 16, { animate: true });

    const searchPinIcon = L.divIcon({
      className: 'custom-search-marker',
      html: `
        <div style="
          display: flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          background: #2563eb;
          border: 2.5px solid #ffffff;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 4px 10px rgba(0,0,0,0.35);
        ">
          <div style="
            width: 8px;
            height: 8px;
            background: #ffffff;
            border-radius: 50%;
            transform: rotate(45deg);
          "></div>
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 30],
    });

    if (searchMarkerRef.current) {
      searchMarkerRef.current.setLatLng([lat, lon]);
    } else {
      searchMarkerRef.current = L.marker([lat, lon], { icon: searchPinIcon }).addTo(map);
    }

    searchMarkerRef.current
      .bindPopup(
        `<div style="font-size: 12px; font-weight: 500; color: #0f172a;">${escapeHtml(result.display_name)}</div>`
      )
      .openPopup();

    setSearchResults([]);
    setHasSearched(false);
    setSearchQuery(result.display_name.split(',')[0]);
    setSearchFocused(false);
  };

  // Debounced form location search for Create Post
  useEffect(() => {
    if (activeOverlay !== 'post' || postCoords !== null) return;
    const trimmed = postLocationQuery.trim();
    if (trimmed.length < 2) {
      setPostLocationResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await searchLocations(trimmed, 4, controller.signal);
        setPostLocationResults(data);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setPostLocationResults([]);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [postLocationQuery, activeOverlay, postCoords]);

  // Debounced form location search for Sell item
  useEffect(() => {
    if (activeOverlay !== 'sell' || itemCoords !== null) return;
    const trimmed = itemLocationQuery.trim();
    if (trimmed.length < 2) {
      setItemLocationResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await searchLocations(trimmed, 4, controller.signal);
        setItemLocationResults(data);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setItemLocationResults([]);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [itemLocationQuery, activeOverlay, itemCoords]);

  // Debounced form location search for Offer Service
  useEffect(() => {
    if (!showOfferServiceModal || serviceCoords !== null) return;
    const trimmed = serviceLocationQuery.trim();
    if (trimmed.length < 2) {
      setServiceLocationResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await searchLocations(trimmed, 4, controller.signal);
        setServiceLocationResults(data);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setServiceLocationResults([]);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [serviceLocationQuery, showOfferServiceModal, serviceCoords]);

  const useMyLocationForForm = async (target: 'post' | 'sell' | 'service') => {
    if (target === 'service') {
      setServiceFormError(null);
    } else {
      setFormError(null);
    }
    const applyCoords = async (lat: number, lng: number) => {
      const name = await reverseGeocode(lat, lng);
      if (target === 'post') {
        setPostCoords({ lat, lng, name });
        setPostLocationQuery(name);
        setPostLocationResults([]);
      } else if (target === 'sell') {
        setItemCoords({ lat, lng, name });
        setItemLocationQuery(name);
        setItemLocationResults([]);
      } else {
        setServiceCoords({ lat, lng, name });
        setServiceLocationQuery(name);
        setServiceLocationResults([]);
      }
    };

    if (userCoords) {
      await applyCoords(userCoords.lat, userCoords.lng);
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          setUserCoords({ lat: latitude, lng: longitude, accuracy });
          if (mapInstanceRef.current) {
            updateUserLocation(latitude, longitude, accuracy, mapInstanceRef.current, true);
          }
          await applyCoords(latitude, longitude);
        },
        () => {
          const msg = 'Could not access GPS. Search an address or pick on the map.';
          if (target === 'service') {
            setServiceFormError(msg);
          } else {
            setFormError(msg);
          }
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsAuthSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setShowAuthModal(false);
    } catch (err) {
      const { errorCode, errorMessage } = extractErrorDetails(err);
      recordToErrorConsole({
        service: 'Firebase Auth',
        errorCode,
        errorMessage,
        operation: 'signInWithPopup',
        path: null,
        sourceComponent: 'App:handleGoogleSignIn',
      });
      const friendly = formatUserFriendlyError(err, 'Google sign-in failed. Please try again.');
      setAuthError(friendly);
      setAppNotice({ type: 'error', title: 'Sign-In Error', message: friendly });
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleManualAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const email = authEmail.trim();
    if (!email) {
      setAuthError('Please enter your email address.');
      return;
    }
    if (!authPassword) {
      setAuthError('Please enter your password.');
      return;
    }

    if (authMode === 'signup') {
      const displayName = authName.trim().slice(0, 80);
      if (!displayName) {
        setAuthError('Please enter your full name.');
        return;
      }
      if (authPassword.length < 6) {
        setAuthError('Password must be at least 6 characters long.');
        return;
      }

      setIsAuthSubmitting(true);
      try {
        const credential = await createUserWithEmailAndPassword(auth, email, authPassword);
        try {
          await updateProfile(credential.user, { displayName });
          await credential.user.reload();
        } catch (profileErr) {
          const { errorCode, errorMessage } = extractErrorDetails(profileErr);
          recordToErrorConsole({
            service: 'Firebase Auth',
            errorCode,
            errorMessage,
            operation: 'updateProfile',
            path: null,
            sourceComponent: 'App:handleManualAuthSubmit',
          });
        }

        setCurrentUser(auth.currentUser ?? credential.user);
        setIsEmailVerified(Boolean((auth.currentUser ?? credential.user).emailVerified));
        setAuthPassword('');
        setShowAuthModal(false);

        try {
          await sendEmailVerification(credential.user);
          setAppNotice({
            type: 'info',
            title: 'Account Created — Verify Email',
            message: `We sent a verification link to ${email}. Click the link in your email to unlock posting, applying, buying, and referrals.`,
          });
        } catch (verifyErr) {
          const { errorCode, errorMessage } = extractErrorDetails(verifyErr);
          recordToErrorConsole({
            service: 'Firebase Auth',
            errorCode,
            errorMessage,
            operation: 'sendEmailVerification',
            path: null,
            sourceComponent: 'App:handleManualAuthSubmit',
          });
          setAppNotice({
            type: 'warning',
            title: 'Account Created',
            message: 'Account created, but verification email could not be sent right now. You can resend it from Profile.',
          });
        }
      } catch (err) {
        const { errorCode, errorMessage } = extractErrorDetails(err);
        recordToErrorConsole({
          service: 'Firebase Auth',
          errorCode,
          errorMessage,
          operation: 'createUserWithEmailAndPassword',
          path: null,
          sourceComponent: 'App:handleManualAuthSubmit',
        });
        const friendly = formatUserFriendlyError(err, 'Could not create your account. Please try again.');
        setAuthError(friendly);
        setAppNotice({ type: 'error', title: 'Sign-Up Error', message: friendly });
      } finally {
        setIsAuthSubmitting(false);
      }
      return;
    }

    setIsAuthSubmitting(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email, authPassword);
      setIsEmailVerified(Boolean(credential.user.emailVerified));
      setAuthPassword('');
      setShowAuthModal(false);
      if (!credential.user.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Not Verified Yet',
          message: 'You are signed in. Open Profile to verify your email so you can create posts, apply, buy, or use referrals.',
        });
      }
    } catch (err) {
      const { errorCode, errorMessage } = extractErrorDetails(err);
      recordToErrorConsole({
        service: 'Firebase Auth',
        errorCode,
        errorMessage,
        operation: 'signInWithEmailAndPassword',
        path: null,
        sourceComponent: 'App:handleManualAuthSubmit',
      });
      const friendly = formatUserFriendlyError(err, 'Sign-in failed. Please check your email and password.');
      setAuthError(friendly);
      setAppNotice({ type: 'error', title: 'Sign-In Error', message: friendly });
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError(null);
    const email = authEmail.trim();
    if (!email) {
      setAuthError('Enter your email address above first to reset your password.');
      return;
    }
    setIsAuthSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setAppNotice({
        type: 'success',
        title: 'Password Reset Sent',
        message: `Password reset instructions were sent to ${email}.`,
      });
    } catch (err) {
      const { errorCode, errorMessage } = extractErrorDetails(err);
      recordToErrorConsole({
        service: 'Firebase Auth',
        errorCode,
        errorMessage,
        operation: 'sendPasswordResetEmail',
        path: null,
        sourceComponent: 'App:handlePasswordReset',
      });
      const friendly = formatUserFriendlyError(err, 'Could not send password reset email.');
      setAuthError(friendly);
      setAppNotice({ type: 'error', title: 'Password Reset Error', message: friendly });
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    if (!auth.currentUser || isSendingVerification) return;
    setIsSendingVerification(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setAppNotice({
        type: 'info',
        title: 'Verification Email Sent',
        message: `Check ${auth.currentUser.email || 'your inbox'} (and spam folder) for your verification link.`,
      });
    } catch (err) {
      const { errorCode, errorMessage } = extractErrorDetails(err);
      recordToErrorConsole({
        service: 'Firebase Auth',
        errorCode,
        errorMessage,
        operation: 'sendEmailVerification',
        path: null,
        sourceComponent: 'App:handleResendVerificationEmail',
      });
      setAppNotice({
        type: 'error',
        title: 'Verification Email Failed',
        message: formatUserFriendlyError(err, 'Could not send verification email. Please try again shortly.'),
      });
    } finally {
      setIsSendingVerification(false);
    }
  };

  const handleRefreshVerificationStatus = async () => {
    if (!auth.currentUser || isRefreshingVerification) return;
    setIsRefreshingVerification(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const updatedUser = auth.currentUser;
      const verified = Boolean(updatedUser?.emailVerified);
      setIsEmailVerified(verified);
      setCurrentUser(updatedUser);

      if (verified && updatedUser) {
        const uid = updatedUser.uid;
        const ownerName = (
          updatedUser.displayName ||
          updatedUser.email?.split('@')[0] ||
          'User'
        ).slice(0, 80);

        try {
          const tenantRef = doc(db, 'tenants', uid);
          const existingTenant = await getDoc(tenantRef);
          if (!existingTenant.exists()) {
            await setDoc(tenantRef, {
              ownerId: uid,
              ownerName,
              referralCode: uid,
              tenantSubProfit: 0,
              userSubProfit: 0,
              totalProfit: 0,
              createdAt: serverTimestamp(),
            });
          }
        } catch (tenantErr) {
          reportFirestoreError(
            tenantErr,
            OperationType.WRITE,
            `tenants/${uid}`,
            'App:handleRefreshVerificationStatus'
          );
        }

        try {
          const pendingRef = localStorage.getItem('pending_tenant_ref')?.trim() ?? '';
          if (pendingRef && pendingRef !== uid && /^[a-zA-Z0-9_-]{1,128}$/.test(pendingRef)) {
            const referralRef = doc(db, 'referrals', uid);
            const existingReferral = await getDoc(referralRef);
            if (!existingReferral.exists()) {
              await setDoc(referralRef, {
                referrerId: pendingRef,
                referredUserId: uid,
                referredUserName: ownerName,
                referredUserPhotoUrl: getHttpsPhotoUrl(updatedUser.photoURL),
                createdAt: serverTimestamp(),
              });
            }
            localStorage.removeItem('pending_tenant_ref');
          }
        } catch (refErr) {
          reportFirestoreError(
            refErr,
            OperationType.WRITE,
            `referrals/${uid}`,
            'App:handleRefreshVerificationStatus'
          );
        }

        setAppNotice({
          type: 'success',
          title: 'Email Verified',
          message: 'Your email is verified! You now have full access to post, apply, buy, and use referrals.',
        });
      } else {
        setAppNotice({
          type: 'warning',
          title: 'Not Verified Yet',
          message: 'We have not detected email verification yet. Click the link in your email, then tap "I\'ve Verified" again.',
        });
      }
    } catch (err) {
      const { errorCode, errorMessage } = extractErrorDetails(err);
      recordToErrorConsole({
        service: 'Firebase Auth',
        errorCode,
        errorMessage,
        operation: 'reload',
        path: null,
        sourceComponent: 'App:handleRefreshVerificationStatus',
      });
      setAppNotice({
        type: 'error',
        title: 'Verification Check Failed',
        message: formatUserFriendlyError(err, 'Could not refresh verification status. Please try again.'),
      });
    } finally {
      setIsRefreshingVerification(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveOverlay(null);
      setShowTenantPopup(false);
      setShowReferralsFullScreen(false);
      setSelectedPostId(null);
      setSelectedListing(null);
      setRatingTargetPost(null);
      setCongratulationInfo(null);
      setAuthError(null);
      setAuthName('');
      setAuthEmail('');
      setAuthPassword('');
      setAuthMode('signin');
      setShowAuthModal(true);
    } catch (err) {
      const { errorCode, errorMessage } = extractErrorDetails(err);
      recordToErrorConsole({
        service: 'Firebase Auth',
        errorCode,
        errorMessage,
        operation: 'signOut',
        path: null,
        sourceComponent: 'App:handleSignOut',
      });
      setAppNotice({
        type: 'error',
        title: 'Sign-Out Error',
        message: formatUserFriendlyError(err, 'Could not sign out. Please try again.'),
      });
    }
  };

  const renderAuthFormContent = (variant: 'light' | 'overlay' = 'overlay', promptText?: string) => {
    const isLight = variant === 'light';
    const inputClass = isLight
      ? 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500'
      : 'w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/55 text-xs focus:outline-none focus:ring-2 focus:ring-white/35';

    return (
      <div className="space-y-4 text-left">
        {promptText && (
          <p className={`text-xs text-center ${isLight ? 'text-slate-500' : 'text-white/80'}`}>
            {promptText}
          </p>
        )}

        <form onSubmit={handleManualAuthSubmit} className="space-y-3">
          {authMode === 'signup' && (
            <input
              type="text"
              required
              maxLength={80}
              value={authName}
              onChange={(e) => setAuthName(e.target.value)}
              placeholder="Full name"
              autoComplete="name"
              className={inputClass}
            />
          )}

          <input
            type="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={authEmail}
            onChange={(e) => setAuthEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            className={inputClass}
          />

          <div className="relative">
            <input
              type={showAuthPassword ? 'text' : 'password'}
              required
              minLength={authMode === 'signup' ? 6 : undefined}
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder={authMode === 'signup' ? 'Password (6+ characters)' : 'Password'}
              autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowAuthPassword((prev) => !prev)}
              aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer ${
                isLight ? 'text-slate-400 hover:text-slate-600' : 'text-white/60 hover:text-white'
              }`}
            >
              {showAuthPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {authMode === 'signin' && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isAuthSubmitting}
                onClick={() => {
                  triggerClickSound();
                  void handlePasswordReset();
                }}
                className={`text-xs cursor-pointer disabled:opacity-60 ${
                  isLight ? 'text-slate-500 hover:text-slate-800' : 'text-white/70 hover:text-white'
                }`}
              >
                Forgot password?
              </button>
            </div>
          )}

          {authError && (
            <p className={`text-xs ${isLight ? 'text-rose-600' : 'text-rose-200'}`}>{authError}</p>
          )}

          <button
            type="submit"
            disabled={isAuthSubmitting}
            className={`w-full py-2.5 rounded-xl font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${
              isLight
                ? 'bg-slate-900 hover:bg-slate-800 text-white text-sm'
                : 'bg-blue-600 hover:bg-blue-700 text-white text-xs'
            }`}
          >
            {isAuthSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isAuthSubmitting
                ? authMode === 'signup'
                  ? 'Creating account...'
                  : 'Signing in...'
                : authMode === 'signup'
                ? 'Sign up'
                : 'Sign in'}
            </span>
          </button>
        </form>

        <div className={`flex items-center gap-3 text-xs ${isLight ? 'text-slate-400' : 'text-white/50'}`}>
          <span className={`h-px flex-1 ${isLight ? 'bg-slate-200' : 'bg-white/15'}`} />
          <span>or</span>
          <span className={`h-px flex-1 ${isLight ? 'bg-slate-200' : 'bg-white/15'}`} />
        </div>

        <button
          type="button"
          disabled={isAuthSubmitting}
          onClick={() => {
            triggerClickSound();
            void handleGoogleSignIn();
          }}
          className={`w-full py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${
            isLight
              ? 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm'
              : 'bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold'
          }`}
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <p className={`text-xs text-center ${isLight ? 'text-slate-500' : 'text-white/75'}`}>
          {authMode === 'signup' ? 'Already have an account? ' : "Don't have an account? "}
          <button
            type="button"
            onClick={() => {
              triggerClickSound();
              setAuthMode(authMode === 'signup' ? 'signin' : 'signup');
              setAuthError(null);
            }}
            className={`font-semibold cursor-pointer ${
              isLight ? 'text-blue-600 hover:text-blue-700' : 'text-white hover:underline'
            }`}
          >
            {authMode === 'signup' ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </div>
    );
  };

  const renderManualAuthPanel = (promptText: string) => (
    <div className="p-4 rounded-2xl bg-white/10 border border-white/20">
      {renderAuthFormContent('overlay', promptText)}
    </div>
  );

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!currentUser) {
      setFormError('Please sign in first.');
      return;
    }
    if (!currentUser.emailVerified) {
      const msg = 'Please verify your email address before creating a live post.';
      setFormError(msg);
      setAppNotice({ type: 'warning', title: 'Email Verification Required', message: msg });
      return;
    }

    const description = postDescription.trim().slice(0, 1000);
    const experiencesNeeded = postExperiences.trim().slice(0, 300);
    const budget = formatCurrencyInputIfNumeric(
      postBudget.trim(),
      userCurrency,
      userCountryCode
    ).slice(0, 60);

    if (!description || !experiencesNeeded || !budget || !postDate || !postTime) {
      setFormError('Please fill in all fields.');
      return;
    }

    const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const authorName = (currentUser.displayName || currentUser.email?.split('@')[0] || 'User').slice(0, 80);
    const authorPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);

    setIsSubmitting(true);
    try {
      let resolvedCoords = postCoords;
      if (!resolvedCoords && postLocationQuery.trim()) {
        const data = await searchLocations(postLocationQuery.trim(), 1);
        if (data.length > 0) {
          resolvedCoords = {
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
            name: data[0].display_name.slice(0, 200),
          };
        }
      }

      if (!resolvedCoords) {
        setFormError('Please select a post location (search, My Location, or Pick on Map).');
        return;
      }

      const locationName = resolvedCoords.name.slice(0, 200);
      await setDoc(doc(db, 'posts', postId), {
        authorId: currentUser.uid,
        authorName,
        authorPhotoUrl,
        description,
        locationName,
        lat: resolvedCoords.lat,
        lng: resolvedCoords.lng,
        experiencesNeeded,
        budget,
        eventDate: postDate,
        eventTime: postTime,
        status: 'live',
        assignedUserId: '',
        assignedUserName: '',
        rating: 0,
        createdAt: serverTimestamp(),
      });

      mapInstanceRef.current?.setView([resolvedCoords.lat, resolvedCoords.lng], 16, { animate: true });
      setSelectedPostId(postId);
      setSelectedListing(null);

      setPostDescription('');
      setPostLocationQuery('');
      setPostLocationResults([]);
      setPostCoords(null);
      setPostExperiences('');
      setPostBudget('');
      setPostDate(getTodayDateString());
      setPostTime(getDefaultTimeString());
      setAppNotice(null);
      setActiveOverlay(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.CREATE,
        `posts/${postId}`,
        'App:handlePublishPost',
        'Could not publish your post. Please try again.'
      );
      setFormError(userMessage);
      setAppNotice({ type: 'error', title: 'Publish Post Failed', message: userMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  // User applies (or re-applies if previously rejected) to a live post
  const handleApplyToPost = async (post: LivePost) => {
    if (!currentUser) {
      setAuthError(null);
      setShowAuthModal(true);
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
      } catch {
        // Ignore reload errors here and surface verification notice below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before applying to a post.',
        });
        return;
      }
    }
    if (post.authorId === currentUser.uid) {
      setAppNotice({
        type: 'warning',
        title: 'Cannot Apply',
        message: 'You cannot apply to your own post.',
      });
      return;
    }
    if (post.status !== 'live') {
      setAppNotice({
        type: 'warning',
        title: 'Post Unavailable',
        message: 'This post is no longer open for applications.',
      });
      return;
    }

    const appId = `${post.id}_${currentUser.uid}`;
    const applicantName = (currentUser.displayName || currentUser.email?.split('@')[0] || 'User').slice(0, 80);
    const applicantPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);
    const appRef = doc(db, 'applications', appId);
    let opType: OperationType = OperationType.CREATE;

    setIsApplyingPostId(post.id);
    try {
      const localExisting = myApplications.find((a) => a.postId === post.id) ?? null;
      let existingStatus: PostApplication['status'] | null = localExisting?.status ?? null;

      if (!existingStatus) {
        try {
          const snap = await getDocFromServer(appRef);
          if (snap.exists()) {
            const st = String(snap.data().status ?? '');
            if (st === 'pending' || st === 'accepted' || st === 'rejected') {
              existingStatus = st;
            }
          }
        } catch {
          // Document may not exist yet or permission denied on non-existent doc
        }
      }

      if (existingStatus === 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Application Pending',
          message: 'Your application is already awaiting response from the post owner.',
        });
        return;
      }
      if (existingStatus === 'accepted') {
        setAppNotice({
          type: 'warning',
          title: 'Already Accepted',
          message: 'Your application to this post has already been accepted.',
        });
        return;
      }

      if (existingStatus === 'rejected') {
        opType = OperationType.UPDATE;
        await updateDoc(appRef, {
          status: 'pending',
          applicantName,
          applicantPhotoUrl,
          createdAt: serverTimestamp(),
        });
      } else {
        opType = OperationType.CREATE;
        await setDoc(appRef, {
          postId: post.id,
          postAuthorId: post.authorId,
          applicantId: currentUser.uid,
          applicantName,
          applicantPhotoUrl,
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        opType,
        `applications/${appId}`,
        'App:handleApplyToPost',
        'Could not submit your application. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Application Failed', message: userMessage });
    } finally {
      setIsApplyingPostId(null);
    }
  };

  // Post owner accepts an applicant
  const handleAcceptApplicant = async (app: PostApplication) => {
    if (!currentUser) {
      setAppNotice({
        type: 'warning',
        title: 'Sign-In Required',
        message: 'Please sign in to accept an applicant.',
      });
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Ignore reload errors; check verified state below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before accepting an applicant.',
        });
        return;
      }
    }
    if (currentUser.uid !== app.postAuthorId) {
      setAppNotice({
        type: 'warning',
        title: 'Not Authorized',
        message: 'Only the post owner can accept an applicant.',
      });
      return;
    }
    if (processingAppId) {
      return;
    }
    if (app.status !== 'pending') {
      setAppNotice({
        type: 'warning',
        title: 'Application Already Processed',
        message: `This application was already ${app.status}.`,
      });
      return;
    }

    const initialApplicantId = app.applicantId.trim();
    if (!initialApplicantId || initialApplicantId === currentUser.uid) {
      setAppNotice({
        type: 'warning',
        title: 'Invalid Applicant',
        message: 'This application cannot be accepted.',
      });
      return;
    }

    const knownPost = allPostsById.get(app.postId);
    if (knownPost && (knownPost.authorId !== currentUser.uid || knownPost.status !== 'live')) {
      setAppNotice({
        type: 'warning',
        title: 'Post Already Updated',
        message: 'This post is no longer live or already has an assigned user.',
      });
      return;
    }

    setProcessingAppId(app.id);
    try {
      const postRef = doc(db, 'posts', app.postId);
      const appRef = doc(db, 'applications', app.id);

      const readFresh = async (ref: ReturnType<typeof doc>, labelPath: string) => {
        try {
          return await getDocFromServer(ref);
        } catch (err) {
          const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
          if (code === 'permission-denied') {
            reportFirestoreError(err, OperationType.GET, labelPath, 'App:handleAcceptApplicant:precheck');
            return null;
          }
          return await getDoc(ref);
        }
      };

      const [postSnap, appSnap] = await Promise.all([
        readFresh(postRef, `posts/${app.postId}`),
        readFresh(appRef, `applications/${app.id}`),
      ]);
      if (!postSnap || !postSnap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Post Removed',
          message: 'This post was deleted or modified and can no longer accept applicants.',
        });
        return;
      }
      if (!appSnap || !appSnap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Application Withdrawn',
          message: 'This application was withdrawn or removed before it could be accepted.',
        });
        return;
      }

      const postData = postSnap.data() as Record<string, unknown>;
      const appData = appSnap.data() as Record<string, unknown>;
      if (postData.authorId !== currentUser.uid || postData.status !== 'live') {
        setAppNotice({
          type: 'warning',
          title: 'Post Already Assigned',
          message: 'This post is no longer live (an applicant may already be assigned).',
        });
        return;
      }
      if (appData.postAuthorId !== currentUser.uid || appData.status !== 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Application Already Updated',
          message: `This application was already ${String(appData.status ?? 'updated')}.`,
        });
        return;
      }

      const applicantId = String(appData.applicantId ?? app.applicantId).trim();
      const applicantName =
        String(appData.applicantName ?? app.applicantName).trim().slice(0, 80) || 'Applicant';
      const rawApplicantPhoto =
        typeof appData.applicantPhotoUrl === 'string'
          ? appData.applicantPhotoUrl
          : app.applicantPhotoUrl;
      const assignedUserPhotoUrl = getHttpsPhotoUrl(rawApplicantPhoto);
      if (!applicantId || applicantId === currentUser.uid) {
        setAppNotice({
          type: 'warning',
          title: 'Invalid Applicant',
          message: 'This application cannot be accepted.',
        });
        return;
      }

      const postUpdatePayload: Record<string, unknown> = {
        status: 'in_progress',
        assignedUserId: applicantId,
        assignedUserName: applicantName,
        assignedUserPhotoUrl,
      };
      if ('authorPhotoUrl' in postData && !isValidOptionalHttpsUrl(postData.authorPhotoUrl)) {
        postUpdatePayload.authorPhotoUrl = '';
      }
      if (
        !('rating' in postData) ||
        typeof postData.rating !== 'number' ||
        !Number.isFinite(postData.rating) ||
        postData.rating < 0 ||
        postData.rating > 5
      ) {
        postUpdatePayload.rating = 0;
      }
      if ('assignedUserLat' in postData && typeof postData.assignedUserLat !== 'number') {
        postUpdatePayload.assignedUserLat = deleteField();
      }
      if ('assignedUserLng' in postData && typeof postData.assignedUserLng !== 'number') {
        postUpdatePayload.assignedUserLng = deleteField();
      }
      if ('assignedUserUpdatedAt' in postData && !postData.assignedUserUpdatedAt) {
        postUpdatePayload.assignedUserUpdatedAt = deleteField();
      }

      const appUpdatePayload: Record<string, unknown> = {
        status: 'accepted',
      };
      if ('applicantPhotoUrl' in appData && !isValidOptionalHttpsUrl(appData.applicantPhotoUrl)) {
        appUpdatePayload.applicantPhotoUrl = '';
      }

      const commitAcceptance = async () => {
        const batch = writeBatch(db);
        batch.update(postRef, postUpdatePayload);
        batch.update(appRef, appUpdatePayload);
        await batch.commit();
      };

      try {
        await commitAcceptance();
      } catch (commitErr) {
        const { errorCode } = extractErrorDetails(commitErr);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          if (!auth.currentUser?.emailVerified) {
            setAppNotice({
              type: 'warning',
              title: 'Email Verification Required',
              message: 'Please verify your email address before accepting an applicant.',
            });
            return;
          }
          await commitAcceptance();
        } else {
          throw commitErr;
        }
      }

      // Direct post owner straight to the map to watch the accepted applicant en route
      setAppNotice(null);
      setActiveOverlay(null);
      setPickingFor(null);
      setShowTenantPopup(false);
      setShowReferralsFullScreen(false);
      setSelectedListing(null);
      setSelectedPostId(null);
      setOwnerTrackingPostId(app.postId);
      lastFittedOwnerPostKeyRef.current = null;
      if (mapInstanceRef.current && typeof postData.lat === 'number' && typeof postData.lng === 'number') {
        mapInstanceRef.current.setView([postData.lat, postData.lng], 15, { animate: true });
      }

      const otherPending = incomingApplications.filter(
        (other) => other.postId === app.postId && other.id !== app.id && other.status === 'pending'
      );
      if (otherPending.length > 0) {
        const results = await Promise.allSettled(
          otherPending.map(async (other) => {
            const otherRef = doc(db, 'applications', other.id);
            const payload: Record<string, unknown> = { status: 'rejected' };
            if (!isValidOptionalHttpsUrl(other.applicantPhotoUrl)) {
              payload.applicantPhotoUrl = '';
            }
            try {
              await updateDoc(otherRef, payload);
            } catch (err) {
              const { errorCode } = extractErrorDetails(err);
              if (errorCode === 'permission-denied' && payload.applicantPhotoUrl === undefined) {
                await updateDoc(otherRef, { status: 'rejected', applicantPhotoUrl: '' });
              } else {
                throw err;
              }
            }
          })
        );
        results.forEach((result, idx) => {
          if (result.status === 'rejected') {
            reportFirestoreError(
              result.reason,
              OperationType.UPDATE,
              `applications/${otherPending[idx].id}`,
              'App:handleAcceptApplicant:rejectOthers'
            );
          }
        });
      }
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.UPDATE,
        `posts/${app.postId}`,
        'App:handleAcceptApplicant',
        'Could not accept this applicant. Please check if the post is still live and try again.'
      );
      setAppNotice({ type: 'error', title: 'Accept Applicant Failed', message: userMessage });
    } finally {
      setProcessingAppId(null);
    }
  };

  // Post owner declines an applicant
  const handleDeclineApplicant = async (app: PostApplication) => {
    if (!currentUser) {
      setAppNotice({
        type: 'warning',
        title: 'Sign-In Required',
        message: 'Please sign in to decline an applicant.',
      });
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Ignore reload error; handled below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before updating applications.',
        });
        return;
      }
    }
    if (currentUser.uid !== app.postAuthorId || processingAppId) {
      return;
    }
    if (app.status !== 'pending') {
      setAppNotice({
        type: 'warning',
        title: 'Application Already Updated',
        message: `This application was already ${app.status}.`,
      });
      return;
    }

    setProcessingAppId(app.id);
    try {
      const appRef = doc(db, 'applications', app.id);
      let appSnap;
      try {
        appSnap = await getDocFromServer(appRef);
      } catch (err) {
        const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
        if (code === 'permission-denied') {
          reportFirestoreError(err, OperationType.GET, `applications/${app.id}`, 'App:handleDeclineApplicant:precheck');
          setAppNotice({
            type: 'warning',
            title: 'Application Removed',
            message: 'This application was withdrawn or removed before it could be declined.',
          });
          return;
        }
        appSnap = await getDoc(appRef);
      }
      if (!appSnap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Application Removed',
          message: 'This application was withdrawn or deleted by the applicant.',
        });
        return;
      }
      const appData = appSnap.data() as Record<string, unknown>;
      if (appData.status !== 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Application Already Updated',
          message: `This application was already ${String(appData.status ?? 'updated')}.`,
        });
        return;
      }

      const declinePayload: Record<string, unknown> = { status: 'rejected' };
      if ('applicantPhotoUrl' in appData && !isValidOptionalHttpsUrl(appData.applicantPhotoUrl)) {
        declinePayload.applicantPhotoUrl = '';
      }

      try {
        await updateDoc(appRef, declinePayload);
      } catch (updateErr) {
        const { errorCode } = extractErrorDetails(updateErr);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          await updateDoc(appRef, declinePayload);
        } else {
          throw updateErr;
        }
      }
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.UPDATE,
        `applications/${app.id}`,
        'App:handleDeclineApplicant',
        'Could not decline this applicant. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Decline Applicant Failed', message: userMessage });
    } finally {
      setProcessingAppId(null);
    }
  };

  // Only post owner can click Post Completed and give star rating
  const handleCompleteAndRatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setRatingError(null);
    if (!currentUser || !ratingTargetPost) return;
    if (currentUser.uid !== ratingTargetPost.authorId) {
      setRatingError('Only the post owner can complete and rate this post.');
      return;
    }

    setIsSubmittingRating(true);
    try {
      let isEmailVerified = currentUser.emailVerified;
      if (!isEmailVerified) {
        try {
          await currentUser.reload();
          isEmailVerified = auth.currentUser?.emailVerified ?? false;
          if (isEmailVerified) {
            await auth.currentUser?.getIdToken(true);
          }
        } catch (reloadErr) {
          const { errorCode, errorMessage } = extractErrorDetails(reloadErr);
          recordToErrorConsole({
            service: 'Firebase Auth',
            errorCode,
            errorMessage,
            operation: 'reload',
            path: null,
            sourceComponent: 'App:handleCompleteAndRatePost',
          });
        }
      }

      if (!isEmailVerified) {
        const verifyMsg =
          'Email verification is required before completing and rating a post. Please verify your email and click Retry.';
        setRatingError(verifyMsg);
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: verifyMsg,
        });
        return;
      }

      if (ratingTargetPost.status !== 'in_progress' || !ratingTargetPost.assignedUserId) {
        const stateMsg = 'This post is no longer in progress or has no assigned user.';
        setRatingError(stateMsg);
        setAppNotice({ type: 'warning', title: 'Cannot Complete Post', message: stateMsg });
        return;
      }

      const stars = Math.min(5, Math.max(1, Math.round(ratingStars)));
      const comment = ratingComment.trim().slice(0, 300);
      const fromUserName = (currentUser.displayName || currentUser.email?.split('@')[0] || 'Owner').slice(0, 80);

      const postCompletePayload: Record<string, unknown> = {
        status: 'completed',
        rating: stars,
      };
      if (ratingTargetPost.authorPhotoUrl && !isValidOptionalHttpsUrl(ratingTargetPost.authorPhotoUrl)) {
        postCompletePayload.authorPhotoUrl = '';
      }
      if (
        ratingTargetPost.assignedUserPhotoUrl &&
        !isValidOptionalHttpsUrl(ratingTargetPost.assignedUserPhotoUrl)
      ) {
        postCompletePayload.assignedUserPhotoUrl = '';
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'posts', ratingTargetPost.id), postCompletePayload);
      batch.set(doc(db, 'ratings', ratingTargetPost.id), {
        postId: ratingTargetPost.id,
        fromUserId: currentUser.uid,
        fromUserName,
        toUserId: ratingTargetPost.assignedUserId,
        stars,
        comment,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      const completedPartnerName = ratingTargetPost.assignedUserName;
      if (selectedPostId === ratingTargetPost.id) {
        setSelectedPostId(null);
      }
      setRatingTargetPost(null);
      setRatingStars(5);
      setRatingComment('');
      setRatingError(null);
      setAppNotice(null);
      setCongratulationInfo({
        role: 'owner',
        title: 'Congratulations!',
        subtitle: `You completed this post with ${completedPartnerName} and gave a ${stars}-star rating!`,
        stars,
        comment,
        partnerName: completedPartnerName,
      });
      playCelebrationSound(soundEnabledRef.current);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.WRITE,
        `posts/${ratingTargetPost.id}`,
        'App:handleCompleteAndRatePost',
        'Could not mark this post completed and submit the rating. Please try again.'
      );
      setRatingError(userMessage);
      setAppNotice({ type: 'error', title: 'Complete & Rate Failed', message: userMessage });
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const handlePublishSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!currentUser) {
      setFormError('Please sign in first.');
      return;
    }
    if (!currentUser.emailVerified) {
      const msg = 'Please verify your email address before listing an item.';
      setFormError(msg);
      setAppNotice({ type: 'warning', title: 'Email Verification Required', message: msg });
      return;
    }

    const title = itemTitle.trim().slice(0, 120);
    const price = formatCurrencyInputIfNumeric(
      itemPrice.trim(),
      userCurrency,
      userCountryCode
    ).slice(0, 40);
    const details = itemDescription.trim().slice(0, 600);

    if (!title || !price) {
      setFormError('Please enter item name and price.');
      return;
    }

    const listingId = `listing_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const sellerName = (currentUser.displayName || currentUser.email?.split('@')[0] || 'Seller').slice(0, 80);
    const sellerPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);

    setIsSubmitting(true);
    try {
      let resolvedCoords = itemCoords;
      if (!resolvedCoords && itemLocationQuery.trim()) {
        const data = await searchLocations(itemLocationQuery.trim(), 1);
        if (data.length > 0) {
          resolvedCoords = {
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
            name: data[0].display_name.slice(0, 200),
          };
        }
      }

      if (!resolvedCoords) {
        setFormError('Please select a location for your item.');
        return;
      }

      const locationName = resolvedCoords.name.slice(0, 200);
      await setDoc(doc(db, 'listings', listingId), {
        sellerId: currentUser.uid,
        sellerName,
        sellerPhotoUrl,
        ...(itemImages.length > 0 ? { imageUrls: itemImages.slice(0, 4) } : {}),
        title,
        price,
        details,
        locationName,
        lat: resolvedCoords.lat,
        lng: resolvedCoords.lng,
        status: 'live',
        createdAt: serverTimestamp(),
      });

      mapInstanceRef.current?.setView([resolvedCoords.lat, resolvedCoords.lng], 16, { animate: true });
      setItemTitle('');
      setItemPrice('');
      setItemDescription('');
      setItemImages([]);
      setItemLocationQuery('');
      setItemLocationResults([]);
      setItemCoords(null);
      setAppNotice(null);
      setActiveOverlay(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.CREATE,
        `listings/${listingId}`,
        'App:handlePublishSale',
        'Could not publish your item listing. Please try again.'
      );
      setFormError(userMessage);
      setAppNotice({ type: 'error', title: 'Publish Item Failed', message: userMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!currentUser) {
      setAppNotice({
        type: 'warning',
        title: 'Sign-In Required',
        message: 'Please sign in to remove your post.',
      });
      return;
    }
    if (!currentUser.emailVerified) {
      setAppNotice({
        type: 'warning',
        title: 'Email Verification Required',
        message: 'Please verify your email address before removing a post.',
      });
      return;
    }
    if (deletingPostId) return;

    setDeletingPostId(postId);
    try {
      await deleteDoc(doc(db, 'posts', postId));
      if (selectedPostId === postId) setSelectedPostId(null);
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.DELETE,
        `posts/${postId}`,
        'App:handleDeletePost',
        'Could not remove this post. Only live posts owned by you can be removed.'
      );
      setAppNotice({ type: 'error', title: 'Remove Post Failed', message: userMessage });
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    if (!currentUser || !currentUser.emailVerified || deletingListingId) {
      if (currentUser && !currentUser.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before removing a listing.',
        });
      }
      return;
    }

    setDeletingListingId(listingId);
    try {
      await deleteDoc(doc(db, 'listings', listingId));
      if (selectedListing?.id === listingId) setSelectedListing(null);
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.DELETE,
        `listings/${listingId}`,
        'App:handleDeleteListing',
        'Could not remove this listing. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Remove Listing Failed', message: userMessage });
    } finally {
      setDeletingListingId(null);
    }
  };

  const handleArrangeViewing = async (e: React.FormEvent, listing: LiveListing) => {
    e.preventDefault();
    setViewingFormError(null);

    if (!currentUser) {
      setAuthError(null);
      setShowAuthModal(true);
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
      } catch {
        // Ignore reload error; verification check runs below
      }
      if (!auth.currentUser?.emailVerified) {
        const msg = 'Please verify your email address before arranging a viewing.';
        setViewingFormError(msg);
        setAppNotice({ type: 'warning', title: 'Email Verification Required', message: msg });
        return;
      }
    }
    if (listing.sellerId === currentUser.uid) {
      setViewingFormError('You cannot arrange a viewing for your own item.');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(viewingDate) || !/^[0-9]{2}:[0-9]{2}$/.test(viewingTime)) {
      setViewingFormError('Please select a valid date and time.');
      return;
    }

    const note = viewingNote.trim().slice(0, 300);
    const buyerName = (currentUser.displayName || currentUser.email?.split('@')[0] || 'Buyer').slice(0, 80);
    const buyerPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);
    const viewingId = `${listing.id}_${currentUser.uid}`;
    const viewingRef = doc(db, 'listingViewings', viewingId);
    let opType: OperationType = OperationType.CREATE;

    setIsSubmittingViewing(true);
    try {
      const listingSnap = await getDocFromServer(doc(db, 'listings', listing.id));
      if (!listingSnap.exists() || String(listingSnap.data().status ?? '') !== 'live') {
        const msg = 'This item is no longer available for viewing.';
        setViewingFormError(msg);
        setAppNotice({ type: 'warning', title: 'Item Unavailable', message: msg });
        return;
      }

      const localViewing = myListingViewings.find((v) => v.listingId === listing.id) ?? null;
      let existingStatus: ListingViewing['status'] | null = localViewing?.status ?? null;
      if (!existingStatus) {
        try {
          const existingSnap = await getDocFromServer(viewingRef);
          if (existingSnap.exists()) {
            const st = String(existingSnap.data().status ?? '');
            if (st === 'pending' || st === 'confirmed' || st === 'declined') {
              existingStatus = st;
            }
          }
        } catch {
          // Ignore non-existent read failure
        }
      }

      if (existingStatus === 'confirmed') {
        setViewingFormError('Your viewing for this item is already confirmed.');
        return;
      }

      if (existingStatus === 'pending' || existingStatus === 'declined') {
        opType = OperationType.UPDATE;
        await updateDoc(viewingRef, {
          viewDate: viewingDate,
          viewTime: viewingTime,
          note,
          status: 'pending',
          buyerName,
          buyerPhotoUrl,
          createdAt: serverTimestamp(),
        });
      } else {
        opType = OperationType.CREATE;
        await setDoc(viewingRef, {
          listingId: listing.id,
          listingTitle: listing.title.slice(0, 120),
          sellerId: listing.sellerId,
          sellerName: listing.sellerName.slice(0, 80),
          buyerId: currentUser.uid,
          buyerName,
          buyerPhotoUrl,
          viewDate: viewingDate,
          viewTime: viewingTime,
          note,
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }

      setShowViewingFormForListingId(null);
      setViewingNote('');
      setViewingFormError(null);
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        opType,
        `listingViewings/${viewingId}`,
        'App:handleArrangeViewing',
        'Could not send viewing request. Please try again.'
      );
      setViewingFormError(userMessage);
      setAppNotice({ type: 'error', title: 'Viewing Request Failed', message: userMessage });
    } finally {
      setIsSubmittingViewing(false);
    }
  };

  const handleRespondViewing = async (
    viewing: ListingViewing,
    decision: 'confirmed' | 'declined'
  ) => {
    if (!currentUser) {
      setAppNotice({
        type: 'warning',
        title: 'Sign-In Required',
        message: 'Please sign in to respond to viewing requests.',
      });
      return;
    }
    if (!currentUser.emailVerified) {
      setAppNotice({
        type: 'warning',
        title: 'Email Verification Required',
        message: 'Please verify your email address before updating viewing requests.',
      });
      return;
    }
    if (currentUser.uid !== viewing.sellerId || processingViewingId) return;
    if (viewing.status !== 'pending') {
      setAppNotice({
        type: 'warning',
        title: 'Viewing Already Updated',
        message: `This viewing request was already ${viewing.status}.`,
      });
      return;
    }

    setProcessingViewingId(viewing.id);
    try {
      const viewingRef = doc(db, 'listingViewings', viewing.id);
      let snap;
      try {
        snap = await getDocFromServer(viewingRef);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          reportFirestoreError(
            err,
            OperationType.GET,
            `listingViewings/${viewing.id}`,
            'App:handleRespondViewing:precheck'
          );
          setAppNotice({
            type: 'warning',
            title: 'Viewing Removed',
            message: 'This viewing request was cancelled before it could be updated.',
          });
          return;
        }
        snap = await getDoc(viewingRef);
      }

      if (!snap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Viewing Removed',
          message: 'This viewing request was cancelled by the buyer.',
        });
        return;
      }

      const data = snap.data() as Record<string, unknown>;
      if (data.status !== 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Viewing Already Updated',
          message: `This viewing request was already ${String(data.status ?? 'updated')}.`,
        });
        return;
      }

      const updatePayload: Record<string, unknown> = { status: decision };
      if ('buyerPhotoUrl' in data && !isValidOptionalHttpsUrl(data.buyerPhotoUrl)) {
        updatePayload.buyerPhotoUrl = '';
      }

      try {
        await updateDoc(viewingRef, updatePayload);
      } catch (updateErr) {
        const { errorCode } = extractErrorDetails(updateErr);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          await updateDoc(viewingRef, updatePayload);
        } else {
          throw updateErr;
        }
      }
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.UPDATE,
        `listingViewings/${viewing.id}`,
        'App:handleRespondViewing',
        'Could not update this viewing request. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Viewing Update Failed', message: userMessage });
    } finally {
      setProcessingViewingId(null);
    }
  };

  const handleBuyItem = async (listing: LiveListing) => {
    if (!currentUser) {
      setAuthError(null);
      setShowAuthModal(true);
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Ignore reload error; handled below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before applying to buy an item.',
        });
        return;
      }
    }
    if (listing.sellerId === currentUser.uid) {
      setAppNotice({
        type: 'warning',
        title: 'Cannot Purchase',
        message: 'You cannot buy your own listing.',
      });
      return;
    }
    if (buyingListingId) return;

    const buyerName = (currentUser.displayName || currentUser.email?.split('@')[0] || 'Buyer').slice(0, 80);
    const buyerPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);
    const note = buyNote.trim().slice(0, 300);
    const requestId = `${listing.id}_${currentUser.uid}`;
    const listingRef = doc(db, 'listings', listing.id);
    const requestRef = doc(db, 'listingBuyRequests', requestId);
    let opType: OperationType = OperationType.CREATE;

    setBuyingListingId(listing.id);
    try {
      const listingSnap = await getDocFromServer(listingRef);
      if (!listingSnap.exists()) {
        setConfirmBuyListingId(null);
        setAppNotice({
          type: 'warning',
          title: 'Item Unavailable',
          message: 'This listing was removed by the seller.',
        });
        return;
      }

      const freshData = listingSnap.data() as Record<string, unknown>;
      if (String(freshData.status ?? '') !== 'live') {
        setConfirmBuyListingId(null);
        setAppNotice({
          type: 'warning',
          title: 'Item Already Sold',
          message: 'This item has already been purchased by another user.',
        });
        return;
      }

      const localReq = myBuyRequests.find((r) => r.listingId === listing.id) ?? null;
      let existingStatus: ListingBuyRequest['status'] | null = localReq?.status ?? null;
      if (!existingStatus) {
        try {
          const existingSnap = await getDocFromServer(requestRef);
          if (existingSnap.exists()) {
            const st = String(existingSnap.data().status ?? '');
            if (st === 'pending' || st === 'accepted' || st === 'declined') {
              existingStatus = st;
            }
          }
        } catch {
          // Ignore missing document read error
        }
      }

      if (existingStatus === 'pending') {
        setConfirmBuyListingId(null);
        setAppNotice({
          type: 'warning',
          title: 'Buy Request Pending',
          message: 'Your buy request is already awaiting approval from the item owner.',
        });
        return;
      }
      if (existingStatus === 'accepted') {
        setConfirmBuyListingId(null);
        setAppNotice({
          type: 'warning',
          title: 'Already Accepted',
          message: 'Your buy request for this item was already accepted.',
        });
        return;
      }

      if (existingStatus === 'declined') {
        opType = OperationType.UPDATE;
        await updateDoc(requestRef, {
          note,
          status: 'pending',
          buyerName,
          buyerPhotoUrl,
          createdAt: serverTimestamp(),
        });
      } else {
        opType = OperationType.CREATE;
        await setDoc(requestRef, {
          listingId: listing.id,
          listingTitle: listing.title.slice(0, 120),
          price: listing.price.slice(0, 40),
          sellerId: listing.sellerId,
          sellerName: listing.sellerName.slice(0, 80),
          buyerId: currentUser.uid,
          buyerName,
          buyerPhotoUrl,
          note,
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }

      setConfirmBuyListingId(null);
      setBuyNote('');
      setShowViewingFormForListingId(null);
      setAppNotice(null);
      setActiveBuyChatRequestId(requestId);
      setBuyChatError(null);
      setShowBuyApplicantsFullScreen(true);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        opType,
        `listingBuyRequests/${requestId}`,
        'App:handleBuyItem',
        'Could not send buy request. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Buy Request Failed', message: userMessage });
    } finally {
      setBuyingListingId(null);
    }
  };

  const handleAcceptBuyRequest = async (req: ListingBuyRequest) => {
    if (!currentUser) {
      setAppNotice({
        type: 'warning',
        title: 'Sign-In Required',
        message: 'Please sign in to accept a buy applicant.',
      });
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Ignore reload error; handled below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before accepting a buy applicant.',
        });
        return;
      }
    }
    if (currentUser.uid !== req.sellerId || processingBuyRequestId) return;
    if (req.status !== 'pending') {
      setAppNotice({
        type: 'warning',
        title: 'Buy Request Already Updated',
        message: `This buy request was already ${req.status}.`,
      });
      return;
    }

    setProcessingBuyRequestId(req.id);
    try {
      const listingRef = doc(db, 'listings', req.listingId);
      const reqRef = doc(db, 'listingBuyRequests', req.id);
      const orderRef = doc(db, 'itemOrders', req.listingId);

      const readFresh = async (ref: ReturnType<typeof doc>, pathLabel: string) => {
        try {
          return await getDocFromServer(ref);
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (code === 'permission-denied') {
            reportFirestoreError(err, OperationType.GET, pathLabel, 'App:handleAcceptBuyRequest:precheck');
            return null;
          }
          return await getDoc(ref);
        }
      };

      const [listingSnap, reqSnap] = await Promise.all([
        readFresh(listingRef, `listings/${req.listingId}`),
        readFresh(reqRef, `listingBuyRequests/${req.id}`),
      ]);

      if (!listingSnap || !listingSnap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Listing Removed',
          message: 'This item listing was removed and can no longer be sold.',
        });
        return;
      }
      if (!reqSnap || !reqSnap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Buy Request Withdrawn',
          message: 'This buy applicant cancelled or removed their request.',
        });
        return;
      }

      const listingData = listingSnap.data() as Record<string, unknown>;
      const reqData = reqSnap.data() as Record<string, unknown>;

      if (listingData.sellerId !== currentUser.uid || listingData.status !== 'live') {
        setAppNotice({
          type: 'warning',
          title: 'Item Already Sold',
          message: 'This item is no longer live (it may already have an accepted buyer).',
        });
        return;
      }
      if (reqData.sellerId !== currentUser.uid || reqData.status !== 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Buy Request Already Updated',
          message: `This buy request was already ${String(reqData.status ?? 'updated')}.`,
        });
        return;
      }

      const buyerId = String(reqData.buyerId ?? req.buyerId).trim();
      const buyerName = String(reqData.buyerName ?? req.buyerName).trim().slice(0, 80) || 'Buyer';
      const rawBuyerPhoto =
        typeof reqData.buyerPhotoUrl === 'string' ? reqData.buyerPhotoUrl : req.buyerPhotoUrl;
      const buyerPhotoUrl = getHttpsPhotoUrl(rawBuyerPhoto);
      const sellerName =
        String(listingData.sellerName ?? req.sellerName).trim().slice(0, 80) || 'Seller';
      const listingTitle =
        String(listingData.title ?? req.listingTitle).trim().slice(0, 120) || 'Item';
      const price = String(listingData.price ?? req.price).trim().slice(0, 40) || '$0';
      const locationName = String(listingData.locationName ?? '').trim().slice(0, 200) || 'Location';
      const lat = Number(listingData.lat ?? 0);
      const lng = Number(listingData.lng ?? 0);

      const listingUpdate: Record<string, unknown> = {
        status: 'sold',
        buyerId,
        buyerName,
        buyerPhotoUrl,
        soldAt: serverTimestamp(),
      };
      if ('sellerPhotoUrl' in listingData && !isValidOptionalHttpsUrl(listingData.sellerPhotoUrl)) {
        listingUpdate.sellerPhotoUrl = '';
      }

      const reqUpdate: Record<string, unknown> = { status: 'accepted' };
      if ('buyerPhotoUrl' in reqData && !isValidOptionalHttpsUrl(reqData.buyerPhotoUrl)) {
        reqUpdate.buyerPhotoUrl = '';
      }

      const commitSale = async () => {
        const batch = writeBatch(db);
        batch.update(listingRef, listingUpdate);
        batch.update(reqRef, reqUpdate);
        batch.set(orderRef, {
          listingId: req.listingId,
          listingTitle,
          price,
          sellerId: currentUser.uid,
          sellerName,
          buyerId,
          buyerName,
          buyerPhotoUrl,
          locationName,
          lat,
          lng,
          status: 'purchased',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      };

      try {
        await commitSale();
      } catch (commitErr) {
        const { errorCode } = extractErrorDetails(commitErr);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          if (!auth.currentUser?.emailVerified) {
            setAppNotice({
              type: 'warning',
              title: 'Email Verification Required',
              message: 'Please verify your email address before accepting a buy applicant.',
            });
            return;
          }
          await commitSale();
        } else {
          throw commitErr;
        }
      }

      setAppNotice(null);

      const otherPending = incomingBuyRequests.filter(
        (other) => other.listingId === req.listingId && other.id !== req.id && other.status === 'pending'
      );
      if (otherPending.length > 0) {
        const results = await Promise.allSettled(
          otherPending.map(async (other) => {
            const otherRef = doc(db, 'listingBuyRequests', other.id);
            const payload: Record<string, unknown> = { status: 'declined' };
            if (!isValidOptionalHttpsUrl(other.buyerPhotoUrl)) {
              payload.buyerPhotoUrl = '';
            }
            try {
              await updateDoc(otherRef, payload);
            } catch (err) {
              const { errorCode } = extractErrorDetails(err);
              if (errorCode === 'permission-denied' && payload.buyerPhotoUrl === undefined) {
                await updateDoc(otherRef, { status: 'declined', buyerPhotoUrl: '' });
              } else {
                throw err;
              }
            }
          })
        );
        results.forEach((result, idx) => {
          if (result.status === 'rejected') {
            reportFirestoreError(
              result.reason,
              OperationType.UPDATE,
              `listingBuyRequests/${otherPending[idx].id}`,
              'App:handleAcceptBuyRequest:declineOthers'
            );
          }
        });
      }
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.WRITE,
        `listings/${req.listingId}`,
        'App:handleAcceptBuyRequest',
        'Could not accept this buy applicant. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Accept Buy Applicant Failed', message: userMessage });
    } finally {
      setProcessingBuyRequestId(null);
    }
  };

  const handleDeclineBuyRequest = async (req: ListingBuyRequest) => {
    if (!currentUser) {
      setAppNotice({
        type: 'warning',
        title: 'Sign-In Required',
        message: 'Please sign in to respond to buy requests.',
      });
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Ignore reload error; handled below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before updating buy requests.',
        });
        return;
      }
    }
    if (currentUser.uid !== req.sellerId || processingBuyRequestId) return;
    if (req.status !== 'pending') {
      setAppNotice({
        type: 'warning',
        title: 'Buy Request Already Updated',
        message: `This buy request was already ${req.status}.`,
      });
      return;
    }

    setProcessingBuyRequestId(req.id);
    try {
      const reqRef = doc(db, 'listingBuyRequests', req.id);
      let snap;
      try {
        snap = await getDocFromServer(reqRef);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          reportFirestoreError(
            err,
            OperationType.GET,
            `listingBuyRequests/${req.id}`,
            'App:handleDeclineBuyRequest:precheck'
          );
          setAppNotice({
            type: 'warning',
            title: 'Buy Request Removed',
            message: 'This buy request was withdrawn before it could be declined.',
          });
          return;
        }
        snap = await getDoc(reqRef);
      }

      if (!snap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Buy Request Removed',
          message: 'This buy request was cancelled by the buyer.',
        });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      if (data.status !== 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Buy Request Already Updated',
          message: `This buy request was already ${String(data.status ?? 'updated')}.`,
        });
        return;
      }

      const declinePayload: Record<string, unknown> = { status: 'declined' };
      if ('buyerPhotoUrl' in data && !isValidOptionalHttpsUrl(data.buyerPhotoUrl)) {
        declinePayload.buyerPhotoUrl = '';
      }

      try {
        await updateDoc(reqRef, declinePayload);
      } catch (updateErr) {
        const { errorCode } = extractErrorDetails(updateErr);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          await updateDoc(reqRef, declinePayload);
        } else {
          throw updateErr;
        }
      }
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.UPDATE,
        `listingBuyRequests/${req.id}`,
        'App:handleDeclineBuyRequest',
        'Could not decline this buy applicant. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Decline Buy Request Failed', message: userMessage });
    } finally {
      setProcessingBuyRequestId(null);
    }
  };

  // Auto-open full-screen Buy Applicants & Chat view for item owners when a new pending buy request arrives
  useEffect(() => {
    if (!currentUser || pendingIncomingBuyRequests.length === 0) return;
    const unseenPending = pendingIncomingBuyRequests.find((req) => {
      const key = `${req.id}:${req.createdAtMs ?? 0}`;
      return !dismissedBuyFullscreenIdsRef.current.has(key);
    });
    if (unseenPending) {
      pendingIncomingBuyRequests.forEach((req) => {
        dismissedBuyFullscreenIdsRef.current.add(`${req.id}:${req.createdAtMs ?? 0}`);
      });
      setActiveBuyChatRequestId(unseenPending.id);
      setBuyChatError(null);
      setShowBuyApplicantsFullScreen(true);
    }
  }, [currentUser, pendingIncomingBuyRequests]);

  const isPartnerCurrentlyTyping = (req: ListingBuyRequest, uid: string, nowMs: number) => {
    if (req.status === 'declined') return false;
    const userIsSeller = uid === req.sellerId;
    const isTyping = userIsSeller ? Boolean(req.buyerTyping) : Boolean(req.sellerTyping);
    const typingAtMs = userIsSeller ? req.buyerTypingAtMs : req.sellerTypingAtMs;
    if (!isTyping) return false;
    if (typingAtMs && nowMs - typingAtMs > 12000) return false;
    return true;
  };

  // Periodically refresh typing expiration while any chat partner is marked typing
  useEffect(() => {
    const anyTyping = allBuyChatRequests.some((r) => r.sellerTyping || r.buyerTyping);
    if (!anyTyping) return;
    const timer = window.setInterval(() => {
      setTypingTick((t) => (t + 1) % 100000);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [allBuyChatRequests]);

  const monitoredChatDescriptors = useMemo(() => {
    if (!authReady || !currentUser) return [] as Array<{ id: string; listingId: string; sellerId: string; buyerId: string; roleField: 'sellerId' | 'buyerId' }>;
    const list: ListingBuyRequest[] = allBuyChatRequests.filter((r) => r.status !== 'declined').slice(0, 20);
    if (
      showBuyApplicantsFullScreen &&
      activeBuyChatRequest &&
      activeBuyChatRequest.status === 'declined' &&
      !list.some((r) => r.id === activeBuyChatRequest.id)
    ) {
      list.push(activeBuyChatRequest);
    }
    return list.map((r) => ({
      id: r.id,
      listingId: r.listingId,
      sellerId: r.sellerId,
      buyerId: r.buyerId,
      roleField: (currentUser.uid === r.sellerId ? 'sellerId' : 'buyerId') as 'sellerId' | 'buyerId',
    }));
  }, [authReady, currentUser, allBuyChatRequests, showBuyApplicantsFullScreen, activeBuyChatRequest]);

  const monitoredChatKey = useMemo(
    () => monitoredChatDescriptors.map((d) => `${d.id}:${d.roleField}`).join('|'),
    [monitoredChatDescriptors]
  );

  // Real-time Firestore listeners for buy chat messages + delivery acknowledgement (2 green marks)
  useEffect(() => {
    const unsubsMap = chatMsgUnsubsRef.current;
    if (!authReady || !currentUser) {
      unsubsMap.forEach((unsub) => unsub());
      unsubsMap.clear();
      setBuyChatMessagesByReqId({});
      return;
    }

    const activeKeys = new Set(monitoredChatDescriptors.map((d) => `${d.id}:${d.roleField}`));
    Array.from(unsubsMap.keys()).forEach((key) => {
      if (!activeKeys.has(key)) {
        const unsub = unsubsMap.get(key);
        unsub?.();
        unsubsMap.delete(key);
      }
    });

    monitoredChatDescriptors.forEach((desc) => {
      const subKey = `${desc.id}:${desc.roleField}`;
      if (unsubsMap.has(subKey)) return;

      const messagesPath = `listingBuyRequests/${desc.id}/messages`;
      const messagesQuery = query(
        collection(db, 'listingBuyRequests', desc.id, 'messages'),
        where(desc.roleField, '==', currentUser.uid)
      );

      const unsub = onSnapshot(
        messagesQuery,
        (snapshot) => {
          const loaded: ListingBuyMessage[] = [];
          const unackedIncomingIds: string[] = [];

          snapshot.forEach((docSnap) => {
            const d = docSnap.data() as Record<string, unknown>;
            const roleRaw = String(d.senderRole ?? '');
            const senderId = String(d.senderId ?? '');
            const receivedByRecipient = Boolean(d.receivedByRecipient);
            const msg: ListingBuyMessage = {
              id: docSnap.id,
              requestId: String(d.requestId ?? desc.id),
              listingId: String(d.listingId ?? desc.listingId),
              sellerId: String(d.sellerId ?? desc.sellerId),
              buyerId: String(d.buyerId ?? desc.buyerId),
              senderId,
              senderName: String(d.senderName ?? 'User'),
              senderRole: roleRaw === 'seller' ? 'seller' : 'buyer',
              senderPhotoUrl: String(d.senderPhotoUrl ?? ''),
              text: String(d.text ?? ''),
              receivedByRecipient,
              receivedAtMs: extractTimestampMs(d.receivedAt),
              createdAtMs: extractTimestampMs(d.createdAt) ?? Date.now(),
            };
            loaded.push(msg);

            if (
              senderId &&
              senderId !== currentUser.uid &&
              !receivedByRecipient &&
              !ackedMessageIdsRef.current.has(`${desc.id}/${docSnap.id}`)
            ) {
              unackedIncomingIds.push(docSnap.id);
            }
          });

          loaded.sort((a, b) => (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0));
          setBuyChatMessagesByReqId((prev) => ({ ...prev, [desc.id]: loaded }));

          if (unackedIncomingIds.length > 0 && auth.currentUser?.emailVerified) {
            unackedIncomingIds.forEach((id) => ackedMessageIdsRef.current.add(`${desc.id}/${id}`));
            const ackBatch = writeBatch(db);
            unackedIncomingIds.slice(0, 50).forEach((msgId) => {
              const msgRef = doc(db, 'listingBuyRequests', desc.id, 'messages', msgId);
              ackBatch.update(msgRef, {
                receivedByRecipient: true,
                receivedAt: serverTimestamp(),
              });
            });
            void ackBatch.commit().catch(() => {
              unackedIncomingIds.forEach((id) => ackedMessageIdsRef.current.delete(`${desc.id}/${id}`));
            });
          }
        },
        (error) => {
          const { userMessage } = reportFirestoreError(
            error,
            OperationType.LIST,
            messagesPath,
            'App:buyChatMessagesListener'
          );
          setBuyChatError(userMessage);
        }
      );

      unsubsMap.set(subKey, unsub);
    });
  }, [authReady, currentUser, monitoredChatKey, monitoredChatDescriptors]);

  useEffect(() => {
    const unsubsMap = chatMsgUnsubsRef.current;
    return () => {
      unsubsMap.forEach((unsub) => unsub());
      unsubsMap.clear();
    };
  }, []);

  const sendTypingStatus = async (req: ListingBuyRequest, isTyping: boolean) => {
    if (!authReady || !currentUser || !auth.currentUser?.emailVerified) return;
    if (req.status === 'declined') return;
    const isSeller = currentUser.uid === req.sellerId;
    const isBuyer = currentUser.uid === req.buyerId;
    if (!isSeller && !isBuyer) return;

    const nowMs = Date.now();
    const prev = lastTypingSentRef.current;
    if (
      prev &&
      prev.requestId === req.id &&
      prev.isTyping === isTyping &&
      (isTyping ? nowMs - prev.sentAtMs < 2500 : true)
    ) {
      return;
    }

    lastTypingSentRef.current = { requestId: req.id, isTyping, sentAtMs: nowMs };
    const reqRef = doc(db, 'listingBuyRequests', req.id);
    const updatePayload = isSeller
      ? { sellerTyping: isTyping, sellerTypingAt: serverTimestamp() }
      : { buyerTyping: isTyping, buyerTypingAt: serverTimestamp() };
    try {
      await updateDoc(reqRef, updatePayload);
    } catch {
      // Non-critical typing indicator update
    }
  };

  const handleBuyChatInputChange = (nextValue: string) => {
    setBuyChatInput(nextValue);
    if (!activeBuyChatRequest || activeBuyChatRequest.status === 'declined') return;
    if (typingStopTimeoutRef.current !== null) {
      window.clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }
    if (nextValue.trim().length > 0) {
      void sendTypingStatus(activeBuyChatRequest, true);
      const targetReq = activeBuyChatRequest;
      typingStopTimeoutRef.current = window.setTimeout(() => {
        typingStopTimeoutRef.current = null;
        void sendTypingStatus(targetReq, false);
      }, 3000);
    } else {
      void sendTypingStatus(activeBuyChatRequest, false);
    }
  };

  // Clear typing status if user switches chats or closes the Chat screen
  useEffect(() => {
    const currentReq = activeBuyChatRequest;
    const isOpen = showBuyApplicantsFullScreen;
    return () => {
      if (typingStopTimeoutRef.current !== null) {
        window.clearTimeout(typingStopTimeoutRef.current);
        typingStopTimeoutRef.current = null;
      }
      if (isOpen && currentReq) {
        void sendTypingStatus(currentReq, false);
      }
    };
  }, [activeBuyChatRequest?.id, showBuyApplicantsFullScreen]);

  // Auto-scroll buy chat to newest message or typing indicator
  const activePartnerTypingNow = Boolean(
    currentUser &&
      activeBuyChatRequest &&
      isPartnerCurrentlyTyping(activeBuyChatRequest, currentUser.uid, Date.now() + typingTick * 0)
  );
  useEffect(() => {
    if (showBuyApplicantsFullScreen && activeBuyChatRequest && (buyChatMessages.length > 0 || activePartnerTypingNow)) {
      buyChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showBuyApplicantsFullScreen, activeBuyChatRequest?.id, buyChatMessages.length, activePartnerTypingNow]);

  const handleRemoveContact = async (reqId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!currentUser) return;
    triggerClickSound();
    if (!window.confirm('Are you sure you want to remove this contact and chat?')) return;
    setDeletingContactId(reqId);
    try {
      await deleteDoc(doc(db, 'listingBuyRequests', reqId));
      if (activeBuyChatRequestId === reqId) {
        setActiveBuyChatRequestId(null);
      }
      selectedContactIds.delete(reqId);
      setSelectedContactIds(new Set(selectedContactIds));
      setAppNotice({
        type: 'success',
        title: 'Contact Removed',
        message: 'The contact and chat have been successfully removed.',
      });
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.DELETE,
        `listingBuyRequests/${reqId}`,
        'App:handleRemoveContact',
        'Could not remove contact. Please try again.'
      );
      setAppNotice({
        type: 'error',
        title: 'Failed to remove contact',
        message: userMessage,
      });
    } finally {
      setDeletingContactId(null);
    }
  };

  const handleRemoveSelectedContacts = async () => {
    if (!currentUser || selectedContactIds.size === 0) return;
    triggerClickSound();
    if (!window.confirm(`Are you sure you want to remove ${selectedContactIds.size} selected contact(s) and their chats?`)) return;
    setIsBulkDeleting(true);
    try {
      const batch = writeBatch(db);
      for (const reqId of selectedContactIds) {
        batch.delete(doc(db, 'listingBuyRequests', reqId));
        if (activeBuyChatRequestId === reqId) {
          setActiveBuyChatRequestId(null);
        }
      }
      await batch.commit();
      setSelectedContactIds(new Set());
      setIsDeleteMode(false);
      setAppNotice({
        type: 'success',
        title: 'Contacts Removed',
        message: 'Selected contacts and chats have been successfully removed.',
      });
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.DELETE,
        'listingBuyRequests',
        'App:handleRemoveSelectedContacts',
        'Could not remove selected contacts. Please try again.'
      );
      setAppNotice({
        type: 'error',
        title: 'Failed to remove contacts',
        message: userMessage,
      });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleSendBuyChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBuyChatRequest) return;
    if (!currentUser) {
      setAuthError(null);
      setShowAuthModal(true);
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Ignore reload error; handled below
      }
      if (!auth.currentUser?.emailVerified) {
        setBuyChatError('Please verify your email address before sending chat messages.');
        return;
      }
    }
    if (activeBuyChatRequest.status === 'declined') {
      setBuyChatError('Chat is closed for declined buy requests.');
      return;
    }

    const trimmed = buyChatInput.trim().slice(0, 500);
    if (!trimmed || isSendingBuyChat) return;

    const isSeller = currentUser.uid === activeBuyChatRequest.sellerId;
    const isBuyer = currentUser.uid === activeBuyChatRequest.buyerId;
    if (!isSeller && !isBuyer) return;

    if (typingStopTimeoutRef.current !== null) {
      window.clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }
    lastTypingSentRef.current = {
      requestId: activeBuyChatRequest.id,
      isTyping: false,
      sentAtMs: Date.now(),
    };

    const senderRole: 'seller' | 'buyer' = isSeller ? 'seller' : 'buyer';
    const senderName = (
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      (isSeller ? 'Seller' : 'Buyer')
    ).slice(0, 80);
    const senderPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const reqRef = doc(db, 'listingBuyRequests', activeBuyChatRequest.id);
    const messageRef = doc(db, 'listingBuyRequests', activeBuyChatRequest.id, 'messages', messageId);
    const payload = {
      requestId: activeBuyChatRequest.id,
      listingId: activeBuyChatRequest.listingId,
      sellerId: activeBuyChatRequest.sellerId,
      buyerId: activeBuyChatRequest.buyerId,
      senderId: currentUser.uid,
      senderName,
      senderRole,
      senderPhotoUrl,
      text: trimmed,
      receivedByRecipient: false,
      createdAt: serverTimestamp(),
    };
    const clearTypingUpdate = isSeller
      ? { sellerTyping: false, sellerTypingAt: serverTimestamp() }
      : { buyerTyping: false, buyerTypingAt: serverTimestamp() };

    const sendWithBatch = async () => {
      const batch = writeBatch(db);
      batch.set(messageRef, payload);
      batch.update(reqRef, clearTypingUpdate);
      await batch.commit();
    };

    setIsSendingBuyChat(true);
    setBuyChatError(null);
    try {
      try {
        await sendWithBatch();
      } catch (err) {
        const { errorCode } = extractErrorDetails(err);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          await sendWithBatch();
        } else {
          throw err;
        }
      }
      setBuyChatInput('');
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.CREATE,
        `listingBuyRequests/${activeBuyChatRequest.id}/messages/${messageId}`,
        'App:handleSendBuyChatMessage',
        'Could not send message. Please try again.'
      );
      setBuyChatError(userMessage);
    } finally {
      setIsSendingBuyChat(false);
    }
  };

  const handleOpenOfferServiceModal = () => {
    setServiceFormError(null);
    if (!currentUser) {
      setAuthError(null);
      setShowAuthModal(true);
      return;
    }
    setShowOfferServiceModal(true);
    if (!serviceCoords && !serviceLocationQuery.trim() && userCoords) {
      void reverseGeocode(userCoords.lat, userCoords.lng).then((name) => {
        setServiceCoords((prev) => prev ?? { lat: userCoords.lat, lng: userCoords.lng, name });
        setServiceLocationQuery((prev) => prev || name);
      });
    }
  };

  const handlePublishService = async (e: React.FormEvent) => {
    e.preventDefault();
    setServiceFormError(null);

    if (!currentUser) {
      setServiceFormError('Please sign in first.');
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Handled below
      }
      if (!auth.currentUser?.emailVerified) {
        const msg = 'Please verify your email address before offering a service.';
        setServiceFormError(msg);
        setAppNotice({ type: 'warning', title: 'Email Verification Required', message: msg });
        return;
      }
    }

    const title = serviceTitle.trim().slice(0, 100);
    const skills = serviceSkills.trim().slice(0, 300);
    const rate = formatCurrencyInputIfNumeric(
      serviceRate.trim(),
      userCurrency,
      userCountryCode
    ).slice(0, 40);

    if (!title || !skills || !rate) {
      setServiceFormError('Please enter service title, details/skills, and rate.');
      return;
    }

    const serviceId = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const providerName = (
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      'Provider'
    ).slice(0, 80);
    const providerPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);

    setIsSubmittingService(true);
    try {
      let resolvedCoords = serviceCoords;
      if (!resolvedCoords && serviceLocationQuery.trim()) {
        const data = await searchLocations(serviceLocationQuery.trim(), 1);
        if (data.length > 0) {
          resolvedCoords = {
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
            name: data[0].display_name.slice(0, 200),
          };
        }
      }
      if (!resolvedCoords && userCoords) {
        const name = await reverseGeocode(userCoords.lat, userCoords.lng);
        resolvedCoords = { lat: userCoords.lat, lng: userCoords.lng, name };
      }

      if (!resolvedCoords) {
        setServiceFormError('Please choose your service area (search, My Location, or Pick on Map).');
        return;
      }

      const locationName = resolvedCoords.name.slice(0, 200);
      await setDoc(doc(db, 'services', serviceId), {
        providerId: currentUser.uid,
        providerName,
        providerPhotoUrl,
        title,
        skills,
        rate,
        locationName,
        lat: resolvedCoords.lat,
        lng: resolvedCoords.lng,
        status: 'available',
        hiredByUserId: '',
        hiredByUserName: '',
        hiredByUserPhotoUrl: '',
        rating: 0,
        createdAt: serverTimestamp(),
      });

      setServiceTitle('');
      setServiceSkills('');
      setServiceRate('');
      setServiceLocationQuery('');
      setServiceLocationResults([]);
      setServiceCoords(null);
      setServiceFormError(null);
      setShowOfferServiceModal(false);
      setSeekersTab('services');
      setAppNotice({
        type: 'success',
        title: 'Service Listed',
        message: 'Your service is now live in Seekers for other users to hire.',
      });
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.CREATE,
        `services/${serviceId}`,
        'App:handlePublishService',
        'Could not publish your service. Please try again.'
      );
      setServiceFormError(userMessage);
      setAppNotice({ type: 'error', title: 'Offer Service Failed', message: userMessage });
    } finally {
      setIsSubmittingService(false);
    }
  };

  const handleToggleServiceStatus = async (service: ServiceOffer) => {
    if (!currentUser || currentUser.uid !== service.providerId || processingServiceId) return;
    if (!currentUser.emailVerified) {
      setAppNotice({
        type: 'warning',
        title: 'Email Verification Required',
        message: 'Please verify your email address before updating your service.',
      });
      return;
    }

    const nextStatus: ServiceOffer['status'] =
      service.status === 'available' ? 'paused' : 'available';
    setProcessingServiceId(service.id);
    try {
      const payload: Record<string, unknown> = { status: nextStatus };
      if (!isValidOptionalHttpsUrl(service.providerPhotoUrl)) {
        payload.providerPhotoUrl = '';
      }
      if (nextStatus === 'available') {
        payload.hiredByUserId = '';
        payload.hiredByUserName = '';
        payload.hiredByUserPhotoUrl = '';
      }
      await updateDoc(doc(db, 'services', service.id), payload);
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.UPDATE,
        `services/${service.id}`,
        'App:handleToggleServiceStatus',
        'Could not update service availability.'
      );
      setAppNotice({ type: 'error', title: 'Update Service Failed', message: userMessage });
    } finally {
      setProcessingServiceId(null);
    }
  };

  const handleUpdateServiceCustomStatus = async (service: ServiceOffer, customStatus: string) => {
    if (!currentUser || currentUser.uid !== service.providerId || processingServiceId) return;
    setProcessingServiceId(service.id);
    try {
      const payload: Record<string, unknown> = { customStatus: customStatus.trim().slice(0, 60) };
      if (!isValidOptionalHttpsUrl(service.providerPhotoUrl)) {
        payload.providerPhotoUrl = '';
      }
      await updateDoc(doc(db, 'services', service.id), payload);
      setAppNotice({
        type: 'success',
        title: 'Status Updated',
        message: 'Your custom status has been updated.',
      });
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.UPDATE,
        `services/${service.id}`,
        'App:handleUpdateServiceCustomStatus',
        'Could not update service status.'
      );
      setAppNotice({ type: 'error', title: 'Update Status Failed', message: userMessage });
    } finally {
      setProcessingServiceId(null);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!currentUser || processingServiceId) return;
    if (!currentUser.emailVerified) {
      setAppNotice({
        type: 'warning',
        title: 'Email Verification Required',
        message: 'Please verify your email address before removing your service.',
      });
      return;
    }

    setProcessingServiceId(serviceId);
    try {
      await deleteDoc(doc(db, 'services', serviceId));
      setSelectedServiceId((prev) => (prev === serviceId ? null : prev));
      setAppNotice({
        type: 'info',
        title: 'Service Removed',
        message: 'Your service listing has been removed from Seekers.',
      });
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.DELETE,
        `services/${serviceId}`,
        'App:handleDeleteService',
        'Could not remove this service.'
      );
      setAppNotice({ type: 'error', title: 'Remove Service Failed', message: userMessage });
    } finally {
      setProcessingServiceId(null);
    }
  };

  const handleOpenHireModal = (service: ServiceOffer) => {
    setHireFormError(null);
    if (!currentUser) {
      setAuthError(null);
      setShowAuthModal(true);
      return;
    }
    if (currentUser.uid === service.providerId) return;
    const existingReq = myHireRequestsByServiceId.get(service.id);
    setHireDate(existingReq?.hireDate || getTodayDateString());
    setHireTime(existingReq?.hireTime || getDefaultTimeString());
    setHireNote(existingReq?.note || '');
    setHireTargetService(service);
  };

  // One-tap Hire Service from the map Seeker card (mirrors handleApplyToPost)
  const handleQuickHireService = async (service: ServiceOffer) => {
    if (!currentUser) {
      setAuthError(null);
      setShowAuthModal(true);
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Handled below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before hiring a service.',
        });
        return;
      }
    }
    if (service.providerId === currentUser.uid) {
      setAppNotice({
        type: 'warning',
        title: 'Cannot Hire',
        message: 'You cannot hire your own service.',
      });
      return;
    }
    if (service.status !== 'available') {
      setAppNotice({
        type: 'warning',
        title: 'Service Unavailable',
        message: 'This service is no longer available to hire.',
      });
      return;
    }

    const hireRequestId = `${service.id}_${currentUser.uid}`;
    const hirerName = (
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      'User'
    ).slice(0, 80);
    const hirerPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);
    const reqRef = doc(db, 'serviceHireRequests', hireRequestId);
    let opType: OperationType = OperationType.CREATE;

    setIsQuickHiringServiceId(service.id);
    try {
      const localExisting = myServiceHireRequests.find((r) => r.serviceId === service.id) ?? null;
      let existingStatus: ServiceHireRequest['status'] | null = localExisting?.status ?? null;

      if (!existingStatus) {
        try {
          const snap = await getDocFromServer(reqRef);
          if (snap.exists()) {
            const st = String(snap.data().status ?? '');
            if (st === 'pending' || st === 'accepted' || st === 'declined' || st === 'completed') {
              existingStatus = st;
            }
          }
        } catch {
          // Document may not exist yet
        }
      }

      if (existingStatus === 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Hire Request Pending',
          message: 'Your hire request is already waiting for the seeker to accept.',
        });
        return;
      }
      if (existingStatus === 'accepted') {
        setAppNotice({
          type: 'warning',
          title: 'Already Accepted',
          message: 'Your hire request has already been accepted.',
        });
        return;
      }

      const fallbackCenter = mapInstanceRef.current?.getCenter();
      const coordsPayload: Record<string, number> = userCoords
        ? { hirerLat: userCoords.lat, hirerLng: userCoords.lng }
        : fallbackCenter
        ? { hirerLat: fallbackCenter.lat, hirerLng: fallbackCenter.lng }
        : {};

      if (existingStatus === 'declined' || existingStatus === 'completed') {
        opType = OperationType.UPDATE;
        await updateDoc(reqRef, {
          serviceTitle: service.title.slice(0, 100),
          rate: service.rate.slice(0, 40),
          providerName: service.providerName.slice(0, 80),
          hireDate: getTodayDateString(),
          hireTime: getDefaultTimeString(),
          note: '',
          status: 'pending',
          hirerName,
          hirerPhotoUrl,
          ...coordsPayload,
          createdAt: serverTimestamp(),
        });
      } else {
        opType = OperationType.CREATE;
        await setDoc(reqRef, {
          serviceId: service.id,
          serviceTitle: service.title.slice(0, 100),
          rate: service.rate.slice(0, 40),
          providerId: service.providerId,
          providerName: service.providerName.slice(0, 80),
          hirerId: currentUser.uid,
          hirerName,
          hirerPhotoUrl,
          ...coordsPayload,
          hireDate: getTodayDateString(),
          hireTime: getDefaultTimeString(),
          note: '',
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }
      setAppNotice(null);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        opType,
        `serviceHireRequests/${hireRequestId}`,
        'App:handleQuickHireService',
        'Could not send hire request. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Hire Service Failed', message: userMessage });
    } finally {
      setIsQuickHiringServiceId(null);
    }
  };

  const handleSubmitHireRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setHireFormError(null);

    if (!currentUser || !hireTargetService) return;
    if (currentUser.uid === hireTargetService.providerId) {
      setHireFormError('You cannot hire your own service.');
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Handled below
      }
      if (!auth.currentUser?.emailVerified) {
        const msg = 'Please verify your email address before hiring a service.';
        setHireFormError(msg);
        setAppNotice({ type: 'warning', title: 'Email Verification Required', message: msg });
        return;
      }
    }

    if (!hireDate || !hireTime) {
      setHireFormError('Please select a preferred date and time.');
      return;
    }

    const hireRequestId = `${hireTargetService.id}_${currentUser.uid}`;
    const hirerName = (
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      'User'
    ).slice(0, 80);
    const hirerPhotoUrl = getHttpsPhotoUrl(currentUser.photoURL);
    const note = hireNote.trim().slice(0, 300);

    setIsSubmittingHire(true);
    try {
      const reqRef = doc(db, 'serviceHireRequests', hireRequestId);
      let existingStatus: string | null = null;
      try {
        const snap = await getDocFromServer(reqRef);
        if (snap.exists()) {
          existingStatus = String(snap.data().status ?? '');
        }
      } catch {
        // Document likely does not exist yet
      }

      if (existingStatus === 'pending') {
        setHireFormError('Your hire request is already pending.');
        return;
      }
      if (existingStatus === 'accepted') {
        setHireFormError('This provider has already accepted your hire request.');
        return;
      }

      const fallbackCenter = mapInstanceRef.current?.getCenter();
      const coordsPayload: Record<string, number> = userCoords
        ? { hirerLat: userCoords.lat, hirerLng: userCoords.lng }
        : fallbackCenter
        ? { hirerLat: fallbackCenter.lat, hirerLng: fallbackCenter.lng }
        : {};

      if (existingStatus === 'declined' || existingStatus === 'completed') {
        await updateDoc(reqRef, {
          serviceTitle: hireTargetService.title.slice(0, 100),
          rate: hireTargetService.rate.slice(0, 40),
          providerName: hireTargetService.providerName.slice(0, 80),
          hireDate,
          hireTime,
          note,
          status: 'pending',
          hirerName,
          hirerPhotoUrl,
          ...coordsPayload,
          createdAt: serverTimestamp(),
        });
      } else {
        await setDoc(reqRef, {
          serviceId: hireTargetService.id,
          serviceTitle: hireTargetService.title.slice(0, 100),
          rate: hireTargetService.rate.slice(0, 40),
          providerId: hireTargetService.providerId,
          providerName: hireTargetService.providerName.slice(0, 80),
          hirerId: currentUser.uid,
          hirerName,
          hirerPhotoUrl,
          ...coordsPayload,
          hireDate,
          hireTime,
          note,
          status: 'pending',
          createdAt: serverTimestamp(),
        });
      }

      const hiredProviderName = hireTargetService.providerName;
      setHireTargetService(null);
      setHireNote('');
      setHireFormError(null);
      setAppNotice({
        type: 'success',
        title: 'Hire Request Sent',
        message: `Your request to hire ${hiredProviderName} has been sent.`,
      });
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.WRITE,
        `serviceHireRequests/${hireRequestId}`,
        'App:handleSubmitHireRequest',
        'Could not send hire request. Please try again.'
      );
      setHireFormError(userMessage);
      setAppNotice({ type: 'error', title: 'Hire Service Failed', message: userMessage });
    } finally {
      setIsSubmittingHire(false);
    }
  };

  // Service provider accepts a pending hire request atomically (mirrors handleAcceptApplicant)
  const handleAcceptServiceHireRequest = async (req: ServiceHireRequest) => {
    if (!currentUser) {
      setAppNotice({
        type: 'warning',
        title: 'Sign-In Required',
        message: 'Please sign in to accept a hire request.',
      });
      return;
    }
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Ignore reload error
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before accepting a hire request.',
        });
        return;
      }
    }
    if (currentUser.uid !== req.providerId || processingHireRequestId) return;
    if (req.status !== 'pending') {
      setAppNotice({
        type: 'warning',
        title: 'Hire Request Already Updated',
        message: `This hire request was already ${req.status}.`,
      });
      return;
    }

    const hirerId = req.hirerId.trim();
    if (!hirerId || hirerId === currentUser.uid) {
      setAppNotice({
        type: 'warning',
        title: 'Invalid Hirer',
        message: 'This hire request cannot be accepted.',
      });
      return;
    }

    setProcessingHireRequestId(req.id);
    try {
      const serviceRef = doc(db, 'services', req.serviceId);
      const reqRef = doc(db, 'serviceHireRequests', req.id);

      const readFresh = async (ref: ReturnType<typeof doc>, labelPath: string) => {
        try {
          return await getDocFromServer(ref);
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (code === 'permission-denied') {
            reportFirestoreError(err, OperationType.GET, labelPath, 'App:handleAcceptServiceHireRequest:precheck');
            return null;
          }
          return await getDoc(ref);
        }
      };

      const [serviceSnap, reqSnap] = await Promise.all([
        readFresh(serviceRef, `services/${req.serviceId}`),
        readFresh(reqRef, `serviceHireRequests/${req.id}`),
      ]);

      if (!serviceSnap || !serviceSnap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Service Removed',
          message: 'This service listing was removed.',
        });
        return;
      }
      if (!reqSnap || !reqSnap.exists()) {
        setAppNotice({
          type: 'warning',
          title: 'Hire Request Withdrawn',
          message: 'This hire request was cancelled or removed.',
        });
        return;
      }

      const srvData = serviceSnap.data() as Record<string, unknown>;
      const reqData = reqSnap.data() as Record<string, unknown>;

      if (srvData.providerId !== currentUser.uid || srvData.status !== 'available') {
        setAppNotice({
          type: 'warning',
          title: 'Service Already Assigned',
          message: 'This service is no longer available (it may already be in progress).',
        });
        return;
      }
      if (reqData.providerId !== currentUser.uid || reqData.status !== 'pending') {
        setAppNotice({
          type: 'warning',
          title: 'Hire Request Already Updated',
          message: `This hire request was already ${String(reqData.status ?? 'updated')}.`,
        });
        return;
      }

      const resolvedHirerId = String(reqData.hirerId ?? req.hirerId).trim();
      const resolvedHirerName =
        String(reqData.hirerName ?? req.hirerName).trim().slice(0, 80) || 'Client';
      const rawHirerPhoto =
        typeof reqData.hirerPhotoUrl === 'string' ? reqData.hirerPhotoUrl : req.hirerPhotoUrl;
      const hiredByUserPhotoUrl = getHttpsPhotoUrl(rawHirerPhoto);

      const serviceUpdatePayload: Record<string, unknown> = {
        status: 'in_progress',
        hiredByUserId: resolvedHirerId,
        hiredByUserName: resolvedHirerName,
        hiredByUserPhotoUrl,
      };
      if (typeof reqData.hirerLat === 'number' && typeof reqData.hirerLng === 'number') {
        serviceUpdatePayload.hirerLat = reqData.hirerLat;
        serviceUpdatePayload.hirerLng = reqData.hirerLng;
      }
      if ('providerPhotoUrl' in srvData && !isValidOptionalHttpsUrl(srvData.providerPhotoUrl)) {
        serviceUpdatePayload.providerPhotoUrl = '';
      }
      if (
        !('rating' in srvData) ||
        typeof srvData.rating !== 'number' ||
        !Number.isFinite(srvData.rating) ||
        srvData.rating < 0 ||
        srvData.rating > 5
      ) {
        serviceUpdatePayload.rating = 0;
      }
      if ('providerLat' in srvData && typeof srvData.providerLat !== 'number') {
        serviceUpdatePayload.providerLat = deleteField();
      }
      if ('providerLng' in srvData && typeof srvData.providerLng !== 'number') {
        serviceUpdatePayload.providerLng = deleteField();
      }
      if ('providerUpdatedAt' in srvData && !srvData.providerUpdatedAt) {
        serviceUpdatePayload.providerUpdatedAt = deleteField();
      }

      const reqUpdatePayload: Record<string, unknown> = { status: 'accepted' };
      if ('hirerPhotoUrl' in reqData && !isValidOptionalHttpsUrl(reqData.hirerPhotoUrl)) {
        reqUpdatePayload.hirerPhotoUrl = '';
      }

      const commitAcceptance = async () => {
        const batch = writeBatch(db);
        batch.update(serviceRef, serviceUpdatePayload);
        batch.update(reqRef, reqUpdatePayload);
        await batch.commit();
      };

      try {
        await commitAcceptance();
      } catch (commitErr) {
        const { errorCode } = extractErrorDetails(commitErr);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          if (!auth.currentUser?.emailVerified) {
            setAppNotice({
              type: 'warning',
              title: 'Email Verification Required',
              message: 'Please verify your email address before accepting a hire request.',
            });
            return;
          }
          await commitAcceptance();
        } else {
          throw commitErr;
        }
      }

      // Direct service provider straight to the map with route to client
      setAppNotice(null);
      setActiveOverlay(null);
      setPickingFor(null);
      setShowTenantPopup(false);
      setShowReferralsFullScreen(false);
      setShowSeekersFullScreen(false);
      setShowOfferServiceModal(false);
      setHireTargetService(null);
      setSelectedListing(null);
      setSelectedPostId(null);
      setSelectedServiceId(null);
      lastFittedNavServiceIdRef.current = null;
      setNavRecenterTick((n) => n + 1);

      const destLat =
        typeof reqData.hirerLat === 'number'
          ? reqData.hirerLat
          : typeof srvData.lat === 'number'
          ? srvData.lat
          : null;
      const destLng =
        typeof reqData.hirerLng === 'number'
          ? reqData.hirerLng
          : typeof srvData.lng === 'number'
          ? srvData.lng
          : null;
      if (mapInstanceRef.current && destLat !== null && destLng !== null) {
        const originLat = typeof srvData.lat === 'number' ? srvData.lat : destLat;
        const originLng = typeof srvData.lng === 'number' ? srvData.lng : destLng;
        const bounds = L.latLngBounds([
          [originLat, originLng],
          [destLat, destLng],
        ]);
        mapInstanceRef.current.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
      }

      const otherPending = incomingServiceHireRequests.filter(
        (other) => other.serviceId === req.serviceId && other.id !== req.id && other.status === 'pending'
      );
      if (otherPending.length > 0) {
        const results = await Promise.allSettled(
          otherPending.map(async (other) => {
            const otherRef = doc(db, 'serviceHireRequests', other.id);
            const payload: Record<string, unknown> = { status: 'declined' };
            if (!isValidOptionalHttpsUrl(other.hirerPhotoUrl)) {
              payload.hirerPhotoUrl = '';
            }
            try {
              await updateDoc(otherRef, payload);
            } catch (err) {
              const { errorCode } = extractErrorDetails(err);
              if (errorCode === 'permission-denied' && payload.hirerPhotoUrl === undefined) {
                await updateDoc(otherRef, { status: 'declined', hirerPhotoUrl: '' });
              } else {
                throw err;
              }
            }
          })
        );
        results.forEach((result, idx) => {
          if (result.status === 'rejected') {
            reportFirestoreError(
              result.reason,
              OperationType.UPDATE,
              `serviceHireRequests/${otherPending[idx].id}`,
              'App:handleAcceptServiceHireRequest:declineOthers'
            );
          }
        });
      }
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.WRITE,
        `services/${req.serviceId}`,
        'App:handleAcceptServiceHireRequest',
        'Could not accept this hire request. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Accept Hire Failed', message: userMessage });
    } finally {
      setProcessingHireRequestId(null);
    }
  };

  const handleDeclineServiceHireRequest = async (req: ServiceHireRequest) => {
    if (!currentUser || currentUser.uid !== req.providerId || processingHireRequestId) return;
    if (!currentUser.emailVerified) {
      try {
        await currentUser.reload();
        if (auth.currentUser?.emailVerified) {
          await auth.currentUser.getIdToken(true);
        }
      } catch {
        // Handled below
      }
      if (!auth.currentUser?.emailVerified) {
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: 'Please verify your email address before updating hire requests.',
        });
        return;
      }
    }

    setProcessingHireRequestId(req.id);
    try {
      const reqRef = doc(db, 'serviceHireRequests', req.id);
      const payload: Record<string, unknown> = { status: 'declined' };
      if (!isValidOptionalHttpsUrl(req.hirerPhotoUrl)) {
        payload.hirerPhotoUrl = '';
      }
      try {
        await updateDoc(reqRef, payload);
      } catch (updateErr) {
        const { errorCode } = extractErrorDetails(updateErr);
        if (errorCode === 'permission-denied') {
          await currentUser.reload();
          await currentUser.getIdToken(true);
          await updateDoc(reqRef, payload);
        } else {
          throw updateErr;
        }
      }
      setAppNotice({
        type: 'info',
        title: 'Hire Request Declined',
        message: `Declined ${req.hirerName}'s request.`,
      });
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.UPDATE,
        `serviceHireRequests/${req.id}`,
        'App:handleDeclineServiceHireRequest',
        'Could not decline this hire request. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Decline Hire Request Failed', message: userMessage });
    } finally {
      setProcessingHireRequestId(null);
    }
  };

  // Hiring user completes an in_progress service and rates the provider atomically (mirrors handleCompleteAndRatePost)
  const handleCompleteAndRateService = async (e: React.FormEvent) => {
    e.preventDefault();
    setRatingError(null);
    if (!currentUser || !ratingTargetService) return;
    if (currentUser.uid !== ratingTargetService.hiredByUserId) {
      setRatingError('Only the user who hired this service can complete and rate it.');
      return;
    }

    setIsSubmittingRating(true);
    try {
      let verified = currentUser.emailVerified;
      if (!verified) {
        try {
          await currentUser.reload();
          verified = auth.currentUser?.emailVerified ?? false;
          if (verified) {
            await auth.currentUser?.getIdToken(true);
          }
        } catch (reloadErr) {
          const { errorCode, errorMessage } = extractErrorDetails(reloadErr);
          recordToErrorConsole({
            service: 'Firebase Auth',
            errorCode,
            errorMessage,
            operation: 'reload',
            path: null,
            sourceComponent: 'App:handleCompleteAndRateService',
          });
        }
      }

      if (!verified) {
        const verifyMsg =
          'Email verification is required before completing and rating a service. Please verify your email and retry.';
        setRatingError(verifyMsg);
        setAppNotice({
          type: 'warning',
          title: 'Email Verification Required',
          message: verifyMsg,
        });
        return;
      }

      if (ratingTargetService.status !== 'in_progress' || !ratingTargetService.providerId) {
        const stateMsg = 'This service is no longer in progress.';
        setRatingError(stateMsg);
        setAppNotice({ type: 'warning', title: 'Cannot Complete Service', message: stateMsg });
        return;
      }

      const stars = Math.min(5, Math.max(1, Math.round(ratingStars)));
      const comment = ratingComment.trim().slice(0, 300);
      const fromUserName = (
        currentUser.displayName ||
        currentUser.email?.split('@')[0] ||
        'Client'
      ).slice(0, 80);

      const serviceCompletePayload: Record<string, unknown> = {
        status: 'available',
        rating: stars,
        hiredByUserId: '',
        hiredByUserName: '',
        hiredByUserPhotoUrl: '',
        customStatus: '',
      };
      if (
        ratingTargetService.providerPhotoUrl &&
        !isValidOptionalHttpsUrl(ratingTargetService.providerPhotoUrl)
      ) {
        serviceCompletePayload.providerPhotoUrl = '';
      }
      if (
        ratingTargetService.hiredByUserPhotoUrl &&
        !isValidOptionalHttpsUrl(ratingTargetService.hiredByUserPhotoUrl)
      ) {
        serviceCompletePayload.hiredByUserPhotoUrl = '';
      }

      const hireReqId = `${ratingTargetService.id}_${currentUser.uid}`;
      const existingReq = myServiceHireRequests.find((r) => r.id === hireReqId);
      const hireReqUpdatePayload: Record<string, unknown> = { status: 'completed' };
      if (existingReq && !isValidOptionalHttpsUrl(existingReq.hirerPhotoUrl)) {
        hireReqUpdatePayload.hirerPhotoUrl = '';
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'services', ratingTargetService.id), serviceCompletePayload);
      batch.update(doc(db, 'serviceHireRequests', hireReqId), hireReqUpdatePayload);
      batch.set(doc(db, 'serviceRatings', ratingTargetService.id), {
        serviceId: ratingTargetService.id,
        fromUserId: currentUser.uid,
        fromUserName,
        toUserId: ratingTargetService.providerId,
        stars,
        comment,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      const completedPartnerName = ratingTargetService.providerName;
      if (selectedServiceId === ratingTargetService.id) {
        setSelectedServiceId(null);
      }
      setRatingTargetService(null);
      setRatingStars(5);
      setRatingComment('');
      setRatingError(null);
      setAppNotice(null);
      setCongratulationInfo({
        role: 'owner',
        contextLabel: 'Service Completed',
        title: 'Congratulations!',
        subtitle: `You completed this service with ${completedPartnerName} and gave a ${stars}-star rating!`,
        stars,
        comment,
        partnerName: completedPartnerName,
      });
      playCelebrationSound(soundEnabledRef.current);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.WRITE,
        `services/${ratingTargetService.id}`,
        'App:handleCompleteAndRateService',
        'Could not mark this service completed and submit the rating. Please try again.'
      );
      setRatingError(userMessage);
      setAppNotice({ type: 'error', title: 'Complete & Rate Failed', message: userMessage });
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const handleCompleteServiceAsSeeker = async (service: ServiceOffer) => {
    if (!currentUser || currentUser.uid !== service.providerId || processingServiceId) return;
    if (service.status !== 'in_progress') {
      setAppNotice({
        type: 'warning',
        title: 'Cannot Complete',
        message: 'This service is not currently in progress.',
      });
      return;
    }

    setProcessingServiceId(service.id);
    try {
      const serviceRef = doc(db, 'services', service.id);
      const acceptedReq = incomingServiceHireRequests.find(
        (r) => r.serviceId === service.id && r.status === 'accepted'
      );
      const targetHirerId = (acceptedReq?.hirerId || service.hiredByUserId || '').trim();
      const hireReqId = `${service.id}_${targetHirerId || currentUser.uid}`;
      const reqRef = doc(db, 'serviceHireRequests', hireReqId);

      const serviceUpdatePayload: Record<string, unknown> = {
        status: 'available',
        hiredByUserId: '',
        hiredByUserName: '',
        hiredByUserPhotoUrl: '',
        customStatus: '',
      };
      if (!isValidOptionalHttpsUrl(service.providerPhotoUrl)) {
        serviceUpdatePayload.providerPhotoUrl = '';
      }
      if (!isValidOptionalHttpsUrl(service.hiredByUserPhotoUrl)) {
        serviceUpdatePayload.hiredByUserPhotoUrl = '';
      }

      const reqUpdatePayload: Record<string, unknown> = { status: 'completed' };
      if (acceptedReq && !isValidOptionalHttpsUrl(acceptedReq.hirerPhotoUrl)) {
        reqUpdatePayload.hirerPhotoUrl = '';
      }

      const batch = writeBatch(db);
      batch.update(serviceRef, serviceUpdatePayload);
      batch.update(reqRef, reqUpdatePayload);
      await batch.commit();

      if (selectedServiceId === service.id) {
        setSelectedServiceId(null);
      }
      setAppNotice(null);
      setCongratulationInfo({
        role: 'worker',
        contextLabel: 'Gig Completed',
        title: 'Congratulations!',
        subtitle: `You successfully completed your gig${service.hiredByUserName ? ` for ${service.hiredByUserName}` : ''}!`,
        stars: 5,
        comment: 'Great job completing your service gig!',
        partnerName: service.hiredByUserName || 'Client',
      });
      playCelebrationSound(soundEnabledRef.current);
    } catch (error) {
      const { userMessage } = reportFirestoreError(
        error,
        OperationType.WRITE,
        `services/${service.id}`,
        'App:handleCompleteServiceAsSeeker',
        'Could not complete this gig. Please try again.'
      );
      setAppNotice({ type: 'error', title: 'Complete Gig Failed', message: userMessage });
    } finally {
      setProcessingServiceId(null);
    }
  };

  const handleZoomIn = () => {
    triggerClickSound();
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    triggerClickSound();
    mapInstanceRef.current?.zoomOut();
  };

  const handleCenterOnUser = () => {
    triggerClickSound();
    const map = mapInstanceRef.current;
    if (!map) return;

    if (userCoords) {
      map.setView([userCoords.lat, userCoords.lng], 16, { animate: true });
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const accuracy = position.coords.accuracy;
          setUserCoords({ lat, lng, accuracy });
          updateUserLocation(lat, lng, accuracy, map, true);
        },
        (err) => {
          console.warn('Geolocation error:', err.message);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
  };

  const myPostsCount = currentUser ? ownerPosts.length : 0;
  const myListingsCount = currentUser
    ? ownerListings.filter((l) => l.status === 'live').length
    : 0;

  const userHistoryItems = useMemo<HistoryEntry[]>(() => {
    if (!currentUser) return [];
    const entries: HistoryEntry[] = [];

    ownerPosts.forEach((post) => {
      const badge =
        post.status === 'completed'
          ? 'Completed'
          : post.status === 'in_progress'
          ? 'In Progress'
          : 'Live';
      const badgeTone: HistoryEntry['badgeTone'] =
        post.status === 'completed'
          ? 'emerald'
          : post.status === 'in_progress'
          ? 'blue'
          : 'rose';
      entries.push({
        id: `own-post-${post.id}`,
        category: 'posts',
        title: `Created post: ${post.description.slice(0, 60)}${post.description.length > 60 ? '...' : ''}`,
        subtitle: post.assignedUserName
          ? `Assigned to ${post.assignedUserName}${post.rating > 0 ? ` • Rated ${post.rating}/5 ★` : ''}`
          : `${post.experiencesNeeded} • ${post.budget}`,
        extra: `${post.locationName} • ${post.eventDate} ${post.eventTime}`,
        badge,
        badgeTone,
        timestampMs: post.createdAtMs ?? 0,
      });
    });

    assignedPosts.forEach((post) => {
      const badge = post.status === 'completed' ? 'Completed' : 'In Progress';
      entries.push({
        id: `job-post-${post.id}`,
        category: 'posts',
        title: `Accepted job from ${post.authorName}`,
        subtitle: `${post.description.slice(0, 65)}${post.description.length > 65 ? '...' : ''}`,
        extra: `${post.budget} • ${post.locationName}${post.rating > 0 ? ` • ${post.rating}/5 ★` : ''}`,
        badge,
        badgeTone: post.status === 'completed' ? 'emerald' : 'blue',
        timestampMs: post.createdAtMs ?? 0,
      });
    });

    myApplications.forEach((app) => {
      const linkedPost = allPostsById.get(app.postId);
      const badge =
        app.status === 'accepted'
          ? 'Accepted'
          : app.status === 'rejected'
          ? 'Not Selected'
          : 'Pending';
      entries.push({
        id: `my-app-${app.id}`,
        category: 'applications',
        title: linkedPost
          ? `Applied to ${linkedPost.authorName}'s post`
          : 'Submitted post application',
        subtitle: linkedPost
          ? `${linkedPost.description.slice(0, 65)}${linkedPost.description.length > 65 ? '...' : ''}`
          : `Post ID: ${app.postId}`,
        extra: linkedPost ? `${linkedPost.budget} • ${linkedPost.locationName}` : undefined,
        badge,
        badgeTone:
          app.status === 'accepted'
            ? 'emerald'
            : app.status === 'rejected'
            ? 'rose'
            : 'amber',
        timestampMs: app.createdAtMs ?? 0,
      });
    });

    incomingApplications.forEach((app) => {
      const linkedPost = allPostsById.get(app.postId);
      const badge =
        app.status === 'accepted'
          ? 'Accepted'
          : app.status === 'rejected'
          ? 'Declined'
          : 'Pending';
      entries.push({
        id: `inc-app-${app.id}`,
        category: 'applications',
        title: `${app.applicantName} applied to your post`,
        subtitle: linkedPost
          ? `${linkedPost.description.slice(0, 65)}${linkedPost.description.length > 65 ? '...' : ''}`
          : `Post ID: ${app.postId}`,
        badge,
        badgeTone:
          app.status === 'accepted'
            ? 'emerald'
            : app.status === 'rejected'
            ? 'slate'
            : 'blue',
        timestampMs: app.createdAtMs ?? 0,
      });
    });

    ownerListings.forEach((listing) => {
      entries.push({
        id: `own-listing-${listing.id}`,
        category: 'items',
        title: `Listed item: ${listing.title} (${listing.price})`,
        subtitle:
          listing.status === 'sold'
            ? `Sold${listing.buyerName ? ` to ${listing.buyerName}` : ''}`
            : listing.details || 'Listed for sale on the map',
        extra: listing.locationName,
        badge: listing.status === 'sold' ? 'Sold' : 'Live',
        badgeTone: listing.status === 'sold' ? 'emerald' : 'blue',
        timestampMs: listing.createdAtMs ?? 0,
      });
    });

    myItemOrders.forEach((order) => {
      entries.push({
        id: `buy-order-${order.id}`,
        category: 'items',
        title: `Purchased ${order.listingTitle} (${order.price})`,
        subtitle: `Bought from ${order.sellerName}`,
        extra: order.locationName,
        badge: 'Purchased',
        badgeTone: 'emerald',
        timestampMs: order.createdAtMs ?? 0,
      });
    });

    sellerItemOrders.forEach((order) => {
      entries.push({
        id: `sell-order-${order.id}`,
        category: 'items',
        title: `Sold ${order.listingTitle} (${order.price})`,
        subtitle: `Purchased by ${order.buyerName}`,
        extra: order.locationName,
        badge: 'Sold',
        badgeTone: 'emerald',
        timestampMs: order.createdAtMs ?? 0,
      });
    });

    myBuyRequests.forEach((req) => {
      entries.push({
        id: `my-buy-req-${req.id}`,
        category: 'items',
        title: `Buy offer for ${req.listingTitle} (${req.price})`,
        subtitle: `Seller: ${req.sellerName}${req.note ? ` • "${req.note}"` : ''}`,
        badge:
          req.status === 'accepted'
            ? 'Accepted'
            : req.status === 'declined'
            ? 'Declined'
            : 'Pending',
        badgeTone:
          req.status === 'accepted'
            ? 'emerald'
            : req.status === 'declined'
            ? 'rose'
            : 'amber',
        timestampMs: req.createdAtMs ?? 0,
      });
    });

    incomingBuyRequests.forEach((req) => {
      entries.push({
        id: `inc-buy-req-${req.id}`,
        category: 'items',
        title: `${req.buyerName} applied to buy ${req.listingTitle}`,
        subtitle: `Offer: ${req.price}${req.note ? ` • "${req.note}"` : ''}`,
        badge:
          req.status === 'accepted'
            ? 'Accepted'
            : req.status === 'declined'
            ? 'Declined'
            : 'Pending',
        badgeTone:
          req.status === 'accepted'
            ? 'emerald'
            : req.status === 'declined'
            ? 'slate'
            : 'blue',
        timestampMs: req.createdAtMs ?? 0,
      });
    });

    myListingViewings.forEach((viewing) => {
      entries.push({
        id: `my-view-${viewing.id}`,
        category: 'items',
        title: `Viewing request: ${viewing.listingTitle}`,
        subtitle: `With ${viewing.sellerName} on ${viewing.viewDate} at ${viewing.viewTime}`,
        extra: viewing.note || undefined,
        badge:
          viewing.status === 'confirmed'
            ? 'Confirmed'
            : viewing.status === 'declined'
            ? 'Declined'
            : 'Pending',
        badgeTone:
          viewing.status === 'confirmed'
            ? 'emerald'
            : viewing.status === 'declined'
            ? 'rose'
            : 'amber',
        timestampMs: viewing.createdAtMs ?? 0,
      });
    });

    incomingListingViewings.forEach((viewing) => {
      entries.push({
        id: `inc-view-${viewing.id}`,
        category: 'items',
        title: `${viewing.buyerName} requested viewing: ${viewing.listingTitle}`,
        subtitle: `Scheduled ${viewing.viewDate} at ${viewing.viewTime}`,
        extra: viewing.note || undefined,
        badge:
          viewing.status === 'confirmed'
            ? 'Confirmed'
            : viewing.status === 'declined'
            ? 'Declined'
            : 'Pending',
        badgeTone:
          viewing.status === 'confirmed'
            ? 'emerald'
            : viewing.status === 'declined'
            ? 'slate'
            : 'blue',
        timestampMs: viewing.createdAtMs ?? 0,
      });
    });

    myRatings.forEach((rating) => {
      entries.push({
        id: `rec-rating-${rating.id}`,
        category: 'ratings',
        title: `Received ${rating.stars}-star rating from ${rating.fromUserName}`,
        subtitle: rating.comment ? `"${rating.comment}"` : 'Completed post rating',
        badge: `${rating.stars}/5 ★`,
        badgeTone: 'amber',
        timestampMs: rating.createdAtMs ?? 0,
      });
    });

    givenRatings.forEach((rating) => {
      const linkedPost = allPostsById.get(rating.postId);
      entries.push({
        id: `given-rating-${rating.id}`,
        category: 'ratings',
        title: `Rated ${linkedPost?.assignedUserName || 'worker'} ${rating.stars} stars`,
        subtitle: rating.comment ? `"${rating.comment}"` : 'Post completion rating given',
        badge: `${rating.stars}/5 ★`,
        badgeTone: 'blue',
        timestampMs: rating.createdAtMs ?? 0,
      });
    });

    myServiceRatings.forEach((rating) => {
      entries.push({
        id: `rec-srv-rating-${rating.id}`,
        category: 'ratings',
        title: `Received ${rating.stars}-star service rating from ${rating.fromUserName}`,
        subtitle: rating.comment ? `"${rating.comment}"` : 'Completed service rating',
        badge: `${rating.stars}/5 ★`,
        badgeTone: 'amber',
        timestampMs: rating.createdAtMs ?? 0,
      });
    });

    givenServiceRatings.forEach((rating) => {
      const linkedSrv = allServicesById.get(rating.serviceId);
      entries.push({
        id: `given-srv-rating-${rating.id}`,
        category: 'ratings',
        title: `Rated ${linkedSrv?.providerName || 'seeker'} ${rating.stars} stars`,
        subtitle: rating.comment ? `"${rating.comment}"` : 'Service completion rating given',
        badge: `${rating.stars}/5 ★`,
        badgeTone: 'blue',
        timestampMs: rating.createdAtMs ?? 0,
      });
    });

    myNetworkReferrals.forEach((ref) => {
      entries.push({
        id: `ref-${ref.id}`,
        category: 'referrals',
        title: `Referred ${ref.referredUserName}`,
        subtitle: ref.joinedDate ? `Joined on ${ref.joinedDate}` : 'Joined via your Tenant link',
        badge: 'Referral',
        badgeTone: 'emerald',
        timestampMs: ref.createdAtMs ?? 0,
      });
    });

    myServices.forEach((srv) => {
      const badge =
        srv.status === 'completed'
          ? 'Completed'
          : srv.status === 'in_progress'
          ? 'In Progress'
          : srv.status === 'available'
          ? 'Available'
          : 'Paused';
      const badgeTone: HistoryEntry['badgeTone'] =
        srv.status === 'completed' || srv.status === 'available'
          ? 'emerald'
          : srv.status === 'in_progress'
          ? 'blue'
          : 'slate';
      entries.push({
        id: `srv-${srv.id}`,
        category: 'services',
        title: `Offered service: ${srv.title} (${srv.rate})`,
        subtitle: srv.hiredByUserName
          ? `Hired by ${srv.hiredByUserName}${srv.rating > 0 ? ` • Rated ${srv.rating}/5 ★` : ''}`
          : srv.skills,
        extra: srv.locationName,
        badge,
        badgeTone,
        timestampMs: srv.createdAtMs ?? 0,
      });
    });

    hirerServices.forEach((srv) => {
      const badge = srv.status === 'completed' ? 'Completed' : 'In Progress';
      entries.push({
        id: `hired-srv-${srv.id}`,
        category: 'services',
        title: `Hired service: ${srv.title} from ${srv.providerName}`,
        subtitle: `${srv.rate} • ${srv.skills}`,
        extra: `${srv.locationName}${srv.rating > 0 ? ` • ${srv.rating}/5 ★` : ''}`,
        badge,
        badgeTone: srv.status === 'completed' ? 'emerald' : 'blue',
        timestampMs: srv.createdAtMs ?? 0,
      });
    });

    myServiceHireRequests.forEach((req) => {
      entries.push({
        id: `my-hire-${req.id}`,
        category: 'services',
        title: `Hired ${req.providerName}: ${req.serviceTitle} (${req.rate})`,
        subtitle: `Scheduled ${req.hireDate} at ${req.hireTime}${req.note ? ` • "${req.note}"` : ''}`,
        badge:
          req.status === 'completed'
            ? 'Completed'
            : req.status === 'accepted'
            ? 'Accepted'
            : req.status === 'declined'
            ? 'Declined'
            : 'Pending',
        badgeTone:
          req.status === 'completed' || req.status === 'accepted'
            ? 'emerald'
            : req.status === 'declined'
            ? 'rose'
            : 'amber',
        timestampMs: req.createdAtMs ?? 0,
      });
    });

    incomingServiceHireRequests.forEach((req) => {
      entries.push({
        id: `inc-hire-${req.id}`,
        category: 'services',
        title: `${req.hirerName} booked ${req.serviceTitle} (${req.rate})`,
        subtitle: `Scheduled ${req.hireDate} at ${req.hireTime}${req.note ? ` • "${req.note}"` : ''}`,
        badge:
          req.status === 'completed'
            ? 'Completed'
            : req.status === 'accepted'
            ? 'Accepted'
            : req.status === 'declined'
            ? 'Declined'
            : 'Pending',
        badgeTone:
          req.status === 'completed' || req.status === 'accepted'
            ? 'emerald'
            : req.status === 'declined'
            ? 'slate'
            : 'blue',
        timestampMs: req.createdAtMs ?? 0,
      });
    });

    return entries.sort((a, b) => b.timestampMs - a.timestampMs);
  }, [
    currentUser,
    ownerPosts,
    assignedPosts,
    myApplications,
    incomingApplications,
    allPostsById,
    ownerListings,
    myItemOrders,
    sellerItemOrders,
    myBuyRequests,
    incomingBuyRequests,
    myListingViewings,
    incomingListingViewings,
    myRatings,
    givenRatings,
    myServiceRatings,
    givenServiceRatings,
    myNetworkReferrals,
    myServices,
    hirerServices,
    allServicesById,
    myServiceHireRequests,
    incomingServiceHireRequests,
  ]);

  // Application status for currently selected post
  const selectedPostApplication = useMemo(() => {
    if (!selectedPost || !currentUser) return null;
    return myApplications.find((a) => a.postId === selectedPost.id) ?? null;
  }, [selectedPost, currentUser, myApplications]);

  const selectedPostIncomingApps = useMemo(() => {
    if (
      !selectedPost ||
      !currentUser ||
      selectedPost.authorId !== currentUser.uid ||
      selectedPost.status !== 'live'
    ) {
      return [];
    }
    return incomingApplications.filter((a) => a.postId === selectedPost.id && a.status === 'pending');
  }, [selectedPost, currentUser, incomingApplications]);

  const selectedListingLive = useMemo(() => {
    if (!selectedListing) return null;
    return liveListingsById.get(selectedListing.id) ?? selectedListing;
  }, [selectedListing, liveListingsById]);

  useEffect(() => {
    setSelectedListingImageIndex(0);
  }, [selectedListingLive?.id]);

  const selectedListingViewing = useMemo(() => {
    if (!selectedListingLive || !currentUser) return null;
    return myListingViewings.find((v) => v.listingId === selectedListingLive.id) ?? null;
  }, [selectedListingLive, currentUser, myListingViewings]);

  const selectedListingIncomingViewings = useMemo(() => {
    if (!selectedListingLive || !currentUser || selectedListingLive.sellerId !== currentUser.uid) {
      return [];
    }
    return incomingListingViewings.filter(
      (v) => v.listingId === selectedListingLive.id && (v.status === 'pending' || v.status === 'confirmed')
    );
  }, [selectedListingLive, currentUser, incomingListingViewings]);

  const selectedListingBuyRequest = useMemo(() => {
    if (!selectedListingLive || !currentUser) return null;
    return myBuyRequests.find((r) => r.listingId === selectedListingLive.id) ?? null;
  }, [selectedListingLive, currentUser, myBuyRequests]);

  const selectedListingIncomingBuyRequests = useMemo(() => {
    if (!selectedListingLive || !currentUser || selectedListingLive.sellerId !== currentUser.uid) {
      return [];
    }
    return incomingBuyRequests.filter(
      (r) => r.listingId === selectedListingLive.id && r.status === 'pending'
    );
  }, [selectedListingLive, currentUser, incomingBuyRequests]);

  const selectedListingOrder = useMemo(() => {
    if (!selectedListingLive || !currentUser) return null;
    return (
      myItemOrders.find((o) => o.listingId === selectedListingLive.id) ??
      sellerItemOrders.find((o) => o.listingId === selectedListingLive.id) ??
      null
    );
  }, [selectedListingLive, currentUser, myItemOrders, sellerItemOrders]);

  const seekersList = useMemo(() => {
    const entries: Array<{
      id: string;
      name: string;
      photoUrl: string;
      roleText: string;
      detailText: string;
      targetType: 'post' | 'listing';
      targetId: string;
      lat: number | null;
      lng: number | null;
      listing?: LiveListing;
    }> = [];

    incomingApplications.forEach((app) => {
      if (app.status !== 'pending') return;
      const post = allPostsById.get(app.postId);
      if (!post || post.status !== 'live') return;
      entries.push({
        id: `app_${app.id}`,
        name: app.applicantName || 'Applicant',
        photoUrl: app.applicantPhotoUrl || '',
        roleText: `Post Applicant • ${post.experiencesNeeded || 'Work Post'}`,
        detailText: [post.budget, post.locationName].filter(Boolean).join(' • '),
        targetType: 'post',
        targetId: post.id,
        lat: post.lat,
        lng: post.lng,
      });
    });

    incomingBuyRequests.forEach((req) => {
      if (req.status !== 'pending') return;
      const listing = liveListingsById.get(req.listingId);
      if (!listing) return;
      entries.push({
        id: `buy_${req.id}`,
        name: req.buyerName || 'Buyer',
        photoUrl: req.buyerPhotoUrl || '',
        roleText: `Buy Applicant • ${req.listingTitle}`,
        detailText: [req.price, listing.locationName].filter(Boolean).join(' • '),
        targetType: 'listing',
        targetId: listing.id,
        lat: listing.lat,
        lng: listing.lng,
        listing,
      });
    });

    incomingListingViewings.forEach((viewing) => {
      if (viewing.status !== 'pending' && viewing.status !== 'confirmed') return;
      const listing = liveListingsById.get(viewing.listingId);
      if (!listing) return;
      entries.push({
        id: `view_${viewing.id}`,
        name: viewing.buyerName || 'Viewer',
        photoUrl: viewing.buyerPhotoUrl || '',
        roleText: `Viewing Seeker • ${viewing.listingTitle}`,
        detailText: [viewing.viewDate, viewing.viewTime, listing.locationName]
          .filter(Boolean)
          .join(' • '),
        targetType: 'listing',
        targetId: listing.id,
        lat: listing.lat,
        lng: listing.lng,
        listing,
      });
    });

    publicLivePosts.forEach((post) => {
      if (post.status !== 'live') return;
      entries.push({
        id: `post_${post.id}`,
        name: post.authorName || 'Post Owner',
        photoUrl: post.authorPhotoUrl || '',
        roleText: `Seeking: ${post.experiencesNeeded || 'Help needed'}`,
        detailText: [post.budget, post.locationName].filter(Boolean).join(' • '),
        targetType: 'post',
        targetId: post.id,
        lat: post.lat,
        lng: post.lng,
      });
    });

    return entries;
  }, [
    incomingApplications,
    incomingBuyRequests,
    incomingListingViewings,
    publicLivePosts,
    allPostsById,
    liveListingsById,
  ]);

  return (
    <div
      className={`relative w-screen h-[100dvh] overflow-hidden font-sans bg-slate-950 text-slate-900 flex flex-col ${
        pickingFor || pickingOwnerDestForService ? 'creating-pin-mode' : ''
      }`}
    >
      {/* Startup Splash Image Screen (Shown First on App Start) */}
      {showStartupSplash && (
        <div
          onClick={() => {
            triggerClickSound();
            setShowStartupSplash(false);
          }}
          className="fixed inset-0 z-[1400] bg-slate-950 flex items-center justify-center cursor-pointer transition-opacity duration-500"
        >
          <img
            src="/assets/aistudio/image_d346cace_8ac95b0d.jpg"
            alt="TimeGig Splash"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain block bg-slate-950"
          />
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full bg-slate-950/70 backdrop-blur-md border border-white/20 text-white text-xs font-medium tracking-wide shadow-2xl pointer-events-none">
            Tap anywhere or wait 5s to enter map...
          </div>
        </div>
      )}

      {/* Dismissible In-App Notification */}
      {appNotice && (
        <div
          role="alert"
          className={`fixed bottom-24 right-4 z-[1300] w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white/95 backdrop-blur-xl shadow-2xl border px-4 py-3 text-slate-900 flex items-start gap-2.5 ${
            appNotice.type === 'error'
              ? 'border-rose-200'
              : appNotice.type === 'success'
              ? 'border-emerald-200'
              : appNotice.type === 'info'
              ? 'border-blue-200'
              : 'border-amber-200'
          }`}
        >
          {appNotice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                appNotice.type === 'error'
                  ? 'text-rose-600'
                  : appNotice.type === 'info'
                  ? 'text-blue-600'
                  : 'text-amber-600'
              }`}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900">{appNotice.title}</p>
            <p className="text-[11px] text-slate-600 break-words mt-0.5">{appNotice.message}</p>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setAppNotice(null)}
            className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-slate-600" />
          </button>
        </div>
      )}

      {/* Search Bar at the Top (White) */}
      <div
        ref={searchContainerRef}
        className="absolute top-4 sm:top-6 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md pt-[env(safe-area-inset-top)]"
      >
        <form onSubmit={handleSearch} className="relative flex items-center">
          <button
            type="submit"
            aria-label="Search"
            className="absolute left-4 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setHasSearched(false);
            }}
            onFocus={() => setSearchFocused(true)}
            placeholder="Search address, area, province, location..."
            className="w-full bg-white text-slate-900 placeholder-slate-400 text-sm pl-11 pr-10 py-3.5 rounded-2xl shadow-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchResults([]);
                setHasSearched(false);
              }}
              className="absolute right-3 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Search Results Dropdown */}
        {searchFocused && (isSearching || searchResults.length > 0 || (hasSearched && searchQuery.trim())) && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-[1001] max-h-60 overflow-y-auto">
            {isSearching && searchResults.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-500">Searching...</div>
            ) : searchResults.length > 0 ? (
              searchResults.map((result) => (
                <button
                  key={result.place_id}
                  onClick={() => selectLocation(result)}
                  className="w-full text-left px-4 py-3 text-xs text-slate-800 hover:bg-slate-50 border-b border-slate-100 last:border-none flex items-start gap-2.5 transition-colors cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{result.display_name}</span>
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-xs text-slate-500">No locations found</div>
            )}
          </div>
        )}
      </div>

      {/* Live Navigation Banner (for Accepted Applicant / Seeker) */}
      {activeNavigationPost && activeOverlay === null && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
            <Navigation className="w-5 h-5 text-blue-600" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                Navigating to owner destination
              </span>
              {routeInfo && (
                <span className="text-xs font-semibold text-slate-900 shrink-0">
                  {formatDistance(routeInfo.distanceMeters)} • {formatDuration(routeInfo.durationSeconds)}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-slate-900 truncate">
              {routeInfo?.nextInstruction || 'Head to owner destination'}
            </p>
            <p className="text-xs text-slate-500 truncate">{activeNavigationPost.locationName}</p>
          </div>
        </div>
      )}

      {/* Owner Live Tracking Banner (Post Owner watches accepted user on the way) */}
      {activeOwnerTrackingPost && !activeNavigationPost && activeOverlay === null && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
          <div className="relative shrink-0">
            {activeOwnerTrackingPost.assignedUserPhotoUrl &&
            isSafeImageSrc(activeOwnerTrackingPost.assignedUserPhotoUrl) ? (
              <img
                src={activeOwnerTrackingPost.assignedUserPhotoUrl}
                alt={activeOwnerTrackingPost.assignedUserName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-emerald-50 border-2 border-emerald-500 flex items-center justify-center">
                <UserIcon className="w-5 h-5 text-emerald-600" />
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Navigating to owner destination
              </span>
              {ownerRouteInfo ? (
                <span className="text-xs font-semibold text-slate-900 shrink-0">
                  {formatDistance(ownerRouteInfo.distanceMeters)} • {formatDuration(ownerRouteInfo.durationSeconds)}
                </span>
              ) : null}
            </div>
            <p className="text-sm font-semibold text-slate-900 truncate">
              {activeOwnerTrackingPost.assignedUserName} is heading to owner destination
            </p>
            <p className="text-xs text-slate-500 truncate">
              {activeOwnerTrackingPost.assignedUserLat !== null && activeOwnerTrackingPost.assignedUserLng !== null
                ? activeOwnerTrackingPost.locationName
                : 'Waiting for live GPS signal from user...'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerClickSound();
              lastFittedOwnerPostKeyRef.current = null;
              setNavRecenterTick((n) => n + 1);
              const map = mapInstanceRef.current;
              if (!map) return;
              if (
                activeOwnerTrackingPost.assignedUserLat !== null &&
                activeOwnerTrackingPost.assignedUserLng !== null
              ) {
                const bounds = L.latLngBounds([
                  [activeOwnerTrackingPost.assignedUserLat, activeOwnerTrackingPost.assignedUserLng],
                  [activeOwnerTrackingPost.lat, activeOwnerTrackingPost.lng],
                ]);
                map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
              } else {
                map.setView([activeOwnerTrackingPost.lat, activeOwnerTrackingPost.lng], 15, { animate: true });
              }
            }}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-semibold text-emerald-700 shrink-0 cursor-pointer"
          >
            Locate
          </button>
        </div>
      )}

      {/* Live Navigation Banner (for Seeker navigating from seeker location to owner destination) */}
      {activeNavigationService && !activeNavigationPost && activeOverlay === null && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-cyan-50 border border-cyan-200 flex items-center justify-center shrink-0">
            <Navigation className="w-5 h-5 text-cyan-600" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-700">
                Navigating to owner destination
              </span>
              {serviceNavRouteInfo && (
                <span className="text-xs font-semibold text-slate-900 shrink-0">
                  {formatDistance(serviceNavRouteInfo.distanceMeters)} •{' '}
                  {formatDuration(serviceNavRouteInfo.durationSeconds)}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-slate-900 truncate">
              {serviceNavRouteInfo?.nextInstruction || `Head to ${activeNavigationService.hiredByUserName || 'owner'} destination`}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {activeNavigationService.title} • {activeNavigationService.locationName}
            </p>
          </div>
        </div>
      )}

      {/* Hirer / Owner Live Tracking Banner (Owner watches seeker navigate from seeker location to owner destination) */}
      {activeHirerTrackingService &&
        !activeNavigationPost &&
        !activeOwnerTrackingPost &&
        !activeNavigationService &&
        activeOverlay === null && (
          <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
            <div className="relative shrink-0">
              {activeHirerTrackingService.providerPhotoUrl &&
              isSafeImageSrc(activeHirerTrackingService.providerPhotoUrl) ? (
                <img
                  src={activeHirerTrackingService.providerPhotoUrl}
                  alt={activeHirerTrackingService.providerName}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-emerald-50 border-2 border-emerald-500 flex items-center justify-center">
                  <UserIcon className="w-5 h-5 text-emerald-600" />
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Navigating to owner destination
                </span>
                {hirerRouteInfo ? (
                  <span className="text-xs font-semibold text-slate-900 shrink-0">
                    {formatDistance(hirerRouteInfo.distanceMeters)} •{' '}
                    {formatDuration(hirerRouteInfo.durationSeconds)}
                  </span>
                ) : null}
              </div>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {activeHirerTrackingService.providerName} • {hirerRouteInfo?.nextInstruction || 'En route to owner destination'}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {activeHirerTrackingService.title} • {activeHirerTrackingService.locationName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerClickSound();
                lastFittedHirerServiceKeyRef.current = null;
                setNavRecenterTick((n) => n + 1);
                const map = mapInstanceRef.current;
                if (!map) return;
                const destLat = activeHirerTrackingService.hirerLat ?? activeHirerTrackingService.lat;
                const destLng = activeHirerTrackingService.hirerLng ?? activeHirerTrackingService.lng;
                const provLat =
                  activeHirerTrackingService.providerLat ?? activeHirerTrackingService.lat;
                const provLng =
                  activeHirerTrackingService.providerLng ?? activeHirerTrackingService.lng;
                const bounds = L.latLngBounds([
                  [provLat, provLng],
                  [destLat, destLng],
                ]);
                map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
              }}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-semibold text-emerald-700 shrink-0 cursor-pointer"
            >
              Locate
            </button>
          </div>
        )}

      {/* Active Item Viewing / Pickup Directions Banner */}
      {activeItemRoute &&
        !activeNavigationPost &&
        !activeOwnerTrackingPost &&
        !activeNavigationService &&
        !activeHirerTrackingService &&
        activeOverlay === null && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <Navigation className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Navigating to owner destination
              </span>
              {itemRouteInfo && (
                <span className="text-xs font-semibold text-slate-900 shrink-0">
                  {formatDistance(itemRouteInfo.distanceMeters)} • {formatDuration(itemRouteInfo.durationSeconds)}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-slate-900 truncate">
              {itemRouteInfo?.nextInstruction || activeItemRoute.title}
            </p>
            <p className="text-xs text-slate-500 truncate">{activeItemRoute.locationName}</p>
          </div>
          <button
            type="button"
            aria-label="Close item directions"
            onClick={() => {
              triggerClickSound();
              setActiveItemRoute(null);
            }}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>
      )}

      {/* Seeker Post to Owner Destination Navigation Banner */}
      {activeSeekerPostNav &&
        !activeNavigationPost &&
        !activeOwnerTrackingPost &&
        !activeNavigationService &&
        !activeHirerTrackingService &&
        activeOverlay === null && (
          <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-cyan-50 border border-cyan-200 flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5 text-cyan-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-700">
                  Navigating to owner destination
                </span>
                {seekerPostNavInfo && (
                  <span className="text-xs font-semibold text-slate-900 shrink-0 tabular-nums">
                    {formatDistance(seekerPostNavInfo.distanceMeters)} •{' '}
                    {formatDuration(seekerPostNavInfo.durationSeconds)}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {seekerPostNavInfo?.nextInstruction ||
                  `${activeSeekerPostNav.providerName} → Owner Destination`}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {activeSeekerPostNav.title} • {activeSeekerPostNav.destName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerClickSound();
                const srv = allServicesById.get(activeSeekerPostNav.serviceId);
                if (srv) {
                  setPickingOwnerDestForService(srv);
                }
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer"
            >
              Set Dest
            </button>
            <button
              type="button"
              onClick={() => {
                triggerClickSound();
                lastFittedSeekerPostNavKeyRef.current = null;
                setNavRecenterTick((n) => n + 1);
                const map = mapInstanceRef.current;
                if (!map) return;
                const bounds = L.latLngBounds([
                  [activeSeekerPostNav.originLat, activeSeekerPostNav.originLng],
                  [activeSeekerPostNav.destLat, activeSeekerPostNav.destLng],
                ]);
                map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
              }}
              className="px-2.5 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[11px] font-semibold text-cyan-700 shrink-0 cursor-pointer"
            >
              Locate
            </button>
            <button
              type="button"
              aria-label="Close seeker post navigation"
              onClick={() => {
                triggerClickSound();
                setActiveSeekerPostNav(null);
              }}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        )}

      {/* Circle Loading Waiting Card (for Applicant awaiting acceptance when detail card isn't open) */}
      {pendingApplication &&
        !selectedPost &&
        !selectedService &&
        !activeNavigationPost &&
        !activeNavigationService &&
        !activeHirerTrackingService &&
        !activeItemRoute &&
        !activeSeekerPostNav &&
        activeOverlay === null && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
          <Loader2 className="w-6 h-6 text-blue-600 animate-spin shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900">Waiting for post owner to accept...</p>
            <p className="text-[11px] text-slate-500 truncate">
              You will be navigated once accepted.
            </p>
          </div>
        </div>
      )}

      {/* Circle Loading Waiting Card (for Hirer awaiting seeker acceptance when detail card isn't open) */}
      {pendingServiceHireRequest &&
        !pendingApplication &&
        !selectedPost &&
        !selectedService &&
        !activeNavigationPost &&
        !activeNavigationService &&
        !activeHirerTrackingService &&
        !activeItemRoute &&
        !activeSeekerPostNav &&
        activeOverlay === null && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white/95 backdrop-blur-xl text-slate-900 px-4 py-3 shadow-2xl border border-slate-200 flex items-center gap-3">
          <Loader2 className="w-6 h-6 text-cyan-600 animate-spin shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900">Waiting for seeker to accept...</p>
            <p className="text-[11px] text-slate-500 truncate">
              {pendingServiceHireRequest.serviceTitle} • Live tracking starts once accepted.
            </p>
          </div>
        </div>
      )}

      {/* Pick-on-map banner */}
      {pickingFor && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] bg-white/95 backdrop-blur-xl text-slate-900 border border-slate-200 px-4 py-2 rounded-full shadow-2xl text-xs font-semibold flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-blue-600" />
          <span>Tap the exact location on the map</span>
          <button
            onClick={() => {
              if (pickingFor === 'service') {
                setShowSeekersFullScreen(true);
                setShowOfferServiceModal(true);
              } else {
                setActiveOverlay(pickingFor);
              }
              setPickingFor(null);
            }}
            className="ml-1 hover:bg-slate-100 text-slate-500 rounded-full p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pick Owner Destination on map banner for Seeker Post navigation */}
      {pickingOwnerDestForService && !pickingFor && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[1000] bg-white/95 backdrop-blur-xl text-slate-900 border border-slate-200 px-4 py-2.5 rounded-full shadow-2xl text-xs font-semibold flex items-center gap-2 max-w-[calc(100%-2rem)]">
          <Crosshair className="w-4 h-4 text-cyan-600 shrink-0" />
          <span className="truncate">Tap Owner Destination on map to start navigation</span>
          <button
            type="button"
            aria-label="Cancel picking owner destination"
            onClick={() => {
              triggerClickSound();
              setPickingOwnerDestForService(null);
            }}
            className="ml-1 hover:bg-slate-100 text-slate-500 rounded-full p-0.5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Post Owner, Seeker Hire & Item Marketplace Live Action Card */}
      {!selectedPost &&
        !selectedListing &&
        !selectedService &&
        activeOverlay === null &&
        (pendingIncomingApps.length > 0 ||
          ownerInProgressPosts.length > 0 ||
          pendingIncomingHireRequests.length > 0 ||
          hirerInProgressServices.length > 0 ||
          Boolean(activeNavigationService) ||
          pendingIncomingViewings.length > 0 ||
          confirmedIncomingViewings.length > 0 ||
          pendingIncomingBuyRequests.length > 0 ||
          myPendingBuyRequests.length > 0 ||
          myConfirmedViewings.length > 0) && (
          <div className="absolute bottom-8 left-6 z-[1000] w-[calc(100%-6.5rem)] max-w-sm rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl p-4 text-slate-900 space-y-3 max-h-72 overflow-y-auto">
            {ownerInProgressPosts.map((post) => (
              <div
                key={post.id}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-600 text-white">
                    In Progress
                  </span>
                  <span className="text-xs text-emerald-700 font-semibold">{post.budget}</span>
                </div>
                <p className="text-xs font-medium text-slate-900 line-clamp-2">{post.description}</p>
                <p className="text-[11px] text-slate-600">
                  Assigned to: <span className="font-semibold text-slate-900">{post.assignedUserName}</span>
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setOwnerTrackingPostId(post.id);
                      lastFittedOwnerPostKeyRef.current = null;
                      const map = mapInstanceRef.current;
                      if (!map) return;
                      if (post.assignedUserLat !== null && post.assignedUserLng !== null) {
                        const bounds = L.latLngBounds([
                          [post.assignedUserLat, post.assignedUserLng],
                          [post.lat, post.lng],
                        ]);
                        map.fitBounds(bounds, { padding: [70, 70], maxZoom: 16 });
                      } else {
                        map.setView([post.lat, post.lng], 15, { animate: true });
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Track</span>
                  </button>
                  <button
                    onClick={() => {
                      setRatingError(null);
                      setRatingTargetService(null);
                      setRatingTargetPost(post);
                      setRatingStars(5);
                      setRatingComment('');
                    }}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Post Completed</span>
                  </button>
                </div>
              </div>
            ))}

            {hirerInProgressServices.map((srv) => (
              <div
                key={`hirer-srv-${srv.id}`}
                className="p-3 rounded-2xl bg-slate-50 border border-cyan-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-600 text-white">
                    Seeker Hired
                  </span>
                  <span className="text-xs text-emerald-700 font-semibold">{srv.rate}</span>
                </div>
                <p className="text-xs font-medium text-slate-900 line-clamp-2">{srv.title}</p>
                <p className="text-[11px] text-slate-600">
                  Seeker: <span className="font-semibold text-slate-900">{srv.providerName}</span>
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setHirerTrackingServiceId(srv.id);
                      lastFittedHirerServiceKeyRef.current = null;
                      const map = mapInstanceRef.current;
                      if (!map) return;
                      const destLat = srv.hirerLat ?? srv.lat;
                      const destLng = srv.hirerLng ?? srv.lng;
                      const bounds = L.latLngBounds([
                        [srv.lat, srv.lng],
                        [destLat, destLng],
                      ]);
                      map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
                    }}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Track</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setRatingError(null);
                      setRatingTargetPost(null);
                      setRatingTargetService(srv);
                      setRatingStars(5);
                      setRatingComment('');
                    }}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Service Completed</span>
                  </button>
                </div>
              </div>
            ))}

            {activeNavigationService && (
              <div
                key={`nav-srv-${activeNavigationService.id}`}
                className="p-3 rounded-2xl bg-slate-50 border border-cyan-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-600 text-white">
                    Active Hire
                  </span>
                  <span className="text-xs text-emerald-700 font-semibold">
                    {activeNavigationService.rate}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-900 line-clamp-1">
                  {activeNavigationService.title}
                </p>
                <p className="text-[11px] text-slate-600">
                  Hired by:{' '}
                  <span className="font-semibold text-slate-900">
                    {activeNavigationService.hiredByUserName || 'Client'}
                  </span>
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      lastFittedNavServiceIdRef.current = null;
                      const map = mapInstanceRef.current;
                      if (!map) return;
                      const destLat = activeNavigationService.hirerLat ?? activeNavigationService.lat;
                      const destLng = activeNavigationService.hirerLng ?? activeNavigationService.lng;
                      const bounds = L.latLngBounds([
                        [activeNavigationService.lat, activeNavigationService.lng],
                        [destLat, destLng],
                      ]);
                      map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
                    }}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5 text-cyan-600" />
                    <span>Track</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      void handleCompleteServiceAsSeeker(activeNavigationService);
                    }}
                    disabled={processingServiceId === activeNavigationService.id}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {processingServiceId === activeNavigationService.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>Gig Completed</span>
                  </button>
                </div>
              </div>
            )}

            {pendingIncomingHireRequests.map((req) => (
              <div
                key={`hire-req-${req.id}`}
                className="p-3 rounded-2xl bg-slate-50 border border-cyan-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-600 text-white">
                    Hire Request
                  </span>
                  <span className="text-xs text-emerald-700 font-semibold">{req.rate}</span>
                </div>
                <div className="flex items-center gap-2">
                  {req.hirerPhotoUrl && isSafeImageSrc(req.hirerPhotoUrl) ? (
                    <img
                      src={req.hirerPhotoUrl}
                      alt={req.hirerName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-cyan-600 flex items-center justify-center shrink-0">
                      <UserIcon className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <p className="text-xs text-slate-800">
                    <span className="font-semibold text-slate-900">{req.hirerName}</span> wants to hire{' '}
                    <span className="font-semibold text-slate-900">{req.serviceTitle}</span>
                  </p>
                </div>
                {req.note && <p className="text-[11px] text-slate-600 italic">&ldquo;{req.note}&rdquo;</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      void handleAcceptServiceHireRequest(req);
                    }}
                    disabled={processingHireRequestId !== null}
                    className="flex-1 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {processingHireRequestId === req.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      void handleDeclineServiceHireRequest(req);
                    }}
                    disabled={processingHireRequestId !== null}
                    className="flex-1 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}

            {pendingIncomingApps.map((app) => {
              const targetPost = allPostsById.get(app.postId);
              return (
                <div
                  key={app.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500 text-white">
                      New Applicant
                    </span>
                    {targetPost && (
                      <span className="text-xs text-emerald-700 font-semibold">{targetPost.budget}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-800">
                    <span className="font-semibold text-slate-900">{app.applicantName}</span> applied to your post
                    {targetPost ? `: "${targetPost.description.slice(0, 50)}"` : ''}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => void handleAcceptApplicant(app)}
                      disabled={processingAppId !== null}
                      className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {processingAppId === app.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Accept</span>
                    </button>
                    <button
                      onClick={() => void handleDeclineApplicant(app)}
                      disabled={processingAppId !== null}
                      className="flex-1 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}

            {pendingIncomingViewings.map((viewing) => (
              <div
                key={viewing.id}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    Organize View Time
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {viewing.viewDate} • {viewing.viewTime}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {viewing.buyerPhotoUrl && isSafeImageSrc(viewing.buyerPhotoUrl) ? (
                    <img
                      src={viewing.buyerPhotoUrl}
                      alt={viewing.buyerName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-emerald-600 flex items-center justify-center shrink-0">
                      <UserIcon className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <p className="text-xs text-slate-800">
                    <span className="font-semibold text-slate-900">{viewing.buyerName}</span> wants to view{' '}
                    <span className="font-semibold text-slate-900">{viewing.listingTitle}</span>
                  </p>
                </div>
                {viewing.note && <p className="text-[11px] text-slate-600 italic">"{viewing.note}"</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      void handleRespondViewing(viewing, 'confirmed');
                    }}
                    disabled={processingViewingId !== null}
                    className="flex-1 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {processingViewingId === viewing.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      void handleRespondViewing(viewing, 'declined');
                    }}
                    disabled={processingViewingId !== null}
                    className="flex-1 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}

            {pendingIncomingBuyRequests.map((req) => (
              <div
                key={`buy-req-${req.id}`}
                className="p-3 rounded-2xl bg-slate-50 border border-blue-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-600 text-white">
                    Buy Item Applicant
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-emerald-700 font-semibold">{req.price}</span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setActiveBuyChatRequestId(req.id);
                        setBuyChatError(null);
                        setShowBuyApplicantsFullScreen(true);
                      }}
                      className="px-2 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[10px] font-semibold text-blue-700 flex items-center gap-1 cursor-pointer"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Full Screen & Chat</span>
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {req.buyerPhotoUrl && isSafeImageSrc(req.buyerPhotoUrl) ? (
                    <img
                      src={req.buyerPhotoUrl}
                      alt={req.buyerName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
                      <UserIcon className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <p className="text-xs text-slate-800">
                    <span className="font-semibold text-slate-900">{req.buyerName}</span> applied to buy{' '}
                    <span className="font-semibold text-slate-900">{req.listingTitle}</span>
                  </p>
                </div>
                {req.note && <p className="text-[11px] text-slate-600 italic">"{req.note}"</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveBuyChatRequestId(req.id);
                      setBuyChatError(null);
                      setShowBuyApplicantsFullScreen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-blue-600" />
                    <span>Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      void handleAcceptBuyRequest(req);
                    }}
                    disabled={processingBuyRequestId !== null}
                    className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {processingBuyRequestId === req.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      void handleDeclineBuyRequest(req);
                    }}
                    disabled={processingBuyRequestId !== null}
                    className="flex-1 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}

            {myPendingBuyRequests.map((req) => (
              <div
                key={`my-buy-req-${req.id}`}
                className="p-3 rounded-2xl bg-slate-50 border border-blue-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-600 text-white">
                    My Buy Request
                  </span>
                  <span className="text-xs text-emerald-700 font-semibold">{req.price}</span>
                </div>
                <p className="text-xs text-slate-800">
                  Waiting for <span className="font-semibold text-slate-900">{req.sellerName}</span> on{' '}
                  <span className="font-semibold text-slate-900">{req.listingTitle}</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    triggerClickSound();
                    setActiveBuyChatRequestId(req.id);
                    setBuyChatError(null);
                    setShowBuyApplicantsFullScreen(true);
                  }}
                  className="w-full py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chat with Seller</span>
                </button>
              </div>
            ))}

            {confirmedIncomingViewings.map((viewing) => (
              <div
                key={`seller-conf-${viewing.id}`}
                className="p-3 rounded-2xl bg-slate-50 border border-emerald-200 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    Viewing Scheduled
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium">
                    {viewing.viewDate} • {viewing.viewTime}
                  </span>
                </div>
                <p className="text-xs text-slate-800">
                  <span className="font-semibold text-slate-900">{viewing.buyerName}</span> viewing{' '}
                  <span className="font-semibold text-slate-900">{viewing.listingTitle}</span>
                </p>
              </div>
            ))}

            {myConfirmedViewings.map((viewing) => {
              const targetListing = liveListingsById.get(viewing.listingId);
              return (
                <div
                  key={`buyer-conf-${viewing.id}`}
                  className="p-3 rounded-2xl bg-slate-50 border border-emerald-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                      Viewing Confirmed
                    </span>
                    <span className="text-[11px] text-emerald-700 font-medium">
                      {viewing.viewDate} • {viewing.viewTime}
                    </span>
                  </div>
                  <p className="text-xs text-slate-900 font-medium">{viewing.listingTitle}</p>
                  {targetListing && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setActiveItemRoute({
                            id: targetListing.id,
                            title: targetListing.title,
                            locationName: targetListing.locationName,
                            lat: targetListing.lat,
                            lng: targetListing.lng,
                          });
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Directions</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setSelectedListing(targetListing);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium cursor-pointer"
                      >
                        View Item
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      {/* Selected Live Post Detail Card */}
      {selectedPost && selectedPost.status !== 'completed' && activeOverlay === null && (() => {
        const postAvatarUrl =
          currentUser && selectedPost.authorId === currentUser.uid && effectiveSelfie
            ? effectiveSelfie
            : selectedPost.authorPhotoUrl;
        return (
        <div className="absolute bottom-8 left-6 z-[1000] w-[calc(100%-6.5rem)] max-w-sm rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl p-5 text-slate-900">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {postAvatarUrl && isSafeImageSrc(postAvatarUrl) ? (
                <img
                  src={postAvatarUrl}
                  alt={selectedPost.authorName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border-2 border-rose-500 shrink-0 shadow-sm"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4 text-white" />
                </div>
              )}
              <div className="min-w-0">
                <span
                  className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white mb-0.5 ${
                    selectedPost.status === 'in_progress'
                      ? 'bg-blue-600'
                      : 'bg-rose-600'
                  }`}
                >
                  {selectedPost.status === 'in_progress'
                    ? 'In Progress'
                    : 'Live Post'}
                </span>
                <p className="text-xs text-slate-600 truncate">Posted by <span className="font-semibold text-slate-800">{selectedPost.authorName}</span></p>
              </div>
            </div>
            <button
              onClick={() => setSelectedPostId(null)}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4 text-slate-700" />
            </button>
          </div>

          <p className="text-sm font-semibold text-slate-900 mb-3 leading-snug">{selectedPost.description}</p>

          <div className="space-y-1.5 text-xs text-slate-700">
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
              <span className="line-clamp-2">{selectedPost.locationName}</span>
            </div>
            <div className="flex items-start gap-2">
              <Briefcase className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span>Experience: {selectedPost.experiencesNeeded}</span>
            </div>
            <div className="flex items-center gap-4 pt-1">
              <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                <DollarSign className="w-3.5 h-3.5" />
                <span>{selectedPost.budget}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600">
                <Calendar className="w-3.5 h-3.5" />
                <span>{selectedPost.eventDate}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600">
                <Clock className="w-3.5 h-3.5" />
                <span>{selectedPost.eventTime}</span>
              </div>
            </div>
          </div>

          {/* Non-owner Apply / Circle Loading Waiting / Accepted status */}
          {(!currentUser || currentUser.uid !== selectedPost.authorId) && (
            <div className="mt-4">
              {selectedPostApplication?.status === 'pending' ? (
                <div className="w-full py-2.5 px-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center gap-2.5 text-xs font-medium text-blue-800">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                  <span>Waiting for post owner to accept...</span>
                </div>
              ) : selectedPostApplication?.status === 'accepted' ||
                (currentUser && selectedPost.assignedUserId === currentUser.uid) ? (
                <div className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700">
                  <Navigation className="w-4 h-4" />
                  <span>Accepted! Follow route to destination</span>
                </div>
              ) : selectedPostApplication?.status === 'rejected' ? (
                <div className="space-y-2">
                  <div className="w-full py-2 px-3 rounded-xl bg-slate-100 text-center text-xs text-slate-600">
                    Application was not selected
                  </div>
                  {selectedPost.status === 'live' && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        void handleApplyToPost(selectedPost);
                      }}
                      disabled={isApplyingPostId === selectedPost.id}
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {isApplyingPostId === selectedPost.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                      <span>Apply Again</span>
                    </button>
                  )}
                </div>
              ) : selectedPost.status === 'live' ? (
                <button
                  onClick={() => {
                    triggerClickSound();
                    void handleApplyToPost(selectedPost);
                  }}
                  disabled={isApplyingPostId === selectedPost.id}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {isApplyingPostId === selectedPost.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>{currentUser ? 'Apply to Post' : 'Sign in to Apply'}</span>
                </button>
              ) : null}
            </div>
          )}

          {/* Post owner controls */}
          {currentUser && currentUser.uid === selectedPost.authorId && (
            <div className="mt-4 space-y-2">
              {selectedPostIncomingApps.length > 0 && (
                <div className="space-y-2">
                  {selectedPostIncomingApps.map((app) => (
                    <div
                      key={app.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-slate-900 truncate">
                        {app.applicantName}
                      </span>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          onClick={() => void handleAcceptApplicant(app)}
                          disabled={processingAppId !== null}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
                        >
                          {processingAppId === app.id && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>Accept</span>
                        </button>
                        <button
                          onClick={() => void handleDeclineApplicant(app)}
                          disabled={processingAppId !== null}
                          className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-[11px] text-slate-800 cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedPost.status === 'in_progress' && (
                <button
                  onClick={() => {
                    setRatingError(null);
                    setRatingTargetPost(selectedPost);
                    setRatingStars(5);
                    setRatingComment('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Post Completed</span>
                </button>
              )}

              {selectedPost.status === 'live' && (
                <button
                  onClick={() => void handleDeletePost(selectedPost.id)}
                  disabled={deletingPostId === selectedPost.id}
                  className="w-full py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingPostId === selectedPost.id ? 'Removing...' : 'Remove My Post'}</span>
                </button>
              )}
            </div>
          )}
        </div>
        );
      })()}

      {/* Selected Live Seeker Detail Card (White Seeker Board on the Map) */}
      {selectedService && activeOverlay === null && (() => {
        const providerAvatarUrl =
          currentUser && selectedService.providerId === currentUser.uid && effectiveSelfie
            ? effectiveSelfie
            : selectedService.providerPhotoUrl;
        const isProvider = Boolean(currentUser && currentUser.uid === selectedService.providerId);
        const tradeMeta = getSeekerTradeMeta(selectedService.title, selectedService.skills);
        const { province, location } = extractProvinceAndLocation(selectedService.locationName);
        return (
          <div className="absolute bottom-8 left-6 z-[1000] w-[calc(100%-6.5rem)] max-w-sm rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl p-5 text-slate-900">
            <div className="flex items-start justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  {providerAvatarUrl && isSafeImageSrc(providerAvatarUrl) ? (
                    <img
                      src={providerAvatarUrl}
                      alt={selectedService.providerName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border-2 border-cyan-500 shadow-sm"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-sm">
                      <SeekerLogo className="w-5 h-5 text-white" />
                    </div>
                  )}
                  <span
                    title="Seeker"
                    className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-cyan-600 border-2 border-white flex items-center justify-center shadow"
                  >
                    <SeekerLogo className="w-3 h-3 text-white" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                    <span
                      className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white ${
                        selectedService.status === 'in_progress'
                          ? 'bg-blue-600'
                          : selectedService.status === 'completed'
                          ? 'bg-emerald-600'
                          : selectedService.status === 'paused'
                          ? 'bg-slate-500'
                          : 'bg-cyan-600'
                      }`}
                    >
                      {selectedService.status === 'in_progress'
                        ? 'In Progress'
                        : selectedService.status === 'completed'
                        ? 'Completed'
                        : selectedService.status === 'paused'
                        ? 'Paused'
                        : 'Live Seeker'}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200">
                      {tradeMeta.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 truncate">
                    Offered by <span className="font-semibold text-slate-800">{selectedService.providerName}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedServiceId(null)}
                aria-label="Close Seeker Board"
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4 text-slate-700" />
              </button>
            </div>

            <p className="text-sm font-bold text-slate-900 mb-1 leading-snug">
              {selectedService.title}
            </p>
            <p className="text-xs text-slate-600 mb-3 line-clamp-2 leading-snug">
              {selectedService.skills}
            </p>

            {/* Seekers Trade Support Gadget */}
            <div className="mb-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-cyan-100 text-cyan-700 flex items-center justify-center shrink-0">
                  <SeekerLogo className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700">
                    Seekers Trade
                  </p>
                  <p className="text-[11px] font-medium text-slate-700 truncate">
                    {location} • {province}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerClickSound();
                  setSelectedServiceId(null);
                  setSeekersTab('services');
                  setSelectedSeekerProvince(province);
                  setSelectedSeekerLocation('all');
                  setShowSeekersFullScreen(true);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-cyan-50 border border-slate-200 text-[11px] font-semibold text-cyan-700 shrink-0 cursor-pointer transition-colors"
              >
                Trade Board
              </button>
            </div>

            <div className="space-y-1.5 text-xs text-slate-700">
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0 mt-0.5" />
                <span className="line-clamp-2">{selectedService.locationName}</span>
              </div>
              <div className="flex items-center gap-4 pt-1">
                <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>{selectedService.rate}</span>
                </div>
                {selectedService.rating !== null && (
                  <div className="flex items-center gap-1 text-amber-600 font-semibold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    <span>{selectedService.rating}/5</span>
                  </div>
                )}
              </div>
            </div>

            {/* Non-provider Hire / Circle Loading Waiting / Accepted status */}
            {!isProvider && (
              <div className="mt-4">
                {selectedServiceHireReq?.status === 'pending' ? (
                  <div className="w-full py-2.5 px-3 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-center gap-2.5 text-xs font-medium text-cyan-800">
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-600 shrink-0" />
                    <span>Waiting for seeker to accept...</span>
                  </div>
                ) : selectedServiceHireReq?.status === 'accepted' ||
                  (currentUser &&
                    selectedService.hiredByUserId === currentUser.uid &&
                    selectedService.status === 'in_progress') ? (
                  <div className="space-y-2">
                    <div className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700">
                      <Navigation className="w-4 h-4" />
                      <span>Navigating to owner destination</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setHirerTrackingServiceId(selectedService.id);
                        setSelectedServiceId(null);
                        lastFittedHirerServiceKeyRef.current = null;
                        setNavRecenterTick((n) => n + 1);
                      }}
                      className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Navigation className="w-4 h-4" />
                      <span>Show Road Route on Map</span>
                    </button>
                    {selectedService.status === 'in_progress' && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setRatingError(null);
                          setRatingTargetPost(null);
                          setRatingTargetService(selectedService);
                          setRatingStars(5);
                          setRatingComment('');
                        }}
                        className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Service Completed</span>
                      </button>
                    )}
                  </div>
                ) : selectedServiceHireReq?.status === 'declined' ? (
                  <div className="space-y-2">
                    <div className="w-full py-2 px-3 rounded-xl bg-slate-100 text-center text-xs text-slate-600">
                      Hire request was declined
                    </div>
                    {selectedService.status === 'available' && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          void handleQuickHireService(selectedService);
                        }}
                        disabled={isQuickHiringServiceId === selectedService.id}
                        className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        {isQuickHiringServiceId === selectedService.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RotateCcw className="w-4 h-4" />
                        )}
                        <span>Hire Again</span>
                      </button>
                    )}
                  </div>
                ) : selectedService.status === 'available' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        void handleQuickHireService(selectedService);
                      }}
                      disabled={isQuickHiringServiceId === selectedService.id}
                      className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
                    >
                      {isQuickHiringServiceId === selectedService.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      <span>{currentUser ? 'Hire Service' : 'Sign in to Hire'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartSeekerPostNavigation(selectedService)}
                      className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm shrink-0"
                    >
                      <Navigation className="w-4 h-4" />
                      <span>Start Navigation</span>
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            {/* Service provider controls */}
            {isProvider && (
              <div className="mt-4 space-y-2">
                {selectedServiceIncomingReqs.length > 0 && (
                  <div className="space-y-2">
                    {selectedServiceIncomingReqs.map((req) => (
                      <div
                        key={req.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-medium text-slate-900 truncate">
                          {req.hirerName}
                        </span>
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              void handleAcceptServiceHireRequest(req);
                            }}
                            disabled={processingHireRequestId !== null}
                            className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
                          >
                            {processingHireRequestId === req.id && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              void handleDeclineServiceHireRequest(req);
                            }}
                            disabled={processingHireRequestId !== null}
                            className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-[11px] text-slate-800 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {selectedService.status === 'in_progress' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setSelectedServiceId(null);
                        lastFittedNavServiceIdRef.current = null;
                        setNavRecenterTick((n) => n + 1);
                        const map = mapInstanceRef.current;
                        if (!map) return;
                        const originLat = selectedService.lat;
                        const originLng = selectedService.lng;
                        const destLat = selectedService.hirerLat ?? selectedService.lat;
                        const destLng = selectedService.hirerLng ?? selectedService.lng;
                        const bounds = L.latLngBounds([
                          [originLat, originLng],
                          [destLat, destLng],
                        ]);
                        map.fitBounds(bounds, { padding: [95, 70], maxZoom: 16 });
                      }}
                      className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Navigation className="w-4 h-4" />
                      <span>Start Navigation to {selectedService.hiredByUserName || 'Owner Destination'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        void handleCompleteServiceAsSeeker(selectedService);
                      }}
                      disabled={processingServiceId === selectedService.id}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {processingServiceId === selectedService.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>Gig Completed</span>
                    </button>
                  </div>
                )}

                {selectedService.status === 'available' && (
                  <button
                    type="button"
                    onClick={() => handleStartSeekerPostNavigation(selectedService)}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>Start Navigation to Owner Destination</span>
                  </button>
                )}

                {(selectedService.status === 'available' || selectedService.status === 'paused' || selectedService.status === 'completed') && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        void handleToggleServiceStatus(selectedService);
                      }}
                      disabled={processingServiceId === selectedService.id}
                      className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-xs font-medium text-slate-800 cursor-pointer border border-slate-200"
                    >
                      {selectedService.status === 'available'
                        ? 'Pause'
                        : selectedService.status === 'completed'
                        ? 'Make Available'
                        : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        void handleDeleteService(selectedService.id);
                      }}
                      disabled={processingServiceId === selectedService.id}
                      className="flex-1 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {processingServiceId === selectedService.id ? 'Removing...' : 'Remove'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Selected Live Listing Detail Card */}
      {selectedListingLive && activeOverlay === null && (() => {
        const sellerAvatarUrl =
          currentUser && selectedListingLive.sellerId === currentUser.uid && effectiveSelfie
            ? effectiveSelfie
            : selectedListingLive.sellerPhotoUrl;
        const isSeller = Boolean(currentUser && currentUser.uid === selectedListingLive.sellerId);
        const isStillLive = liveListingsById.has(selectedListingLive.id);
        const isViewingFormOpen = showViewingFormForListingId === selectedListingLive.id;
        const isConfirmingBuy = confirmBuyListingId === selectedListingLive.id;

        return (
        <div className="absolute bottom-8 left-6 z-[1000] w-[calc(100%-6.5rem)] max-w-sm rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl p-5 text-slate-900 max-h-[75vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {sellerAvatarUrl && isSafeImageSrc(sellerAvatarUrl) ? (
                <img
                  src={sellerAvatarUrl}
                  alt={selectedListingLive.sellerName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border-2 border-emerald-500 shrink-0 shadow-sm"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4 text-white" />
                </div>
              )}
              <div className="min-w-0">
                <span
                  className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white mb-0.5 ${
                    selectedListingOrder || !isStillLive ? 'bg-blue-600' : 'bg-emerald-600'
                  }`}
                >
                  {selectedListingOrder
                    ? `Purchased • ${selectedListingLive.price}`
                    : !isStillLive
                    ? `Sold • ${selectedListingLive.price}`
                    : `For Sale • ${selectedListingLive.price}`}
                </span>
                <h3 className="text-sm font-semibold text-slate-900 truncate">{selectedListingLive.title}</h3>
                <p className="text-[11px] text-slate-600 truncate">Seller: {selectedListingLive.sellerName}</p>
              </div>
            </div>
            <button
              onClick={() => {
                triggerClickSound();
                setSelectedListing(null);
                setShowViewingFormForListingId(null);
                setConfirmBuyListingId(null);
                setViewingFormError(null);
              }}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4 text-slate-700" />
            </button>
          </div>
          {selectedListingLive.imageUrls && selectedListingLive.imageUrls.length > 0 && (() => {
            const imgs = selectedListingLive.imageUrls!;
            const activeIdx = Math.min(selectedListingImageIndex, imgs.length - 1);
            const activeImg = imgs[activeIdx];
            return (
              <div className="mb-2.5 space-y-1.5">
                <div className="relative w-full h-40 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={activeImg}
                    alt={selectedListingLive.title}
                    className="w-full h-full object-cover"
                  />
                  {imgs.length > 1 && (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-white/90 text-[10px] font-semibold text-slate-900 shadow">
                      {activeIdx + 1} / {imgs.length}
                    </span>
                  )}
                </div>
                {imgs.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {imgs.map((imgUrl, idx) => (
                      <button
                        key={`sel-img-${idx}`}
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setSelectedListingImageIndex(idx);
                        }}
                        className={`w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                          idx === activeIdx
                            ? 'border-emerald-500 scale-105'
                            : 'border-slate-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {selectedListingLive.details && (
            <p className="text-xs text-slate-700 mb-2">{selectedListingLive.details}</p>
          )}
          <div className="flex items-start gap-2 text-xs text-slate-600">
            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="line-clamp-2">{selectedListingLive.locationName}</span>
          </div>

          {/* Buyer: Purchased status */}
          {!isSeller && selectedListingOrder && (
            <div className="mt-3 space-y-2">
              <div className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Item Purchased</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerClickSound();
                  setActiveItemRoute({
                    id: selectedListingLive.id,
                    title: selectedListingLive.title,
                    locationName: selectedListingLive.locationName,
                    lat: selectedListingLive.lat,
                    lng: selectedListingLive.lng,
                  });
                }}
                className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Pickup Directions</span>
              </button>
              {selectedListingBuyRequest && (
                <button
                  type="button"
                  onClick={() => {
                    triggerClickSound();
                    setActiveBuyChatRequestId(selectedListingBuyRequest.id);
                    setBuyChatError(null);
                    setShowBuyApplicantsFullScreen(true);
                  }}
                  className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chat with Seller</span>
                </button>
              )}
            </div>
          )}

          {/* Buyer: Sold to someone else */}
          {!isSeller && !selectedListingOrder && !isStillLive && (
            <div className="mt-3 w-full py-2 px-3 rounded-xl bg-slate-100 text-center text-xs text-slate-600">
              This item is no longer available
            </div>
          )}

          {/* Buyer: Arrange Viewing & Buy Item controls */}
          {!isSeller && !selectedListingOrder && isStillLive && (
            <div className="mt-4 space-y-2.5">
              {selectedListingViewing?.status === 'pending' && (
                <div className="w-full py-2 px-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-2 text-xs text-blue-800">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                  <span className="truncate">
                    Viewing requested ({selectedListingViewing.viewDate} • {selectedListingViewing.viewTime})
                  </span>
                </div>
              )}

              {selectedListingViewing?.status === 'confirmed' && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Viewing confirmed: {selectedListingViewing.viewDate} at {selectedListingViewing.viewTime}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveItemRoute({
                        id: selectedListingLive.id,
                        title: selectedListingLive.title,
                        locationName: selectedListingLive.locationName,
                        lat: selectedListingLive.lat,
                        lng: selectedListingLive.lng,
                      });
                    }}
                    className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Directions to Item</span>
                  </button>
                </div>
              )}

              {selectedListingViewing?.status === 'declined' && !isViewingFormOpen && (
                <div className="w-full py-2 px-3 rounded-xl bg-slate-100 text-center text-xs text-slate-600">
                  Viewing request was declined — you can propose another time
                </div>
              )}

              {isViewingFormOpen && (
                <form
                  onSubmit={(e) => void handleArrangeViewing(e, selectedListingLive)}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">Arrange Viewing</span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setShowViewingFormForListingId(null);
                        setViewingFormError(null);
                      }}
                      className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      required
                      value={viewingDate}
                      onChange={(e) => setViewingDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                    <input
                      type="time"
                      required
                      value={viewingTime}
                      onChange={(e) => setViewingTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                  <input
                    type="text"
                    maxLength={300}
                    value={viewingNote}
                    onChange={(e) => setViewingNote(e.target.value)}
                    placeholder="Optional note (e.g. meetup spot)..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  {viewingFormError && (
                    <p className="text-[11px] text-rose-600">{viewingFormError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmittingViewing}
                    className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isSubmittingViewing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Calendar className="w-3.5 h-3.5" />
                    )}
                    <span>{isSubmittingViewing ? 'Sending...' : 'Send Viewing Request'}</span>
                  </button>
                </form>
              )}

              {!currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerClickSound();
                    setAuthError(null);
                    setShowAuthModal(true);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in to View or Buy</span>
                </button>
              ) : isConfirmingBuy ? (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <p className="text-xs text-slate-800 text-center">
                    Apply to buy <span className="font-semibold text-slate-900">{selectedListingLive.title}</span> for{' '}
                    <span className="font-semibold text-emerald-700">{selectedListingLive.price}</span>?
                  </p>
                  <input
                    type="text"
                    maxLength={300}
                    value={buyNote}
                    onChange={(e) => setBuyNote(e.target.value)}
                    placeholder="Optional note to seller..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        void handleBuyItem(selectedListingLive);
                      }}
                      disabled={buyingListingId === selectedListingLive.id}
                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {buyingListingId === selectedListingLive.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>{buyingListingId === selectedListingLive.id ? 'Sending...' : 'Send Buy Request'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setConfirmBuyListingId(null);
                      }}
                      disabled={buyingListingId === selectedListingLive.id}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedListingBuyRequest?.status === 'pending' && (
                    <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-blue-800">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                        <span>Buy request sent — waiting for seller approval</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setActiveBuyChatRequestId(selectedListingBuyRequest.id);
                          setBuyChatError(null);
                          setShowBuyApplicantsFullScreen(true);
                        }}
                        className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat with Seller</span>
                      </button>
                    </div>
                  )}
                  {selectedListingBuyRequest?.status === 'declined' && (
                    <div className="w-full py-2 px-3 rounded-xl bg-slate-100 text-center text-xs text-slate-600">
                      Buy request was declined — you can apply to buy again
                    </div>
                  )}
                  <div className="flex gap-2">
                    {selectedListingViewing?.status !== 'confirmed' && !isViewingFormOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setConfirmBuyListingId(null);
                          setViewingFormError(null);
                          setViewingDate(selectedListingViewing?.viewDate || getTodayDateString());
                          setViewingTime(selectedListingViewing?.viewTime || getDefaultTimeString());
                          setViewingNote(selectedListingViewing?.note || '');
                          setShowViewingFormForListingId(selectedListingLive.id);
                        }}
                        className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          {selectedListingViewing?.status === 'declined'
                            ? 'Arrange Again'
                            : selectedListingViewing?.status === 'pending'
                            ? 'Reschedule'
                            : 'Arrange Viewing'}
                        </span>
                      </button>
                    )}
                    {selectedListingBuyRequest?.status !== 'pending' && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setShowViewingFormForListingId(null);
                          setBuyNote(selectedListingBuyRequest?.note || '');
                          setConfirmBuyListingId(selectedListingLive.id);
                        }}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>
                          {selectedListingBuyRequest?.status === 'declined' ? 'Buy Again' : 'Buy Item'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Seller: Viewing requests, Buy Item Applicants & Remove Listing */}
          {isSeller && (
            <div className="mt-3 space-y-2.5">
              {selectedListingOrder && (() => {
                const matchedSellerReq = incomingBuyRequests.find(
                  (r) => r.listingId === selectedListingLive.id && r.buyerId === selectedListingOrder.buyerId
                );
                return (
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 space-y-2 text-xs text-slate-800">
                    <div>
                      Sold to <span className="font-semibold text-slate-900">{selectedListingOrder.buyerName}</span> ({selectedListingOrder.price})
                    </div>
                    {matchedSellerReq && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setActiveBuyChatRequestId(matchedSellerReq.id);
                          setBuyChatError(null);
                          setShowBuyApplicantsFullScreen(true);
                        }}
                        className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat with Buyer</span>
                      </button>
                    )}
                  </div>
                );
              })()}

              {selectedListingIncomingBuyRequests.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                      Buy Item Applicants ({selectedListingIncomingBuyRequests.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setActiveBuyChatRequestId(selectedListingIncomingBuyRequests[0].id);
                        setBuyChatError(null);
                        setShowBuyApplicantsFullScreen(true);
                      }}
                      className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 underline cursor-pointer"
                    >
                      Open Full Screen
                    </button>
                  </div>
                  {selectedListingIncomingBuyRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          {req.buyerPhotoUrl && isSafeImageSrc(req.buyerPhotoUrl) ? (
                            <img
                              src={req.buyerPhotoUrl}
                              alt={req.buyerName}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
                              <UserIcon className="w-3 h-3 text-white" />
                            </div>
                          )}
                          <span className="font-semibold text-slate-900 truncate">{req.buyerName}</span>
                        </div>
                        <span className="text-[11px] text-emerald-700 font-semibold shrink-0">{req.price}</span>
                      </div>
                      {req.note && <p className="text-[11px] text-slate-600 italic">"{req.note}"</p>}
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            setActiveBuyChatRequestId(req.id);
                            setBuyChatError(null);
                            setShowBuyApplicantsFullScreen(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3 text-blue-600" />
                          <span>Chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            void handleAcceptBuyRequest(req);
                          }}
                          disabled={processingBuyRequestId !== null}
                          className="flex-1 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-[11px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
                        >
                          {processingBuyRequestId === req.id && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            void handleDeclineBuyRequest(req);
                          }}
                          disabled={processingBuyRequestId !== null}
                          className="flex-1 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-[11px] text-slate-700 cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedListingIncomingViewings.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    Organize View Time ({selectedListingIncomingViewings.length})
                  </p>
                  {selectedListingIncomingViewings.map((viewing) => (
                    <div
                      key={viewing.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          {viewing.buyerPhotoUrl && isSafeImageSrc(viewing.buyerPhotoUrl) ? (
                            <img
                              src={viewing.buyerPhotoUrl}
                              alt={viewing.buyerName}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-emerald-600 flex items-center justify-center shrink-0">
                              <UserIcon className="w-3 h-3 text-white" />
                            </div>
                          )}
                          <span className="font-semibold text-slate-900 truncate">{viewing.buyerName}</span>
                        </div>
                        <span className="text-[11px] text-emerald-700 font-medium shrink-0">
                          {viewing.viewDate} • {viewing.viewTime}
                        </span>
                      </div>
                      {viewing.note && (
                        <p className="text-[11px] text-slate-600 italic">{viewing.note}</p>
                      )}
                      {viewing.status === 'pending' ? (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              void handleRespondViewing(viewing, 'confirmed');
                            }}
                            disabled={processingViewingId !== null}
                            className="flex-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-[11px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
                          >
                            {processingViewingId === viewing.id && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>Confirm</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              void handleRespondViewing(viewing, 'declined');
                            }}
                            disabled={processingViewingId !== null}
                            className="flex-1 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 text-[11px] text-slate-700 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] font-medium text-emerald-700">Viewing confirmed</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isStillLive && !selectedListingOrder && (
                <button
                  onClick={() => void handleDeleteListing(selectedListingLive.id)}
                  disabled={deletingListingId === selectedListingLive.id}
                  className="w-full py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingListingId === selectedListingLive.id ? 'Removing...' : 'Remove Listing'}</span>
                </button>
              )}
            </div>
          )}
        </div>
        );
      })()}

      {/* Post / Hired Service Completion & Star Rating Modal */}
      {(ratingTargetPost || ratingTargetService) && (
        <div
          onClick={() => {
            setRatingError(null);
            setRatingTargetPost(null);
            setRatingTargetService(null);
          }}
          className="fixed inset-0 z-[1200] bg-slate-950/55 backdrop-blur-md flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={ratingTargetService ? handleCompleteAndRateService : handleCompleteAndRatePost}
            className="w-full max-w-sm rounded-3xl bg-white/20 backdrop-blur-xl border border-white/30 shadow-2xl p-6 text-white space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Complete & Rate</h2>
              <button
                type="button"
                onClick={() => {
                  setRatingError(null);
                  setRatingTargetPost(null);
                  setRatingTargetService(null);
                }}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <p className="text-xs text-white/85">
              {ratingTargetService ? (
                <>
                  Rate <span className="font-semibold text-white">{ratingTargetService.providerName}</span> for completing this service:
                </>
              ) : (
                <>
                  Rate <span className="font-semibold text-white">{ratingTargetPost?.assignedUserName}</span> for completing this post:
                </>
              )}
            </p>

            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingStars(star)}
                  className="p-1 transition-transform active:scale-90 cursor-pointer"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= ratingStars
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-white/40'
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              maxLength={300}
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="Optional feedback for their profile..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40 resize-none"
            />

            {ratingError && (
              <div className="rounded-xl bg-amber-500/20 border border-amber-300/40 px-3 py-2 text-xs text-amber-100 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>{ratingError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingRating}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>
                {isSubmittingRating
                  ? 'Saving...'
                  : ratingError
                  ? 'Retry & Submit Rating'
                  : ratingTargetService
                  ? 'Service Completed & Submit Rating'
                  : 'Post Completed & Submit Rating'}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* Completion & Star Rating Congratulations Modal */}
      {congratulationInfo && (
        <div
          onClick={() => setCongratulationInfo(null)}
          className="fixed inset-0 z-[1250] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-gradient-to-br from-emerald-500/30 via-slate-900/85 to-amber-500/25 backdrop-blur-xl border border-white/30 shadow-2xl p-6 text-white text-center space-y-4"
          >
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-400/25 border border-amber-300/50 flex items-center justify-center shadow-lg">
              <Trophy className="w-7 h-7 text-amber-300" />
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>{congratulationInfo.contextLabel || 'Post Completed'}</span>
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              </div>
              <h2 className="text-xl font-bold text-white">{congratulationInfo.title}</h2>
              <p className="text-xs text-white/85 leading-relaxed">{congratulationInfo.subtitle}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/10 border border-white/20 space-y-2">
              <div className="flex items-center justify-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-6 h-6 ${
                      star <= congratulationInfo.stars
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-white/25'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs font-semibold text-amber-200">
                {congratulationInfo.stars} / 5 Star Rating
              </p>
              {congratulationInfo.comment && (
                <p className="text-xs text-white/80 italic">"{congratulationInfo.comment}"</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                triggerClickSound();
                setCongratulationInfo(null);
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm cursor-pointer transition-colors"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}

      {/* Create Menu Overlay with See-Through Background Wallpaper */}
      {activeOverlay !== null && (
        <div
          onClick={() => setActiveOverlay(null)}
          className="fixed inset-0 z-[1100] bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4 transition-all overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white/20 backdrop-blur-xl border border-white/30 shadow-2xl p-6 text-white max-h-[90vh] overflow-y-auto"
          >
            {activeOverlay === 'menu' && (
              <>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-base font-semibold tracking-tight text-white">Menu</h2>
                  <button
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay(null);
                    }}
                    aria-label="Close menu"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-x-4 gap-y-5 py-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleMenuFeatureClick(() => {
                        setFormError(null);
                        setActiveOverlay('post');
                      })
                    }
                    className="flex flex-col items-center justify-center gap-1.5 p-2 min-h-[44px] bg-transparent outline-none focus:outline-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="w-12 h-12 flex items-center justify-center">
                      <PenSquare
                        className="w-7 h-7 text-rose-400 drop-shadow-sm"
                        fill="currentColor"
                        fillOpacity={0.28}
                        strokeWidth={1.85}
                      />
                    </div>
                    <span className="text-xs font-medium text-white text-center">Create Post</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleMenuFeatureClick(() => {
                        setFormError(null);
                        setActiveOverlay('sell');
                      })
                    }
                    className="flex flex-col items-center justify-center gap-1.5 p-2 min-h-[44px] bg-transparent outline-none focus:outline-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="w-12 h-12 flex items-center justify-center">
                      <Tag
                        className="w-7 h-7 text-emerald-400 drop-shadow-sm"
                        fill="currentColor"
                        fillOpacity={0.28}
                        strokeWidth={1.85}
                      />
                    </div>
                    <span className="text-xs font-medium text-white text-center">Sell item</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleMenuFeatureClick(() => {
                        setActiveOverlay('profile');
                      })
                    }
                    className="flex flex-col items-center justify-center gap-1.5 p-2 min-h-[44px] bg-transparent outline-none focus:outline-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="w-12 h-12 flex items-center justify-center">
                      {effectiveSelfie ? (
                        <img
                          src={effectiveSelfie}
                          alt="Profile selfie"
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border-2 border-blue-400"
                        />
                      ) : (
                        <UserIcon
                          className="w-7 h-7 text-blue-400 drop-shadow-sm"
                          fill="currentColor"
                          fillOpacity={0.28}
                          strokeWidth={1.85}
                        />
                      )}
                    </div>
                    <span className="text-xs font-medium text-white text-center">Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleMenuFeatureClick(() => {
                        setActiveOverlay(null);
                        setShowSeekersFullScreen(true);
                      })
                    }
                    className="flex flex-col items-center justify-center gap-1.5 p-2 min-h-[44px] bg-transparent outline-none focus:outline-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="w-12 h-12 flex items-center justify-center">
                      <SeekerLogo className="w-7 h-7 text-cyan-400 drop-shadow-sm" filled />
                    </div>
                    <span className="text-xs font-medium text-white text-center">Seekers</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleMenuFeatureClick(() => {
                        setHistoryFilter('all');
                        setActiveOverlay('history');
                      })
                    }
                    className="flex flex-col items-center justify-center gap-1.5 p-2 min-h-[44px] bg-transparent outline-none focus:outline-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="w-12 h-12 flex items-center justify-center">
                      <History
                        className="w-7 h-7 text-indigo-400 drop-shadow-sm"
                        fill="currentColor"
                        fillOpacity={0.24}
                        strokeWidth={1.85}
                      />
                    </div>
                    <span className="text-xs font-medium text-white text-center">History</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleMenuFeatureClick(() => {
                        setActiveOverlay(null);
                        setActiveBuyChatRequestId(null);
                        setContactSearchQuery('');
                        setBuyChatError(null);
                        setShowBuyApplicantsFullScreen(true);
                      })
                    }
                    className="relative flex flex-col items-center justify-center gap-1.5 p-2 min-h-[44px] bg-transparent outline-none focus:outline-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="relative w-12 h-12 flex items-center justify-center">
                      <MessageCircle
                        className="w-7 h-7 text-sky-400 drop-shadow-sm"
                        fill="currentColor"
                        fillOpacity={0.28}
                        strokeWidth={1.85}
                      />
                      {pendingIncomingBuyRequests.length > 0 && (
                        <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border border-white/70">
                          {pendingIncomingBuyRequests.length}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-white text-center">Chat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleMenuFeatureClick(() => {
                        setActiveOverlay('settings');
                      })
                    }
                    className="col-start-2 flex flex-col items-center justify-center gap-1.5 p-2 min-h-[44px] bg-transparent outline-none focus:outline-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <div className="w-12 h-12 flex items-center justify-center">
                      <Settings
                        className="w-7 h-7 text-amber-400 drop-shadow-sm"
                        fill="currentColor"
                        fillOpacity={0.26}
                        strokeWidth={1.85}
                      />
                    </div>
                    <span className="text-xs font-medium text-white text-center">Settings</span>
                  </button>
                </div>
              </>
            )}

            {activeOverlay === 'post' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay('menu');
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 text-white" />
                  </button>
                  <h2 className="text-base font-semibold text-white">Create Post</h2>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay(null);
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>

                {!currentUser ? (
                  renderManualAuthPanel(
                    'Sign in or create an account to publish a live post on the map for all users.'
                  )
                ) : (
                  <form onSubmit={handlePublishPost} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-white/80 mb-1">
                        Describe the post
                      </label>
                      <textarea
                        required
                        rows={3}
                        maxLength={1000}
                        value={postDescription}
                        onChange={(e) => setPostDescription(e.target.value)}
                        placeholder="Describe what you need done or are posting about..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40 resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-white/80 mb-1">
                        Location of post (shows on map)
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={postLocationQuery}
                          onChange={(e) => {
                            setPostLocationQuery(e.target.value);
                            setPostCoords(null);
                          }}
                          placeholder="Search address, area, or pick below..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                        />
                        {postLocationResults.length > 0 && (
                          <div className="mt-1.5 rounded-xl bg-slate-900/95 border border-white/20 overflow-hidden max-h-36 overflow-y-auto">
                            {postLocationResults.map((res) => (
                              <button
                                key={res.place_id}
                                type="button"
                                onClick={() => {
                                  setPostCoords({
                                    lat: parseFloat(res.lat),
                                    lng: parseFloat(res.lon),
                                    name: res.display_name.slice(0, 200),
                                  });
                                  setPostLocationQuery(res.display_name);
                                  setPostLocationResults([]);
                                }}
                                className="w-full text-left px-3 py-2 text-xs text-white/90 hover:bg-white/15 border-b border-white/10 last:border-none flex items-start gap-2 cursor-pointer"
                              >
                                <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                                <span className="line-clamp-2">{res.display_name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => void useMyLocationForForm('post')}
                          className="flex-1 py-1.5 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <LocateFixed className="w-3.5 h-3.5" />
                          <span>My Location</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPickingFor('post');
                            setActiveOverlay(null);
                          }}
                          className="flex-1 py-1.5 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>Pick on Map</span>
                        </button>
                      </div>
                      {postCoords && (
                        <p className="mt-1 text-[11px] text-emerald-200 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          <span>
                            Pinned: {postCoords.lat.toFixed(4)}°, {postCoords.lng.toFixed(4)}°
                          </span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-white/80 mb-1">
                        Experiences needed
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={300}
                        value={postExperiences}
                        onChange={(e) => setPostExperiences(e.target.value)}
                        placeholder="e.g. 2+ years carpentry, own tools..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-white/80 mb-1">Budget</label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={postBudget}
                        onChange={(e) => setPostBudget(e.target.value)}
                        placeholder={`e.g. ${formatCurrencySample(150, userCurrency, userCountryCode)}`}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-medium text-white/80 mb-1">Date</label>
                        <input
                          type="date"
                          required
                          value={postDate}
                          onChange={(e) => setPostDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-white/80 mb-1">Time</label>
                        <input
                          type="time"
                          required
                          value={postTime}
                          onChange={(e) => setPostTime(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                        />
                      </div>
                    </div>

                    {formError && <p className="text-xs text-rose-200">{formError}</p>}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSubmitting ? 'Publishing...' : 'Publish Live to Map'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {activeOverlay === 'sell' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay('menu');
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 text-white" />
                  </button>
                  <h2 className="text-base font-semibold text-white">Sell item</h2>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay(null);
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>

                {!currentUser ? (
                  renderManualAuthPanel(
                    'Sign in or create an account to list an item live on the map.'
                  )
                ) : (
                  <form onSubmit={handlePublishSale} className="space-y-3">
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={itemTitle}
                      onChange={(e) => setItemTitle(e.target.value)}
                      placeholder="Item name..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                    />
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder={`Price (e.g. ${formatCurrencySample(25, userCurrency, userCountryCode)})`}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                    />
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={itemDescription}
                      onChange={(e) => setItemDescription(e.target.value)}
                      placeholder="Item details..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40 resize-none"
                    />

                    {/* Device Item Images Selection */}
                    <div className="space-y-2">
                      <input
                        ref={itemImageInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => void handleItemImagesSelect(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          itemImageInputRef.current?.click();
                        }}
                        disabled={itemImages.length >= 4 || isProcessingItemImages}
                        className="w-full py-2.5 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-55 border border-dashed border-white/35 text-xs font-medium text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        {isProcessingItemImages ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ImagePlus className="w-4 h-4 text-emerald-300" />
                        )}
                        <span>
                          {isProcessingItemImages
                            ? 'Processing images...'
                            : itemImages.length > 0
                            ? `Add Item Images (${itemImages.length}/4)`
                            : 'Upload Item Images from Device (up to 4)'}
                        </span>
                      </button>

                      {itemImages.length > 0 && (
                        <div className="grid grid-cols-4 gap-2">
                          {itemImages.map((imgUrl, idx) => (
                            <div
                              key={`item-preview-${idx}`}
                              className="relative aspect-square rounded-xl overflow-hidden border border-white/30 bg-slate-900/40"
                            >
                              <img
                                src={imgUrl}
                                alt={`Item preview ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                aria-label="Remove item image"
                                onClick={() => {
                                  triggerClickSound();
                                  setItemImages((prev) => prev.filter((_, i) => i !== idx));
                                }}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-950/75 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <input
                        type="text"
                        value={itemLocationQuery}
                        onChange={(e) => {
                          setItemLocationQuery(e.target.value);
                          setItemCoords(null);
                        }}
                        placeholder="Item pickup location..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                      />
                      {itemLocationResults.length > 0 && (
                        <div className="mt-1.5 rounded-xl bg-slate-900/95 border border-white/20 overflow-hidden max-h-32 overflow-y-auto">
                          {itemLocationResults.map((res) => (
                            <button
                              key={res.place_id}
                              type="button"
                              onClick={() => {
                                setItemCoords({
                                  lat: parseFloat(res.lat),
                                  lng: parseFloat(res.lon),
                                  name: res.display_name.slice(0, 200),
                                });
                                setItemLocationQuery(res.display_name);
                                setItemLocationResults([]);
                              }}
                              className="w-full text-left px-3 py-2 text-xs text-white/90 hover:bg-white/15 border-b border-white/10 last:border-none flex items-start gap-2 cursor-pointer"
                            >
                              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span className="line-clamp-2">{res.display_name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => void useMyLocationForForm('sell')}
                          className="flex-1 py-1.5 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <LocateFixed className="w-3.5 h-3.5" />
                          <span>My Location</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPickingFor('sell');
                            setActiveOverlay(null);
                          }}
                          className="flex-1 py-1.5 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>Pick on Map</span>
                        </button>
                      </div>
                    </div>

                    {formError && <p className="text-xs text-rose-200">{formError}</p>}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSubmitting ? 'Publishing...' : 'List Item on Map'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {activeOverlay === 'history' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay('menu');
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4 text-white" />
                  </button>
                  <h2 className="text-base font-semibold text-white">
                    History{currentUser ? ` (${userHistoryItems.length})` : ''}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay(null);
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>

                {!currentUser ? (
                  renderManualAuthPanel(
                    'Sign in or create an account to view your complete activity history.'
                  )
                ) : (
                  <>
                    <div className="flex gap-1.5 overflow-x-auto p-1.5 rounded-2xl bg-white/95 border border-slate-200 shadow-sm">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'posts', label: 'Posts' },
                          { id: 'applications', label: 'Apps' },
                          { id: 'items', label: 'Items' },
                          { id: 'services', label: 'Services' },
                          { id: 'ratings', label: 'Ratings' },
                          { id: 'referrals', label: 'Referrals' },
                        ] as const
                      ).map((tab) => {
                        const count =
                          tab.id === 'all'
                            ? userHistoryItems.length
                            : userHistoryItems.filter((item) => item.category === tab.id).length;
                        const isActive = historyFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              setHistoryFilter(tab.id);
                            }}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-slate-900 text-white shadow-sm'
                                : 'bg-transparent hover:bg-slate-100 text-slate-700'
                            }`}
                          >
                            {tab.label} ({count})
                          </button>
                        );
                      })}
                    </div>

                    {(() => {
                      const filteredHistory =
                        historyFilter === 'all'
                          ? userHistoryItems
                          : userHistoryItems.filter((item) => item.category === historyFilter);

                      if (filteredHistory.length === 0) {
                        return (
                          <div className="p-6 rounded-2xl bg-white/10 border border-white/20 text-center space-y-2">
                            <History className="w-7 h-7 text-white/55 mx-auto" />
                            <p className="text-sm font-medium text-white">No history yet</p>
                            <p className="text-xs text-white/70">
                              Your posts, applications, items, ratings, and referrals will appear here.
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-0.5">
                          {filteredHistory.map((item) => {
                            const badgeClasses =
                              item.badgeTone === 'emerald'
                                ? 'bg-emerald-500/25 text-emerald-200 border-emerald-300/35'
                                : item.badgeTone === 'blue'
                                ? 'bg-blue-500/25 text-blue-200 border-blue-300/35'
                                : item.badgeTone === 'amber'
                                ? 'bg-amber-500/25 text-amber-200 border-amber-300/35'
                                : item.badgeTone === 'rose'
                                ? 'bg-rose-500/25 text-rose-200 border-rose-300/35'
                                : 'bg-white/15 text-white/80 border-white/25';
                            const formattedDate = formatHistoryDate(item.timestampMs);

                            return (
                              <div
                                key={item.id}
                                className="p-3 rounded-2xl bg-white/10 border border-white/15 space-y-1.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-semibold text-white leading-snug">
                                    {item.title}
                                  </p>
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border shrink-0 ${badgeClasses}`}
                                  >
                                    {item.badge}
                                  </span>
                                </div>
                                <p className="text-[11px] text-white/80 leading-relaxed">
                                  {item.subtitle}
                                </p>
                                {(item.extra || formattedDate) && (
                                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-white/60">
                                    <span className="truncate">{item.extra || ''}</span>
                                    {formattedDate && (
                                      <span className="shrink-0">{formattedDate}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>
            )}

            {activeOverlay === 'profile' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay('menu');
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4 text-white" />
                  </button>
                  <h2 className="text-base font-semibold text-white">Profile</h2>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {currentUser && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            setReferralsSearchQuery('');
                            setShowReferralsFullScreen(true);
                          }}
                          title="Referrals"
                          aria-label="Open Referrals full screen"
                          className="w-8 h-8 rounded-full bg-blue-500/25 hover:bg-blue-500/40 border border-blue-300/45 flex items-center justify-center cursor-pointer transition-colors relative"
                        >
                          <Users className="w-4 h-4 text-blue-200" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            setShowTenantPopup(true);
                          }}
                          title="Tenant"
                          aria-label="Open Tenant profit and referral pop-up"
                          className="w-8 h-8 rounded-full bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/45 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Building2 className="w-4 h-4 text-amber-200" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setActiveOverlay(null);
                      }}
                      className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4 text-white" />
                    </button>
                  </div>
                </div>

                <input
                  ref={selfieInputRef}
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handleSelfieUpload}
                  className="hidden"
                />

                {currentUser ? (
                  <>
                    <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/15 border border-white/20">
                      <div className="relative shrink-0">
                        {effectiveSelfie ? (
                          <img
                            src={effectiveSelfie}
                            alt={currentUser.displayName || 'User selfie'}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-full object-cover border-2 border-white/70 shadow-lg"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-blue-500/80 flex items-center justify-center border-2 border-white/40">
                            <UserIcon className="w-7 h-7 text-white" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            selfieInputRef.current?.click();
                          }}
                          title="Take or choose face selfie"
                          className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-700 border-2 border-slate-900 flex items-center justify-center shadow cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5 text-white" />
                        </button>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-white truncate">
                          {currentUser.displayName || 'User'}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span className="text-xs font-semibold text-amber-200">
                            {averageRating
                              ? `${averageRating} (${myRatings.length})`
                              : 'No ratings yet'}
                          </span>
                        </div>
                        {customSelfie && currentUser.photoURL && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              persistCustomSelfie('');
                            }}
                            className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-200 hover:text-white cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Use Google photo</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Basic User Information */}
                    <div className="p-3.5 rounded-2xl bg-white/15 border border-white/20 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-white/70 flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-blue-300" />
                          Email
                        </span>
                        <span className="text-white font-medium truncate max-w-[200px]">
                          {currentUser.email || 'Not provided'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-white/70 flex items-center gap-1.5">
                          <ShieldCheck
                            className={`w-3.5 h-3.5 ${
                              isEmailVerified ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          />
                          Account Status
                        </span>
                        <span
                          className={`font-medium ${
                            isEmailVerified ? 'text-emerald-200' : 'text-amber-200'
                          }`}
                        >
                          {isEmailVerified ? 'Verified' : 'Unverified'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-white/70 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-300" />
                          GPS Location
                        </span>
                        <span className="text-white font-medium">
                          {userCoords
                            ? `${userCoords.lat.toFixed(4)}°, ${userCoords.lng.toFixed(4)}°`
                            : 'Unavailable'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-white/70 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-white/70" />
                          Member Since
                        </span>
                        <span className="text-white font-medium">
                          {currentUser.metadata.creationTime
                            ? new Date(currentUser.metadata.creationTime).toLocaleDateString()
                            : 'Today'}
                        </span>
                      </div>
                    </div>

                    {!isEmailVerified && (
                      <div className="p-3.5 rounded-2xl bg-amber-500/20 border border-amber-300/40 space-y-2.5">
                        <p className="text-xs text-amber-100 leading-relaxed">
                          Verify your email address to publish posts, apply, arrange viewings, buy items, and unlock Tenant referrals.
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isSendingVerification}
                            onClick={() => {
                              triggerClickSound();
                              void handleResendVerificationEmail();
                            }}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            {isSendingVerification ? 'Sending...' : 'Resend Link'}
                          </button>
                          <button
                            type="button"
                            disabled={isRefreshingVerification}
                            onClick={() => {
                              triggerClickSound();
                              void handleRefreshVerificationStatus();
                            }}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            {isRefreshingVerification ? 'Checking...' : "I've Verified"}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5 text-center">
                      <div className="p-3 rounded-2xl bg-white/15 border border-white/20">
                        <div className="text-lg font-bold text-white">{myPostsCount}</div>
                        <div className="text-xs text-white/75">My Posts</div>
                      </div>
                      <div className="p-3 rounded-2xl bg-white/15 border border-white/20">
                        <div className="text-lg font-bold text-white">{myListingsCount}</div>
                        <div className="text-xs text-white/75">My Items</div>
                      </div>
                    </div>

                    {/* Star Ratings Received */}
                    {myRatings.length > 0 && (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        <p className="text-xs font-semibold text-white/80">Ratings Received</p>
                        {myRatings.map((rating) => (
                          <div
                            key={rating.id}
                            className="p-3 rounded-2xl bg-white/10 border border-white/15 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-white truncate">
                                {rating.fromUserName}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-3 h-3 ${
                                      s <= rating.stars
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-white/30'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            {rating.comment && (
                              <p className="text-xs text-white/80">{rating.comment}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Item Owner Inbox: Organize View Time & Buy Item Applicants */}
                    {(pendingIncomingViewings.length > 0 ||
                      pendingIncomingBuyRequests.length > 0 ||
                      confirmedIncomingViewings.length > 0 ||
                      sellerItemOrders.length > 0) && (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        <p className="text-xs font-semibold text-white/80">
                          My Item Viewings & Buy Applicants
                        </p>

                        {pendingIncomingBuyRequests.map((req) => (
                          <div
                            key={`prof-buy-${req.id}`}
                            className="p-3 rounded-2xl bg-white/10 border border-blue-400/25 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/85 text-white">
                                Buy Applicant
                              </span>
                              <span className="text-xs font-semibold text-emerald-300">{req.price}</span>
                            </div>
                            <p className="text-xs text-white">
                              <span className="font-semibold">{req.buyerName}</span> applied to buy{' '}
                              <span className="font-semibold">{req.listingTitle}</span>
                            </p>
                            {req.note && <p className="text-[11px] text-white/75 italic">"{req.note}"</p>}
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  triggerClickSound();
                                  setActiveOverlay(null);
                                  setActiveBuyChatRequestId(req.id);
                                  setBuyChatError(null);
                                  setShowBuyApplicantsFullScreen(true);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-blue-300" />
                                <span>Chat</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  triggerClickSound();
                                  void handleAcceptBuyRequest(req);
                                }}
                                disabled={processingBuyRequestId !== null}
                                className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                              >
                                {processingBuyRequestId === req.id && (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                )}
                                <span>Accept</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  triggerClickSound();
                                  void handleDeclineBuyRequest(req);
                                }}
                                disabled={processingBuyRequestId !== null}
                                className="flex-1 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-50 text-white text-xs cursor-pointer"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}

                        {pendingIncomingViewings.map((viewing) => (
                          <div
                            key={`prof-view-${viewing.id}`}
                            className="p-3 rounded-2xl bg-white/10 border border-emerald-400/25 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/80 text-white">
                                Organize View Time
                              </span>
                              <span className="text-[11px] text-white/75">
                                {viewing.viewDate} • {viewing.viewTime}
                              </span>
                            </div>
                            <p className="text-xs text-white">
                              <span className="font-semibold">{viewing.buyerName}</span> wants to view{' '}
                              <span className="font-semibold">{viewing.listingTitle}</span>
                            </p>
                            {viewing.note && (
                              <p className="text-[11px] text-white/75 italic">"{viewing.note}"</p>
                            )}
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  triggerClickSound();
                                  void handleRespondViewing(viewing, 'confirmed');
                                }}
                                disabled={processingViewingId !== null}
                                className="flex-1 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                              >
                                {processingViewingId === viewing.id && (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                )}
                                <span>Confirm</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  triggerClickSound();
                                  void handleRespondViewing(viewing, 'declined');
                                }}
                                disabled={processingViewingId !== null}
                                className="flex-1 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-50 text-white text-xs cursor-pointer"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}

                        {confirmedIncomingViewings.map((viewing) => (
                          <div
                            key={`prof-conf-${viewing.id}`}
                            className="p-2.5 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-white">
                              Viewing: <span className="font-semibold">{viewing.buyerName}</span> ({viewing.listingTitle})
                            </span>
                            <span className="text-[11px] text-emerald-200 shrink-0">
                              {viewing.viewDate} {viewing.viewTime}
                            </span>
                          </div>
                        ))}

                        {sellerItemOrders.map((order) => (
                          <div
                            key={`prof-sold-${order.id}`}
                            className="p-2.5 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-white">
                              Sold: <span className="font-semibold">{order.listingTitle}</span> to{' '}
                              <span className="font-semibold">{order.buyerName}</span>
                            </span>
                            <span className="text-emerald-300 font-semibold shrink-0">{order.price}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {allBuyChatRequests.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setActiveOverlay(null);
                          setActiveBuyChatRequestId(
                            pendingIncomingBuyRequests[0]?.id ?? allBuyChatRequests[0].id
                          );
                          setBuyChatError(null);
                          setShowBuyApplicantsFullScreen(true);
                        }}
                        className="w-full py-2.5 rounded-xl bg-blue-600/80 hover:bg-blue-600 border border-blue-400/40 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>
                          Buy Applicants & Chat ({allBuyChatRequests.length})
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        void handleSignOut();
                      }}
                      className="w-full py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium text-white flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <div className="p-5 rounded-2xl bg-white/15 border border-white/25 text-center space-y-3">
                    <div className="relative inline-block mx-auto">
                      {effectiveSelfie ? (
                        <img
                          src={effectiveSelfie}
                          alt="Face selfie"
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-full object-cover border-2 border-white/70 shadow-lg mx-auto"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-blue-500/80 flex items-center justify-center border-2 border-white/40 mx-auto">
                          <UserIcon className="w-7 h-7 text-white" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          selfieInputRef.current?.click();
                        }}
                        title="Take or choose face selfie"
                        className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-700 border-2 border-slate-900 flex items-center justify-center shadow cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 text-white" />
                      </button>
                    </div>
                    {userCoords && (
                      <p className="text-xs text-white/70">
                        Current GPS: {userCoords.lat.toFixed(4)}°, {userCoords.lng.toFixed(4)}°
                      </p>
                    )}
                    {renderManualAuthPanel(
                      'Sign in or create an account to view your profile, ratings, posts, and listings.'
                    )}
                  </div>
                )}
              </div>
            )}

            {activeOverlay === 'settings' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay('menu');
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 text-white" />
                  </button>
                  <h2 className="text-base font-semibold text-white">Settings</h2>
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setActiveOverlay(null);
                    }}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !soundEnabled;
                      setSoundEnabled(next);
                      if (next) playClickSound(true);
                    }}
                    className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-white/15 hover:bg-white/20 border border-white/20 text-sm cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      {soundEnabled ? (
                        <Volume2 className="w-4 h-4 text-blue-200" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-white/60" />
                      )}
                      <span>Click Sounds</span>
                    </span>
                    <span
                      className={`font-semibold ${
                        soundEnabled ? 'text-emerald-200' : 'text-white/60'
                      }`}
                    >
                      {soundEnabled ? 'On' : 'Off'}
                    </span>
                  </button>

                  <div className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-white/15 border border-white/20 text-sm">
                    <span className="flex items-center gap-2.5">
                      <Globe className="w-4 h-4 text-emerald-200" />
                      <span>Currency</span>
                    </span>
                    <span className="font-semibold text-white">
                      {userCurrency} ({userCountryName || userCountryCode})
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tenant Pop-up Modal (Total Profit, Tenant Sub Profit, User Sub Profit, Referral Link) */}
      {showTenantPopup && (
        <div
          onClick={() => setShowTenantPopup(false)}
          className="fixed inset-0 z-[1200] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white/20 backdrop-blur-xl border border-white/30 shadow-2xl p-6 text-white space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-400/25 border border-amber-300/45 flex items-center justify-center">
                  <Building2 className="w-4 h-4 text-amber-200" />
                </div>
                <h2 className="text-base font-semibold text-white">Tenant</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerClickSound();
                  setShowTenantPopup(false);
                }}
                aria-label="Close Tenant pop-up"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Total Profit Balance */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/30 to-blue-500/25 border border-white/25 text-center space-y-1">
              <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-white/80">
                <Wallet className="w-3.5 h-3.5 text-emerald-200" />
                <span>Total Profit Balance</span>
              </div>
              <div className="text-3xl font-bold tracking-tight text-white">
                {formatProfitCurrency(tenantAccount?.totalProfit ?? 0)}
              </div>
            </div>

            {/* Tenant Sub Profit & User Sub Profit Balances */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-white/15 border border-white/20 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                  <Building2 className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span>Tenant Sub Profit</span>
                </div>
                <div className="text-base font-bold text-white">
                  {formatProfitCurrency(tenantAccount?.tenantSubProfit ?? 0)}
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/15 border border-white/20 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                  <Users className="w-3.5 h-3.5 text-blue-200 shrink-0" />
                  <span>User Sub Profit</span>
                </div>
                <div className="text-base font-bold text-white">
                  {formatProfitCurrency(tenantAccount?.userSubProfit ?? 0)}
                </div>
              </div>
            </div>

            {/* Tenant Referral Link to Share and Build Network */}
            {currentUser ? (
              (() => {
                const referralCode = tenantAccount?.referralCode || currentUser.uid;
                const referralLink = `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`;
                const handleCopyReferral = async () => {
                  triggerClickSound();
                  try {
                    await navigator.clipboard.writeText(referralLink);
                    setTenantCopied(true);
                    setTimeout(() => setTenantCopied(false), 2000);
                  } catch {
                    // Fallback ignored
                  }
                };
                const handleShareReferral = async () => {
                  triggerClickSound();
                  if (navigator.share) {
                    try {
                      await navigator.share({
                        title: 'Join my Tenant Network',
                        text: 'Join my network using my Tenant referral link!',
                        url: referralLink,
                      });
                      return;
                    } catch {
                      // User cancelled or share failed; fall back to copy
                    }
                  }
                  await handleCopyReferral();
                };
                return (
                  <div className="p-3.5 rounded-2xl bg-white/15 border border-white/20 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-amber-200" />
                        <span>Tenant Referral Link</span>
                      </span>
                      <span className="text-[11px] text-emerald-200 font-medium">
                        {myNetworkReferrals.length} in network
                      </span>
                    </div>

                    <p className="text-[11px] text-white/75">
                      Share your link to invite tenants &amp; users and grow your network.
                    </p>

                    <input
                      type="text"
                      readOnly
                      value={referralLink}
                      onFocus={(e) => e.target.select()}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950/50 border border-white/20 text-xs text-white/90 focus:outline-none"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyReferral()}
                        className="py-2 rounded-xl bg-white/20 hover:bg-white/30 border border-white/25 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {tenantCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-300" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShareReferral()}
                        className="py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share</span>
                      </button>
                    </div>

                    {myNetworkReferrals.length > 0 && (
                      <div className="pt-2 border-t border-white/15 space-y-1.5 max-h-28 overflow-y-auto">
                        <p className="text-[11px] font-medium text-white/75">Network Members</p>
                        {myNetworkReferrals.map((ref) => (
                          <div
                            key={ref.id}
                            className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs text-white flex items-center justify-between"
                          >
                            <span className="truncate">{ref.referredUserName}</span>
                            <span className="text-[10px] text-emerald-200 shrink-0">Joined</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              renderManualAuthPanel(
                'Sign in or create an account to generate your Tenant referral link and build your network.'
              )
            )}
          </div>
        </div>
      )}

      {/* Simple Sign-In / Sign-Up Screen */}
      {showAuthModal && !currentUser && (
        <div
          className="fixed inset-0 z-[1260] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setShowAuthModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-2xl bg-white text-slate-900 shadow-2xl p-6 space-y-5 relative"
          >
            <button
              type="button"
              aria-label="Close Sign-In Screen"
              onClick={() => {
                triggerClickSound();
                setShowAuthModal(false);
              }}
              className="absolute top-4 right-4 w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1 pr-8">
              <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
                {authMode === 'signup' ? 'Create account' : 'Sign in'}
              </h2>
              <p className="text-xs text-slate-500">
                {authMode === 'signup'
                  ? 'Enter your details to get started.'
                  : 'Welcome back. Sign in to continue.'}
              </p>
            </div>

            {renderAuthFormContent('light')}
          </div>
        </div>
      )}

      {/* Full-Screen Seekers View with Bottom Menu Bar & Province/Location Filtering */}
      {showSeekersFullScreen && (() => {
        const searchTerm = seekersSearchQuery.trim().toLowerCase();

        const servicesWithPlace = publicServices.map((srv) => ({
          srv,
          ...extractProvinceAndLocation(srv.locationName),
        }));

        const allSeekersCombined: Array<{
          id: string;
          name: string;
          photoUrl: string;
          roleText: string;
          detailText: string;
          province: string;
          location: string;
          locationName: string;
          targetType: 'post' | 'listing' | 'service';
          targetId: string;
          lat: number | null;
          lng: number | null;
          listing?: LiveListing;
          service?: ServiceOffer;
        }> = [
          ...servicesWithPlace.map(({ srv, province, location }) => ({
            id: `srv_seeker_${srv.id}`,
            name: srv.providerName || 'Seeker',
            photoUrl: srv.providerPhotoUrl || '',
            roleText: `Trade: ${srv.title} • ${srv.rate}`,
            detailText: srv.skills,
            province,
            location,
            locationName: srv.locationName,
            targetType: 'service' as const,
            targetId: srv.id,
            lat: srv.lat,
            lng: srv.lng,
            service: srv,
          })),
          ...seekersList.map((item) => {
            const locName =
              item.listing?.locationName ||
              allPostsById.get(item.targetId)?.locationName ||
              item.detailText ||
              '';
            const { province, location } = extractProvinceAndLocation(locName);
            return {
              ...item,
              province,
              location,
              locationName: locName,
            };
          }),
        ];

        const provinceCounts = new Map<string, number>();
        const sourceForProvinces =
          seekersTab === 'seekers' ? allSeekersCombined : servicesWithPlace;
        sourceForProvinces.forEach((entry) => {
          provinceCounts.set(entry.province, (provinceCounts.get(entry.province) ?? 0) + 1);
        });
        const provinceOptions = Array.from(provinceCounts.entries()).sort((a, b) =>
          a[0].localeCompare(b[0])
        );

        const locationCounts = new Map<string, number>();
        sourceForProvinces.forEach((entry) => {
          if (selectedSeekerProvince !== 'all' && entry.province !== selectedSeekerProvince) return;
          locationCounts.set(entry.location, (locationCounts.get(entry.location) ?? 0) + 1);
        });
        const locationOptions = Array.from(locationCounts.entries()).sort((a, b) =>
          a[0].localeCompare(b[0])
        );

        const filteredServices = servicesWithPlace
          .filter(({ srv, province, location }) => {
            if (selectedSeekerProvince !== 'all' && province !== selectedSeekerProvince) return false;
            if (selectedSeekerLocation !== 'all' && location !== selectedSeekerLocation) return false;
            if (!searchTerm) return true;
            return (
              srv.providerName.toLowerCase().includes(searchTerm) ||
              srv.title.toLowerCase().includes(searchTerm) ||
              srv.skills.toLowerCase().includes(searchTerm) ||
              srv.locationName.toLowerCase().includes(searchTerm) ||
              province.toLowerCase().includes(searchTerm) ||
              location.toLowerCase().includes(searchTerm)
            );
          })
          .map(({ srv }) => srv);

        const filteredAllSeekers = allSeekersCombined.filter((item) => {
          if (selectedSeekerProvince !== 'all' && item.province !== selectedSeekerProvince) {
            return false;
          }
          if (selectedSeekerLocation !== 'all' && item.location !== selectedSeekerLocation) {
            return false;
          }
          if (!searchTerm) return true;
          return (
            item.name.toLowerCase().includes(searchTerm) ||
            item.roleText.toLowerCase().includes(searchTerm) ||
            item.detailText.toLowerCase().includes(searchTerm) ||
            item.province.toLowerCase().includes(searchTerm) ||
            item.location.toLowerCase().includes(searchTerm) ||
            item.locationName.toLowerCase().includes(searchTerm)
          );
        });

        // Group Seekers by Province -> Location
        const seekersGroupedByProvinceLocation = (() => {
          const groupMap = new Map<
            string,
            { province: string; location: string; items: typeof filteredAllSeekers }
          >();
          filteredAllSeekers.forEach((item) => {
            const key = `${item.province}|||${item.location}`;
            const existing = groupMap.get(key);
            if (existing) {
              existing.items.push(item);
            } else {
              groupMap.set(key, {
                province: item.province,
                location: item.location,
                items: [item],
              });
            }
          });
          return Array.from(groupMap.values()).sort((a, b) => {
            const pCmp = a.province.localeCompare(b.province);
            return pCmp !== 0 ? pCmp : a.location.localeCompare(b.location);
          });
        })();

        const totalRequestsCount = activeIncomingHireRequests.length + myServiceHireRequests.length;

        return (
          <div className="fixed inset-0 z-[1250] bg-slate-950/35 backdrop-blur-sm text-white flex flex-col">
            {/* Search Bar at the Very Top */}
            <div className="w-full px-4 pt-4 pb-3 border-b border-slate-200 bg-white/95 backdrop-blur-xl text-slate-900 shadow-sm shrink-0">
              <div className="max-w-2xl mx-auto flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerClickSound();
                    setShowSeekersFullScreen(false);
                    setActiveOverlay('menu');
                  }}
                  aria-label="Back to Menu"
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-slate-700" />
                </button>

                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none" />
                  <input
                    type="text"
                    value={seekersSearchQuery}
                    onChange={(e) => setSeekersSearchQuery(e.target.value)}
                    placeholder="Search trades, seekers, province, location..."
                    className="w-full bg-slate-50 focus:bg-white text-slate-900 placeholder-slate-400 text-sm pl-10 pr-10 py-3 rounded-2xl shadow-sm border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                  {seekersSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setSeekersSearchQuery('')}
                      aria-label="Clear seekers search"
                      className="absolute right-3 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerClickSound();
                    setShowSeekersFullScreen(false);
                  }}
                  aria-label="Close Seekers"
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5 text-slate-700" />
                </button>
              </div>
            </div>

            {/* Seekers Main Scrollable Content (Separated per Bottom Menu Tab) */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4">
              <div className="max-w-2xl mx-auto space-y-4 pb-4">
                {/* Header Summary Bar */}
                <div className="p-3.5 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 shadow-sm flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-sm shrink-0">
                      <SeekerLogo className="w-4 h-4 text-white" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold text-slate-900 leading-tight truncate">
                        {seekersTab === 'services'
                          ? 'Seekers Trade'
                          : seekersTab === 'seekers'
                          ? 'All Seekers by Province & Location'
                          : seekersTab === 'requests'
                          ? 'Hire Requests'
                          : 'My Offered Trades'}
                      </h2>
                      <p className="text-xs text-slate-600 truncate">
                        {seekersTab === 'services'
                          ? `${filteredServices.length} live seeker trades`
                          : seekersTab === 'seekers'
                          ? `${filteredAllSeekers.length} seekers across ${provinceOptions.length} province${provinceOptions.length === 1 ? '' : 's'}`
                          : seekersTab === 'requests'
                          ? `${activeIncomingHireRequests.length} incoming • ${myServiceHireRequests.length} sent`
                          : `${myServices.length} active trade listing${myServices.length === 1 ? '' : 's'}`}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      handleOpenOfferServiceModal();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Offer Service</span>
                  </button>
                </div>

                {/* Province & Location Filter Bar (Shown on Trades and Seekers tabs) */}
                {(seekersTab === 'services' || seekersTab === 'seekers') && (
                  <div className="p-3.5 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 shadow-sm space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-700">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Filter by Province &amp; Location</span>
                      </div>
                      {(selectedSeekerProvince !== 'all' || selectedSeekerLocation !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            setSelectedSeekerProvince('all');
                            setSelectedSeekerLocation('all');
                          }}
                          className="text-[11px] font-semibold text-cyan-700 hover:text-cyan-900 underline cursor-pointer"
                        >
                          Reset filters
                        </button>
                      )}
                    </div>

                    {/* Province Chips */}
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setSelectedSeekerProvince('all');
                          setSelectedSeekerLocation('all');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                          selectedSeekerProvince === 'all'
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        }`}
                      >
                        All Provinces ({sourceForProvinces.length})
                      </button>
                      {provinceOptions.map(([prov, count]) => {
                        const active = selectedSeekerProvince === prov;
                        return (
                          <button
                            key={prov}
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              setSelectedSeekerProvince(prov);
                              setSelectedSeekerLocation('all');
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                              active
                                ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                            }`}
                          >
                            {prov} ({count})
                          </button>
                        );
                      })}
                    </div>

                    {/* Location Selector within Province */}
                    {locationOptions.length > 0 && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <label
                          htmlFor="seeker-location-select"
                          className="text-[11px] font-medium text-slate-600 shrink-0"
                        >
                          Location:
                        </label>
                        <select
                          id="seeker-location-select"
                          value={selectedSeekerLocation}
                          onChange={(e) => {
                            triggerClickSound();
                            setSelectedSeekerLocation(e.target.value);
                          }}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 cursor-pointer"
                        >
                          <option value="all">All Locations ({locationOptions.reduce((sum, [, c]) => sum + c, 0)})</option>
                          {locationOptions.map(([loc, count]) => (
                            <option key={loc} value={loc}>
                              {loc} ({count})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 1: Seekers Trade / Services Available to Hire */}
                {seekersTab === 'services' && (
                  <div className="space-y-2.5">
                    {filteredServices.length === 0 ? (
                      <div className="p-6 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 text-center space-y-2.5 shadow-md">
                        <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
                          <Briefcase className="w-5 h-5 text-slate-500" />
                        </div>
                        <p className="text-sm font-medium text-slate-900">
                          {publicServices.length === 0
                            ? 'No seeker trades offered yet'
                            : 'No matching trades in this province/location'}
                        </p>
                        <p className="text-xs text-slate-600 max-w-xs mx-auto">
                          {publicServices.length === 0
                            ? 'Tap Offer Service above to advertise your trade so other users can hire you.'
                            : 'Try choosing All Provinces or another search keyword.'}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {filteredServices.map((srv) => {
                          const hasPhoto =
                            srv.providerPhotoUrl && isSafeImageSrc(srv.providerPhotoUrl);
                          const isOwnService = currentUser?.uid === srv.providerId;
                          const myHireReq = myHireRequestsByServiceId.get(srv.id) ?? null;
                          const { province, location } = extractProvinceAndLocation(srv.locationName);
                          const tradeMeta = getSeekerTradeMeta(srv.title, srv.skills);

                          return (
                            <div
                              key={srv.id}
                              className="p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 flex flex-col justify-between gap-3 shadow-lg"
                            >
                              <div className="flex items-start gap-3.5">
                                <div className="relative shrink-0">
                                  {hasPhoto ? (
                                    <img
                                      src={srv.providerPhotoUrl}
                                      alt={srv.providerName}
                                      referrerPolicy="no-referrer"
                                      className="w-14 h-14 rounded-full object-cover border-2 border-cyan-500 shadow-sm"
                                    />
                                  ) : (
                                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-sm">
                                      <SeekerLogo className="w-6 h-6 text-white" />
                                    </div>
                                  )}
                                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-cyan-600 border-2 border-white flex items-center justify-center shadow">
                                    <SeekerLogo className="w-3 h-3 text-white" />
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                      {srv.providerName}
                                    </p>
                                    <span className="text-xs font-bold text-emerald-700 shrink-0">
                                      {srv.rate}
                                    </span>
                                  </div>
                                  <p className="text-xs text-cyan-700 font-semibold mt-0.5 truncate">
                                    {srv.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                    {tradeMeta.category} • {location}, {province}
                                  </p>
                                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                    {srv.skills}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerClickSound();
                                      setShowSeekersFullScreen(false);
                                      setSelectedPostId(null);
                                      setSelectedListing(null);
                                      setSelectedServiceId(srv.id);
                                      mapInstanceRef.current?.setView([srv.lat, srv.lng], 15, {
                                        animate: true,
                                      });
                                    }}
                                    className="text-[11px] text-slate-500 hover:text-slate-800 mt-1.5 flex items-center gap-1 cursor-pointer truncate max-w-full"
                                  >
                                    <MapPin className="w-3 h-3 text-cyan-600 shrink-0" />
                                    <span className="truncate">{srv.locationName} (View on map)</span>
                                  </button>
                                </div>
                              </div>

                              {isOwnService ? (
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 py-2 px-3 rounded-xl bg-slate-100 text-center text-xs text-slate-600 font-medium border border-slate-200">
                                    Your Offered Trade
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleStartSeekerPostNavigation(srv)}
                                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                  >
                                    <Navigation className="w-3.5 h-3.5" />
                                    <span>Navigate</span>
                                  </button>
                                </div>
                              ) : myHireReq?.status === 'pending' ? (
                                <div className="w-full py-2 px-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center gap-2 text-xs text-amber-800 font-medium">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-amber-600" />
                                  <span>Waiting for seeker to accept...</span>
                                </div>
                              ) : myHireReq?.status === 'accepted' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerClickSound();
                                    setShowSeekersFullScreen(false);
                                    setHirerTrackingServiceId(srv.id);
                                    setSelectedServiceId(srv.id);
                                    mapInstanceRef.current?.setView([srv.lat, srv.lng], 15, {
                                      animate: true,
                                    });
                                  }}
                                  className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-center text-xs text-emerald-700 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Navigation className="w-3.5 h-3.5" />
                                  <span>Accepted! Track on Map</span>
                                </button>
                              ) : (
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={isQuickHiringServiceId === srv.id}
                                    onClick={() => {
                                      triggerClickSound();
                                      void handleQuickHireService(srv);
                                    }}
                                    className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    {isQuickHiringServiceId === srv.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5" />
                                    )}
                                    <span>
                                      {myHireReq?.status === 'declined' || myHireReq?.status === 'completed'
                                        ? 'Hire Again'
                                        : 'Hire Service'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Start navigation from seeker post to owner destination"
                                    onClick={() => handleStartSeekerPostNavigation(srv)}
                                    className="px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors shrink-0"
                                  >
                                    <Navigation className="w-3.5 h-3.5" />
                                    <span>Navigate</span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Schedule date & note"
                                    onClick={() => {
                                      triggerClickSound();
                                      handleOpenHireModal(srv);
                                    }}
                                    className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-xs font-medium flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <Calendar className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: All Seekers Grouped by Province & Location */}
                {seekersTab === 'seekers' && (
                  <div className="space-y-4">
                    {seekersGroupedByProvinceLocation.length === 0 ? (
                      <div className="p-8 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 text-center space-y-3 shadow-md">
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
                          <UserSearch className="w-6 h-6 text-slate-500" />
                        </div>
                        <p className="text-sm font-medium text-slate-900">
                          {allSeekersCombined.length === 0
                            ? 'No seekers yet'
                            : 'No seekers in this province/location'}
                        </p>
                        <p className="text-xs text-slate-600 max-w-xs mx-auto">
                          {allSeekersCombined.length === 0
                            ? 'Live seekers, trade providers, post applicants, and buyers will appear here.'
                            : 'Try selecting All Provinces or clearing your search filter.'}
                        </p>
                      </div>
                    ) : (
                      seekersGroupedByProvinceLocation.map((group) => (
                        <div key={`${group.province}-${group.location}`} className="space-y-2">
                          <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/95 border border-slate-200 shadow-sm">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                              <MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                              <span>
                                {group.province} • {group.location}
                              </span>
                            </div>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                              {group.items.length}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {group.items.map((seeker) => {
                              const hasPhoto = seeker.photoUrl && isSafeImageSrc(seeker.photoUrl);
                              return (
                                <button
                                  key={seeker.id}
                                  type="button"
                                  onClick={() => {
                                    triggerClickSound();
                                    setShowSeekersFullScreen(false);
                                    if (seeker.targetType === 'service') {
                                      setSelectedPostId(null);
                                      setSelectedListing(null);
                                      setSelectedServiceId(seeker.targetId);
                                    } else if (seeker.targetType === 'post') {
                                      setSelectedListing(null);
                                      setSelectedServiceId(null);
                                      setSelectedPostId(seeker.targetId);
                                    } else if (seeker.listing) {
                                      setSelectedPostId(null);
                                      setSelectedServiceId(null);
                                      setSelectedListing(seeker.listing);
                                    }
                                    if (seeker.lat !== null && seeker.lng !== null) {
                                      mapInstanceRef.current?.setView([seeker.lat, seeker.lng], 16, {
                                        animate: true,
                                      });
                                    }
                                  }}
                                  className="p-4 rounded-2xl bg-white/95 hover:bg-white backdrop-blur-md border border-slate-200 text-slate-900 flex items-center gap-3.5 shadow-lg text-left cursor-pointer transition-colors"
                                >
                                  {hasPhoto ? (
                                    <img
                                      src={seeker.photoUrl}
                                      alt={seeker.name}
                                      referrerPolicy="no-referrer"
                                      className="w-12 h-12 rounded-full object-cover border-2 border-cyan-500 shrink-0 shadow-sm"
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-full bg-cyan-600 flex items-center justify-center shrink-0">
                                      <SeekerLogo className="w-5 h-5 text-white" />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                      {seeker.name}
                                    </p>
                                    <p className="text-xs text-emerald-700 font-medium mt-0.5 truncate">
                                      {seeker.roleText}
                                    </p>
                                    <p className="text-[11px] text-cyan-700 mt-0.5 truncate">
                                      {seeker.location}, {seeker.province}
                                    </p>
                                    {seeker.detailText && (
                                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                        {seeker.detailText}
                                      </p>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* TAB 3: Requests (Incoming & Outgoing Hire Requests) */}
                {seekersTab === 'requests' && (
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      <div className="px-3.5 py-2 rounded-xl bg-white/95 border border-slate-200 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                          Incoming Hire Requests ({activeIncomingHireRequests.length})
                        </p>
                      </div>
                      {activeIncomingHireRequests.length === 0 ? (
                        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 text-center space-y-1.5 shadow-sm">
                          <Inbox className="w-6 h-6 text-slate-400 mx-auto" />
                          <p className="text-xs font-medium text-slate-800">No incoming hire requests</p>
                          <p className="text-[11px] text-slate-500">
                            When someone requests to hire one of your offered trades, it will appear here.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeIncomingHireRequests.map((req) => {
                            const hasPhoto = req.hirerPhotoUrl && isSafeImageSrc(req.hirerPhotoUrl);
                            return (
                              <div
                                key={req.id}
                                className="p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-amber-200 text-slate-900 space-y-3 shadow-lg"
                              >
                                <div className="flex items-center gap-3">
                                  {hasPhoto ? (
                                    <img
                                      src={req.hirerPhotoUrl}
                                      alt={req.hirerName}
                                      referrerPolicy="no-referrer"
                                      className="w-12 h-12 rounded-full object-cover border-2 border-amber-400 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-full bg-amber-500 flex items-center justify-center shrink-0">
                                      <UserIcon className="w-5 h-5 text-white" />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                      {req.hirerName}
                                    </p>
                                    <p className="text-xs text-emerald-700 font-medium truncate">
                                      Hiring: {req.serviceTitle} ({req.rate})
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      {req.hireDate} at {req.hireTime}
                                    </p>
                                  </div>
                                </div>

                                {req.note && (
                                  <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                                    &ldquo;{req.note}&rdquo;
                                  </p>
                                )}

                                {req.status === 'pending' ? (
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={processingHireRequestId === req.id}
                                      onClick={() => {
                                        triggerClickSound();
                                        void handleAcceptServiceHireRequest(req);
                                      }}
                                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                      {processingHireRequestId === req.id ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Check className="w-3.5 h-3.5" />
                                      )}
                                      <span>Accept</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={processingHireRequestId === req.id}
                                      onClick={() => {
                                        triggerClickSound();
                                        void handleDeclineServiceHireRequest(req);
                                      }}
                                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 text-xs font-medium cursor-pointer border border-slate-200"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerClickSound();
                                      const targetSrv = allServicesById.get(req.serviceId);
                                      setShowSeekersFullScreen(false);
                                      setSelectedServiceId(null);
                                      lastFittedNavServiceIdRef.current = null;
                                      setNavRecenterTick((n) => n + 1);
                                      const destLat = req.hirerLat ?? targetSrv?.lat;
                                      const destLng = req.hirerLng ?? targetSrv?.lng;
                                      const originLat = targetSrv?.lat;
                                      const originLng = targetSrv?.lng;
                                      if (
                                        mapInstanceRef.current &&
                                        typeof destLat === 'number' &&
                                        typeof destLng === 'number'
                                      ) {
                                        if (typeof originLat === 'number' && typeof originLng === 'number') {
                                          const bounds = L.latLngBounds([
                                            [originLat, originLng],
                                            [destLat, destLng],
                                          ]);
                                          mapInstanceRef.current.fitBounds(bounds, {
                                            padding: [95, 70],
                                            maxZoom: 16,
                                          });
                                        } else {
                                          mapInstanceRef.current.setView([destLat, destLng], 15, {
                                            animate: true,
                                          });
                                        }
                                      }
                                    }}
                                    className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Navigation className="w-3.5 h-3.5" />
                                    <span>Navigate to Owner Destination</span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="px-3.5 py-2 rounded-xl bg-white/95 border border-slate-200 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-700">
                          My Outgoing Hire Requests ({myServiceHireRequests.length})
                        </p>
                      </div>
                      {myServiceHireRequests.length === 0 ? (
                        <div className="p-5 rounded-2xl bg-white/95 border border-slate-200 text-center text-xs text-slate-500 shadow-sm">
                          You haven&apos;t sent any hire requests yet.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {myServiceHireRequests.map((req) => (
                            <div
                              key={`out-${req.id}`}
                              className="p-3.5 rounded-2xl bg-white/95 border border-slate-200 text-slate-900 space-y-2 shadow-sm"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {req.serviceTitle}
                                </p>
                                <span
                                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full text-white ${
                                    req.status === 'accepted'
                                      ? 'bg-emerald-600'
                                      : req.status === 'completed'
                                      ? 'bg-blue-600'
                                      : req.status === 'declined'
                                      ? 'bg-slate-500'
                                      : 'bg-amber-500'
                                  }`}
                                >
                                  {req.status}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 truncate">
                                Provider: {req.providerName} • {req.rate}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {req.hireDate} at {req.hireTime}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 4: My Offered Trades */}
                {seekersTab === 'my_services' && (
                  <div className="space-y-3">
                    {myServices.length === 0 ? (
                      <div className="p-8 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 text-center space-y-3 shadow-md">
                        <div className="w-12 h-12 rounded-full bg-cyan-50 border border-cyan-200 flex items-center justify-center mx-auto">
                          <Wrench className="w-6 h-6 text-cyan-700" />
                        </div>
                        <p className="text-sm font-medium text-slate-900">No offered trades yet</p>
                        <p className="text-xs text-slate-600 max-w-xs mx-auto">
                          Publish your skills or trade so nearby users on the map can discover and hire you.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickSound();
                            handleOpenOfferServiceModal();
                          }}
                          className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Offer a Trade</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {myServices.map((srv) => (
                          <div
                            key={`my-${srv.id}`}
                            className="p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 space-y-2.5 shadow-lg"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">{srv.title}</p>
                                <p className="text-xs font-semibold text-emerald-700 mt-0.5">{srv.rate}</p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border shrink-0 ${
                                  srv.status === 'available'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : srv.status === 'in_progress'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : srv.status === 'completed'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {srv.customStatus
                                  ? srv.customStatus
                                  : srv.status === 'available'
                                  ? 'Available'
                                  : srv.status === 'in_progress'
                                  ? 'Busy'
                                  : srv.status === 'completed'
                                  ? 'Completed'
                                  : 'Paused'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 line-clamp-2">{srv.skills}</p>
                            <p className="text-[11px] text-cyan-700 truncate">{srv.locationName}</p>

                            <div className="pt-2 border-t border-slate-200 space-y-2">
                              <input
                                type="text"
                                maxLength={60}
                                defaultValue={srv.customStatus || (srv.status === 'in_progress' ? 'Busy' : '')}
                                placeholder="Set custom status (e.g. Busy)..."
                                onBlur={(e) => {
                                  const val = e.target.value;
                                  if (val !== (srv.customStatus || '')) {
                                    void handleUpdateServiceCustomStatus(srv, val);
                                  }
                                }}
                                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                              />
                              <div className="flex gap-2 pt-0.5">
                                {srv.status !== 'in_progress' && (
                                  <button
                                    type="button"
                                    disabled={processingServiceId === srv.id}
                                    onClick={() => {
                                      triggerClickSound();
                                      void handleToggleServiceStatus(srv);
                                    }}
                                    className="flex-1 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 border border-slate-200 text-xs font-medium cursor-pointer transition-colors"
                                  >
                                    {srv.status === 'available'
                                      ? 'Pause'
                                      : srv.status === 'completed'
                                      ? 'Make Available'
                                      : 'Resume'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={processingServiceId === srv.id}
                                  onClick={() => {
                                    triggerClickSound();
                                    void handleDeleteService(srv.id);
                                  }}
                                  className="flex-1 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 text-rose-700 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove Post</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Menu Bar for Seekers (White) */}
            <nav
              aria-label="Seekers Navigation"
              className="w-full border-t border-slate-200 bg-white/95 backdrop-blur-xl px-3 py-2 shrink-0 text-slate-900 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]"
            >
              <div className="max-w-2xl mx-auto grid grid-cols-4 gap-1.5">
                {(
                  [
                    {
                      id: 'services' as const,
                      label: 'Trades',
                      icon: <Briefcase className="w-4 h-4" />,
                      badge: filteredServices.length,
                    },
                    {
                      id: 'seekers' as const,
                      label: 'Seekers',
                      icon: <UserSearch className="w-4 h-4" />,
                      badge: filteredAllSeekers.length,
                    },
                    {
                      id: 'requests' as const,
                      label: 'Requests',
                      icon: <Inbox className="w-4 h-4" />,
                      badge: activeIncomingHireRequests.length || totalRequestsCount,
                      highlight: activeIncomingHireRequests.length > 0,
                    },
                    {
                      id: 'my_services' as const,
                      label: 'My Trades',
                      icon: <Wrench className="w-4 h-4" />,
                      badge: myServices.length,
                    },
                  ]
                ).map((item) => {
                  const active = seekersTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setSeekersTab(item.id);
                      }}
                      className={`relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white shadow-sm font-semibold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <div className="relative">
                        {item.icon}
                        {item.badge > 0 && (
                          <span
                            className={`absolute -top-1.5 -right-3 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                              item.highlight
                                ? 'bg-rose-500 text-white'
                                : active
                                ? 'bg-cyan-500 text-white'
                                : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] leading-none">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        );
      })()}

      {/* Offer Service Modal */}
      {showOfferServiceModal && (
        <div
          onClick={() => setShowOfferServiceModal(false)}
          className="fixed inset-0 z-[1270] bg-slate-950/55 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white/20 backdrop-blur-xl border border-white/30 shadow-2xl p-6 text-white space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-400/25 border border-amber-300/45 flex items-center justify-center">
                  <Briefcase className="w-4 h-4 text-amber-200" />
                </div>
                <h2 className="text-base font-semibold text-white">Offer Your Service</h2>
              </div>
              <button
                type="button"
                aria-label="Close Offer Service Modal"
                onClick={() => {
                  triggerClickSound();
                  setShowOfferServiceModal(false);
                }}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {!currentUser ? (
              renderManualAuthPanel('Sign in or create an account to offer your services to users.')
            ) : (
              <form onSubmit={handlePublishService} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-white/80 mb-1">
                    Service you offer
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={serviceTitle}
                    onChange={(e) => setServiceTitle(e.target.value)}
                    placeholder="e.g. Plumbing, House Cleaning, Delivery..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/80 mb-1">
                    Experience &amp; service details
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={300}
                    value={serviceSkills}
                    onChange={(e) => setServiceSkills(e.target.value)}
                    placeholder="Describe your experience, tools, or what's included..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/80 mb-1">
                    Rate / Fee
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={serviceRate}
                    onChange={(e) => setServiceRate(e.target.value)}
                    placeholder={`e.g. ${formatCurrencySample(150, userCurrency, userCountryCode)} / hr`}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/80 mb-1">
                    Service area
                  </label>
                  <input
                    type="text"
                    value={serviceLocationQuery}
                    onChange={(e) => {
                      setServiceLocationQuery(e.target.value);
                      setServiceCoords(null);
                    }}
                    placeholder="Search city or neighborhood..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                  />
                  {serviceLocationResults.length > 0 && (
                    <div className="mt-1.5 rounded-xl bg-slate-900/95 border border-white/20 overflow-hidden max-h-32 overflow-y-auto">
                      {serviceLocationResults.map((res) => (
                        <button
                          key={res.place_id}
                          type="button"
                          onClick={() => {
                            setServiceCoords({
                              lat: parseFloat(res.lat),
                              lng: parseFloat(res.lon),
                              name: res.display_name.slice(0, 200),
                            });
                            setServiceLocationQuery(res.display_name);
                            setServiceLocationResults([]);
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-white/90 hover:bg-white/15 border-b border-white/10 last:border-none flex items-start gap-2 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{res.display_name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => void useMyLocationForForm('service')}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      <span>My Location</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPickingFor('service');
                        setShowOfferServiceModal(false);
                        setShowSeekersFullScreen(false);
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>Pick on Map</span>
                    </button>
                  </div>
                  {serviceCoords && (
                    <p className="mt-1 text-[11px] text-emerald-200 flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      <span>
                        Selected: {serviceCoords.lat.toFixed(4)}°, {serviceCoords.lng.toFixed(4)}°
                      </span>
                    </p>
                  )}
                </div>

                {serviceFormError && <p className="text-xs text-rose-200">{serviceFormError}</p>}

                <button
                  type="submit"
                  disabled={isSubmittingService}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isSubmittingService ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>{isSubmittingService ? 'Publishing...' : 'Publish Service to Seekers'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Hire Service Modal */}
      {hireTargetService && (
        <div
          onClick={() => setHireTargetService(null)}
          className="fixed inset-0 z-[1270] bg-slate-950/55 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white/20 backdrop-blur-xl border border-white/30 shadow-2xl p-6 text-white space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-blue-500/30 border border-blue-300/45 flex items-center justify-center">
                  <Briefcase className="w-4 h-4 text-blue-200" />
                </div>
                <h2 className="text-base font-semibold text-white">Hire Service</h2>
              </div>
              <button
                type="button"
                aria-label="Close Hire Modal"
                onClick={() => {
                  triggerClickSound();
                  setHireTargetService(null);
                }}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-white/10 border border-white/20 space-y-1">
              <p className="text-sm font-semibold text-white">{hireTargetService.title}</p>
              <p className="text-xs text-emerald-300 font-medium">
                {hireTargetService.providerName} • {hireTargetService.rate}
              </p>
            </div>

            <form onSubmit={handleSubmitHireRequest} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-white/80 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={hireDate}
                    onChange={(e) => setHireDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/80 mb-1">Time</label>
                  <input
                    type="time"
                    required
                    value={hireTime}
                    onChange={(e) => setHireTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-white/80 mb-1">
                  Job details / Note (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={hireNote}
                  onChange={(e) => setHireNote(e.target.value)}
                  placeholder="Describe what you need done or address details..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white placeholder-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-white/40 resize-none"
                />
              </div>

              {hireFormError && <p className="text-xs text-rose-200">{hireFormError}</p>}

              <button
                type="submit"
                disabled={isSubmittingHire}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isSubmittingHire ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{isSubmittingHire ? 'Sending...' : 'Send Hire Request'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Full-Screen Referrals View with Top Search Bar */}
      {showReferralsFullScreen && (() => {
        const searchTerm = referralsSearchQuery.trim().toLowerCase();
        const filteredReferrals = searchTerm
          ? myNetworkReferrals.filter((ref) =>
              ref.referredUserName.toLowerCase().includes(searchTerm)
            )
          : myNetworkReferrals;

        return (
          <div className="fixed inset-0 z-[1250] bg-slate-950/35 backdrop-blur-sm text-white flex flex-col">
            {/* Search Bar at the Very Top */}
            <div className="w-full px-4 pt-4 pb-3 border-b border-slate-200 bg-white/95 backdrop-blur-xl text-slate-900 shadow-sm">
              <div className="max-w-2xl mx-auto flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerClickSound();
                    setShowReferralsFullScreen(false);
                  }}
                  aria-label="Back to Profile"
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-slate-700" />
                </button>

                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none" />
                  <input
                    type="text"
                    value={referralsSearchQuery}
                    onChange={(e) => setReferralsSearchQuery(e.target.value)}
                    placeholder="Search referrals by name..."
                    className="w-full bg-slate-50 focus:bg-white text-slate-900 placeholder-slate-400 text-sm pl-10 pr-10 py-3 rounded-2xl shadow-sm border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                  {referralsSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setReferralsSearchQuery('')}
                      aria-label="Clear referral search"
                      className="absolute right-3 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerClickSound();
                    setShowReferralsFullScreen(false);
                  }}
                  aria-label="Close Referrals"
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5 text-slate-700" />
                </button>
              </div>
            </div>

            {/* Referrals Content */}
            <div className="flex-1 overflow-y-auto px-4 py-5">
              <div className="max-w-2xl mx-auto space-y-4">
                <div className="p-3.5 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 shadow-sm flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center">
                      <Users className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900 leading-tight">Referrals</h2>
                      <p className="text-xs text-slate-600">
                        {filteredReferrals.length} of {myNetworkReferrals.length} referred by you
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      setShowReferralsFullScreen(false);
                      setShowTenantPopup(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-semibold text-amber-800 flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Invite Link</span>
                  </button>
                </div>

                {!currentUser ? (
                  <div className="max-w-md mx-auto">
                    {renderManualAuthPanel(
                      'Sign in or create an account to view everyone referred through your Tenant link.'
                    )}
                  </div>
                ) : filteredReferrals.length === 0 ? (
                  <div className="p-8 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 text-center space-y-3 shadow-md">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
                      <Users className="w-6 h-6 text-slate-500" />
                    </div>
                    <p className="text-sm font-medium text-slate-900">
                      {myNetworkReferrals.length === 0
                        ? 'No referrals yet'
                        : 'No matching referrals found'}
                    </p>
                    <p className="text-xs text-slate-600 max-w-xs mx-auto">
                      {myNetworkReferrals.length === 0
                        ? 'Share your Tenant referral link to build your network and see referred users here.'
                        : 'Try a different name in the search bar above.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredReferrals.map((ref) => {
                      const hasPhoto =
                        ref.referredUserPhotoUrl && isSafeImageSrc(ref.referredUserPhotoUrl);
                      return (
                        <div
                          key={ref.id}
                          className="p-4 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 flex items-center gap-3.5 shadow-lg"
                        >
                          {hasPhoto ? (
                            <img
                              src={ref.referredUserPhotoUrl}
                              alt={ref.referredUserName}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 rounded-full object-cover border-2 border-blue-400 shrink-0 shadow-sm"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
                              <UserIcon className="w-6 h-6 text-white" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {ref.referredUserName}
                            </p>
                            <p className="text-xs text-emerald-700 font-medium mt-0.5">
                              Referred by Tenant
                            </p>
                            {ref.joinedDate && (
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Joined {ref.joinedDate}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Full-Screen Contacts-First Buy Applicants & Owner-Applicant Chat */}
      {showBuyApplicantsFullScreen && (() => {
        const closeBuyApplicantsFullScreen = () => {
          triggerClickSound();
          pendingIncomingBuyRequests.forEach((r) => {
            dismissedBuyFullscreenIdsRef.current.add(`${r.id}:${r.createdAtMs ?? 0}`);
          });
          setShowBuyApplicantsFullScreen(false);
          setBuyChatError(null);
          setIsDeleteMode(false);
          setSelectedContactIds(new Set());
        };

        const activeReq = activeBuyChatRequest;
        const nowMs = Date.now() + typingTick * 0;
        const isActiveSeller = Boolean(currentUser && activeReq && currentUser.uid === activeReq.sellerId);
        const partnerName = activeReq
          ? isActiveSeller
            ? activeReq.buyerName
            : activeReq.sellerName
          : '';
        const isActivePartnerTyping = Boolean(
          currentUser && activeReq && isPartnerCurrentlyTyping(activeReq, currentUser.uid, nowMs)
        );
        const matchedListingForActive = activeReq
          ? liveListingsById.get(activeReq.listingId) ??
            ownerListings.find((l) => l.id === activeReq.listingId) ??
            null
          : null;
        const matchedOrderForActive = activeReq
          ? myItemOrders.find((o) => o.listingId === activeReq.listingId) ??
            sellerItemOrders.find((o) => o.listingId === activeReq.listingId) ??
            null
          : null;

        const searchNorm = contactSearchQuery.trim().toLowerCase();
        const filteredContacts = allBuyChatRequests.filter((req) => {
          if (!searchNorm) return true;
          const userIsSeller = Boolean(currentUser && currentUser.uid === req.sellerId);
          const contactName = (userIsSeller ? req.buyerName : req.sellerName).toLowerCase();
          return (
            contactName.includes(searchNorm) ||
            req.listingTitle.toLowerCase().includes(searchNorm) ||
            req.price.toLowerCase().includes(searchNorm)
          );
        });

        const getContactSummary = (req: ListingBuyRequest) => {
          const userIsSeller = Boolean(currentUser && currentUser.uid === req.sellerId);
          const contactName = userIsSeller ? req.buyerName : req.sellerName;
          const msgs = buyChatMessagesByReqId[req.id] ?? [];
          const latestMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
          const partnerTyping = Boolean(currentUser && isPartnerCurrentlyTyping(req, currentUser.uid, nowMs));
          const listingMatch =
            liveListingsById.get(req.listingId) ??
            ownerListings.find((l) => l.id === req.listingId) ??
            null;
          const hasPhoto = userIsSeller
            ? Boolean(req.buyerPhotoUrl && isSafeImageSrc(req.buyerPhotoUrl))
            : Boolean(listingMatch?.sellerPhotoUrl && isSafeImageSrc(listingMatch.sellerPhotoUrl));
          const avatarUrl = userIsSeller ? req.buyerPhotoUrl : listingMatch?.sellerPhotoUrl ?? '';
          const itemThumbUrl =
            listingMatch?.imageUrls?.[0] && isSafeImageSrc(listingMatch.imageUrls[0])
              ? listingMatch.imageUrls[0]
              : '';
          return {
            userIsSeller,
            contactName,
            latestMsg,
            partnerTyping,
            hasPhoto,
            avatarUrl,
            itemThumbUrl,
          };
        };

        return (
          <div className="fixed inset-0 z-[1260] bg-slate-950/25 backdrop-blur-md text-white flex flex-col">
            {/* Full-Screen Top Header (White) */}
            <div className="w-full px-4 py-3.5 border-b border-slate-200 bg-white/95 backdrop-blur-xl text-slate-900 flex items-center justify-between gap-3 shrink-0 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (activeReq) {
                      triggerClickSound();
                      setActiveBuyChatRequestId(null);
                      setBuyChatError(null);
                    } else {
                      closeBuyApplicantsFullScreen();
                    }
                  }}
                  aria-label={activeReq ? 'Back to Contacts' : 'Back to Map'}
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-slate-700" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                      {activeReq
                        ? partnerName
                        : isDeleteMode
                        ? `Select Contacts to Delete`
                        : 'Contacts & Chat'}
                    </h2>
                    {!activeReq && pendingIncomingBuyRequests.length > 0 && !isDeleteMode && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-bold shrink-0">
                        {pendingIncomingBuyRequests.length} Pending
                      </span>
                    )}
                    {!activeReq && isDeleteMode && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold shrink-0">
                        {selectedContactIds.size} Selected
                      </span>
                    )}
                    {activeReq && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setActiveBuyChatRequestId(null);
                          setBuyChatError(null);
                        }}
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 cursor-pointer shrink-0"
                      >
                        Contacts
                      </button>
                    )}
                  </div>
                  <p
                    className={`text-xs truncate ${
                      activeReq && isActivePartnerTyping
                        ? 'text-emerald-600 font-semibold'
                        : isDeleteMode
                        ? 'text-rose-600 font-medium'
                        : 'text-slate-600'
                    }`}
                  >
                    {activeReq
                      ? isActivePartnerTyping
                        ? `${partnerName} is typing...`
                        : `${activeReq.listingTitle} • ${activeReq.price}`
                      : isDeleteMode
                      ? 'Click on contacts to select or deselect for deletion'
                      : 'Click on a contact to open chat and manage offers'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!activeReq && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerClickSound();
                      if (isDeleteMode && selectedContactIds.size > 0) {
                        void handleRemoveSelectedContacts();
                      } else {
                        setIsDeleteMode((prev) => {
                          const next = !prev;
                          if (!next) setSelectedContactIds(new Set());
                          return next;
                        });
                      }
                    }}
                    title={
                      isDeleteMode
                        ? selectedContactIds.size > 0
                          ? `Delete ${selectedContactIds.size} Selected Contact(s)`
                          : 'Cancel Selection Mode'
                        : 'Select Contacts to Delete'
                    }
                    aria-label={
                      isDeleteMode
                        ? selectedContactIds.size > 0
                          ? `Delete ${selectedContactIds.size} Selected Contact(s)`
                          : 'Cancel Selection Mode'
                        : 'Select Contacts to Delete'
                    }
                    className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                      isDeleteMode
                        ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 shadow-md ring-4 ring-rose-500/25 scale-105'
                        : 'bg-slate-100 hover:bg-rose-50 border-slate-200 text-slate-700 hover:text-rose-600'
                    }`}
                  >
                    {isBulkDeleting ? (
                      <Loader2 className="w-5 h-5 animate-spin text-white" />
                    ) : (
                      <Trash2 className="w-5 h-5" />
                    )}
                  </button>
                )}
                {activeReq && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveContact(activeReq.id)}
                    disabled={deletingContactId === activeReq.id}
                    title={`Delete contact ${partnerName}`}
                    aria-label={`Delete contact ${partnerName}`}
                    className="w-10 h-10 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 border border-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    {deletingContactId === activeReq.id ? (
                      <Loader2 className="w-5 h-5 animate-spin text-rose-600" />
                    ) : (
                      <Trash2 className="w-5 h-5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeBuyApplicantsFullScreen}
                  aria-label="Close Chat"
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5 text-slate-700" />
                </button>
              </div>
            </div>

            {!currentUser ? (
              <div className="flex-1 flex items-center justify-center p-4 overflow-y-auto">
                <div className="w-full max-w-md rounded-3xl bg-white/15 backdrop-blur-xl border border-white/25 p-6 shadow-2xl">
                  {renderManualAuthPanel(
                    'Sign in or create an account to view contacts and chat with item owners or buyers.'
                  )}
                </div>
              </div>
            ) : !activeReq ? (
              /* Contacts-First Directory View */
              <div className="flex-1 min-h-0 flex flex-col w-full max-w-3xl mx-auto p-4 gap-3">
                <div className="relative shrink-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={contactSearchQuery}
                    onChange={(e) => setContactSearchQuery(e.target.value)}
                    placeholder="Search contacts or items..."
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-900 placeholder-slate-400 text-sm shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>

                {isDeleteMode ? (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 shadow-sm shrink-0 gap-2 flex-wrap animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          if (filteredContacts.length > 0 && selectedContactIds.size === filteredContacts.length) {
                            setSelectedContactIds(new Set());
                          } else {
                            setSelectedContactIds(new Set(filteredContacts.map((c) => c.id)));
                          }
                        }}
                        title={filteredContacts.length > 0 && selectedContactIds.size === filteredContacts.length ? 'Deselect All Contacts' : 'Select All Contacts'}
                        aria-label={filteredContacts.length > 0 && selectedContactIds.size === filteredContacts.length ? 'Deselect All Contacts' : 'Select All Contacts'}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-100/50 text-rose-900 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        {filteredContacts.length > 0 && selectedContactIds.size === filteredContacts.length ? (
                          <CheckSquare className="w-4 h-4 text-rose-600" />
                        ) : (
                          <Square className="w-4 h-4 text-rose-400" />
                        )}
                        <span>
                          {filteredContacts.length > 0 && selectedContactIds.size === filteredContacts.length ? 'Deselect All' : 'Select All'}
                        </span>
                      </button>
                      <span className="text-xs font-semibold text-rose-900">
                        {selectedContactIds.size} of {filteredContacts.length} selected
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedContactIds.size > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveSelectedContacts()}
                          disabled={isBulkDeleting}
                          title="Delete selected contacts"
                          aria-label="Delete selected contacts"
                          className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all disabled:opacity-50"
                        >
                          {isBulkDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          <span>Delete ({selectedContactIds.size})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setIsDeleteMode(false);
                          setSelectedContactIds(new Set());
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/95 border border-slate-200 shadow-sm shrink-0 gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                      Contacts ({filteredContacts.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSound();
                        setIsDeleteMode(true);
                      }}
                      title="Select contacts to delete"
                      aria-label="Select contacts to delete"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-xs font-semibold cursor-pointer transition-colors border border-slate-200"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                      <span>Select to delete</span>
                    </button>
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-0.5">
                  {filteredContacts.length === 0 ? (
                    <div className="p-8 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 text-slate-900 text-center space-y-2 shadow-md">
                      <MessageCircle className="w-8 h-8 text-slate-400 mx-auto" />
                      <p className="text-sm font-semibold text-slate-900">
                        {allBuyChatRequests.length === 0 ? 'No contacts yet' : 'No matching contacts'}
                      </p>
                      <p className="text-xs text-slate-600 max-w-sm mx-auto">
                        {allBuyChatRequests.length === 0
                          ? 'When you apply to buy an item or someone requests to buy yours, they will appear in your contacts here.'
                          : 'Try a different contact name or item title.'}
                      </p>
                    </div>
                  ) : (
                    filteredContacts.map((req) => {
                      const {
                        userIsSeller,
                        contactName,
                        latestMsg,
                        partnerTyping,
                        hasPhoto,
                        avatarUrl,
                        itemThumbUrl,
                      } = getContactSummary(req);
                      const isLastMine = Boolean(latestMsg && latestMsg.senderId === currentUser.uid);

                      return (
                        <div
                          key={`contact-card-${req.id}`}
                          onClick={() => {
                            if (isDeleteMode) {
                              triggerClickSound();
                              const next = new Set(selectedContactIds);
                              if (next.has(req.id)) next.delete(req.id);
                              else next.add(req.id);
                              setSelectedContactIds(next);
                            }
                          }}
                          className={`w-full text-left p-3.5 rounded-2xl border backdrop-blur-md transition-all flex items-center gap-3 shadow-md ${
                            isDeleteMode && selectedContactIds.has(req.id)
                              ? 'bg-rose-50/90 border-rose-300 ring-2 ring-rose-500/20 text-slate-900 cursor-pointer'
                              : isDeleteMode
                              ? 'bg-white/95 hover:bg-rose-50/40 border-slate-200 text-slate-900 cursor-pointer'
                              : 'bg-white/95 hover:bg-white border-slate-200 text-slate-900'
                          }`}
                        >
                          {isDeleteMode && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                triggerClickSound();
                                const next = new Set(selectedContactIds);
                                if (next.has(req.id)) next.delete(req.id);
                                else next.add(req.id);
                                setSelectedContactIds(next);
                              }}
                              title={selectedContactIds.has(req.id) ? `Deselect ${contactName}` : `Select ${contactName}`}
                              aria-label={selectedContactIds.has(req.id) ? `Deselect ${contactName}` : `Select ${contactName}`}
                              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-all border ${
                                selectedContactIds.has(req.id)
                                  ? 'bg-rose-600 border-rose-600 text-white shadow-sm ring-2 ring-rose-500/25 scale-105'
                                  : 'bg-white hover:bg-rose-50 border-slate-300 text-slate-400 hover:text-rose-600'
                              }`}
                            >
                              {selectedContactIds.has(req.id) ? (
                                <Check className="w-4 h-4 stroke-[2.5]" />
                              ) : (
                                <Circle className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <div
                            onClick={() => {
                              if (!isDeleteMode) {
                                triggerClickSound();
                                setActiveBuyChatRequestId(req.id);
                                setBuyChatError(null);
                              }
                            }}
                            className="flex items-center gap-3.5 flex-1 min-w-0 cursor-pointer"
                          >
                          <div className="relative shrink-0">
                            {hasPhoto ? (
                              <img
                                src={avatarUrl}
                                alt={contactName}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 rounded-full object-cover border-2 border-slate-200"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center">
                                <UserIcon className="w-6 h-6 text-white" />
                              </div>
                            )}
                            {req.status === 'pending' && (
                              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-white" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">{contactName}</p>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                                  {userIsSeller ? 'Buyer' : 'Owner'}
                                </span>
                              </div>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white shrink-0 ${
                                  req.status === 'accepted'
                                    ? 'bg-emerald-600'
                                    : req.status === 'declined'
                                    ? 'bg-slate-500'
                                    : 'bg-blue-600'
                                }`}
                              >
                                {req.status}
                              </span>
                            </div>

                            <p className="text-xs text-slate-600 truncate">
                              {req.listingTitle} •{' '}
                              <span className="text-emerald-700 font-semibold">{req.price}</span>
                            </p>

                            <div className="flex items-center gap-1.5 text-xs">
                              {partnerTyping ? (
                                <span className="text-emerald-600 font-semibold flex items-center gap-1">
                                  <span>typing</span>
                                  <span className="inline-flex gap-0.5">
                                    <span className="w-1 h-1 rounded-full bg-emerald-600 animate-bounce" />
                                    <span
                                      className="w-1 h-1 rounded-full bg-emerald-600 animate-bounce"
                                      style={{ animationDelay: '0.15s' }}
                                    />
                                    <span
                                      className="w-1 h-1 rounded-full bg-emerald-600 animate-bounce"
                                      style={{ animationDelay: '0.3s' }}
                                    />
                                  </span>
                                </span>
                              ) : latestMsg ? (
                                <div className="flex items-center gap-1 min-w-0 text-slate-600">
                                  {isLastMine &&
                                    (latestMsg.receivedByRecipient ? (
                                      <CheckCheck
                                        className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                                        strokeWidth={2.5}
                                        aria-label="Received"
                                      />
                                    ) : (
                                      <Check
                                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                        aria-label="Sent"
                                      />
                                    ))}
                                  <p className="truncate">
                                    {isLastMine ? `You: ${latestMsg.text}` : latestMsg.text}
                                  </p>
                                </div>
                              ) : req.note ? (
                                <p className="text-slate-500 truncate italic">"{req.note}"</p>
                              ) : (
                                <p className="text-slate-500 truncate">Click to start chatting</p>
                              )}
                            </div>
                          </div>

                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {itemThumbUrl && (
                              <img
                                src={itemThumbUrl}
                                alt={req.listingTitle}
                                className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0 hidden sm:block"
                              />
                            )}
                            {!isDeleteMode && (
                              <button
                                type="button"
                                onClick={(e) => void handleRemoveContact(req.id, e)}
                                disabled={deletingContactId === req.id}
                                title="Remove Contact"
                                aria-label="Remove Contact"
                                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                              >
                                {deletingContactId === req.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              /* Active Contact Conversation View (with Desktop Contacts Sidebar) */
              <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                {/* Desktop Contacts Sidebar (White) */}
                <div className="hidden md:flex md:w-80 lg:w-96 flex-col border-r border-slate-200 bg-white/95 backdrop-blur-xl text-slate-900 overflow-y-auto p-3 space-y-2 shrink-0">
                  <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Contacts ({allBuyChatRequests.length})
                  </p>
                  {allBuyChatRequests.map((req) => {
                    const selected = activeReq.id === req.id;
                    const {
                      userIsSeller,
                      contactName,
                      latestMsg,
                      partnerTyping,
                      hasPhoto,
                      avatarUrl,
                    } = getContactSummary(req);
                    const isLastMine = Boolean(latestMsg && latestMsg.senderId === currentUser.uid);
                    return (
                      <button
                        key={`fs-buy-req-${req.id}`}
                        type="button"
                        onClick={() => {
                          triggerClickSound();
                          setActiveBuyChatRequestId(req.id);
                          setBuyChatError(null);
                        }}
                        className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                          selected
                            ? 'bg-blue-50 border-blue-300 shadow-sm'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white ${
                              req.status === 'accepted'
                                ? 'bg-emerald-600'
                                : req.status === 'declined'
                                ? 'bg-slate-500'
                                : 'bg-blue-600'
                            }`}
                          >
                            {userIsSeller ? 'Buyer' : 'Owner'} • {req.status}
                          </span>
                          <span className="text-xs font-semibold text-emerald-700">{req.price}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          {hasPhoto ? (
                            <img
                              src={avatarUrl}
                              alt={contactName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
                              <UserIcon className="w-4 h-4 text-white" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 truncate">{contactName}</p>
                            {partnerTyping ? (
                              <p className="text-[11px] text-emerald-600 font-semibold truncate">
                                typing...
                              </p>
                            ) : latestMsg ? (
                              <div className="flex items-center gap-1 text-[11px] text-slate-600 min-w-0">
                                {isLastMine &&
                                  (latestMsg.receivedByRecipient ? (
                                    <CheckCheck
                                      className="w-3 h-3 text-emerald-600 shrink-0"
                                      strokeWidth={2.5}
                                    />
                                  ) : (
                                    <Check className="w-3 h-3 text-slate-400 shrink-0" />
                                  ))}
                                <span className="truncate">{latestMsg.text}</span>
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-500 truncate">{req.listingTitle}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRemoveContact(req.id, e);
                            }}
                            disabled={deletingContactId === req.id}
                            title={`Delete contact ${contactName}`}
                            aria-label={`Delete contact ${contactName}`}
                            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            {deletingContactId === req.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right Main Panel: Selected Contact Details + Real-Time Chat over Blurred Wallpaper */}
                <div className="flex-1 min-h-0 flex flex-col bg-slate-950/15 backdrop-blur-sm">
                  {/* Active Request Summary Bar (White) */}
                  <div className="px-4 py-3.5 border-b border-slate-200 bg-white/95 backdrop-blur-xl text-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      {matchedListingForActive?.imageUrls?.[0] &&
                      isSafeImageSrc(matchedListingForActive.imageUrls[0]) ? (
                        <img
                          src={matchedListingForActive.imageUrls[0]}
                          alt={activeReq.listingTitle}
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0 shadow-sm"
                        />
                      ) : isActiveSeller &&
                        activeReq.buyerPhotoUrl &&
                        isSafeImageSrc(activeReq.buyerPhotoUrl) ? (
                        <img
                          src={activeReq.buyerPhotoUrl}
                          alt={partnerName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border-2 border-blue-500 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
                          <UserIcon className="w-5 h-5 text-white" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{partnerName}</h3>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            {isActiveSeller ? 'Buy Applicant' : 'Item Owner'}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              activeReq.status === 'accepted'
                                ? 'bg-emerald-600 text-white'
                                : activeReq.status === 'declined'
                                ? 'bg-slate-500 text-white'
                                : 'bg-blue-600 text-white'
                            }`}
                          >
                            {activeReq.status}
                          </span>
                        </div>
                        {isActivePartnerTyping ? (
                          <p className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                            <span>{partnerName} is typing</span>
                            <span className="inline-flex gap-0.5">
                              <span className="w-1 h-1 rounded-full bg-emerald-600 animate-bounce" />
                              <span
                                className="w-1 h-1 rounded-full bg-emerald-600 animate-bounce"
                                style={{ animationDelay: '0.15s' }}
                              />
                              <span
                                className="w-1 h-1 rounded-full bg-emerald-600 animate-bounce"
                                style={{ animationDelay: '0.3s' }}
                              />
                            </span>
                          </p>
                        ) : (
                          <p className="text-xs text-slate-600 truncate">
                            {activeReq.listingTitle} •{' '}
                            <span className="text-emerald-700 font-semibold">{activeReq.price}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isActiveSeller && activeReq.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              void handleAcceptBuyRequest(activeReq);
                            }}
                            disabled={processingBuyRequestId !== null}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            {processingBuyRequestId === activeReq.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                            <span>Accept Applicant</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              void handleDeclineBuyRequest(activeReq);
                            }}
                            disabled={processingBuyRequestId !== null}
                            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 disabled:opacity-50 text-slate-700 text-xs font-medium cursor-pointer"
                          >
                            Decline
                          </button>
                        </>
                      )}

                      {!isActiveSeller &&
                        activeReq.status === 'accepted' &&
                        (matchedOrderForActive || matchedListingForActive) && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              const target = matchedOrderForActive ?? matchedListingForActive;
                              if (!target) return;
                              setActiveItemRoute({
                                id: activeReq.listingId,
                                title: activeReq.listingTitle,
                                locationName: target.locationName,
                                lat: target.lat,
                                lng: target.lng,
                              });
                              setShowBuyApplicantsFullScreen(false);
                            }}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>Pickup Directions</span>
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Chat Messages Stream */}
                  <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3">
                    {activeReq.note && (
                      <div className="max-w-lg mx-auto p-3 rounded-2xl bg-white/90 backdrop-blur-md border border-slate-200 text-center shadow-sm">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-700 mb-0.5">
                          Initial Buy Note from {activeReq.buyerName}
                        </p>
                        <p className="text-xs text-slate-800 italic">"{activeReq.note}"</p>
                      </div>
                    )}

                    {buyChatMessages.length === 0 ? (
                      <div className="py-10 text-center space-y-1.5">
                        <MessageCircle className="w-7 h-7 text-white/75 mx-auto" />
                        <p className="text-xs text-white font-medium drop-shadow">
                          No chat messages yet. Say hello to start coordinating!
                        </p>
                      </div>
                    ) : (
                      buyChatMessages.map((msg) => {
                        const isMine = Boolean(currentUser && msg.senderId === currentUser.uid);
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex items-center gap-1.5 mb-1 px-1">
                              <span className="text-[10px] text-white/90 font-medium drop-shadow-sm">
                                {isMine ? 'You' : msg.senderName} •{' '}
                                {msg.senderRole === 'seller' ? 'Owner' : 'Applicant'}
                              </span>
                            </div>
                            <div
                              className={`max-w-[82%] sm:max-w-md px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-md backdrop-blur-md ${
                                isMine
                                  ? 'bg-blue-600/90 text-white border border-blue-400/40 rounded-br-sm'
                                  : 'bg-white/90 text-slate-900 border border-white rounded-bl-sm'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                              {isMine && (
                                <div
                                  className="mt-1 flex items-center justify-end gap-1"
                                  title={msg.receivedByRecipient ? 'Received' : 'Sent'}
                                >
                                  {msg.receivedByRecipient ? (
                                    <CheckCheck
                                      className="w-4 h-4 text-emerald-300"
                                      strokeWidth={2.5}
                                      aria-label="Message received"
                                    />
                                  ) : (
                                    <Check
                                      className="w-3.5 h-3.5 text-white/70"
                                      strokeWidth={2.2}
                                      aria-label="Message sent"
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {isActivePartnerTyping && (
                      <div className="flex flex-col items-start">
                        <div className="flex items-center gap-1.5 mb-1 px-1">
                          <span className="text-[10px] text-emerald-200 font-medium drop-shadow-sm">
                            {partnerName} is typing
                          </span>
                        </div>
                        <div className="px-4 py-2.5 rounded-2xl rounded-bl-sm bg-white/90 backdrop-blur-md border border-white flex items-center gap-1.5 shadow">
                          <span className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce" />
                          <span
                            className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce"
                            style={{ animationDelay: '0.15s' }}
                          />
                          <span
                            className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce"
                            style={{ animationDelay: '0.3s' }}
                          />
                        </div>
                      </div>
                    )}

                    <div ref={buyChatEndRef} />
                  </div>

                  {/* Chat Error & Composer Bar (White) */}
                  <div className="p-3.5 border-t border-slate-200 bg-white/95 backdrop-blur-xl text-slate-900 shrink-0 space-y-2 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
                    {buyChatError && (
                      <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                        {buyChatError}
                      </p>
                    )}
                    {activeReq.status === 'declined' ? (
                      <div className="py-2.5 px-3 rounded-xl bg-slate-100 text-center text-xs text-slate-600 border border-slate-200">
                        This buy request was declined — chat is closed.
                      </div>
                    ) : (
                      <>
                        {showEmojiPicker && (
                          <div className="p-2.5 rounded-2xl bg-white border border-slate-200 shadow-lg grid grid-cols-8 gap-2 mb-2 animate-in fade-in zoom-in-95 duration-150">
                            {['👍', '❤️', '😊', '🎉', '🔥', '👋', '🚀', '⭐', '💰', '✅', '🙏', '🙌', '🤝', '💡', '😎', '👏'].map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  triggerClickSound();
                                  setBuyChatInput((prev) => prev + emoji);
                                  setShowEmojiPicker(false);
                                }}
                                className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center text-lg cursor-pointer transition-transform hover:scale-110 active:scale-95"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                        <form onSubmit={(e) => void handleSendBuyChatMessage(e)} className="flex gap-2 relative">
                          <button
                            type="button"
                            onClick={() => {
                              triggerClickSound();
                              setShowEmojiPicker((prev) => !prev);
                            }}
                            aria-label="Toggle Emoji Picker"
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center border cursor-pointer transition-colors shrink-0 ${
                              showEmojiPicker ? 'bg-blue-50 text-blue-600 border-blue-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                            }`}
                          >
                            <Smile className="w-5 h-5" />
                          </button>
                          <input
                            type="text"
                            maxLength={500}
                            value={buyChatInput}
                            onChange={(e) => handleBuyChatInputChange(e.target.value)}
                            onBlur={() => {
                              if (activeReq) void sendTypingStatus(activeReq, false);
                            }}
                            placeholder={`Message ${partnerName || 'user'} about ${activeReq.listingTitle}...`}
                            className="flex-1 px-4 py-3 rounded-2xl bg-slate-100 focus:bg-white border border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          />
                          <button
                            type="submit"
                            disabled={!buyChatInput.trim() || isSendingBuyChat}
                            className="px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                          >
                            {isSendingBuyChat ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Send className="w-4 h-4" />
                            )}
                            <span className="hidden sm:inline">Send</span>
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Bottom Right Floating Action Bubbles (Separated) */}
      <div className="absolute bottom-6 sm:bottom-8 right-4 sm:right-5 z-[1000] flex flex-col items-center gap-2 pb-[env(safe-area-inset-bottom)]">
        {/* Small Seekers Trade Icon (At the top of the Menu icon, more upper) */}
        {activeOverlay === null &&
          !showSeekersFullScreen &&
          !showReferralsFullScreen &&
          !showBuyApplicantsFullScreen && (
            <button
              type="button"
              onClick={() => {
                triggerClickSound();
                setSeekersTab('services');
                setShowSeekersFullScreen(true);
              }}
              title="Seekers Trade"
              aria-label="Seekers Trade"
              className="mb-5 w-9 h-9 rounded-full bg-white hover:bg-slate-50 text-cyan-600 shadow-lg border border-slate-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 after:content-[''] after:absolute after:-inset-1"
            >
              <SeekerLogo className="w-4 h-4 text-cyan-600" />
              {publicServices.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-full bg-cyan-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {publicServices.length}
                </span>
              )}
            </button>
          )}

        {/* Menu Icon Bubble (Above the other icons) */}
        <button
          onClick={() => {
            triggerClickSound();
            setActiveOverlay((prev) => (prev ? null : 'menu'));
          }}
          title="Menu"
          aria-label="Menu"
          className={`w-9 h-9 rounded-full shadow-lg border flex items-center justify-center transition-all active:scale-95 cursor-pointer relative ${
            activeOverlay !== null
              ? 'bg-white text-blue-600 border-blue-300 ring-4 ring-blue-500/25'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          <Menu className="w-4 h-4 text-blue-600" />
          {pendingIncomingApps.length +
            pendingIncomingViewings.length +
            pendingIncomingHireRequests.length +
            pendingIncomingBuyRequests.length >
            0 &&
            activeOverlay === null && (
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
              {pendingIncomingApps.length +
                pendingIncomingViewings.length +
                pendingIncomingHireRequests.length +
                pendingIncomingBuyRequests.length}
            </span>
          )}
        </button>

        {/* Back to User Location Button */}
        <button
          onClick={handleCenterOnUser}
          title="Back to My Location"
          aria-label="Back to My Location"
          className="w-9 h-9 bg-white hover:bg-slate-50 text-slate-700 rounded-full shadow-lg border-2 border-white flex items-center justify-center transition-all active:scale-95 cursor-pointer relative overflow-hidden"
        >
          {effectiveSelfie ? (
            <img
              src={effectiveSelfie}
              alt="My Location"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-full"
            />
          ) : (
            <LocateFixed className="w-4 h-4 text-blue-600" />
          )}
        </button>

        {/* Satellite View Toggle Bubble */}
        <button
          onClick={() => {
            triggerClickSound();
            setIsSatellite(!isSatellite);
          }}
          title={isSatellite ? 'Switch to Street View' : 'Switch to Satellite View'}
          aria-label={isSatellite ? 'Switch to Street View' : 'Switch to Satellite View'}
          className={`w-9 h-9 rounded-full shadow-lg border flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
            isSatellite
              ? 'bg-white text-blue-600 border-blue-300 ring-2 ring-blue-500/25'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          {isSatellite ? <Globe className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
        </button>

        {/* Zoom Controls Bubble */}
        <div className="flex flex-col bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
          <button
            onClick={handleZoomIn}
            title="Zoom In"
            aria-label="Zoom In"
            className="w-9 h-9 hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-colors cursor-pointer border-b border-slate-100"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="w-9 h-9 hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Map Container */}
      <div ref={mapRef} className="w-full h-full z-0 bg-slate-950" />
    </div>
  );
}
