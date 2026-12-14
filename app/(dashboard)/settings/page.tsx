"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { useScooter } from "@/providers/scooter-provider";
import {
  addScooter,
  deleteScooter,
  setDefaultScooter,
  updateScooter,
  updateUserProfile,
  deleteAllUserData,
} from "@/lib/firebase/firestore";
import { auth } from "@/lib/firebase/client";
import {
  STATE_TARIFF_PRESETS,
  effectiveRateFromBill,
  slabEnergyCost,
  averageRateForSlab,
} from "@/lib/ev/tariff";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DEFAULT_TARIFF_PRESETS,
  SCOOTER_MODELS,
  type ScooterFormData,
  type TariffPreset,
} from "@/lib/ev/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ThemePreviewSwitcher } from "@/components/shared/theme-switcher";
import {
  Settings as SettingsIcon,
  Bike,
  User,
  Palette,
  ShieldCheck,
  Loader2,
  Plus,
  Trash2,
  Check,
  MapPin,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

export default function SettingsPage() {
  const { user, userProfile, refreshProfile } = useAuth();
  const { scooter, scooters, refreshScooter, setSelectedScooterId } = useScooter();

  // Profile & Budget State
  const [displayName, setDisplayName] = useState(userProfile?.displayName || "");
  const [currency, setCurrency] = useState(userProfile?.currency || "₹");
  const [monthlyBudget, setMonthlyBudget] = useState<string>(
    userProfile?.monthlyBudget ? String(userProfile.monthlyBudget) : ""
  );
  const [petrolPrice, setPetrolPrice] = useState<number>(userProfile?.petrolPrice ?? 105);
  const [petrolMileage, setPetrolMileage] = useState<number>(userProfile?.petrolMileage ?? 45);
  const [presets, setPresets] = useState<TariffPreset[]>(
    userProfile?.tariffPresets?.length ? userProfile.tariffPresets : DEFAULT_TARIFF_PRESETS
  );
  const [newPresetLabel, setNewPresetLabel] = useState("");
  const [newPresetLocation, setNewPresetLocation] = useState("");
  const [newPresetRate, setNewPresetRate] = useState<string>("10");
  const [savingProfile, setSavingProfile] = useState(false);

  // Real-bill mode: last bill amount + units → effective home rate
  const [lastBillAmount, setLastBillAmount] = useState<string>(
    userProfile?.lastBillAmount ? String(userProfile.lastBillAmount) : ""
  );
  const [lastBillUnits, setLastBillUnits] = useState<string>(
    userProfile?.lastBillUnits ? String(userProfile.lastBillUnits) : ""
  );
  const [statePresetId, setStatePresetId] = useState<string>("delhi");
  const [presetMonthlyUnits, setPresetMonthlyUnits] = useState<string>("200");

  const billRate = useMemo(
    () =>
      effectiveRateFromBill(
        lastBillAmount ? parseFloat(lastBillAmount) : undefined,
        lastBillUnits ? parseFloat(lastBillUnits) : undefined
      ),
    [lastBillAmount, lastBillUnits]
  );
  const activeStatePreset = useMemo(
    () => STATE_TARIFF_PRESETS.find((p) => p.id === statePresetId) || STATE_TARIFF_PRESETS[0],
    [statePresetId]
  );
  const presetUnitsNum = presetMonthlyUnits ? parseFloat(presetMonthlyUnits) || 0 : 0;
  const presetCost = useMemo(
    () => slabEnergyCost(presetUnitsNum, activeStatePreset.slabs),
    [presetUnitsNum, activeStatePreset]
  );
  const presetAvgRate = useMemo(
    () => averageRateForSlab(presetUnitsNum, activeStatePreset.slabs),
    [presetUnitsNum, activeStatePreset]
  );

  // Account deletion
  const router = useRouter();
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Active Scooter Edit State
  const [scooterForm, setScooterForm] = useState<ScooterFormData>({
    name: scooter?.name || "",
    model: scooter?.model || "Ola S1 Pro Gen 2",
    batteryCapacity: scooter?.batteryCapacity || 4,
    electricityRate: scooter?.electricityRate || 12,
    chargingLoss: scooter?.chargingLoss || 10,
    registrationNumber: scooter?.registrationNumber || "",
    currentOdometer: scooter?.currentOdometer,
  });
  const [savingScooter, setSavingScooter] = useState(false);

  // Add New Scooter Modal State
  const [addScooterOpen, setAddScooterOpen] = useState(false);
  const [addingScooter, setAddingScooter] = useState(false);
  const [newScooterForm, setNewScooterForm] = useState<ScooterFormData>({
    name: "Second EV",
    model: "Ola S1 Air",
    batteryCapacity: 3,
    electricityRate: 12,
    chargingLoss: 10,
    registrationNumber: "",
    currentOdometer: undefined,
  });

  useEffect(() => {
    if (scooter) {
      setScooterForm({
        name: scooter.name,
        model: scooter.model,
        batteryCapacity: scooter.batteryCapacity,
        electricityRate: scooter.electricityRate,
        chargingLoss: scooter.chargingLoss,
        registrationNumber: scooter.registrationNumber || "",
        currentOdometer: scooter.currentOdometer,
      });
    }
  }, [scooter]);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || "");
      setCurrency(userProfile.currency || "₹");
      setMonthlyBudget(userProfile.monthlyBudget ? String(userProfile.monthlyBudget) : "");
      setPetrolPrice(userProfile.petrolPrice ?? 105);
      setPetrolMileage(userProfile.petrolMileage ?? 45);
      setPresets(
        userProfile.tariffPresets?.length ? userProfile.tariffPresets : DEFAULT_TARIFF_PRESETS
      );
      setLastBillAmount(userProfile.lastBillAmount ? String(userProfile.lastBillAmount) : "");
      setLastBillUnits(userProfile.lastBillUnits ? String(userProfile.lastBillUnits) : "");
    }
  }, [userProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const budgetNum = monthlyBudget ? parseFloat(monthlyBudget) : 0;
      const billAmt = lastBillAmount ? parseFloat(lastBillAmount) : undefined;
      const billUnits = lastBillUnits ? parseFloat(lastBillUnits) : undefined;
      await updateUserProfile(user.uid, {
        displayName: displayName.trim(),
        currency,
        monthlyBudget: budgetNum > 0 ? budgetNum : undefined,
        petrolPrice: petrolPrice > 0 ? petrolPrice : 105,
        petrolMileage: petrolMileage > 0 ? petrolMileage : 45,
        tariffPresets: presets,
        lastBillAmount: billAmt !== undefined && billAmt > 0 && billUnits !== undefined && billUnits > 0 ? billAmt : undefined,
        lastBillUnits: billAmt !== undefined && billAmt > 0 && billUnits !== undefined && billUnits > 0 ? billUnits : undefined,
      });
      await refreshProfile();
      toast.success("Preferences, budget & presets saved");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update profile";
      toast.error(msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddPreset = () => {
    if (!newPresetLabel.trim() || !newPresetLocation.trim()) {
      toast.error("Enter preset name and location");
      return;
    }
    const r = parseFloat(newPresetRate);
    if (isNaN(r) || r < 0) {
      toast.error("Enter a valid rate (0 or more)");
      return;
    }
    setPresets((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        label: newPresetLabel.trim(),
        location: newPresetLocation.trim(),
        rate: r,
      },
    ]);
    setNewPresetLabel("");
    setNewPresetLocation("");
    setNewPresetRate("10");
  };

  const handleSaveScooter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !scooter) return;

    if (!scooterForm.name.trim()) {
      toast.error("Scooter name cannot be empty");
      return;
    }

    setSavingScooter(true);
    try {
      await updateScooter(user.uid, scooter.id, scooterForm);
      await refreshScooter();
      toast.success("Scooter configuration updated");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update scooter";
      toast.error(msg);
    } finally {
      setSavingScooter(false);
    }
  };

  const handleAddScooter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!newScooterForm.name.trim()) {
      toast.error("Please enter a scooter name");
      return;
    }

    setAddingScooter(true);
    try {
      const newId = await addScooter(user.uid, newScooterForm, false);
      await refreshScooter();
      setSelectedScooterId(newId);
      setAddScooterOpen(false);
      toast.success(`Added ${newScooterForm.name} to your garage`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to add scooter";
      toast.error(msg);
    } finally {
      setAddingScooter(false);
    }
  };

  const handleSetDefault = async (scooterId: string) => {
    if (!user) return;
    try {
      await setDefaultScooter(user.uid, scooterId);
      setSelectedScooterId(scooterId);
      await refreshScooter();
      toast.success("Default scooter updated");
    } catch {
      toast.error("Failed to update default scooter");
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeletingAccount(true);
    try {
      // Delete the Auth user FIRST: if Firebase demands a recent login
      // (auth/requires-recent-login), we abort with all data still intact
      // instead of leaving orphaned documents behind.
      const current = auth.currentUser;
      if (!current) throw new Error("You are signed out. Please sign in again and retry.");
      await current.delete();
      await deleteAllUserData(user.uid).catch(() => {
        // Auth record is gone; leftover docs, if any, are orphaned & harmless.
      });
      toast.success("Your account and data have been deleted");
      router.push("/");
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/requires-recent-login") {
        toast.error(
          "For your security, please sign out and sign back in, then delete your account again within a few minutes."
        );
      } else {
        const msg = err instanceof Error ? err.message : "Failed to delete account";
        toast.error(msg);
      }
      setDeleteAccountOpen(false);
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleDeleteScooter = async (scooterId: string) => {
    if (!user || scooters.length <= 1) return;
    try {
      await deleteScooter(user.uid, scooterId);
      await refreshScooter();
      toast.success("Vehicle removed from garage");
    } catch {
      toast.error("Failed to remove scooter");
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <SettingsIcon className="h-4 w-4" />
          Settings
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
          Settings &amp; Scooters
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Change app theme, manage your scooters, or set your monthly budget and petrol comparison
        </p>
      </div>

      <Tabs defaultValue="appearance" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
          <TabsTrigger value="appearance" className="gap-2 text-xs">
            <Palette className="h-3.5 w-3.5 text-primary" />
            <span className="truncate">Themes</span>
          </TabsTrigger>
          <TabsTrigger value="scooter" className="gap-2 text-xs">
            <Bike className="h-3.5 w-3.5" />
            <span className="truncate">Garage ({scooters.length})</span>
          </TabsTrigger>
          <TabsTrigger value="profile" className="gap-2 text-xs">
            <User className="h-3.5 w-3.5" />
            <span className="truncate">Budget &amp; Profile</span>
          </TabsTrigger>
        </TabsList>

        {/* Live Theme Gallery Tab */}
        <TabsContent value="appearance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Select Active Visual Theme</CardTitle>
              <CardDescription className="text-xs">
                Tap any theme to switch the entire app&apos;s palette and contrast live.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ThemePreviewSwitcher />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Garage & Scooter Configuration Tab */}
        <TabsContent value="scooter" className="space-y-4">
          {/* Garage Switcher Card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base font-semibold">Your Garage</CardTitle>
                <CardDescription className="text-xs">
                  Select a scooter to edit specs or add another EV
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setAddScooterOpen(true)}
                className="gap-1.5 text-xs ios-touch"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Vehicle
              </Button>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scooters.map((item) => {
                const isSelected = scooter?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedScooterId(item.id)}
                    className={`cursor-pointer rounded-lg border p-3.5 transition-all space-y-2 ${
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-foreground/30 bg-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs truncate">{item.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.isDefault && (
                          <Badge variant="secondary" className="text-[10px]">
                            Default
                          </Badge>
                        )}
                        <Badge variant="outline" className="font-mono-num text-[10px]">
                          {item.batteryCapacity} kWh
                        </Badge>
                      </div>
                    </div>
                    <div className="text-[11px] text-muted-foreground flex items-center justify-between">
                      <span>{item.model}</span>
                      <span className="font-mono-num">
                        {currency}{item.electricityRate}/kWh
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!item.isDefault && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSetDefault(item.id)}
                          className="h-7 px-2 text-[11px]"
                        >
                          <Check className="h-3 w-3 mr-1" />
                          Set Default
                        </Button>
                      )}
                      {scooters.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteScooter(item.id)}
                          className="h-7 px-2 text-[11px] text-destructive hover:bg-destructive/10 ml-auto"
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Active Scooter Specs Editor */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                Edit Specs — {scooter?.name}
              </CardTitle>
              <CardDescription className="flex items-center gap-1.5 text-xs text-primary font-medium pt-0.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Past charging logs stay unchanged when you update your rates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form id="scooter-form" onSubmit={handleSaveScooter} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="scooter-name" className="text-xs">Scooter Name</Label>
                    <Input
                      id="scooter-name"
                      value={scooterForm.name}
                      onChange={(e) => setScooterForm({ ...scooterForm, name: e.target.value })}
                      className="h-10"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="scooter-model" className="text-xs">Model</Label>
                    <Select
                      value={scooterForm.model}
                      onValueChange={(val) => setScooterForm({ ...scooterForm, model: val })}
                    >
                      <SelectTrigger id="scooter-model" className="h-10">
                        <SelectValue placeholder="Select model" />
                      </SelectTrigger>
                      <SelectContent>
                        {SCOOTER_MODELS.map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="scooter-cap" className="text-xs">Capacity (kWh)</Label>
                    <Input
                      id="scooter-cap"
                      type="number"
                      step="0.1"
                      value={scooterForm.batteryCapacity}
                      onChange={(e) =>
                        setScooterForm({
                          ...scooterForm,
                          batteryCapacity: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="h-10 font-mono-num"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="scooter-rate" className="text-xs">
                      Rate ({currency}/kWh)
                    </Label>
                    <Input
                      id="scooter-rate"
                      type="number"
                      step="0.5"
                      value={scooterForm.electricityRate}
                      onChange={(e) =>
                        setScooterForm({
                          ...scooterForm,
                          electricityRate: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="h-10 font-mono-num"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="scooter-loss" className="text-xs">Loss (%)</Label>
                    <Input
                      id="scooter-loss"
                      type="number"
                      value={scooterForm.chargingLoss}
                      onChange={(e) =>
                        setScooterForm({
                          ...scooterForm,
                          chargingLoss: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="h-10 font-mono-num"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="scooter-reg" className="text-xs">Registration Number</Label>
                    <Input
                      id="scooter-reg"
                      placeholder="e.g. MH 12 AB 1234"
                      value={scooterForm.registrationNumber || ""}
                      onChange={(e) =>
                        setScooterForm({ ...scooterForm, registrationNumber: e.target.value })
                      }
                      className="h-10"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="scooter-odo" className="text-xs">Current Odometer (km)</Label>
                    <Input
                      id="scooter-odo"
                      type="number"
                      placeholder="e.g. 2400"
                      value={scooterForm.currentOdometer ?? ""}
                      onChange={(e) =>
                        setScooterForm({
                          ...scooterForm,
                          currentOdometer: e.target.value ? parseFloat(e.target.value) : undefined,
                        })
                      }
                      className="h-10 font-mono-num"
                    />
                  </div>
                </div>

                <Button type="submit" disabled={savingScooter} className="font-semibold text-xs ios-touch">
                  {savingScooter && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                  {savingScooter ? "Saving..." : "Save Scooter Settings"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Budget, Petrol Baseline, Tariff Presets & Profile Tab */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Profile, Budget &amp; Petrol Baseline</CardTitle>
              <CardDescription className="text-xs">
                Customize currency, monthly spend alert limit, and petrol comparison baseline.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form id="profile-form" onSubmit={handleSaveProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="profile-name" className="text-xs">Display Name</Label>
                    <Input
                      id="profile-name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="h-10"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="profile-currency" className="text-xs">Currency</Label>
                    <Select value={currency} onValueChange={(val) => setCurrency(val)}>
                      <SelectTrigger id="profile-currency" className="h-10">
                        <SelectValue placeholder="Select currency" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="₹">₹ (INR - Indian Rupee)</SelectItem>
                        <SelectItem value="$">$ (USD - US Dollar)</SelectItem>
                        <SelectItem value="€">€ (EUR - Euro)</SelectItem>
                        <SelectItem value="£">£ (GBP - British Pound)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="monthly-budget" className="text-xs flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5 text-primary" />
                      Monthly Budget ({currency})
                    </Label>
                    <Input
                      id="monthly-budget"
                      type="number"
                      min="0"
                      placeholder="e.g. 600"
                      value={monthlyBudget}
                      onChange={(e) => setMonthlyBudget(e.target.value)}
                      className="h-10 font-mono-num"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="petrol-price" className="text-xs">
                      Petrol Price ({currency}/L)
                    </Label>
                    <Input
                      id="petrol-price"
                      type="number"
                      step="0.5"
                      min="1"
                      value={petrolPrice}
                      onChange={(e) => setPetrolPrice(parseFloat(e.target.value) || 0)}
                      className="h-10 font-mono-num"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="petrol-mileage" className="text-xs">
                      Petrol Baseline (km/L)
                    </Label>
                    <Input
                      id="petrol-mileage"
                      type="number"
                      min="1"
                      value={petrolMileage}
                      onChange={(e) => setPetrolMileage(parseFloat(e.target.value) || 0)}
                      className="h-10 font-mono-num"
                    />
                  </div>
                </div>

                <Separator />

                {/* Real Electricity Bill Mode */}
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs font-semibold flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5 text-primary" />
                      Your Real Electricity Bill (most accurate)
                    </Label>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Enter last month&apos;s bill amount and total units. We divide them to get your true
                      per-unit rate — fixed charges, slabs and surcharges included — and use it for home charging.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="bill-amount" className="text-xs">Last Bill Amount ({currency})</Label>
                      <Input
                        id="bill-amount"
                        type="number"
                        min="0"
                        placeholder="e.g. 1450"
                        value={lastBillAmount}
                        onChange={(e) => setLastBillAmount(e.target.value)}
                        className="h-10 font-mono-num"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="bill-units" className="text-xs">Total Units on Bill (kWh)</Label>
                      <Input
                        id="bill-units"
                        type="number"
                        min="0"
                        placeholder="e.g. 260"
                        value={lastBillUnits}
                        onChange={(e) => setLastBillUnits(e.target.value)}
                        className="h-10 font-mono-num"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Your Effective Home Rate</Label>
                      <div className="h-10 flex items-center rounded-md border border-primary/30 bg-primary/5 px-3 font-mono-num font-semibold text-primary text-sm">
                        {billRate !== null ? `${currency}${billRate}/unit` : "— enter bill above"}
                      </div>
                    </div>
                  </div>

                  {billRate !== null && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={async () => {
                          if (!user || !scooter) return;
                          try {
                            await updateScooter(user.uid, scooter.id, { electricityRate: billRate });
                            await refreshScooter();
                            toast.success(
                              `Home rate for ${scooter.name} set to ${currency}${billRate}/unit from your bill`
                            );
                          } catch {
                            toast.error("Failed to apply bill rate — save preferences first, then retry");
                          }
                        }}
                      >
                        Use {currency}{billRate}/unit as my home rate
                      </Button>
                      <span className="text-[11px] text-muted-foreground">
                        Applies to new home charges. Older logs keep their original rate.
                      </span>
                    </div>
                  )}
                </div>

                <Separator />

                {/* State Slab Explorer */}
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs font-semibold flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      Estimate From Slabs (by state)
                    </Label>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Indicative domestic slab rates — pick your state and monthly units to see what the
                      energy charge works out to. Check your bill for slabs, fixed charges and subsidies.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="state-preset" className="text-xs">State / DISCOM</Label>
                      <Select value={statePresetId} onValueChange={setStatePresetId}>
                        <SelectTrigger id="state-preset" className="h-10">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATE_TARIFF_PRESETS.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="preset-units" className="text-xs">Monthly Units You Use</Label>
                      <Input
                        id="preset-units"
                        type="number"
                        min="0"
                        placeholder="e.g. 200"
                        value={presetMonthlyUnits}
                        onChange={(e) => setPresetMonthlyUnits(e.target.value)}
                        className="h-10 font-mono-num"
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-1.5">
                    <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono-num">
                      <span>
                        Energy charge: <strong className="text-primary">{currency}{presetCost.toFixed(2)}</strong>
                      </span>
                      <span>
                        Average: <strong>{currency}{presetAvgRate.toFixed(2)}/unit</strong>
                      </span>
                    </div>
                    <p className="text-muted-foreground">
                      Slabs: {activeStatePreset.slabs
                        .map((s) => `${s.upTo === Infinity ? "above" : `up to ${s.upTo}`}: ${currency}${s.rate}`)
                        .join(" • ")}
                    </p>
                    <p className="text-muted-foreground">{activeStatePreset.fixedChargeNote}</p>
                  </div>
                </div>

                <Separator />

                {/* Location Tariff Presets */}
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs font-semibold flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      Quick Location &amp; Tariff Presets
                    </Label>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Appear as 1-tap shortcuts on the Add Session screen.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {presets.map((p) => (
                      <div
                        key={p.id}
                        className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-medium">{p.label}</span>
                        <span className="text-muted-foreground">({p.location})</span>
                        <span className="font-mono-num font-semibold text-primary">
                          {currency}{p.rate}/u
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPresets((prev) => prev.filter((item) => item.id !== p.id))
                          }
                          className="text-muted-foreground hover:text-destructive ml-1"
                          aria-label={`Remove ${p.label} preset`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                    <Input
                      placeholder="Label (e.g. Basement)"
                      value={newPresetLabel}
                      onChange={(e) => setNewPresetLabel(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Input
                      placeholder="Location (e.g. Home)"
                      value={newPresetLocation}
                      onChange={(e) => setNewPresetLocation(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Input
                      type="number"
                      step="0.5"
                      min="0"
                      placeholder={`Rate (${currency}/kWh)`}
                      value={newPresetRate}
                      onChange={(e) => setNewPresetRate(e.target.value)}
                      className="h-9 text-xs font-mono-num"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddPreset}
                      className="h-9 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add Preset
                    </Button>
                  </div>
                </div>

                <Button type="submit" disabled={savingProfile} className="font-semibold text-xs ios-touch">
                  {savingProfile && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                  {savingProfile ? "Saving..." : "Save All Preferences"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Danger Zone: Account Deletion */}
          <Card className="border-destructive/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold text-destructive">Delete Account</CardTitle>
              <CardDescription className="text-xs">
                Permanently deletes your account, scooters and every charging log. This cannot be undone —
                export your history first if you want a copy.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="text-xs"
                onClick={() => setDeleteAccountOpen(true)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete my account and data
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Account Confirmation */}
      <AlertDialog open={deleteAccountOpen} onOpenChange={(open) => !open && !deletingAccount && setDeleteAccountOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account forever?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes your sign-in, all scooters and every charging log
              ({user?.email}). There is no undo. If you only want a record, download your CSV/Excel
              from History first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAccount}>Keep my account</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={deletingAccount}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingAccount ? "Deleting..." : "Yes, delete everything"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Second Vehicle Modal */}
      <Dialog open={addScooterOpen} onOpenChange={setAddScooterOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Vehicle to Garage</DialogTitle>
            <DialogDescription>
              Track charging sessions separately for another Ola or EV scooter.
            </DialogDescription>
          </DialogHeader>

          <form id="add-scooter-form" onSubmit={handleAddScooter} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-name" className="text-xs">Vehicle Name *</Label>
              <Input
                id="new-name"
                value={newScooterForm.name}
                onChange={(e) => setNewScooterForm({ ...newScooterForm, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-model" className="text-xs">Model *</Label>
              <Select
                value={newScooterForm.model}
                onValueChange={(val) => {
                  let cap = newScooterForm.batteryCapacity;
                  if (val.includes("Gen 2") || val.includes("Pro Gen 1")) cap = 4;
                  else if (val.includes("Air") || val.includes("X+")) cap = 3;
                  else if (val.includes("X")) cap = 2;
                  setNewScooterForm({ ...newScooterForm, model: val, batteryCapacity: cap });
                }}
              >
                <SelectTrigger id="new-model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCOOTER_MODELS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Pack (kWh)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={newScooterForm.batteryCapacity}
                  onChange={(e) =>
                    setNewScooterForm({
                      ...newScooterForm,
                      batteryCapacity: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Rate ({currency})</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={newScooterForm.electricityRate}
                  onChange={(e) =>
                    setNewScooterForm({
                      ...newScooterForm,
                      electricityRate: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Loss (%)</Label>
                <Input
                  type="number"
                  value={newScooterForm.chargingLoss}
                  onChange={(e) =>
                    setNewScooterForm({
                      ...newScooterForm,
                      chargingLoss: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="font-mono-num"
                />
              </div>
            </div>
          </form>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddScooterOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-scooter-form" disabled={addingScooter}>
              {addingScooter && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add Vehicle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
