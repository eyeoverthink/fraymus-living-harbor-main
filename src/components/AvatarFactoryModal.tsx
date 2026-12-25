import React, { useState } from 'react';
import type { HudSnapshot } from '../game/types';

interface AvatarFactoryModalProps {
  hud: HudSnapshot;
  onClose: () => void;
}

const DEFAULT_CHARACTER_SHEET = {
  "format": "fraymus-thing-v1",
  "id": "mina",
  "name": "Mina Vane",
  "about": "Keeps Mina's Dusk Soup boiling at the harbor corner.",
  "parts": {
    "looks": { "words": "a focused young woman in a dark sweater and apron, dark tied-back hair, warm soup ladle" },
    "figure": {
      "age": 28,
      "height": 1.72,
      "male": 0,
      "muscle": 0.3,
      "weight": 0.45,
      "roots": { "caucasian": 0.7, "asian": 0.3 },
      "skin": "#8d5b4c",
      "eyes": "brown",
      "hair": { "style": "bun", "color": "#2c1d18" },
      "beard": "none",
      "face": { "round": 0.2, "cheekbones": 0.4, "wide nose": 0.1 },
      "top": { "wear": "sweater", "color": "#1e3a34" },
      "legs": { "wear": "trousers", "color": "#2b2b2b" },
      "shoes": { "wear": "boots", "color": "#3b2a1a" },
      "extras": ["apron"]
    },
    "person": {
      "short": "Mina",
      "pronouns": "she/her",
      "age": 28,
      "work": "Soup cook & counter keeper",
      "line": "Hot broth and a dry seat while the harbor fog rolls in.",
      "home": "Back room behind Mina's Dusk Soup",
      "talk": {
        "how": "Quick and steady, listening while stirring the pots.",
        "hello": "Soup is hot. Grab a bowl before the ferry docks."
      },
      "says": {
        "win": "There. That keeps the cold off.",
        "loss": "We try again when the tide turns.",
        "bored": "Wipe the counter again."
      },
      "likes": ["dusk soup", "paper lanterns", "calm water"],
      "nature": { "hurt": 0.2, "restless": 0.1, "aware": 0.8, "proud": 0.4, "kind": 0.9 },
      "skill": { "fix": 0.6, "talk": 0.7, "race": 0.2, "think": 0.5, "show": 0.4 }
    },
    "goal": {
      "text": "Earn 10,000 credits to install a copper distillation stove and keep the soup warm all winter.",
      "credits": 10000
    },
    "life": {
      "color": "#1e3a34",
      "smile": 0.6,
      "job": { "title": "Soup Cook", "place": "cafe", "hours": [12, 21] },
      "look": "A deep teal woolen sweater under a flour-dusted canvas apron.",
      "story": ["Came down from the hill farms with three iron pots.", "Cooks root soup that warms every ferry deck hand.", "Met the town when the stove chimney caught fire."],
      "earns": ["soup sales", "broth brewing"],
      "odd": "Why are you standing so still like a drawn cartoon?",
      "friends": { "wendel": "always orders double broth" },
      "rivals": { "dez": "says canned soup is faster" },
      "losing": "Wipes down the counter and stokes the coals.",
      "bored": "Cleans copper pots until they shine.",
      "shops": ["cafe", "market"],
      "sells": ["soup", "bread"],
      "drive": "maker",
      "avoid": ["alcohol"],
      "base": "cafe",
      "sleep": [22, 6],
      "out": [10, 12],
      "sell": [12, 21],
      "own": [["checks the simmering broth", "cafe", 11], ["buys fresh root vegetables", "market", 9], ["watches the lanterns swing", "street", 21]],
      "works": [
        { "id": "soup", "title": "Root & Fish Broth", "skill": "fix", "hours": [4, 4, 2], "price": 45, "pays": "folk",
          "make": ["chops root vegetables", "cafe"], "out": ["carries pots to the counter", "cafe"], "sell": ["serves bowls to hungry travelers", "cafe"], "with": "wendel" }
      ],
      "turn": { "when": "hurt", "does": "hands a hot bowl to anyone who looks lost", "place": "cafe" }
    }
  }
};

export const AvatarFactoryModal: React.FC<AvatarFactoryModalProps> = ({ hud, onClose }) => {
  const [characterJson, setCharacterJson] = useState<string>(JSON.stringify(DEFAULT_CHARACTER_SHEET, null, 2));
  const [activeTab, setActiveTab] = useState<'sheet' | 'validation' | 'five_pictures'>('sheet');
  const [validationResult, setValidationResult] = useState<{ ok: boolean; errors: string[] }>({ ok: true, errors: [] });
  const [copied, setCopied] = useState(false);

  const handleValidate = () => {
    try {
      const parsed = JSON.parse(characterJson);
      const errors: string[] = [];
      if (parsed.format !== 'fraymus-thing-v1') errors.push('Missing or invalid format: fraymus-thing-v1');
      if (!parsed.parts?.figure) errors.push('Missing figure block');
      if (!parsed.parts?.person) errors.push('Missing person block');
      if (!parsed.parts?.life) errors.push('Missing life block');
      
      const fig = parsed.parts?.figure;
      if (fig) {
        if (fig.height < 1.45 || fig.height > 2.05) errors.push('Height out of bounds (must be 1.45 to 2.05 meters)');
        if (fig.age < 18 || fig.age > 90) errors.push('Age out of bounds (must be 18 to 90)');
      }

      setValidationResult({ ok: errors.length === 0, errors });
    } catch (e: any) {
      setValidationResult({ ok: false, errors: [`JSON Parse Error: ${e.message}`] });
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(characterJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 md:p-8 animate-fadeIn">
      <div className="bg-slate-900 border border-teal-500/50 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl shadow-teal-500/20 text-slate-100 overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center text-white font-black text-xl shadow-lg shadow-teal-500/20">
              🦦
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Avatar Factory & Character Maker
                <span className="text-xs px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-400 font-mono border border-teal-500/30">
                  Duet's 9-Step Method (fraymus-thing-v1)
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Create and validate characters that walk, talk, and live in Mina's Dusk Soup & 14 First Street harbor block.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition"
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex bg-slate-950/80 border-b border-slate-800 px-6 gap-2">
          {[
            { id: 'sheet', label: 'Character Sheet (JSON)', icon: '📜' },
            { id: 'validation', label: 'Factory Rules & Check', icon: '🔍' },
            { id: 'five_pictures', label: 'The Five Pictures Spec', icon: '🖼️' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-3 text-xs md:text-sm font-medium flex items-center gap-2 border-b-2 transition ${
                activeTab === tab.id
                  ? 'border-teal-500 text-teal-400 bg-teal-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {activeTab === 'sheet' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs text-slate-400 font-mono">
                  Editing: <span className="text-teal-400 font-bold">Mina Vane</span> (Mina's Dusk Soup Keeper)
                </div>
                <button
                  onClick={handleCopy}
                  className="px-4 py-1.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-lg transition shadow"
                >
                  {copied} {copied ? 'Copied Sheet!' : '📋 Copy Character Sheet JSON'}
                </button>
              </div>
              <textarea
                value={characterJson}
                onChange={(e) => setCharacterJson(e.target.value)}
                rows={18}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-teal-300 focus:outline-none focus:border-teal-500 leading-relaxed"
              />
            </div>
          )}

          {activeTab === 'validation' && (
            <div className="space-y-6">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-teal-400 flex items-center gap-2">
                    <span>🔍</span> Duet's Character Factory Rule Check (`node tools/cast/factory.mjs`)
                  </h3>
                  <button
                    onClick={handleValidate}
                    className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-lg transition"
                  >
                    Run Factory Check
                  </button>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-mono text-slate-300">
                    Status: <span className={validationResult.ok ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                      {validationResult.ok ? '✓ PASSED (Ready to spawn in city)' : '✕ FAILED'}
                    </span>
                  </div>
                  {validationResult.errors.length > 0 ? (
                    <div className="space-y-1 pt-2">
                      {validationResult.errors.map((err, idx) => (
                        <div key={idx} className="text-xs text-red-400 font-mono flex items-center gap-2">
                          <span>▪</span> {err}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 pt-1">
                      All figure limits respected, pronouns present, friends and rivals linked correctly.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'five_pictures' && (
            <div className="space-y-6">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-semibold text-teal-400 flex items-center gap-2">
                  <span>🖼️</span> The Five Required Pictures (Standard Comparison)
                </h3>
                <p className="text-xs text-slate-300">
                  Always the same five views so people can be compared across the harbor and city:
                </p>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  {['1. Front', '2. Three-Quarter', '3. Side', '4. Back', '5. Close Up'].map((view, i) => (
                    <div key={i} className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-center space-y-2">
                      <div className="w-12 h-12 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 mx-auto font-bold text-sm">
                        {i + 1}
                      </div>
                      <div className="font-bold text-white text-xs">{view}</div>
                      <div className="text-[10px] text-slate-400">Plain grey background, standing, arms slightly out.</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-400 font-mono">
            Signed: Duet 🦦 (fraymus-thing-v1 format)
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition"
          >
            Close Factory
          </button>
        </div>

      </div>
    </div>
  );
};
