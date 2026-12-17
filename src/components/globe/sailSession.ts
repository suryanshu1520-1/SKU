import { useSyncExternalStore } from 'react';
import type { SailState } from './sailing';
import type { VoyageMission } from '../../data/earth-systems/voyages';

export interface SailReadout {
  windFromDeg: number;
  windSpeed: number;
  offWind: number;
  speedKmh: number;
}

export interface SailSession {
  mission: VoyageMission | null;
  state: SailState | null;
  readout: SailReadout | null;
  /** Calendar month (1-12) under the ship right now. */
  month: number;
}

/**
 * A tiny store outside React: the voyage ticks ten times a second, and only the sailing panel
 * and the globe layer should hear it, not the whole globe page.
 */
let session: SailSession = { mission: null, state: null, readout: null, month: 1 };
const listeners = new Set<() => void>();

export const sailStore = {
  get: () => session,
  set(patch: Partial<SailSession>) {
    session = { ...session, ...patch };
    // For Playwright: where the ship is, without reaching into React
    if (typeof window !== 'undefined') {
      const st = session.state;
      (window as unknown as { __TARK_SAIL_DEBUG__?: unknown }).__TARK_SAIL_DEBUG__ = st
        ? { missionId: session.mission?.id ?? null, lat: st.lat, lon: st.lon, heading: st.heading, day: st.day, status: st.status, month: session.month, windFromDeg: session.readout?.windFromDeg ?? null }
        : null;
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useSailSession(): SailSession {
  return useSyncExternalStore(sailStore.subscribe, sailStore.get, sailStore.get);
}

/** Only the mission: changes when a voyage starts or ends, not on every tick. */
export function useSailMission(): VoyageMission | null {
  return useSyncExternalStore(
    sailStore.subscribe,
    () => session.mission,
    () => session.mission
  );
}

export function monthForDay(mission: VoyageMission, day: number): number {
  return ((mission.startMonth - 1 + Math.floor(day / 30.44)) % 12) + 1;
}
