import React, { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Badge } from "../../../components/ui/Badge";
import { Modal } from "../../../components/ui/Modal";
import { Card } from "../../../components/ui/Card";
import { useCopyToClipboard } from "../../../hooks/useCopyToClipboard";
import { QRCodeDisplay } from "../../qr/components/QRCodeDisplay";
import { AnalyticsDashboard } from "../../analytics/components/AnalyticsDashboard";

export const LinksTable = () => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");
  const [sortBy, setSortBy] = useState("newest");

  // Pagination/Data Fetching
  const links = useQuery(api.links.list, {
    search: search.trim() || undefined,
    status: statusFilter,
    sortBy,
    dateRange: dateFilter,
    customStart: customStart ? new Date(customStart).getTime() : undefined,
    customEnd: customEnd ? new Date(customEnd).getTime() : undefined,
  });

  const deleteLink = useMutation(api.links.deleteLink);
  const bulkDelete = useMutation(api.links.bulkDelete);
  const updateLink = useMutation(api.links.update);

  // Clipboard copy
  const { copied, copy } = useCopyToClipboard();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (url: string, id: string) => {
    copy(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // State for Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // State for Modals
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [activeQrLink, setActiveQrLink] = useState<{ url: string; slug: string } | null>(null);

  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [activeAnalyticsLink, setActiveAnalyticsLink] = useState<{ id: string; slug: string } | null>(null);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [activeEditLink, setActiveEditLink] = useState<{
    id: string;
    originalUrl: string;
    expiresAt?: number;
    redirectType: string;
  } | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editRedirect, setEditRedirect] = useState("302");
  const [editHasExpiry, setEditHasExpiry] = useState(false);
  const [editExpiryDate, setEditExpiryDate] = useState("");

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);

  if (links === undefined) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] gap-2">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 text-xs">Loading dashboard data...</p>
      </div>
    );
  }

  // Handle Multi-selection
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(links.map((l) => l._id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  // Bulk Actions
  const handleBulkExport = (format: "json" | "csv") => {
    const selectedLinks = links.filter((l) => selectedIds.has(l._id));
    if (selectedLinks.length === 0) return;

    let dataStr = "";
    let mimeType = "";
    let fileName = "";

    if (format === "json") {
      dataStr = JSON.stringify(selectedLinks, null, 2);
      mimeType = "application/json";
      fileName = `scissor_export_${Date.now()}.json`;
    } else {
      // CSV Export
      const headers = ["Short URL", "Original URL", "Slug", "Clicks", "Status", "Created", "Expires"];
      const rows = selectedLinks.map((l) => [
        `${window.location.origin}${l.shortUrl}`,
        l.originalUrl,
        l.slug,
        l.clickCount,
        l.status,
        new Date(l.createdAt).toLocaleDateString(),
        l.expiresAt ? new Date(l.expiresAt).toLocaleDateString() : "Never",
      ]);
      dataStr = [headers.join(","), ...rows.map((r) => r.map((cell) => `"${cell}"`).join(","))].join("\n");
      mimeType = "text/csv";
      fileName = `scissor_export_${Date.now()}.csv`;
    }

    const blob = new Blob([dataStr], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleConfirmDelete = async () => {
    if (deleteTargetId) {
      await deleteLink({ id: deleteTargetId as any });
      setIsDeleteOpen(false);
      setDeleteTargetId(null);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTargetId);
        return next;
      });
    }
  };

  const handleConfirmBulkDelete = async () => {
    await bulkDelete({ ids: Array.from(selectedIds) as any });
    setIsBulkDeleteOpen(false);
    setSelectedIds(new Set());
  };

  const handleOpenEdit = (link: typeof links[0]) => {
    setActiveEditLink({
      id: link._id,
      originalUrl: link.originalUrl,
      expiresAt: link.expiresAt,
      redirectType: link.redirectType,
    });
    setEditUrl(link.originalUrl);
    setEditRedirect(link.redirectType);
    if (link.expiresAt) {
      setEditHasExpiry(true);
      // Format to YYYY-MM-DDTHH:MM for datetime-local input
      const date = new Date(link.expiresAt);
      const iso = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString();
      setEditExpiryDate(iso.slice(0, 16));
    } else {
      setEditHasExpiry(false);
      setEditExpiryDate("");
    }
    setIsEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!activeEditLink) return;
    try {
      let expiresAt: number | undefined = undefined;
      if (editHasExpiry && editExpiryDate) {
        expiresAt = new Date(editExpiryDate).getTime();
      }

      await updateLink({
        id: activeEditLink.id as any,
        originalUrl: editUrl.trim(),
        expiresAt,
        redirectType: editRedirect,
      });
      setIsEditOpen(false);
      setActiveEditLink(null);
    } catch (e: any) {
      alert(e.message || "Failed to update link.");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Filters & Actions Panel */}
      <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="grid grid-cols-1 md:grid-cols-4 lg:flex gap-3 w-full lg:w-auto">
          {/* Search Box */}
          <input
            type="text"
            placeholder="Search slug or destination..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-4 py-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50 text-sm md:w-60"
          />

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-indigo-500/50 text-sm"
          >
            <option value="all">All Links</option>
            <option value="active">Active Only</option>
            <option value="expired">Expired Only</option>
          </select>

          {/* Date range picker selector */}
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-4 py-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-indigo-500/50 text-sm"
          >
            <option value="all">Any Created Date</option>
            <option value="today">Created Last 24 Hours</option>
            <option value="7days">Created Last 7 Days</option>
            <option value="30days">Created Last 30 Days</option>
            <option value="custom">Custom Date Range</option>
          </select>

          {/* Sort selector */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-indigo-500/50 text-sm"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="clicks">Sort: Most Clicks</option>
          </select>
        </div>

        {/* Bulk Action Controls */}
        {selectedIds.size > 0 && (
          <div className="flex gap-2.5 w-full lg:w-auto justify-end bg-indigo-500/5 border border-indigo-500/10 px-4 py-2 rounded-xl">
            <span className="text-xs text-indigo-300 font-semibold flex items-center mr-2">
              {selectedIds.size} selected
            </span>
            <Button size="sm" variant="secondary" onClick={() => handleBulkExport("csv")} className="text-xs font-bold">
              Export CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulkExport("json")} className="text-xs font-bold">
              Export JSON
            </Button>
            <Button size="sm" variant="danger" onClick={() => setIsBulkDeleteOpen(true)} className="text-xs font-bold">
              Delete
            </Button>
          </div>
        )}
      </div>

      {/* Custom Date Range Picker panel */}
      {dateFilter === "custom" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-900/40 border border-slate-800/80 rounded-xl">
          <Input
            label="Created After"
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
          />
          <Input
            label="Created Before"
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
          />
        </div>
      )}

      {/* Main Table Display */}
      {links.length === 0 ? (
        <Card className="border-slate-800 bg-slate-900/30 p-12 text-center">
          <p className="text-slate-400 font-medium">No shortened links match your filters.</p>
        </Card>
      ) : (
        <div className="border border-slate-800/80 rounded-2xl overflow-hidden glass-panel">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/40 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-4 px-5 w-12 text-center">
                    <input
                      type="checkbox"
                      onChange={handleSelectAll}
                      checked={selectedIds.size === links.length && links.length > 0}
                      className="w-4 h-4 rounded border-slate-700 bg-slate-900 accent-indigo-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-4 px-4">Short Link</th>
                  <th className="py-4 px-4 hidden md:table-cell">Destination URL</th>
                  <th className="py-4 px-4 text-center">Clicks</th>
                  <th className="py-4 px-4 text-center">Status</th>
                  <th className="py-4 px-4 hidden lg:table-cell">Expiry</th>
                  <th className="py-4 px-4 text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300 text-sm">
                {links.map((link) => {
                  const absoluteShortUrl = `${window.location.origin}${link.shortUrl}`;
                  const isSelected = selectedIds.has(link._id);

                  return (
                    <tr
                      key={link._id}
                      className={`hover:bg-slate-900/40 transition-colors ${
                        isSelected ? "bg-indigo-500/5" : ""
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-4 px-5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectRow(link._id)}
                          className="w-4 h-4 rounded border-slate-700 bg-slate-900 accent-indigo-500 cursor-pointer"
                        />
                      </td>

                      {/* Short URL / Alias */}
                      <td className="py-4 px-4 font-semibold text-slate-100">
                        <div className="flex flex-col">
                          <span className="text-slate-100 select-all font-mono">
                            {link.slug}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono mt-0.5 truncate max-w-[200px]">
                            {link.shortUrl}
                          </span>
                        </div>
                      </td>

                      {/* Destination URL */}
                      <td className="py-4 px-4 hidden md:table-cell max-w-xs truncate text-xs text-slate-400">
                        <a
                          href={link.originalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline hover:text-indigo-400"
                        >
                          {link.originalUrl}
                        </a>
                      </td>

                      {/* Click Count */}
                      <td className="py-4 px-4 text-center font-bold text-slate-100">
                        {link.clickCount}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4 text-center">
                        <Badge variant={link.status === "active" ? "success" : "error"}>
                          {link.status}
                        </Badge>
                      </td>

                      {/* Expiration Date */}
                      <td className="py-4 px-4 hidden lg:table-cell text-xs text-slate-400">
                        {link.expiresAt
                          ? new Date(link.expiresAt).toLocaleDateString()
                          : "Permanent"}
                      </td>

                      {/* Actions Column */}
                      <td className="py-4 px-4 text-right pr-6">
                        <div className="inline-flex gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCopy(absoluteShortUrl, link._id)}
                            className="text-xs py-1"
                          >
                            {copiedId === link._id ? "Copied" : "Copy"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setActiveQrLink({ url: absoluteShortUrl, slug: link.slug });
                              setIsQrOpen(true);
                            }}
                            className="text-xs py-1"
                          >
                            QR
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setActiveAnalyticsLink({ id: link._id, slug: link.slug });
                              setIsAnalyticsOpen(true);
                            }}
                            className="text-xs py-1"
                          >
                            Stats
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenEdit(link)}
                            className="text-xs py-1"
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setDeleteTargetId(link._id);
                              setIsDeleteOpen(true);
                            }}
                            className="text-xs text-rose-400 hover:text-rose-300 py-1"
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 1. Modal: Custom QR Code Generator */}
      {isQrOpen && activeQrLink && (
        <Modal
          isOpen={isQrOpen}
          onClose={() => {
            setIsQrOpen(false);
            setActiveQrLink(null);
          }}
          title={`Branded QR Code - /r/${activeQrLink.slug}`}
        >
          <div className="py-2">
            <QRCodeDisplay shortUrl={activeQrLink.url} slug={activeQrLink.slug} />
          </div>
        </Modal>
      )}

      {/* 2. Modal: Real-Time Analytics View */}
      {isAnalyticsOpen && activeAnalyticsLink && (
        <Modal
          isOpen={isAnalyticsOpen}
          onClose={() => {
            setIsAnalyticsOpen(false);
            setActiveAnalyticsLink(null);
          }}
          title={`Link Click Analytics - /r/${activeAnalyticsLink.slug}`}
        >
          <div className="py-2 max-h-[80vh] overflow-y-auto pr-2">
            <AnalyticsDashboard linkId={activeAnalyticsLink.id} />
          </div>
        </Modal>
      )}

      {/* 3. Modal: Edit Link Destination/Expiration */}
      {isEditOpen && activeEditLink && (
        <Modal
          isOpen={isEditOpen}
          onClose={() => {
            setIsEditOpen(false);
            setActiveEditLink(null);
          }}
          title="Edit Link Configuration"
        >
          <div className="flex flex-col gap-5 py-2">
            <Input
              label="Original Destination URL"
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
            />

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Redirect Code
              </label>
              <select
                value={editRedirect}
                onChange={(e) => setEditRedirect(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-slate-100 focus:outline-none focus:border-indigo-500/50 transition-all text-sm"
              >
                <option value="302">302 Temporary (Recommended)</option>
                <option value="301">301 Permanent</option>
              </select>
            </div>

            <div className="flex items-center gap-2 mt-1">
              <input
                type="checkbox"
                id="editHasExpiry"
                checked={editHasExpiry}
                onChange={(e) => setEditHasExpiry(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-900 accent-indigo-500 cursor-pointer"
              />
              <label htmlFor="editHasExpiry" className="text-xs font-semibold text-slate-300 cursor-pointer">
                Configure Expiration date
              </label>
            </div>

            {editHasExpiry && (
              <Input
                label="Expiration Date & Time"
                type="datetime-local"
                value={editExpiryDate}
                onChange={(e) => setEditExpiryDate(e.target.value)}
              />
            )}

            <div className="flex gap-3 justify-end mt-4">
              <Button variant="outline" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveEdit}>Save Changes</Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 4. Modal: Confirm Single Delete */}
      {isDeleteOpen && (
        <Modal
          isOpen={isDeleteOpen}
          onClose={() => {
            setIsDeleteOpen(false);
            setDeleteTargetId(null);
          }}
          title="Delete Short Link"
        >
          <div className="flex flex-col gap-5 py-2">
            <p className="text-sm text-slate-300">
              Are you sure you want to delete this short link? This will permanently remove the short redirect and delete all associated real-time analytics data. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmDelete}>
                Delete Link
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 5. Modal: Confirm Bulk Delete */}
      {isBulkDeleteOpen && (
        <Modal
          isOpen={isBulkDeleteOpen}
          onClose={() => setIsBulkDeleteOpen(false)}
          title="Bulk Delete Links"
        >
          <div className="flex flex-col gap-5 py-2">
            <p className="text-sm text-slate-300">
              Are you sure you want to delete the {selectedIds.size} selected short links? This will permanently delete the redirects and delete all of their accumulated analytics history. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setIsBulkDeleteOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmBulkDelete}>
                Delete {selectedIds.size} Links
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
