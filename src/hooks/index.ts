import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import * as invitesApi from '@/src/api/invites';
import * as locationsApi from '@/src/api/locations';
import * as sosApi from '@/src/api/sos';
import * as trackingApi from '@/src/api/tracking';
import * as userApi from '@/src/api/user';
import { reverseGeocode } from '@/src/lib/geocode';

export const qk = {
  me: ['me'] as const,
  privacy: ['privacy'] as const,
  following: ['following'] as const,
  followers: ['followers'] as const,
  currentLocation: (userId: string) => ['currentLocation', userId] as const,
  invitePreview: (token: string) => ['invitePreview', token] as const,
  myInvites: ['myInvites'] as const,
  sosEvents: ['sosEvents'] as const,
  placeName: (lat: string, lng: string) => ['placeName', lat, lng] as const,
};

// ---- User / profile ----

export function useMe() {
  return useQuery({ queryKey: qk.me, queryFn: userApi.getMe });
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: userApi.updateMe,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}

export function usePrivacy() {
  return useQuery({ queryKey: qk.privacy, queryFn: userApi.getPrivacySettings });
}

export function useUpdatePrivacy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: userApi.updatePrivacySettings,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.privacy }),
  });
}

// ---- Tracking ----

export function useFollowing() {
  return useQuery({ queryKey: qk.following, queryFn: trackingApi.getFollowing });
}

export function useFollowers() {
  return useQuery({ queryKey: qk.followers, queryFn: trackingApi.getFollowers });
}

export function useUpdateRelationship() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; input: trackingApi.UpdateRelationshipInput }) =>
      trackingApi.updateRelationship(vars.id, vars.input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.following });
      qc.invalidateQueries({ queryKey: qk.followers });
    },
  });
}

export function useRevokeRelationship() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: trackingApi.revokeRelationship,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.following });
      qc.invalidateQueries({ queryKey: qk.followers });
    },
  });
}

// ---- Locations ----

/** Resolve a coordinate to a short place label. Cached aggressively (places
 *  don't move), with the heavy lifting + cross-session cache in src/lib/geocode. */
export function usePlaceName(lat?: number, lng?: number) {
  const has = lat != null && lng != null;
  return useQuery({
    queryKey: qk.placeName(has ? lat!.toFixed(3) : '', has ? lng!.toFixed(3) : ''),
    queryFn: () => reverseGeocode(lat!, lng!),
    enabled: has,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

export function useUserCurrentLocation(userId: string, enabled = true) {
  return useQuery({
    queryKey: qk.currentLocation(userId),
    queryFn: () => locationsApi.getUserCurrentLocation(userId),
    enabled: enabled && !!userId,
    refetchInterval: 15_000,
  });
}

// ---- Invites ----

export function useCreateInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: invitesApi.createInvite,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.myInvites }),
  });
}

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: qk.invitePreview(token),
    queryFn: () => invitesApi.getInvitePreview(token),
    enabled: !!token,
    retry: false,
  });
}

export function useAcceptInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { token: string; overrides?: invitesApi.AcceptInviteOverrides }) =>
      invitesApi.acceptInvite(vars.token, vars.overrides),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.following });
      qc.invalidateQueries({ queryKey: qk.followers });
    },
  });
}

export function useRejectInvite() {
  return useMutation({ mutationFn: invitesApi.rejectInvite });
}

// ---- SOS ----

export function useSosEvents() {
  return useQuery({ queryKey: qk.sosEvents, queryFn: sosApi.listSosEvents });
}

export function useTriggerSos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sosApi.triggerSos,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sosEvents }),
  });
}

export function useResolveSos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sosApi.resolveSos,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sosEvents }),
  });
}
