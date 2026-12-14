import { useState } from 'react';
import { RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  getStoredAuraPreset,
  getStoredGeminiKey,
  setStoredAuraPreset,
  setStoredGeminiKey,
} from '../aiVisualEngine';
import type { AuraPresetSetting } from '../aiVisualEngine';
import type { StyleFxConfig } from '../types';

export const DEFAULT_STYLE_FX: StyleFxConfig = {
  borderIntensity: 1.0,
  fontScale: 1.0,
  ambientArtOpacity: 0.16,
  beatRecoil: true,
};

interface StyleStudioDrawerProps {
  open: boolean;
  onClose: () => void;
  config: StyleFxConfig;
  onChange: (next: StyleFxConfig) => void;
  onReset: () => void;
}

export function StyleStudioDrawer({
  open,
  onClose,
  config,
  onChange,
  onReset,
}: StyleStudioDrawerProps) {
  const [geminiKey, setGeminiKey] = useState(getStoredGeminiKey);
  const [auraPreset, setAuraPreset] = useState<AuraPresetSetting>(getStoredAuraPreset);

  const handleAuraSelect = (preset: AuraPresetSetting) => {
    setAuraPreset(preset);
    setStoredAuraPreset(preset);
    window.dispatchEvent(
      new CustomEvent('lyric-canvas-aura-change', { detail: { preset } })
    );
  };

  if (!open) return null;

  return (
    <aside className="fixed top-4 left-4 bottom-24 z-50 w-[min(92vw,340px)] rounded-2xl bg-zinc-950/90 backdrop-blur-2xl border border-white/15 shadow-2xl flex flex-col overflow-hidden text-white">
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#b8ff00]" />
          <div>
            <h3 className="font-display-sans font-bold text-sm tracking-tight">
              Style Studio FX
            </h3>
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-white/45">
              Live Stage Tuning (Shortcut: S)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
        {/* Border Glow Intensity */}
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="font-semibold">Border Glow Intensity</span>
            <span className="font-mono-tech text-[#b8ff00]">
              {Math.round(config.borderIntensity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={150}
            step={5}
            value={Math.round(config.borderIntensity * 100)}
            onChange={(e) =>
              onChange({ ...config, borderIntensity: Number(e.target.value) / 100 })
            }
            className="w-full accent-[#b8ff00]"
          />
        </div>

        {/* Typography Scale */}
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="font-semibold">Stage Typography Scale</span>
            <span className="font-mono-tech text-[#b8ff00]">
              {config.fontScale.toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min={80}
            max={125}
            step={5}
            value={Math.round(config.fontScale * 100)}
            onChange={(e) =>
              onChange({ ...config, fontScale: Number(e.target.value) / 100 })
            }
            className="w-full accent-[#b8ff00]"
          />
        </div>

        {/* Album Art Ambient Backdrop */}
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="font-semibold">Album Art Ambient Blur</span>
            <span className="font-mono-tech text-[#b8ff00]">
              {Math.round(config.ambientArtOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={60}
            step={2}
            value={Math.round(config.ambientArtOpacity * 100)}
            onChange={(e) =>
              onChange({ ...config, ambientArtOpacity: Number(e.target.value) / 100 })
            }
            className="w-full accent-[#b8ff00]"
          />
        </div>

        {/* Beat Recoil Toggle */}
        <label className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
          <div>
            <p className="text-xs font-semibold">Bass & Word Impact Recoil</p>
            <p className="text-[11px] text-white/50">
              Subtle GPU micro-zoom on live bass beats
            </p>
          </div>
          <input
            type="checkbox"
            checked={config.beatRecoil}
            onChange={(e) => onChange({ ...config, beatRecoil: e.target.checked })}
            className="w-4 h-4 accent-[#b8ff00]"
          />
        </label>

        {/* Aura Engine Vibe Lock + Optional Gemini API Key */}
        <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-[#b8ff00]" />
            <span>Aura Engine Vibe (Style I)</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['auto-ai', 'Auto AI'],
                ['dark-luxe', 'Dark Luxe'],
                ['a24-film', 'A24 Film'],
                ['opium-rage', 'Opium Rage'],
                ['anime-overdrive', 'Anime'],
              ] as Array<[AuraPresetSetting, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleAuraSelect(id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition border ${
                  auraPreset === id
                    ? 'bg-[#b8ff00] text-black border-[#b8ff00]'
                    : 'bg-black/40 text-white/75 border-white/10 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-white/50 leading-snug pt-1">
            Optional Gemini key for custom AI-picked vibe & SVG emblems:
          </p>
          <input
            type="password"
            placeholder="AIza... (optional)"
            value={geminiKey}
            onChange={(e) => {
              setGeminiKey(e.target.value);
              setStoredGeminiKey(e.target.value);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 font-mono-tech text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-[#b8ff00]"
          />
        </div>
      </div>

      <div className="p-4 border-t border-white/10">
        <button
          type="button"
          onClick={onReset}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-semibold transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset FX to Defaults
        </button>
      </div>
    </aside>
  );
}
