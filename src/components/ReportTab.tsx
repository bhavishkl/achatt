"use client";

import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useAppStore, computeAttendanceReport } from "@/lib/store";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const LATE_ENTRY_GRACE_MINUTES = 15;
const LATE_DEDUCTION_RATE = 0.25;
const REPORT_PERIOD_STORAGE_KEY = "attendance-report-period";

export default function ReportTab() {
  const employees = useAppStore((s) => s.employees);
  const weekOffGroups = useAppStore((s) => s.weekOffGroups);
  const holidayGroups = useAppStore((s) => s.holidayGroups);
  const leaveGroups = useAppStore((s) => s.leaveGroups);
  const shiftGroups = useAppStore((s) => s.shiftGroups);
  const shiftRotations = useAppStore((s) => s.shiftRotations);
  const leaveRecords = useAppStore((s) => s.leaveRecords);
  const absentRecords = useAppStore((s) => s.absentRecords);
  const presentRecords = useAppStore((s) => s.presentRecords);
  const doubleDutyRecords = useAppStore((s) => s.doubleDutyRecords);
  const processedPunches = useAppStore((s) => s.processedPunches);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [hasLoadedSavedPeriod, setHasLoadedSavedPeriod] = useState(false);
  const [reportType, setReportType] = useState<'attendance' | 'late' | 'totals'>('attendance');
  const [selectedDept, setSelectedDept] = useState<string>("All Departments");
  const [search, setSearch] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [deductions, setDeductions] = useState<Record<string, { advance: number }>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REPORT_PERIOD_STORAGE_KEY);
      if (!saved) return;

      const parsed = JSON.parse(saved) as { year?: unknown; month?: unknown };
      const savedYear = Number(parsed.year);
      const savedMonth = Number(parsed.month);

      if (Number.isInteger(savedYear) && savedYear >= 2020 && savedYear <= 2040) {
        setYear(savedYear);
      }
      if (Number.isInteger(savedMonth) && savedMonth >= 0 && savedMonth <= 11) {
        setMonth(savedMonth);
      }
    } catch {
      // Ignore invalid localStorage values
    } finally {
      setHasLoadedSavedPeriod(true);
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedSavedPeriod) return;
    try {
      window.localStorage.setItem(
        REPORT_PERIOD_STORAGE_KEY,
        JSON.stringify({ year, month }),
      );
    } catch {
      // Ignore write errors
    }
  }, [year, month, hasLoadedSavedPeriod]);

  const departments = useMemo(() => {
    const depts = new Set(employees.map((e) => e.department).filter(Boolean));
    return ["All Departments", ...Array.from(depts).sort()];
  }, [employees]);

  const report = useMemo(
    () =>
      computeAttendanceReport(
        employees,
        weekOffGroups,
        holidayGroups,
        leaveGroups,
        shiftGroups,
        leaveRecords,
        absentRecords,
        presentRecords,
        processedPunches,
        year,
        month,
      ),
    [employees, weekOffGroups, holidayGroups, leaveGroups, shiftGroups, leaveRecords, absentRecords, presentRecords, processedPunches, year, month],
  );

  const filteredReport = useMemo(() => {
    let result = report;
    if (selectedDept !== "All Departments") {
      result = result.filter((r) => r.department === selectedDept);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (r) =>
          r.employeeName.toLowerCase().includes(q) ||
          r.employeeId.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q),
      );
    }
    return result;
  }, [report, selectedDept, search]);

  // Build days array for the selected month
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const salaryByEmployeeId = useMemo(() => {
    const salaryMap = new Map<string, { perDaySalary: number; netSalary: number }>();
    filteredReport.forEach((r) => {
      const perDaySalary = r.basicSalary / daysInMonth;
      const netSalary = perDaySalary * r.workingDays;
      salaryMap.set(r.employeeId, {
        perDaySalary: Math.round(perDaySalary * 100) / 100,
        netSalary: Math.round(netSalary * 100) / 100,
      });
    });
    return salaryMap;
  }, [filteredReport, daysInMonth]);
  // Quick lookup map for processed punches within the selected month
  const punchesMap = useMemo(() => {
    const m = new Map<string, typeof processedPunches[0]>();
    processedPunches.forEach((p) => {
      const d = new Date(p.date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        m.set(`${p.employeeId}-${p.date}`, p);
      }
    });
    return m;
  }, [processedPunches, year, month]);

  const leaveSet = useMemo(() => {
    const s = new Set<string>();
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    leaveRecords.forEach((r) => {
      if (r.date.startsWith(prefix)) s.add(`${r.employeeId}-${r.date}`);
    });
    return s;
  }, [leaveRecords, year, month]);

  const absentSet = useMemo(() => {
    const s = new Set<string>();
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    absentRecords.forEach((r) => {
      if (r.date.startsWith(prefix)) s.add(`${r.employeeId}-${r.date}`);
    });
    return s;
  }, [absentRecords, year, month]);

  const presentSet = useMemo(() => {
    const s = new Set<string>();
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    presentRecords.forEach((r) => {
      if (r.date.startsWith(prefix)) s.add(`${r.employeeId}-${r.date}`);
    });
    return s;
  }, [presentRecords, year, month]);

  const doubleDutySet = useMemo(() => {
    const s = new Set<string>();
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    doubleDutyRecords.forEach((r) => {
      if (r.date.startsWith(prefix)) s.add(`${r.employeeId}-${r.date}`);
    });
    return s;
  }, [doubleDutyRecords, year, month]);

  // Map external employeeId (e.g. "EMP-001") -> internal store id (emp.id)
  const empIdToInternalId = useMemo(() => {
    const m = new Map<string, string>();
    employees.forEach((emp) => m.set(emp.employeeId, emp.id));
    return m;
  }, [employees]);

  const { effectiveLeaveSet, effectiveAbsentSet } = useMemo(() => {
    const adjustedLeaveSet = new Set<string>(leaveSet);
    const adjustedAbsentSet = new Set<string>(absentSet);

    filteredReport.forEach((r) => {
      const internalId = empIdToInternalId.get(r.employeeId);
      if (!internalId) return;

      const empLeaveGroup = leaveGroups.find((g) => g.employeeIds.includes(internalId));
      if (!empLeaveGroup) return;

      const existingLeaveCount = Array.from(leaveSet).filter((key) => key.startsWith(`${internalId}-`)).length;
      const leaveAllowance = Math.max(0, empLeaveGroup.leavesPerMonth - existingLeaveCount);
      if (leaveAllowance <= 0) return;

      const holidaySet = new Set(r.holidayDates ?? []);
      const weekOffSet = new Set(r.weekOffDates ?? []);

      const absentCandidates: string[] = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const absenceKey = `${internalId}-${dateStr}`;

        if (holidaySet.has(dateStr) || weekOffSet.has(dateStr)) continue;
        if (leaveSet.has(absenceKey) || presentSet.has(absenceKey)) continue;

        const hasPunch = Boolean(punchesMap.get(`${r.employeeId}-${dateStr}`));
        if (absentSet.has(absenceKey) || !hasPunch) {
          absentCandidates.push(absenceKey);
        }
      }

      let converted = 0;
      for (const key of absentCandidates) {
        if (converted >= leaveAllowance) break;
        if (adjustedLeaveSet.has(key)) continue;
        adjustedLeaveSet.add(key);
        adjustedAbsentSet.delete(key);
        converted += 1;
      }
    });

    return { effectiveLeaveSet: adjustedLeaveSet, effectiveAbsentSet: adjustedAbsentSet };
  }, [filteredReport, empIdToInternalId, leaveGroups, leaveSet, absentSet, presentSet, punchesMap, year, month, daysInMonth]);

  const ddCountByEmployeeId = useMemo(() => {
    const m = new Map<string, number>();
    filteredReport.forEach((r) => {
      const internalId = empIdToInternalId.get(r.employeeId);
      if (!internalId) {
        m.set(r.employeeId, r.autoDoubleDuty || 0);
        return;
      }
      const explicitCount = Array.from(doubleDutySet).filter((key) =>
        key.startsWith(`${internalId}-`),
      ).length;
      const autoCount = r.autoDoubleDuty || 0;
      m.set(r.employeeId, explicitCount + autoCount);
    });
    return m;
  }, [filteredReport, empIdToInternalId, doubleDutySet]);

  const lateDaysByEmployeeId = useMemo(() => {
    const timeToMinutesLocal = (timeStr: string) => {
      const [h, m] = timeStr.split(":").map(Number);
      return h * 60 + m;
    };
    const getShiftStartForDateLocal = (internalEmpId: string, dateStr: string) => {
      const rot = shiftRotations.find(
        (r) => r.employeeId === internalEmpId && dateStr >= r.startDate && dateStr <= r.endDate
      );
      if (rot && rot.startTime) return rot.startTime;
      const g = shiftGroups.find((group) => group.employeeIds.includes(internalEmpId));
      return g ? g.startTime : null;
    };
    const checkIsLateLocal = (punchIn: string, shiftStart: string) => {
      let punchMins = timeToMinutesLocal(punchIn);
      const shiftMins = timeToMinutesLocal(shiftStart);
      if (shiftMins > 12 * 60 && punchMins < 12 * 60) {
        punchMins += 24 * 60;
      }
      return punchMins > shiftMins + LATE_ENTRY_GRACE_MINUTES;
    };

    const m = new Map<string, number>();
    filteredReport.forEach((r) => {
      let totalLateDays = 0;
      const internalId = empIdToInternalId.get(r.employeeId);

      if (!internalId) {
        m.set(r.employeeId, 0);
        return;
      }

      days.forEach((d) => {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const leaveKey = `${internalId}-${dateStr}`;
        const hasLeave = effectiveLeaveSet.has(leaveKey);
        const hasAbsent = effectiveAbsentSet.has(leaveKey);
        const hasPresentOverride = presentSet.has(leaveKey);

        if (hasLeave || hasAbsent || hasPresentOverride) return;

        const p = punchesMap.get(`${r.employeeId}-${dateStr}`);
        if (p?.punchIn) {
          const shiftStart = getShiftStartForDateLocal(internalId, dateStr);
          if (shiftStart && checkIsLateLocal(p.punchIn, shiftStart)) {
            totalLateDays++;
          }
        }
      });

      m.set(r.employeeId, totalLateDays);
    });
    return m;
  }, [filteredReport, empIdToInternalId, days, year, month, effectiveLeaveSet, effectiveAbsentSet, presentSet, punchesMap, shiftRotations, shiftGroups]);

  const presentDaysByEmployeeId = useMemo(() => {
    const m = new Map<string, number>();
    filteredReport.forEach((r) => {
      let presentDays = 0;
      const internalId = empIdToInternalId.get(r.employeeId);

      if (!internalId) {
        m.set(r.employeeId, 0);
        return;
      }

      days.forEach((d) => {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const leaveKey = `${internalId}-${dateStr}`;
        const hasLeave = effectiveLeaveSet.has(leaveKey);
        const hasAbsent = effectiveAbsentSet.has(leaveKey);
        const hasPresentOverride = presentSet.has(leaveKey);

        if (hasLeave || hasAbsent) return;
        if (hasPresentOverride) {
          presentDays++;
          return;
        }

        const p = punchesMap.get(`${r.employeeId}-${dateStr}`);
        if (p) presentDays++;
      });

      m.set(r.employeeId, presentDays);
    });
    return m;
  }, [filteredReport, empIdToInternalId, days, year, month, effectiveLeaveSet, effectiveAbsentSet, presentSet, punchesMap]);

  // ===== Totals-only report: UI-only editable values =====
  // Edits override the computed numbers per employee and re-drive the on-screen
  // (and PDF) calculations. They are intentionally never saved anywhere.
  type TotalsEditField = "total" | "weekOffs" | "holidays" | "leaves" | "absences" | "present" | "dd" | "late" | "basic";
  const [edits, setEdits] = useState<Record<string, Partial<Record<TotalsEditField, number>>>>({});

  const handleEditTotalsValue = (employeeId: string, field: TotalsEditField, raw: string) => {
    setEdits((prev) => {
      const next = { ...prev };
      const cur = { ...(next[employeeId] ?? {}) };
      if (raw.trim() === "") {
        delete cur[field];
      } else {
        const num = Number(raw);
        cur[field] = Number.isFinite(num) ? num : 0;
      }
      if (Object.keys(cur).length === 0) {
        delete next[employeeId];
      } else {
        next[employeeId] = cur;
      }
      return next;
    });
  };

  const handleClearEdits = () => setEdits({});

  const totalsComputed = useMemo(() => {
    const m = new Map<string, {
      total: number;
      weekOffs: number;
      holidays: number;
      leaves: number;
      absences: number;
      present: number;
      dd: number;
      late: number;
      basic: number;
      perDaySalary: number;
      netSalary: number;
      payableSalary: number;
      advance: number;
      sld: number;
      lateDeduction: number;
      grossSalary: number;
      edited: Partial<Record<TotalsEditField, boolean>>;
    }>();

    filteredReport.forEach((r) => {
      const e = edits[r.employeeId] ?? {};
      const basic = e.basic ?? r.basicSalary;      const perDaySalary = basic / daysInMonth;
      const effTotal = e.total ?? r.totalDays;
      const effAbsences = e.absences ?? r.absences;
      // Only absences reduce payable days (week-offs, holidays, leaves are paid)
      const workingDays =
        e.absences !== undefined || e.total !== undefined
          ? Math.max(0, effTotal - effAbsences)
          : r.workingDays;
      const netSalary = perDaySalary * workingDays;
                const dd = e.dd ?? (ddCountByEmployeeId.get(r.employeeId) || 0);
      const payableSalary = netSalary + dd * perDaySalary;
      const advance = deductions[r.employeeId]?.advance || 0;
      const late = e.late ?? (lateDaysByEmployeeId.get(r.employeeId) || 0);
      const lateDeduction = late * perDaySalary * LATE_DEDUCTION_RATE;

      m.set(r.employeeId, {
        total: effTotal,
        weekOffs: e.weekOffs ?? r.weekOffs,
        holidays: e.holidays ?? r.holidays,
        leaves: e.leaves ?? r.leaves,
        absences: effAbsences,
        present: e.present ?? (presentDaysByEmployeeId.get(r.employeeId) || 0),
        dd,
        late,
        basic,
        perDaySalary: Math.round(perDaySalary * 100) / 100,
        netSalary: Math.round(netSalary * 100) / 100,
        payableSalary,
        advance,
        sld: payableSalary - advance,
        lateDeduction,
        grossSalary: payableSalary - advance - lateDeduction,
        edited: Object.fromEntries((Object.keys(e) as TotalsEditField[]).map((k) => [k, true])),
      });
    });
    return m;    }, [filteredReport, edits, deductions, daysInMonth, ddCountByEmployeeId, lateDaysByEmployeeId, presentDaysByEmployeeId]);

  // Width that fits the current value (digits + padding), capped for extremes
  const numericInputWidth = (value: number | "" | undefined) => {
    const len = String(value ?? "").length;
    return `${Math.min(14, Math.max(3, len + 2))}ch`;
  };

  const renderEditCell = (employeeId: string, field: TotalsEditField) => {
    const c = totalsComputed.get(employeeId);
    const isEdited = Boolean(c?.edited[field]);
    const value = c ? c[field] : "";
    return (
      <td className="py-2 px-2 text-right border-b border-neutral-800">
        <input
          type="number"
          min={0}
          title="Editable — applies to screen calculations only, not saved"
          className={`bg-neutral-800 border rounded px-1 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-blue-500 tabular-nums ${
            isEdited ? "border-amber-400 bg-amber-900/30 text-amber-200" : "border-neutral-700 text-white"
          }`}
          style={{ width: numericInputWidth(value) }}
          value={value}
          onChange={(ev) => handleEditTotalsValue(employeeId, field, ev.target.value)}
          onFocus={(ev) => ev.currentTarget.select()}
          placeholder="0"
        />
      </td>
    );
  };

  const currentTotalNetSalary = useMemo(() => {
    return filteredReport.reduce((sum, r) => {
      if (reportType === 'totals') {
        const c = totalsComputed.get(r.employeeId);
        if (c) return sum + c.grossSalary;
      }
      const salary = salaryByEmployeeId.get(r.employeeId) || { perDaySalary: r.perDaySalary, netSalary: r.netSalary };
      const ddCount = ddCountByEmployeeId.get(r.employeeId) || 0;
      const ddSalary = ddCount * salary.perDaySalary;
      const payableSalary = salary.netSalary + ddSalary;
      if (reportType === 'attendance') {
        return sum + payableSalary;
      }
      return sum;
    }, 0);
  }, [filteredReport, reportType, deductions, salaryByEmployeeId, ddCountByEmployeeId, lateDaysByEmployeeId, totalsComputed]);

  // Helper to parse "HH:mm" or "HH:mm:ss" to minutes
  const timeToMinutes = (timeStr: string) => {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  };

  const toHHMM = (timeStr: string | null) => {
    if (!timeStr) return null;
    const [h, m] = timeStr.split(":");
    if (h === undefined || m === undefined) return timeStr;
    return `${h}:${m}`;
  };

  const getShiftStartForDate = (internalEmpId: string, dateStr: string) => {
    const rot = shiftRotations.find(
      (r) => r.employeeId === internalEmpId && dateStr >= r.startDate && dateStr <= r.endDate
    );
    if (rot && rot.startTime) return rot.startTime;
    const g = shiftGroups.find(g => g.employeeIds.includes(internalEmpId));
    return g ? g.startTime : null;
  };

  const checkIsLate = (punchIn: string, shiftStart: string) => {
    let punchMins = timeToMinutes(punchIn);
    const shiftMins = timeToMinutes(shiftStart);
    // Handle night shift crossing midnight
    if (shiftMins > 12 * 60 && punchMins < 12 * 60) {
      punchMins += 24 * 60;
    }
    return punchMins > shiftMins + LATE_ENTRY_GRACE_MINUTES;
  };

  const handleDeductionChange = (empId: string, field: 'advance', value: string) => {
    const numValue = Number(value) || 0;
    setDeductions(prev => ({
      ...prev,
      [empId]: {
        ...(prev[empId] || { advance: 0 }),
        [field]: numValue
      }
    }));
  };

  const [isSaving, setIsSaving] = useState(false);

  const handleSaveDeductions = async () => {
    const deductionsPayload = Object.entries(deductions)
      .map(([empId, ded]) => {
        const internalId = empIdToInternalId.get(empId);
        return {
          id: internalId,
          advanceDeduction: ded.advance
        };
      })
      .filter(d => d.id && d.advanceDeduction > 0);

    if (deductionsPayload.length === 0) {
      alert("No advance deductions to save.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/employees/deduct-advances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deductions: deductionsPayload })
      });

      if (!res.ok) {
        throw new Error("Failed to save deductions");
      }

      alert("Advance deductions saved successfully.");
      // Clear advance deductions after saving (optional, but good UX)
      setDeductions(prev => {
        const next = { ...prev };
        for (const k in next) {
          next[k] = { ...next[k], advance: 0 };
        }
        return next;
      });
    } catch (err) {
      console.error(err);
      alert("Error saving deductions.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const buildPdfBody = (
    rows: Array<{ department: string; row: any[] }>,
    colCount: number,
  ) => {
    if (selectedDept !== "All Departments") {
      return rows.map((r) => r.row);
    }

    const byDept = new Map<string, any[][]>();
    rows.forEach(({ department, row }) => {
      const deptRows = byDept.get(department) ?? [];
      deptRows.push(row);
      byDept.set(department, deptRows);
    });

    const groupedBody: any[] = [];
    Array.from(byDept.keys())
      .sort((a, b) => a.localeCompare(b))
      .forEach((dept) => {
        groupedBody.push([
          {
            content: `Department: ${dept}`,
            colSpan: colCount,
            styles: {
              fillColor: [38, 38, 38],
              textColor: [255, 255, 255],
              fontStyle: "bold",
            },
          },
        ]);
        groupedBody.push(...(byDept.get(dept) ?? []));
      });

    return groupedBody;
  };

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: "landscape" });

    const title = `${reportType === 'attendance' ? 'Attendance' : reportType === 'late' ? 'Late Entry' : 'Totals Only'} Report - ${MONTH_NAMES[month]} ${year}${selectedDept !== 'All Departments' ? ` (${selectedDept})` : ''}`;
    doc.text(title, 14, 15);

    if (reportType === 'attendance') {
      const headers = [
        "ID", "Name", "Dept",
        ...days.map(String)
      ];

      const rowInputs = filteredReport.map((r) => {
        const internalEmpId = empIdToInternalId.get(r.employeeId);

        // Calculate row cells for days
        const dayCells = days.map((d) => {
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

          if (r.holidayDates?.includes(dateStr)) return "H";
          if (r.weekOffDates?.includes(dateStr)) return "WO";

          const isLeave = internalEmpId
            ? effectiveLeaveSet.has(`${internalEmpId}-${dateStr}`)
            : false;
          if (isLeave) return "L";

          const isAbsent = internalEmpId
            ? effectiveAbsentSet.has(`${internalEmpId}-${dateStr}`)
            : false;
          if (isAbsent) return "A";

          const isPresent = internalEmpId
            ? presentSet.has(`${internalEmpId}-${dateStr}`)
            : false;
          if (isPresent) return "P";

          const p = punchesMap.get(`${r.employeeId}-${dateStr}`);
          if (p) {
            const inTime = toHHMM(p.punchIn);
            const outTime = toHHMM(p.punchOut);
            if (inTime && outTime) return `${inTime}\n${outTime}`;
            if (inTime) return inTime;
            return "P";
          }

          return "A";
        });

        return {
          department: r.department,
          row: [
            r.employeeId,
            r.employeeName,
            r.department,
            ...dayCells,
          ],
        };
      });
      const body = buildPdfBody(rowInputs, headers.length);

      autoTable(doc, {
        head: [headers],
        body: body as any[],
        startY: 20,
        styles: { fontSize: 5, cellPadding: 0.5 },
        headStyles: { fillColor: [23, 23, 23] },
        columnStyles: {
          0: { cellWidth: 8 }, // ID
          1: { cellWidth: 20 }, // Name
          2: { cellWidth: 15 }, // Dept
        },
        didParseCell: function (data) {
          if (data.section === 'body' && data.column.index >= 3 && data.column.index < 3 + days.length) {
            if (data.cell.raw === 'A') {
              data.cell.styles.textColor = [220, 38, 38]; // Red
            } else if (data.cell.raw === 'H') {
              data.cell.styles.textColor = [124, 58, 237]; // Purple
            } else if (data.cell.raw === 'WO') {
              data.cell.styles.textColor = [217, 119, 6]; // Orange
            } else if (data.cell.raw === 'L') {
              data.cell.styles.textColor = [202, 138, 4]; // Yellow
            }
          }
        }
      });
    } else if (reportType === 'late') {
      // Late Entry Report - Detailed
      const headers = [
        "ID", "Name",
        "Late Dates", "Punch In", "Punch Out",
        "Total Late Days"
      ];

      const rowInputs = filteredReport.map((r) => {
        let totalLateDays = 0;
        const internalEmpId = empIdToInternalId.get(r.employeeId);
        
        const lateDates: string[] = [];
        const punchIns: string[] = [];
        const punchOuts: string[] = [];

        // Calculate late days
        days.forEach((d) => {
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const p = punchesMap.get(`${r.employeeId}-${dateStr}`);
          if (p && p.punchIn && internalEmpId) {
            const shiftStart = getShiftStartForDate(internalEmpId, dateStr);
            if (shiftStart && checkIsLate(p.punchIn, shiftStart)) {
              totalLateDays++;
              lateDates.push(dateStr);
              punchIns.push(toHHMM(p.punchIn) || "-");
              punchOuts.push(toHHMM(p.punchOut) || "-");
            }
          }
        });

        return {
          department: r.department,
          row: [
            r.employeeId,
            r.employeeName,
            lateDates.length > 0 ? lateDates.join("\n") : "-",
            punchIns.length > 0 ? punchIns.join("\n") : "-",
            punchOuts.length > 0 ? punchOuts.join("\n") : "-",
            totalLateDays,
          ],
        };
      });
      const body = buildPdfBody(rowInputs, headers.length);

      autoTable(doc, {
        head: [headers],
        body: body as any[],
        startY: 20,
        styles: { fontSize: 8, cellPadding: 2 }, // Slightly larger font for concise report
        headStyles: { fillColor: [23, 23, 23] },
        columnStyles: {
          0: { cellWidth: 20 }, // ID
          1: { cellWidth: 40 }, // Name
        }
      });
    } else if (reportType === 'totals') {
      const headers = [
        "ID", "Name", "Dept",
        "Total", "W.Off", "Hol", "Leave", "Abs", "Present", "DD", "Late",
        "Basic", "Advance Ded.", "SLD", "Per Day Salary", "Late Ded. (25%)", "Gross Salary"
      ];

      const rowInputs = filteredReport.map((r) => {
        // Use the (possibly edited) effective values so the PDF matches the screen
        const c = totalsComputed.get(r.employeeId)!;

        return {
          department: r.department,
          row: [
            r.employeeId,
            r.employeeName,
            r.department,
            c.total,
            c.weekOffs,
            c.holidays,
            c.leaves,
            c.absences,
            c.present,
            c.dd,
            c.late,
            c.basic.toLocaleString(),
            c.advance.toLocaleString(),
            Math.round(c.sld).toLocaleString(),
            Math.round(c.perDaySalary).toLocaleString(),
            Math.round(c.lateDeduction).toLocaleString(),
            Math.round(c.grossSalary).toLocaleString(),
          ],
        };
      });
      const body = buildPdfBody(rowInputs, headers.length);

      autoTable(doc, {
        head: [headers],
        body: body,
        startY: 20,
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [23, 23, 23] },
        columnStyles: {
          4: { textColor: [217, 119, 6] }, // W.Off
          5: { textColor: [124, 58, 237] }, // Hol
          6: { textColor: [202, 138, 4] }, // Leave
          7: { textColor: [220, 38, 38] }, // Abs
          8: { textColor: [5, 150, 105], fontStyle: 'bold' }, // Present
          9: { textColor: [37, 99, 235], fontStyle: 'bold' }, // DD
          10: { textColor: [217, 119, 6], fontStyle: 'bold' }, // Late
          12: { textColor: [220, 38, 38] }, // Advance Ded
          15: { textColor: [220, 38, 38] }, // Late Ded
          16: { textColor: [5, 150, 105], fontStyle: 'bold' } // Gross Salary
        }
      });
    }

    doc.save(`${reportType}_report_${year}-${String(month + 1).padStart(2, '0')}.pdf`);
  };

  return (
    <div className="attendance-report-tab">
      {/* Hide native number-input spinners for all numeric inputs in this tab */}
      <style>{`
        .attendance-report-tab input[type="number"]::-webkit-outer-spin-button,
        .attendance-report-tab input[type="number"]::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .attendance-report-tab input[type="number"] {
          -moz-appearance: textfield;
          appearance: textfield;
        }
      `}</style>
      <div className="flex flex-col items-start justify-between gap-4 mb-6 xl:flex-row xl:items-center">
        <h2 className="text-xl font-semibold text-white">Monthly Reports</h2>
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 xl:flex xl:w-auto xl:flex-wrap">
          <button
            onClick={handlePrint}
            className="bg-neutral-700 hover:bg-neutral-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors no-print"
          >
            🖨️ Print
          </button>
          <button
            onClick={handleExportPDF}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors no-print"
          >
            ⬇️ Export PDF
          </button>
          {reportType === 'totals' && (
            <button
              onClick={handleSaveDeductions}
              disabled={isSaving}
              className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors no-print disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "💾 Save Deductions"}
            </button>
          )}
          {reportType === 'totals' && Object.keys(edits).length > 0 && (
            <button
              onClick={handleClearEdits}
              className="bg-amber-700 hover:bg-amber-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors no-print"
              title="Restore all values to their computed state (edits are UI-only)"
            >
              ↺ Reset edits
            </button>
          )}

          <div className="h-6 w-px bg-neutral-700 mx-1 self-center hidden xl:block no-print"></div>

          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 no-print w-full xl:w-auto"
          >
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, or dept..."
            className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-neutral-500 no-print w-full xl:w-auto xl:min-w-56"
          />

          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as 'attendance' | 'late' | 'totals')}
            className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 no-print w-full xl:w-auto"
          >
            <option value="attendance">Attendance Report</option>
            <option value="late">Late Entry Report</option>
            <option value="totals">Totals Only Report</option>
          </select>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 no-print w-full xl:w-auto"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={idx} value={idx}>
                {name}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            min={2020}
            max={2040}
            className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 no-print sm:w-24"
          />
        </div>
      </div>

      {employees.length === 0 ? (
        <div className="text-center py-12 text-neutral-500">
          <p className="text-lg mb-1">No employees to report on</p>
          <p className="text-sm">Add employees and assign them to groups first.</p>
        </div>
      ) : filteredReport.length === 0 ? (
        <div className="text-center py-12 text-neutral-500 bg-neutral-800/20 border border-neutral-800 rounded-xl">
          <p className="text-lg mb-1">No employees found in {selectedDept}</p>
          <p className="text-sm">Try selecting a different department or view all.</p>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-4">
              <p className="text-xs text-neutral-400 uppercase tracking-wide">Employees</p>
              <p className="text-2xl font-bold text-white mt-1">{filteredReport.length}</p>
            </div>
            <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-4">
              <p className="text-xs text-neutral-400 uppercase tracking-wide">Days in Month</p>                <p className="text-2xl font-bold text-white mt-1">
                {filteredReport[0]?.totalDays ?? "—"}
              </p>
            </div>
            {reportType === 'attendance' || reportType === 'totals' ? (
              <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-4">
                <p className="text-xs text-neutral-400 uppercase tracking-wide">Total Salary</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">
                  ₹{Math.round(currentTotalNetSalary).toLocaleString()}
                </p>
              </div>
            ) : (
              <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-4">
                <p className="text-xs text-neutral-400 uppercase tracking-wide">Report Type</p>
                <p className="text-2xl font-bold text-orange-400 mt-1">Late Entry</p>
              </div>
            )}
            <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-4">
              <p className="text-xs text-neutral-400 uppercase tracking-wide">Period</p>
              <p className="text-lg font-bold text-white mt-1">
                {MONTH_NAMES[month]} {year}
              </p>
            </div>
          </div>

          {/* Report table */}
          <div className="mb-3 text-xs text-neutral-500 md:hidden">Swipe horizontally to view the full report grid.</div>
          {reportType === 'totals' && (
            <p className="mb-3 text-xs text-amber-400/80 no-print">
              Editable cells (highlighted when changed) apply to this screen's calculations only — nothing is saved.
            </p>
          )}
          <div className="overflow-auto max-h-[calc(100vh-160px)] border border-neutral-700 rounded-xl bg-neutral-900/20">
            <table className="w-full text-sm border-separate border-spacing-0">
              <thead>
                <tr className="text-neutral-400">
                  <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-left py-3 px-2 font-medium border-b border-neutral-700">ID</th>
                  <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-left py-3 px-2 font-medium border-b border-neutral-700">Name</th>
                  <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-left py-3 px-2 font-medium border-b border-neutral-700">Dept</th>

                  {/* Per-day columns (dates as columns) */}
                  {reportType !== 'totals' && days.map((d) => {
                    const dateObj = new Date(year, month, d);
                    const dow = dateObj.toLocaleDateString(undefined, { weekday: 'short' });
                    return (
                      <th key={d} className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-center py-2 px-1 font-medium text-xs uppercase border-b border-neutral-700">
                        <div className="text-sm">{d}</div>
                        <div className="text-xs text-neutral-400">{dow}</div>
                      </th>
                    );
                  })}

                  {reportType !== 'attendance' && (
                    <>
                      <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Total</th>
                      <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">W.Off</th>
                      <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Hol.</th>
                      <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Leave</th>
                      <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Absent</th>
                      {reportType === 'totals' ? (
                        <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Present</th>
                      ) : (
                        <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Working</th>
                      )}
                      {reportType !== 'totals' && (
                        <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-left py-3 px-2 font-medium border-b border-neutral-700">Shift</th>
                      )}
                      <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium text-blue-400 border-b border-neutral-700">DD</th>
                      {reportType === 'totals' ? (
                        <>
                          <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium text-orange-400 border-b border-neutral-700">Late Entry</th>
                          <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Basic</th>
                          <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Advance Ded.</th>
                          <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">SLD</th>
                          <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Per Day Salary</th>
                          <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Late Ded. (25%)</th>
                          <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium border-b border-neutral-700">Gross Salary</th>
                        </>
                      ) : (
                        <th className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-sm text-right py-3 px-2 font-medium text-orange-400 border-b border-neutral-700">Late Days</th>
                      )}
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredReport.map((r) => {
                  const internalId = empIdToInternalId.get(r.employeeId);
                  const cTotals = totalsComputed.get(r.employeeId);
                  const salary = salaryByEmployeeId.get(r.employeeId) || { perDaySalary: r.perDaySalary, netSalary: r.netSalary };
                  const ddCount = ddCountByEmployeeId.get(r.employeeId) || 0;
                  const payableSalary = salary.netSalary + ddCount * salary.perDaySalary;
                  const totalLateDays = lateDaysByEmployeeId.get(r.employeeId) || 0;
                  const presentDays = presentDaysByEmployeeId.get(r.employeeId) || 0;
                  const lateDeduction = totalLateDays * salary.perDaySalary * LATE_DEDUCTION_RATE;

                  return (
                    <tr
                      key={r.employeeId}
                      onClick={() => setSelectedEmployeeId((prev) => (prev === r.employeeId ? null : r.employeeId))}
                      className={`transition-colors cursor-pointer ${
                        selectedEmployeeId === r.employeeId
                          ? "bg-blue-900/35 ring-1 ring-inset ring-blue-500/60"
                          : "hover:bg-neutral-800/50"
                      }`}
                    >
                      <td className="py-2 px-2 text-neutral-300 font-mono text-xs border-b border-neutral-800">
                        {r.employeeId}
                      </td>
                      <td className="py-2 px-2 text-white border-b border-neutral-800">{r.employeeName}</td>
                      <td className="py-2 px-2 text-neutral-400 border-b border-neutral-800">{r.department}</td>

                      {/* Per-day cells */}
                      {reportType !== 'totals' && days.map((d) => {
                        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

                        // Use holidayDates/weekOffDates provided by the report row
                        const isHoliday = r.holidayDates?.includes(dateStr);
                        if (isHoliday) {
                          return (
                            <td key={d} className="py-1 px-2 text-center align-top text-xs border-b border-neutral-800">
                              <div className="text-purple-300 font-medium">🎉</div>
                              <div className="text-xs text-neutral-400">Hol.</div>
                            </td>
                          );
                        }

                        const isWeekOff = r.weekOffDates?.includes(dateStr);
                        if (isWeekOff) {
                          return (
                            <td key={d} className="py-1 px-2 text-center align-top text-xs border-b border-neutral-800">
                              <div className="text-orange-300 font-medium">🟧</div>
                              <div className="text-xs text-neutral-400">W.Off</div>
                            </td>
                          );
                        }

                        // Check explicit or converted leave records for the employee/date
                        const internalEmpId = internalId;
                        const isLeave = internalEmpId
                          ? effectiveLeaveSet.has(`${internalEmpId}-${dateStr}`)
                          : false;

                        if (isLeave) {
                          return (
                            <td key={d} className="py-1 px-2 text-center align-top text-xs border-b border-neutral-800">
                              <div className="text-yellow-300 font-medium">🟡</div>
                              <div className="text-xs text-neutral-400">Leave</div>
                            </td>
                          );
                        }

                        const isAbsent = internalEmpId
                          ? effectiveAbsentSet.has(`${internalEmpId}-${dateStr}`)
                          : false;
                        if (isAbsent) {
                          return (
                            <td key={d} className="py-1 px-2 text-center align-top text-xs border-b border-neutral-800">
                              <div className="text-red-400 font-medium">✖</div>
                              <div className="text-xs text-neutral-400">Abs.</div>
                            </td>
                          );
                        }

                        const isPresentOverride = internalEmpId
                          ? presentSet.has(`${internalEmpId}-${dateStr}`)
                          : false;
                        if (isPresentOverride) {
                          return (
                            <td key={d} className="py-1 px-2 text-center align-top text-xs border-b border-neutral-800">
                              <div className="text-emerald-300 font-medium">✔</div>
                              <div className="text-xs text-neutral-400">Present</div>
                            </td>
                          );
                        }

                        const isDoubleDuty = internalEmpId
                          ? doubleDutySet.has(`${internalEmpId}-${dateStr}`)
                          : false;

                        // Otherwise show punches
                        const p = punchesMap.get(`${r.employeeId}-${dateStr}`);
                        if (p) {
                          let isLateEntry = false;
                          if (reportType === 'late' && p.punchIn && internalEmpId) {
                            const shiftStart = getShiftStartForDate(internalEmpId, dateStr);
                            if (shiftStart && checkIsLate(p.punchIn, shiftStart)) {
                              isLateEntry = true;
                            }
                          }

                          return (
                            <td key={d} className={`py-1 px-2 text-center align-top text-xs border-b border-neutral-800 ${isLateEntry ? 'bg-red-500/10' : ''}`}>
                              <div className="flex flex-col items-center gap-1">
                                <div className={`font-medium ${isLateEntry ? 'text-red-400' : 'text-emerald-300'}`}>
                                  {toHHMM(p.punchIn) || '-'}
                                </div>
                                <div className="text-neutral-400">{toHHMM(p.punchOut) || '-'}</div>
                                {isDoubleDuty && <div className="text-blue-300 text-[10px]">DD</div>}
                              </div>
                            </td>
                          );
                        }

                        // No punch + not holiday/week-off/leave → mark Absent
                        return (
                          <td key={d} className="py-1 px-2 text-center align-top text-xs border-b border-neutral-800">
                            <div className="text-red-400 font-medium">✖</div>
                            <div className="text-xs text-neutral-400">Abs.</div>
                          </td>
                        );
                      })}

                      {reportType !== 'attendance' && (
                        <>
                          {reportType === 'totals'
                            ? renderEditCell(r.employeeId, 'total')
                            : (<td className="py-2 px-2 text-right text-neutral-300 border-b border-neutral-800">{r.totalDays}</td>)}
                          {reportType === 'totals'
                            ? renderEditCell(r.employeeId, 'weekOffs')
                            : (<td className="py-2 px-2 text-right text-orange-400 border-b border-neutral-800">{r.weekOffs}</td>)}
                          {reportType === 'totals'
                            ? renderEditCell(r.employeeId, 'holidays')
                            : (<td className="py-2 px-2 text-right text-purple-400 border-b border-neutral-800">{r.holidays}</td>)}
                          {reportType === 'totals'
                            ? renderEditCell(r.employeeId, 'leaves')
                            : (<td className="py-2 px-2 text-right text-yellow-400 border-b border-neutral-800">{r.leaves}</td>)}
                          {reportType === 'totals'
                            ? renderEditCell(r.employeeId, 'absences')
                            : (<td className="py-2 px-2 text-right text-red-400 border-b border-neutral-800">{r.absences}</td>)}
                          {reportType === 'totals' ? (
                            renderEditCell(r.employeeId, 'present')
                          ) : (
                            <td className="py-2 px-2 text-right text-emerald-400 font-medium border-b border-neutral-800">
                              {r.workingDays}
                            </td>
                          )}
                          
                          {reportType !== 'totals' && (
                            <td className="py-2 px-2 text-neutral-400 text-xs border-b border-neutral-800">{r.shiftInfo}</td>
                          )}
                          
                          {reportType === 'totals'
                            ? renderEditCell(r.employeeId, 'dd')
                            : (
                          <td className="py-2 px-2 text-right text-blue-400 font-medium border-b border-neutral-800">
                            {ddCount}
                          </td>
                          )}

                          {reportType === 'totals' ? (
                            <>
                              {renderEditCell(r.employeeId, 'late')}
                              {renderEditCell(r.employeeId, 'basic')}
                              <td className="py-2 px-2 text-right border-b border-neutral-800">
                                <input
                                  type="number"
                                  className="bg-neutral-800 border border-neutral-700 rounded px-1 py-1 text-xs text-white text-right tabular-nums"
                                  style={{ width: numericInputWidth(deductions[r.employeeId]?.advance || "") }}
                                  value={deductions[r.employeeId]?.advance || ""}
                                  onChange={(e) => handleDeductionChange(r.employeeId, 'advance', e.target.value)}
                                  onFocus={(e) => e.currentTarget.select()}
                                  placeholder="0"
                                />
                              </td>
                              <td className="py-2 px-2 text-right text-neutral-300 border-b border-neutral-800">
                                ₹{Math.round(cTotals?.sld ?? (payableSalary - (deductions[r.employeeId]?.advance || 0))).toLocaleString()}
                              </td>
                              <td className="py-2 px-2 text-right text-neutral-300 border-b border-neutral-800">
                                ₹{Math.round(cTotals?.perDaySalary ?? salary.perDaySalary).toLocaleString()}
                              </td>
                              <td className="py-2 px-2 text-right text-red-400 border-b border-neutral-800">
                                ₹{Math.round(cTotals?.lateDeduction ?? lateDeduction).toLocaleString()}
                              </td>
                              <td className="py-2 px-2 text-right text-emerald-400 font-semibold border-b border-neutral-800">
                                ₹{Math.round(cTotals?.grossSalary ?? (payableSalary - (deductions[r.employeeId]?.advance || 0) - lateDeduction)).toLocaleString()}
                              </td>
                            </>
                          ) : (
                            <td className="py-2 px-2 text-right text-orange-400 font-bold border-b border-neutral-800">
                              {totalLateDays}
                            </td>
                          )}
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 z-20 bg-neutral-900 shadow-[0_-1px_0_rgba(64,64,64,1)]">
                <tr>
                  <td colSpan={reportType === 'attendance' ? 3 + days.length : (reportType === 'totals' ? 16 : 11)} className="py-3 px-2 text-right text-neutral-400 font-medium">
                    {reportType === 'attendance' ? '' : (reportType === 'late' ? 'Summary' : 'Total Net Salary')}
                  </td>
                  {reportType !== 'attendance' && (
                    <td colSpan={1} className="py-3 px-2 text-right text-emerald-400 font-bold text-base">
                      {reportType === 'totals' ? `₹${Math.round(currentTotalNetSalary).toLocaleString()}` : '-'}
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
