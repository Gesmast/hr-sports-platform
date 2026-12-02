'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, ExternalLink, Maximize2, Minimize2, Ruler, Loader2 } from 'lucide-react';
import { SIZE_CHART_CONFIG, SizeChartRegion } from '@/lib/constants';
import { RegionFlagIcon } from './RegionFlags';

interface SizeChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRegion?: SizeChartRegion;
  onRegionChange?: (region: SizeChartRegion) => void;
}

export const SizeChartModal: React.FC<SizeChartModalProps> = ({
  isOpen,
  onClose,
  initialRegion = 'asian',
  onRegionChange,
}) => {
  const [activeRegion, setActiveRegion] = useState<SizeChartRegion>(initialRegion);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isImgLoading, setIsImgLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  // Sync initialRegion when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveRegion(initialRegion);
      setIsZoomed(false);
      setIsImgLoading(true);
    }
  }, [isOpen, initialRegion]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isOpen) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = 'unset';
      }
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = 'unset';
      }
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeConfig = SIZE_CHART_CONFIG[activeRegion];

  const handleDownload = async () => {
    try {
      setIsDownloading(true);
      const downloadEndpoint = `/api/download-size-chart?region=${activeRegion}`;
      
      // Attempt 1: Fetch as blob from same-origin API route to trigger direct file download
      const res = await fetch(downloadEndpoint);
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = activeConfig.downloadFilename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        return;
      }
      throw new Error('API download failed');
    } catch {
      // Fallback: direct window.location trigger.
      // Because /api/download-size-chart sends Content-Disposition: attachment,
      // it directly downloads on mobile (iOS/Android) and desktop without opening a new tab!
      window.location.assign(`/api/download-size-chart?region=${activeRegion}`);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/75 backdrop-blur-sm"
          />

          {/* Modal / Drawer Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Compact Top Bar: Region Selector + Download + Close */}
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {(Object.keys(SIZE_CHART_CONFIG) as SizeChartRegion[]).map((regionKey) => {
                  const config = SIZE_CHART_CONFIG[regionKey];
                  const isActive = activeRegion === regionKey;
                  return (
                    <button
                      key={regionKey}
                      type="button"
                      onClick={() => {
                        if (activeRegion !== regionKey) {
                          setIsImgLoading(true);
                          setIsZoomed(false);
                          setActiveRegion(regionKey);
                          onRegionChange?.(regionKey);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 whitespace-nowrap shrink-0 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white text-black border border-black ring-1 ring-black shadow-xs'
                          : 'bg-white text-slate-600 hover:text-black border border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <RegionFlagIcon region={regionKey} className="w-4 h-3 shrink-0" />
                      <span className="whitespace-nowrap">{config.shortName}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white hover:bg-slate-100 text-slate-700 hover:text-[#1E40AF] border border-slate-200 transition-colors cursor-pointer"
                  title="Download size chart image"
                  aria-label="Download size chart image"
                >
                  {isDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Download className="w-4 h-4 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  aria-label="Close size guide"
                >
                  <X className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>

            {/* Chart Image Display Canvas — Tight Fit, Zero Wasted Space */}
            <div className="relative flex-1 overflow-auto p-2 sm:p-3 bg-slate-100/70 flex items-center justify-center">
              {isImgLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-xs z-10 gap-2">
                  <div className="w-7 h-7 border-2 border-[#1E40AF] border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-mono font-semibold text-[#1E40AF]">
                    Loading {activeConfig.name}...
                  </span>
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeRegion}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: isZoomed ? 1.25 : 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className={`w-full flex justify-center origin-top ${
                    isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                  onClick={() => setIsZoomed((prev) => !prev)}
                  title={isZoomed ? 'Click to zoom out' : 'Click to zoom in'}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeConfig.url}
                    alt={`${activeConfig.name} Sports Apparel Size Chart`}
                    onLoad={() => setIsImgLoading(false)}
                    className="w-full h-auto max-h-[80vh] object-contain rounded-xl shadow-sm border border-slate-200 bg-white select-none"
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
