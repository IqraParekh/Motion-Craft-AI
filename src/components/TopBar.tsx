import React, { useState } from 'react';
import {
  Braces,
  Download,
  FolderPlus,
  Maximize2,
  Redo2,
  Send,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { ASPECT_RATIO_DIMENSIONS, AspectRatio, Project } from '../types/studio';

interface TopBarProps {
  project: Project;
  canUndo: boolean;
  canRedo: boolean;
  isCommandRunning: boolean;
  onRenameProject: (name: string) => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRunCommand: (command: string) => Promise<void>;
  onOpenNewProject: () => void;
  onOpenJson: () => void;
  onToggleFullscreenPreview: () => void;
  onOpenExport: () => void;
}

const QUICK_COMMANDS = [
  'Make the typography more cinematic',
  'Change Scene 3 to typography only',
  'Make the first 5 seconds stronger',
  'Use the brand colors',
  'Slow down the transitions',
  'Highlight important words',
  'Remove all human faces',
  'Make this feel more premium',
];

export const TopBar: React.FC<TopBarProps> = ({
  project,
  canUndo,
  canRedo,
  isCommandRunning,
  onRenameProject,
  onChangeAspectRatio,
  onUndo,
  onRedo,
  onRunCommand,
  onOpenNewProject,
  onOpenJson,
  onToggleFullscreenPreview,
  onOpenExport,
}) => {
  const [command, setCommand] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim() || isCommandRunning) return;
    const text = command.trim();
    setShowSuggestions(false);
    await onRunCommand(text);
    setCommand('');
  };

  return (
    <header className="h-14 shrink-0 border-b border-white/10 bg-[#0F1218] px-4 flex items-center justify-between gap-4 z-30">
      {/* Left: Brand & Project Controls */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          MotionCraft AI
        </span>
        <span className="text-white/20 select-none">/</span>
        <input
          type="text"
          value={project.name}
          onChange={(e) => onRenameProject(e.target.value)}
          aria-label="Project name"
          className="bg-transparent text-sm font-medium text-slate-200 border border-transparent hover:border-white/10 focus:border-amber-500/60 focus:bg-[#171B24] rounded px-2 py-1 outline-none w-44 truncate transition-colors"
        />
        <select
          value={project.aspectRatio}
          onChange={(e) => onChangeAspectRatio(e.target.value as AspectRatio)}
          aria-label="Aspect ratio"
          className="bg-[#171B24] text-xs font-medium text-slate-200 border border-white/10 rounded px-2.5 py-1.5 outline-none focus:border-amber-500/60 cursor-pointer shrink-0"
        >
          {(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatio[]).map((ratio) => (
            <option key={ratio} value={ratio}>
              {ratio} · {ASPECT_RATIO_DIMENSIONS[ratio].label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
          New Project
        </button>
      </div>

      {/* Center: AI Command Box */}
      <div className="relative flex-1 max-w-xl">
        <form onSubmit={handleSubmit} className="flex items-center">
          <div className="relative flex-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={command}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Tell AI what you want to change..."
              disabled={isCommandRunning}
              className="w-full bg-[#171B24] text-xs text-slate-100 placeholder:text-slate-400 border border-white/10 focus:border-amber-500/70 rounded-l-md pl-8 pr-3 py-2 outline-none transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={isCommandRunning || !command.trim()}
            className="px-3 py-2 bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 text-xs font-semibold rounded-r-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {isCommandRunning ? 'Applying...' : 'Apply'}
          </button>
        </form>

        {showSuggestions && (
          <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#151922] border border-white/10 rounded-md shadow-xl p-2 z-50">
            <div className="text-[11px] font-medium text-slate-400 px-2 pb-1.5">
              Quick Director Commands
            </div>
            <div className="grid grid-cols-2 gap-1">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setCommand(cmd);
                    setShowSuggestions(false);
                  }}
                  className="text-left text-xs text-slate-300 hover:text-white hover:bg-white/5 px-2 py-1.5 rounded truncate cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: History, JSON, Preview, Export */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center border border-white/10 rounded-md bg-[#171B24]">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo"
            aria-label="Undo"
            className="p-1.5 text-slate-300 hover:text-white disabled:text-slate-600 transition-colors cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-white/10" />
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo"
            aria-label="Redo"
            className="p-1.5 text-slate-300 hover:text-white disabled:text-slate-600 transition-colors cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenJson}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#171B24] hover:bg-white/10 border border-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Braces className="w-3.5 h-3.5" />
          JSON
        </button>

        <button
          type="button"
          onClick={onToggleFullscreenPreview}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#171B24] hover:bg-white/10 border border-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Preview
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export
        </button>
      </div>
    </header>
  );
};
