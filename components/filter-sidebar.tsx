"use client"

import { useState, useEffect, useMemo } from "react"
import { Check, Search, X, SlidersHorizontal, RotateCcw } from "lucide-react"
import { Input } from "@/components/ui/input"
import type { Job } from "@/lib/job-types"
import type { JobFacets } from '@/lib/modules/jobs/contracts'

export type Filters = {
  companies: string[]
  locationTypes: string[]
  departments: string[]
  datePosted: string
  employmentTypes: string[]
  visaSponsorship: string[]
  securityClearance: string[]
}

type FilterSidebarProps = {
  filters: Filters
  onFiltersChange: (filters: Filters) => void
  isOpen: boolean
  onClose: () => void
  jobs: Job[]
  resultCount: number
  facets?: JobFacets
}

const workTypeConfig: Record<string, { dot: string; text: string; selectedBorder: string; selectedBg: string }> = {
  Remote: {
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
    selectedBorder: "border-emerald-500",
    selectedBg: "bg-emerald-50 dark:bg-emerald-950/40",
  },
  Hybrid: {
    dot: "bg-sky-500",
    text: "text-sky-600 dark:text-sky-400",
    selectedBorder: "border-sky-500",
    selectedBg: "bg-sky-50 dark:bg-sky-950/40",
  },
  Onsite: {
    dot: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
    selectedBorder: "border-amber-500",
    selectedBg: "bg-amber-50 dark:bg-amber-950/40",
  },
  Unknown: { dot: 'bg-muted-foreground', text: 'text-muted-foreground', selectedBorder: 'border-border', selectedBg: 'bg-muted' },
}

export function FilterSidebar({
  filters,
  onFiltersChange,
  isOpen,
  onClose,
  jobs,
  resultCount,
  facets,
}: FilterSidebarProps) {
  const [localFilters, setLocalFilters] = useState<Filters>(filters)
  const [companySearch, setCompanySearch] = useState("")
  const [visible, setVisible] = useState(false)
  const companies = useMemo(
    () => facets ? facets.companies.map(item => item.value) : [...new Set(jobs.map(job => job.company).filter(Boolean))].sort(),
    [jobs, facets]
  )
  const departments = useMemo(
    () => facets ? facets.departments.map(item => item.value) : [...new Set(jobs.map(job => job.department).filter(Boolean))].sort(),
    [jobs, facets]
  )
  const companyCounts = useMemo(() => {
    if (facets) return Object.fromEntries(facets.companies.map(item => [item.value, item.count]))
    return jobs.reduce<Record<string, number>>((counts, job) => {
      counts[job.company] = (counts[job.company] || 0) + 1
      return counts
    }, {})
  }, [jobs, facets])
  const departmentCounts = useMemo(() => {
    if (facets) return Object.fromEntries(facets.departments.map(item => [item.value, item.count]))
    return jobs.reduce<Record<string, number>>((counts, job) => {
      counts[job.department] = (counts[job.department] || 0) + 1
      return counts
    }, {})
  }, [jobs, facets])
  const employmentCounts = useMemo(() => {
    if (facets) return Object.fromEntries(facets.employmentTypes.map(item => [item.value, item.count]))
    return jobs.reduce<Record<string, number>>((counts, job) => {
      counts[job.type] = (counts[job.type] || 0) + 1
      return counts
    }, {})
  }, [jobs, facets])
  const visaCounts = useMemo(() => {
    if (facets) return Object.fromEntries(facets.visaSponsorship.map(item => [item.value, item.count]))
    return jobs.reduce<Record<string, number>>((counts, job) => {
      counts[job.visaSponsorship] = (counts[job.visaSponsorship] || 0) + 1
      return counts
    }, {})
  }, [jobs, facets])
  const clearanceCounts = useMemo(() => {
    if (facets) return Object.fromEntries(facets.securityClearance.map(item => [item.value, item.count]))
    return jobs.reduce<Record<string, number>>((counts, job) => {
      counts[job.securityClearance] = (counts[job.securityClearance] || 0) + 1
      return counts
    }, {})
  }, [jobs, facets])

  useEffect(() => {
    if (isOpen) {
      setVisible(true)
      setLocalFilters(filters)
    } else {
      const timer = setTimeout(() => setVisible(false), 300)
      return () => clearTimeout(timer)
    }
  }, [isOpen, filters])

  const filteredCompanies = companySearch
    ? companies.filter(c => c.toLowerCase().includes(companySearch.toLowerCase()))
    : companies

  const toggleCompany = (company: string) => {
    const updated = localFilters.companies.includes(company)
      ? localFilters.companies.filter(c => c !== company)
      : [...localFilters.companies, company]
    setLocalFilters({ ...localFilters, companies: updated })
  }

  const toggleLocationType = (type: string) => {
    const updated = localFilters.locationTypes.includes(type)
      ? localFilters.locationTypes.filter(t => t !== type)
      : [...localFilters.locationTypes, type]
    setLocalFilters({ ...localFilters, locationTypes: updated })
  }

  const toggleDepartment = (dept: string) => {
    const updated = localFilters.departments.includes(dept)
      ? localFilters.departments.filter(d => d !== dept)
      : [...localFilters.departments, dept]
    setLocalFilters({ ...localFilters, departments: updated })
  }

  const toggleEmploymentType = (type: string) => {
    const updated = localFilters.employmentTypes.includes(type)
      ? localFilters.employmentTypes.filter(t => t !== type)
      : [...localFilters.employmentTypes, type]
    setLocalFilters({ ...localFilters, employmentTypes: updated })
  }

  const toggleVisaSponsorship = (value: string) => {
    const updated = localFilters.visaSponsorship.includes(value)
      ? localFilters.visaSponsorship.filter(v => v !== value)
      : [...localFilters.visaSponsorship, value]
    setLocalFilters({ ...localFilters, visaSponsorship: updated })
  }

  const toggleSecurityClearance = (value: string) => {
    const updated = localFilters.securityClearance.includes(value)
      ? localFilters.securityClearance.filter(v => v !== value)
      : [...localFilters.securityClearance, value]
    setLocalFilters({ ...localFilters, securityClearance: updated })
  }

  const handleApply = () => {
    onFiltersChange(localFilters)
    onClose()
  }

  const handleReset = () => {
    const reset: Filters = {
      companies: [],
      locationTypes: [],
      departments: [],
      datePosted: "all",
      employmentTypes: [],
      visaSponsorship: [],
      securityClearance: [],
    }
    setLocalFilters(reset)
    onFiltersChange(reset)
  }

  const localActiveCount =
    localFilters.companies.length +
    localFilters.locationTypes.length +
    localFilters.departments.length +
    localFilters.employmentTypes.length +
    localFilters.visaSponsorship.length +
    localFilters.securityClearance.length +
    (localFilters.datePosted !== "all" ? 1 : 0)

  const previewCount = useMemo(() => {
    if (facets) return resultCount
    let result = [...jobs]
    if (localFilters.companies.length > 0) result = result.filter(job => localFilters.companies.includes(job.company))
    if (localFilters.locationTypes.length > 0) result = result.filter(job => localFilters.locationTypes.includes(job.locationType))
    if (localFilters.departments.length > 0) result = result.filter(job => localFilters.departments.includes(job.department))
    if (localFilters.employmentTypes.length > 0) result = result.filter(job => localFilters.employmentTypes.includes(job.type))
    if (localFilters.visaSponsorship.length > 0) result = result.filter(job => localFilters.visaSponsorship.includes(job.visaSponsorship))
    if (localFilters.securityClearance.length > 0) result = result.filter(job => localFilters.securityClearance.includes(job.securityClearance))
    if (localFilters.datePosted !== "all") {
      const cutoff = new Date()
      if (localFilters.datePosted === "7days") cutoff.setDate(cutoff.getDate() - 7)
      else if (localFilters.datePosted === "14days") cutoff.setDate(cutoff.getDate() - 14)
      const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`
      result = result.filter(job => (job.postedDate || '') >= cutoffStr)
    }
    return result.length
  }, [jobs, localFilters, facets, resultCount])

  // Both values cover the whole 14-day window. Old links may still carry "14days".
  const datePosted = localFilters.datePosted === "14days" ? "all" : localFilters.datePosted
  // Without a known value there is nothing to choose, so leave the section out.
  const hasChoice = (counts: Record<string, number>, selected: string[]) =>
    !facets || selected.length > 0 || Object.entries(counts).some(([value, count]) => value !== "Unknown" && count > 0)

  if (!visible && !isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm z-40 cursor-pointer"
        style={{ opacity: isOpen ? 1 : 0, transition: "opacity 0.3s ease" }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className="fixed inset-y-0 right-0 w-full sm:w-[420px] bg-card border-l border-border z-50 flex flex-col shadow-2xl"
        style={{
          transform: isOpen ? "translateX(0)" : "translateX(100%)",
          transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-foreground">Filters</h3>
              {localActiveCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  {localActiveCount} active filter{localActiveCount !== 1 ? "s" : ""}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {localActiveCount > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            <button
              type="button"
              aria-label="Close filters"
              onClick={onClose}
              className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-7">
          {/* Company */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-foreground">Company</label>
              <button
                type="button"
                onClick={() => {
                  const allSelected = companies.every(c => localFilters.companies.includes(c))
                  setLocalFilters({ ...localFilters, companies: allSelected ? [] : [...companies] })
                }}
                className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
              >
                {companies.every(c => localFilters.companies.includes(c)) ? "Deselect all" : "Select all"}
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search companies..."
                value={companySearch}
                onChange={e => setCompanySearch(e.target.value)}
                className="pl-9 bg-muted/60 border-border/50 rounded-lg h-10"
              />
              {companySearch && (
                <button
                  type="button"
                  aria-label="Clear company search"
                  onClick={() => setCompanySearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="max-h-48 overflow-y-auto space-y-0.5">
              {filteredCompanies.map(company => (
                <label
                  key={company}
                  className="flex items-center gap-3 cursor-pointer hover:bg-muted/60 p-2.5 rounded-lg transition-colors group"
                >
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all flex-shrink-0 ${
                    localFilters.companies.includes(company)
                      ? "bg-primary border-primary"
                      : "border-border/60 group-hover:border-primary/40"
                  }`}>
                    {localFilters.companies.includes(company) && (
                      <Check className="w-3 h-3 text-primary-foreground" strokeWidth={3} />
                    )}
                  </div>
                  <input type="checkbox" checked={localFilters.companies.includes(company)} onChange={() => toggleCompany(company)} className="hidden" />
                  <span className="flex-1 text-sm text-foreground/80">{company}</span>
                  <span className="text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {companyCounts[company] || 0}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Work Type */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Work Type</label>
            <div className="grid grid-cols-3 gap-2">
              {(["Remote", "Hybrid", "Onsite", "Unknown"] as const).map(type => {
                const config = workTypeConfig[type]
                const isSelected = localFilters.locationTypes.includes(type)
                return (
                  <button
                    type="button"
                    key={type}
                    onClick={() => toggleLocationType(type)}
                    className={`flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all duration-200 ${
                      isSelected
                        ? `${config.selectedBorder} ${config.selectedBg}`
                        : "border-border/50 hover:border-primary/30 hover:bg-muted/40"
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${config.dot}`} />
                    <span className={`text-[13px] font-medium ${isSelected ? config.text : "text-foreground"}`}>{type}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Department */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Department</label>
            <div className="flex flex-wrap gap-2">
              {departments.map(dept => {
                const isSelected = localFilters.departments.includes(dept)
                return (
                  <button
                    type="button"
                    key={dept}
                    onClick={() => toggleDepartment(dept)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-[13px] transition-all duration-200 ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary shadow-sm font-semibold"
                        : "bg-muted/50 text-muted-foreground border-border/50 hover:border-primary/30 hover:text-foreground"
                    }`}
                  >
                    <span>{dept}</span>
                    <span className={`text-[10px] ${isSelected ? "text-primary-foreground/80" : "text-muted-foreground/70"}`}>
                      {departmentCounts[dept] || 0}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Date Posted */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Date Posted</label>
            <div className="space-y-1.5">
              {[
                { value: "today", label: "Today" },
                { value: "7days", label: "Last 7 days" },
                { value: "all", label: "Last 14 days" },
              ].map(option => (
                <label
                  key={option.value}
                  className="flex items-center gap-3 cursor-pointer hover:bg-muted/60 p-2.5 rounded-lg transition-colors group"
                >
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${
                    datePosted === option.value ? "border-primary" : "border-border/60 group-hover:border-primary/40"
                  }`}>
                    {datePosted === option.value && (
                      <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                    )}
                  </div>
                  <input
                    type="radio"
                    name="datePosted"
                    checked={datePosted === option.value}
                    onChange={() => setLocalFilters({ ...localFilters, datePosted: option.value })}
                    className="hidden"
                  />
                  <span className={`text-sm ${datePosted === option.value ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Employment Type */}
          {hasChoice(employmentCounts, localFilters.employmentTypes) && (
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Employment Type</label>
            <div className="space-y-1.5">
              {["Full-time", "Part-time", "Contract", "Internship"].map(type => (
                <label
                  key={type}
                  className="flex items-center gap-3 cursor-pointer hover:bg-muted/60 p-2.5 rounded-lg transition-colors group"
                >
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all flex-shrink-0 ${
                    localFilters.employmentTypes.includes(type)
                      ? "bg-primary border-primary"
                      : "border-border/60 group-hover:border-primary/40"
                  }`}>
                    {localFilters.employmentTypes.includes(type) && (
                      <Check className="w-3 h-3 text-primary-foreground" strokeWidth={3} />
                    )}
                  </div>
                  <input type="checkbox" checked={localFilters.employmentTypes.includes(type)} onChange={() => toggleEmploymentType(type)} className="hidden" />
                  <span className={`text-sm ${localFilters.employmentTypes.includes(type) ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                    {type}
                  </span>
                  <span className="ml-auto text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {employmentCounts[type] || 0}
                  </span>
                </label>
              ))}
            </div>
          </div>
          )}

          {/* Visa Sponsorship */}
          {hasChoice(visaCounts, localFilters.visaSponsorship) && (
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Visa Sponsorship</label>
            <div className="grid grid-cols-3 gap-2">
              {["Yes", "No", "Unknown"].map(value => {
                const isSelected = localFilters.visaSponsorship.includes(value)
                return (
                  <button
                    type="button"
                    key={value}
                    onClick={() => toggleVisaSponsorship(value)}
                    className={`rounded-md border px-3 py-2 text-sm transition-colors ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {value}
                    <span className={`ml-1 text-[10px] ${isSelected ? "text-primary-foreground/80" : "text-muted-foreground/70"}`}>
                      {visaCounts[value] || 0}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          )}

          {/* Security Clearance */}
          {hasChoice(clearanceCounts, localFilters.securityClearance) && (
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Security Clearance</label>
            <div className="grid grid-cols-3 gap-2">
              {["Yes", "No", "Unknown"].map(value => {
                const isSelected = localFilters.securityClearance.includes(value)
                return (
                  <button
                    type="button"
                    key={value}
                    onClick={() => toggleSecurityClearance(value)}
                    className={`rounded-md border px-3 py-2 text-sm transition-colors ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {value}
                    <span className={`ml-1 text-[10px] ${isSelected ? "text-primary-foreground/80" : "text-muted-foreground/70"}`}>
                      {clearanceCounts[value] || 0}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-border/60 bg-card">
          <p className="mb-3 text-center text-xs text-muted-foreground">
            {facets ? `${resultCount.toLocaleString()} current results · update after applying filters` : `${previewCount.toLocaleString()} matching jobs before search text`}
            {!facets && resultCount !== previewCount && ` · ${resultCount.toLocaleString()} currently visible`}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border border-border/60 rounded-lg hover:bg-muted transition-colors text-foreground text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="flex-1 px-4 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium"
            >
              {facets ? 'Apply filters' : `Apply (${previewCount.toLocaleString()} results)`}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
