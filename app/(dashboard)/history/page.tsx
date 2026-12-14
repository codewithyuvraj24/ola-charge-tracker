"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { useScooter } from "@/providers/scooter-provider";
import {
  deleteChargingSession,
  deleteChargingSessions,
  updateChargingSession,
  importChargingSessions,
  restoreChargingSession,
} from "@/lib/firebase/firestore";
import { validateSessionInput, firstValidationError, type SessionFieldErrors } from "@/lib/ev/validation";
import {
  formatCurrency,
  formatNumber,
  formatDate,
  toLocalDateInputValue,
  parseLocalDateInput,
  sanitizeDecimalInput,
  sanitizePctInput,
} from "@/lib/utils";
import { downloadChargingCsv, exportChargingExcel, parseChargingCsv } from "@/lib/ev/csv";
import type { ChargingSession, SessionFormData } from "@/lib/ev/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { BatteryChargeLoader } from "@/components/shared/uiverse";
import {
  Search,
  Download,
  FileSpreadsheet,
  Trash2,
  Edit2,
  ArrowUpDown,
  History,
  Calendar,
  CalendarDays,
  Zap,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Upload,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";

export default function HistoryPage() {
  const { user, userProfile } = useAuth();
  const {
    scooter,
    scooters,
    sessions,
    loadingSessions: loading,
    refreshSessions,
    removeSessionsLocally,
  } = useScooter();
  const currency = userProfile?.currency || "₹";

  // Search & Filter & Sort state
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "cost">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // CSV Import state
  const [importOpen, setImportOpen] = useState(false);
  const [parsedImportRows, setParsedImportRows] = useState<SessionFormData[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importing, setImporting] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Edit dialog state
  const [editingSession, setEditingSession] = useState<ChargingSession | null>(null);
  const [editForm, setEditForm] = useState({
    dateStr: "",
    startPercentage: "",
    endPercentage: "",
    electricityRate: "",
    startOdometer: "",
    endOdometer: "",
    location: "",
    notes: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editErrors, setEditErrors] = useState<SessionFieldErrors>({});

  // Delete dialog state (single or bulk)
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteMode, setBulkDeleteMode] = useState<"selected" | "all" | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filter & Sort
  const filteredSessions = useMemo(() => {
    const startBoundary = fromDate
      ? (() => {
          const d = parseLocalDateInput(fromDate);
          d.setHours(0, 0, 0, 0);
          return d;
        })()
      : null;
    const endBoundary = toDate
      ? (() => {
          const d = parseLocalDateInput(toDate);
          d.setHours(23, 59, 59, 999);
          return d;
        })()
      : null;

    return sessions
      .filter((s) => {
        const d = s.date.toDate();
        if (startBoundary && d < startBoundary) return false;
        if (endBoundary && d > endBoundary) return false;

        const q = searchQuery.toLowerCase();
        const loc = (s.location || "").toLowerCase();
        const notes = (s.notes || "").toLowerCase();
        const dateStr = formatDate(d).toLowerCase();
        return loc.includes(q) || notes.includes(q) || dateStr.includes(q);
      })
      .sort((a, b) => {
        if (sortBy === "date") {
          const diff = a.date.toMillis() - b.date.toMillis();
          return sortOrder === "asc" ? diff : -diff;
        } else {
          const diff = a.totalCost - b.totalCost;
          return sortOrder === "asc" ? diff : -diff;
        }
      });
  }, [sessions, searchQuery, fromDate, toDate, sortBy, sortOrder]);

  // Paginated records
  const totalPages = Math.ceil(filteredSessions.length / pageSize) || 1;
  const paginatedSessions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSessions.slice(start, start + pageSize);
  }, [filteredSessions, currentPage]);

  const toggleSort = (field: "date" | "cost") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    if (filteredSessions.length === 0) {
      toast.error("No sessions to export");
      return;
    }
    downloadChargingCsv(filteredSessions, currency);
    toast.success("CSV export downloaded");
  };

  // Excel Export (dynamically loads xlsx only on demand)
  const handleExportExcel = async () => {
    if (filteredSessions.length === 0) {
      toast.error("No sessions to export");
      return;
    }
    try {
      await exportChargingExcel(filteredSessions, currency);
      toast.success("Excel export downloaded");
    } catch {
      toast.error("Failed to generate Excel export");
    }
  };

  // Open Edit Dialog
  const handleOpenEdit = (s: ChargingSession) => {
    setEditingSession(s);
    setEditForm({
      dateStr: toLocalDateInputValue(s.date.toDate()),
      startPercentage: String(s.startPercentage),
      endPercentage: String(s.endPercentage),
      electricityRate: String(s.electricityRate),
      startOdometer: s.startOdometer ? String(s.startOdometer) : "",
      endOdometer: s.endOdometer ? String(s.endOdometer) : "",
      location: s.location || "",
      notes: s.notes || "",
    });
  };

  // Submit Edit
  const handleSaveEdit = async () => {
    if (!user || !editingSession || !scooter) return;
    const startPctNum = editForm.startPercentage === "" ? null : Number(editForm.startPercentage);
    const endPctNum = editForm.endPercentage === "" ? null : Number(editForm.endPercentage);
    const rateNum = editForm.electricityRate === "" ? null : Number(editForm.electricityRate);

    const validation = validateSessionInput({
      startPercentage: startPctNum,
      endPercentage: endPctNum,
      electricityRate: rateNum,
      startOdometer: editForm.startOdometer ? parseFloat(editForm.startOdometer) : null,
      endOdometer: editForm.endOdometer ? parseFloat(editForm.endOdometer) : null,
    });
    setEditErrors(validation.errors);
    if (!validation.valid || startPctNum === null || endPctNum === null || rateNum === null) {
      const msg = firstValidationError(validation);
      if (msg) toast.error(msg);
      return;
    }

    const targetScooter =
      scooters.find((sc) => sc.id === editingSession.scooterId) || scooter;

    setSavingEdit(true);
    try {
      await updateChargingSession(
        user.uid,
        editingSession.id,
        {
          date: parseLocalDateInput(editForm.dateStr),
          startPercentage: startPctNum,
          endPercentage: endPctNum,
          electricityRate: rateNum,
          startOdometer: editForm.startOdometer ? parseFloat(editForm.startOdometer) : undefined,
          endOdometer: editForm.endOdometer ? parseFloat(editForm.endOdometer) : undefined,
          location: editForm.location.trim() || undefined,
          notes: editForm.notes.trim() || undefined,
        },
        targetScooter,
        {
          batteryCapacity: editingSession.batteryCapacity,
          chargingLoss: editingSession.chargingLoss,
        }
      );
      toast.success("Charging session updated");
      setEditingSession(null);
      await refreshSessions();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update session";
      toast.error(msg);
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete Single Session
  const handleConfirmDelete = async () => {
    if (!user || !deletingId) return;
    const removed = sessions.find((s) => s.id === deletingId) || null;
    setIsDeleting(true);
    try {
      await deleteChargingSession(user.uid, deletingId);
      removeSessionsLocally([deletingId]);
      setSelectedIds((prev) => prev.filter((id) => id !== deletingId));
      setDeletingId(null);
      toast.success("Charging log deleted", {
        duration: 8000,
        action: removed
          ? {
              label: "Undo",
              onClick: async () => {
                try {
                  await restoreChargingSession(user.uid, removed);
                  await refreshSessions();
                  toast.success("Charge restored");
                } catch {
                  toast.error("Couldn't restore that log — please re-add it manually.");
                }
              },
            }
          : undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete session";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  // Toggle selection
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allPageSelected =
    paginatedSessions.length > 0 &&
    paginatedSessions.every((s) => selectedIds.includes(s.id));

  const toggleSelectPage = () => {
    if (allPageSelected) {
      const pageIds = new Set(paginatedSessions.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...paginatedSessions.map((s) => s.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  // CSV Import File Parser
  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const text = await file.text();
    const { rows, hasHeaderError } = parseChargingCsv(text, scooter?.electricityRate || 12);

    if (hasHeaderError) {
      toast.error("CSV file needs a header row and at least one data row");
      setParsedImportRows([]);
      return;
    }

    setParsedImportRows(rows);
    if (rows.length === 0) {
      toast.error("No valid charging rows found in that CSV");
    }
  };

  const handleConfirmImport = async () => {
    if (!user || !scooter || parsedImportRows.length === 0) return;
    setImporting(true);
    try {
      const count = await importChargingSessions(user.uid, parsedImportRows, scooter);
      toast.success(`Imported ${count} charging logs`);
      setImportOpen(false);
      setParsedImportRows([]);
      setImportFileName("");
      await refreshSessions();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to import CSV";
      toast.error(msg);
    } finally {
      setImporting(false);
    }
  };

  // Bulk delete selected or all sessions
  const handleConfirmBulkDelete = async () => {
    if (!user || !bulkDeleteMode) return;
    const idsToDelete =
      bulkDeleteMode === "all" ? sessions.map((s) => s.id) : selectedIds;
    if (idsToDelete.length === 0) return;

    setIsDeleting(true);
    try {
      await deleteChargingSessions(user.uid, idsToDelete);
      removeSessionsLocally(idsToDelete);
      toast.success(
        bulkDeleteMode === "all"
          ? `Cleared all ${idsToDelete.length} charging logs`
          : `Deleted ${idsToDelete.length} selected log${idsToDelete.length > 1 ? "s" : ""}`
      );
      setSelectedIds([]);
      setBulkDeleteMode(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete logs";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <History className="h-4 w-4" />
            <span>History</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            Charging History
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            All your past charging logs in one place
          </p>
        </div>

        {/* Clean Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setBulkDeleteMode("selected")}
              className="text-xs ios-touch"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete ({selectedIds.length})
            </Button>
          )}
          <Link href="/calendar">
            <Button variant="outline" size="sm" className="text-xs">
              <CalendarDays className="mr-1.5 h-3.5 w-3.5 text-primary" />
              Calendar View
            </Button>
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs gap-1.5">
                <span>Import / Export</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={() => setImportOpen(true)} className="text-xs cursor-pointer">
                <Upload className="mr-2 h-3.5 w-3.5" />
                Import CSV
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleExportCSV}
                disabled={filteredSessions.length === 0}
                className="text-xs cursor-pointer"
              >
                <Download className="mr-2 h-3.5 w-3.5" />
                Download CSV
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleExportExcel}
                disabled={filteredSessions.length === 0}
                className="text-xs cursor-pointer"
              >
                <FileSpreadsheet className="mr-2 h-3.5 w-3.5" />
                Download Excel
              </DropdownMenuItem>
              {sessions.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setBulkDeleteMode("all")}
                    className="text-xs cursor-pointer text-destructive focus:text-destructive"
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" />
                    Clear All Logs
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Search, Custom Date Range & Sort Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between p-3 rounded-xl bg-card/60 border border-border/60">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by location, notes, date..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setCurrentPage(1);
            }}
            className="h-8 w-auto text-xs font-mono-num"
            aria-label="Filter from date"
          />
          <span className="text-xs text-muted-foreground">→</span>
          <Input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setCurrentPage(1);
            }}
            className="h-8 w-auto text-xs font-mono-num"
            aria-label="Filter to date"
          />
          {(fromDate || toDate) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="h-8 px-2 text-xs text-muted-foreground"
            >
              Reset
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleSort("date")}
            className="text-xs gap-1"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-primary" />
            Date {sortBy === "date" && (sortOrder === "asc" ? "↑" : "↓")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleSort("cost")}
            className="text-xs gap-1"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-primary" />
            Cost {sortBy === "cost" && (sortOrder === "asc" ? "↑" : "↓")}
          </Button>
        </div>
      </div>

      {/* Main Table / Mobile Cards */}
      <Card className="border-border/60 shadow-md bg-card/70 overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16">
              <BatteryChargeLoader label="Loading charging history..." />
            </div>
          ) : paginatedSessions.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <History className="h-10 w-10 text-muted-foreground mx-auto opacity-50" />
              <p className="font-semibold text-foreground">No charging sessions found</p>
              <p className="text-xs text-muted-foreground">
                {searchQuery
                  ? "Try clearing your search query."
                  : "Start by logging your first charging session."}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-border/80">
                      <TableHead className="w-10">
                        <Checkbox
                          checked={allPageSelected}
                          onCheckedChange={toggleSelectPage}
                          aria-label="Select all logs on this page"
                        />
                      </TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Battery Charge</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Electricity</TableHead>
                      <TableHead>Cost</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedSessions.map((s) => (
                      <TableRow
                        key={s.id}
                        className={`hover:bg-muted/40 ${
                          selectedIds.includes(s.id) ? "bg-primary/5" : ""
                        }`}
                      >
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.includes(s.id)}
                            onCheckedChange={() => toggleSelect(s.id)}
                            aria-label={`Select log from ${formatDate(s.date.toDate())}`}
                          />
                        </TableCell>
                        <TableCell className="font-medium text-xs whitespace-nowrap">
                          {formatDate(s.date.toDate())}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap font-mono-num">
                          <span>{s.startPercentage}% → {s.endPercentage}%</span>
                          <Badge variant="secondary" className="ml-2 text-[10px] font-semibold text-primary">
                            +{s.addedPercentage}%
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <div className="truncate max-w-[140px] text-foreground">
                            {s.location || "Home"}
                          </div>
                          {s.distanceTravelled !== undefined && s.distanceTravelled !== null && (
                            <div className="text-[11px] text-muted-foreground">
                              {s.distanceTravelled} km ridden
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono-num">
                          <div className="font-medium">{formatNumber(s.gridUnits, 2)} kWh</div>
                          <div className="text-[11px] text-muted-foreground">
                            {s.electricityRate === 0 ? "Free" : `${currency}${s.electricityRate}/unit`}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-bold font-mono-num text-foreground">
                          {formatCurrency(s.totalCost, currency)}
                        </TableCell>
                        <TableCell className="text-right space-x-1 whitespace-nowrap">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => handleOpenEdit(s)}
                            title="Edit session"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                            onClick={() => setDeletingId(s.id)}
                            title="Delete session"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-border/60">
                {paginatedSessions.map((s) => (
                  <div
                    key={s.id}
                    className={`p-4 space-y-3 ${
                      selectedIds.includes(s.id) ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Checkbox
                          checked={selectedIds.includes(s.id)}
                          onCheckedChange={() => toggleSelect(s.id)}
                          aria-label={`Select log from ${formatDate(s.date.toDate())}`}
                        />
                        <span className="font-semibold text-sm">
                          {formatDate(s.date.toDate())}
                        </span>
                        {s.location && (
                          <Badge variant="outline" className="text-[10px]">
                            {s.location}
                          </Badge>
                        )}
                      </div>
                      <div className="font-bold text-base text-primary">
                        {formatCurrency(s.totalCost, currency)}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs bg-muted/30 p-2.5 rounded-lg border border-border/40">
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Battery</span>
                        <span className="font-semibold">{s.startPercentage}% → {s.endPercentage}%</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Grid Units</span>
                        <span className="font-semibold">{formatNumber(s.gridUnits, 2)} kWh</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Distance</span>
                        <span className="font-semibold">
                          {s.distanceTravelled ? `${s.distanceTravelled} km` : "—"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-muted-foreground text-[11px]">
                        Rate: {currency}{s.electricityRate} • Loss: {s.chargingLoss}%
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-10 text-xs px-3"
                          onClick={() => handleOpenEdit(s)}
                        >
                          <Edit2 className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-10 text-xs px-3 text-destructive hover:bg-destructive/10"
                          onClick={() => setDeletingId(s.id)}
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
          <div>
            Showing {(currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, filteredSessions.length)} of{" "}
            {filteredSessions.length} sessions
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="h-8 px-2 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5 mr-1" />
              Prev
            </Button>
            <span className="font-medium text-foreground">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="h-8 px-2 text-xs"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Edit Session Dialog */}
      <Dialog open={!!editingSession} onOpenChange={(open) => !open && setEditingSession(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Charging Record</DialogTitle>
            <DialogDescription>
              Update readings or rates for this historical session.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-date">Date</Label>
                <Input
                  id="edit-date"
                  type="date"
                  value={editForm.dateStr}
                  onChange={(e) => setEditForm({ ...editForm, dateStr: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-rate">Rate ({currency}/kWh)</Label>
                <Input
                  id="edit-rate"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  value={editForm.electricityRate}
                  onChange={(e) =>
                    setEditForm({ ...editForm, electricityRate: sanitizeDecimalInput(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-start">Start %</Label>
                <Input
                  id="edit-start"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="99"
                  value={editForm.startPercentage}
                  onChange={(e) =>
                    setEditForm({ ...editForm, startPercentage: sanitizePctInput(e.target.value, 99) })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-end">End %</Label>
                <Input
                  id="edit-end"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="100"
                  value={editForm.endPercentage}
                  onChange={(e) => {
                    setEditForm({ ...editForm, endPercentage: sanitizePctInput(e.target.value, 100) });
                    setEditErrors((p) => ({ ...p, endPercentage: undefined }));
                  }}
                  aria-invalid={!!editErrors.endPercentage}
                />
                {editErrors.endPercentage && (
                  <p className="text-[11px] text-destructive">{editErrors.endPercentage}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-sodo">Start Odo (km)</Label>
                <Input
                  id="edit-sodo"
                  type="number"
                  value={editForm.startOdometer}
                  onChange={(e) => setEditForm({ ...editForm, startOdometer: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-eodo">End Odo (km)</Label>
                <Input
                  id="edit-eodo"
                  type="number"
                  value={editForm.endOdometer}
                  onChange={(e) => {
                    setEditForm({ ...editForm, endOdometer: e.target.value });
                    setEditErrors((p) => ({ ...p, endOdometer: undefined }));
                  }}
                  aria-invalid={!!editErrors.endOdometer}
                />
                {editErrors.endOdometer && (
                  <p className="text-[11px] text-destructive">{editErrors.endOdometer}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-loc">Location</Label>
              <Input
                id="edit-loc"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-notes">Notes</Label>
              <Input
                id="edit-notes"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSession(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={savingEdit}>
              {savingEdit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CSV Import Dialog */}
      <Dialog
        open={importOpen}
        onOpenChange={(open) => {
          if (!importing) {
            setImportOpen(open);
            if (!open) {
              setParsedImportRows([]);
              setImportFileName("");
            }
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Import Charging Logs (CSV)</DialogTitle>
            <DialogDescription>
              Upload a CSV exported from Ola Charge Tracker or any sheet with{" "}
              <span className="font-mono text-xs">Date, Start %, End %, Rate</span> columns.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="cursor-pointer text-xs"
            />
            {importFileName && (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-1">
                <div className="font-medium text-foreground">{importFileName}</div>
                <div className="text-muted-foreground">
                  Ready to import{" "}
                  <strong className="text-primary font-mono-num">
                    {parsedImportRows.length}
                  </strong>{" "}
                  valid session{parsedImportRows.length === 1 ? "" : "s"} into{" "}
                  <strong>{scooter?.name || "active scooter"}</strong>.
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={importing}
              onClick={() => setImportOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={importing || parsedImportRows.length === 0}
              onClick={handleConfirmImport}
            >
              {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Import {parsedImportRows.length > 0 ? `(${parsedImportRows.length})` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog open={!!deletingId} onOpenChange={(open) => !open && !isDeleting && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Charging Session?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This charging record and its calculated energy metrics will be permanently removed from your history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk / Clear All Delete Confirmation Dialog */}
      <AlertDialog
        open={!!bulkDeleteMode}
        onOpenChange={(open) => !open && !isDeleting && setBulkDeleteMode(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {bulkDeleteMode === "all"
                ? `Clear All ${sessions.length} Charging Logs?`
                : `Delete ${selectedIds.length} Selected Log${selectedIds.length > 1 ? "s" : ""}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {bulkDeleteMode === "all"
                ? "This will permanently delete every charging record in your ledger. Your scooter specs and profile will remain intact."
                : "The selected charging records and their energy cost metrics will be permanently deleted."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmBulkDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting
                ? "Deleting..."
                : bulkDeleteMode === "all"
                ? "Clear All Logs"
                : "Delete Selected"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

