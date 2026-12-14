"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./auth-provider";
import { getChargingSessions, getScooters } from "@/lib/firebase/firestore";
import type { ChargingSession, Scooter } from "@/lib/ev/types";

interface ScooterContextType {
  scooter: Scooter | null;
  scooters: Scooter[];
  loadingScooter: boolean;
  refreshScooter: () => Promise<void>;
  setSelectedScooterId: (id: string) => void;
  activeFilterScooterId: string | undefined;
  viewAllVehicles: boolean;
  setViewAllVehicles: (v: boolean) => void;
  sessions: ChargingSession[];
  loadingSessions: boolean;
  refreshSessions: () => Promise<void>;
  removeSessionsLocally: (ids: string[]) => void;
}

const ScooterContext = createContext<ScooterContextType | undefined>(undefined);

export function ScooterProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [scooter, setScooter] = useState<Scooter | null>(null);
  const [scooters, setScooters] = useState<Scooter[]>([]);
  const [loadingScooter, setLoadingScooter] = useState(true);
  const [viewAllVehicles, setViewAllVehicles] = useState(false);

  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const fetchScooters = useCallback(async () => {
    if (!user) {
      setScooter(null);
      setScooters([]);
      setLoadingScooter(false);
      return;
    }

    try {
      setLoadingScooter(true);
      const list = await getScooters(user.uid);
      setScooters(list);
      const savedId =
        typeof window !== "undefined" ? localStorage.getItem("active_scooter_id") : null;
      const preferred = savedId ? list.find((s) => s.id === savedId) : undefined;
      const def = preferred || list.find((s) => s.isDefault) || list[0] || null;
      setScooter(def);
    } catch (err) {
      console.error("Failed to load scooters:", err);
    } finally {
      setLoadingScooter(false);
    }
  }, [user]);

  useEffect(() => {
    fetchScooters();
  }, [fetchScooters]);

  const setSelectedScooterId = useCallback(
    (id: string) => {
      const found = scooters.find((s) => s.id === id);
      if (found) {
        setScooter(found);
        setViewAllVehicles(false);
        if (typeof window !== "undefined") {
          localStorage.setItem("active_scooter_id", found.id);
        }
      }
    },
    [scooters]
  );

  // Only scope queries by scooterId when user owns multiple scooters and hasn't toggled "All Vehicles"
  const activeFilterScooterId =
    scooters.length > 1 && !viewAllVehicles ? scooter?.id : undefined;

  const fetchSessions = useCallback(async () => {
    if (!user) {
      setSessions([]);
      setLoadingSessions(false);
      return;
    }
    try {
      setLoadingSessions(true);
      const list = await getChargingSessions(
        user.uid,
        undefined,
        undefined,
        activeFilterScooterId
      );
      setSessions(list);
    } catch (err) {
      console.error("Failed to load sessions:", err);
    } finally {
      setLoadingSessions(false);
    }
  }, [user, activeFilterScooterId]);

  useEffect(() => {
    if (!loadingScooter) {
      fetchSessions();
    }
  }, [loadingScooter, fetchSessions]);

  const removeSessionsLocally = useCallback((ids: string[]) => {
    const idSet = new Set(ids);
    setSessions((prev) => prev.filter((item) => !idSet.has(item.id)));
  }, []);

  const value = useMemo(
    () => ({
      scooter,
      scooters,
      loadingScooter,
      refreshScooter: fetchScooters,
      setSelectedScooterId,
      activeFilterScooterId,
      viewAllVehicles,
      setViewAllVehicles,
      sessions,
      loadingSessions,
      refreshSessions: fetchSessions,
      removeSessionsLocally,
    }),
    [
      scooter,
      scooters,
      loadingScooter,
      fetchScooters,
      setSelectedScooterId,
      activeFilterScooterId,
      viewAllVehicles,
      sessions,
      loadingSessions,
      fetchSessions,
      removeSessionsLocally,
    ]
  );

  return <ScooterContext.Provider value={value}>{children}</ScooterContext.Provider>;
}

export function useScooter() {
  const context = useContext(ScooterContext);
  if (!context) {
    throw new Error("useScooter must be used within ScooterProvider");
  }
  return context;
}
