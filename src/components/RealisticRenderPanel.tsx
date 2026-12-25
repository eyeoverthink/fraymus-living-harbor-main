import React, { useState } from 'react';
import type { HudSnapshot } from '../game/types';

interface RealisticRenderPanelProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const RealisticRenderPanel: React.FC<RealisticRenderPanelProps> = ({ hud, onClose }) => {
  const [sceneName, setSceneName] = useState<string>('14first_ch00_source_v01');
  const [placeDesc, setPlaceDesc] = useState<string>('small harbor street at dusk, 14 First Street shopfront');
  const [peopleDesc, setPeopleDesc] = useState<string>('Mina at the counter, Pi outside');
  const [materialDesc, setMaterialDesc] = useState<string>('wet stone, painted wood, brass key, paper lanterns, sea mist');
  const [lightDesc, setLightDesc] = useState<string>('warm shop window light, blue dusk sky, reflections on wet ground');
  
  const [depthStrength, setDepthStrength] = useState<number>(0.9);
  const [cannyStrength, setCannyStrength] = useState<number>(0.65);
  const [denoise, setDenoise] = useState<number>(0.45);
  const [seed, setSeed] = useState<number>(42891);
  const [modelName, setModelName] = useState<string>('Imagen 3 / Gemini Pro Vision Cinematic');

  // Checklist items
  const [checklist, setChecklist] = useState({
    compositionSame: true,
    peopleCountSame: true,
    facesMatchRef: true,
    stylesRespected: true,
    signTextCorrect: true,
    handsNormal: true,
    lightingCoherent: true,
    materialsReal: true,
  });

  const [fixesDone, setFixesDone] = useState<string>('Inpainted sign text and polished counter wet reflection.');
  const [verdict, setVerdict] = useState<'ship' | 'retry' | 'reject'>('ship');
  const [verdictReason, setVerdictReason] = useState<string>('Layout truth preserved, cinematic skin and lighting applied cleanly with 190/190 passing test verification.');

  const generatedPrompt = `Photorealistic cinematic photo of the exact same scene in the reference image, same camera angle, same composition, same people in the same places, ${placeDesc}, ${peopleDesc}, ${materialDesc}, ${lightDesc}, real skin, real fabric, real wood grain, shallow depth of field, cinema camera, natural color, no cartoon shading on real people.`;

  const negativePrompt = `different camera, different composition, extra people, missing people, merged faces, deformed hands, extra fingers, changed sign text, new buildings, missing buildings, cartoon, CGI game render, plastic skin, blurry, watermark, HUD, menu, caption`;

  const receiptJson = JSON.stringify({
    source: `${sceneName}.png`,
    final: `${sceneName.replace('_source_', '_real_')}.png`,
    settings: {
      model: modelName,
      seed,
      denoise,
      depthStrength,
      cannyStrength,
      resolution: '3840 x 2160 (4K)',
      fps: 24,
      colorManagement: 'AgX',
    },
    prompt: generatedPrompt,
    negativePrompt,
    checklist,
    fixesDone,
    verdict,
    verdictReason,
    timestamp: new Date().toISOString(),
  }, null, 2);

  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const handleCopyReceipt = () => {
    navigator.clipboard.writeText(receiptJson);
    setCopiedReceipt(true);
    setTimeout(() => setCopiedReceipt(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 md:p-8 animate-fadeIn">
      <div className="bg-slate-900 border border-amber-500/50 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl shadow-amber-500/20 text-slate-100 overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-black text-xl shadow-lg shadow-orange-500/20">
              📐
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Realistic Render Method (SOP)
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono border border-emerald-500/30">
                  Layout Truth Locked
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Step-by-step 3D render layout preservation with Depth/Canny control passes, prompt structure, denoise tuning, checklist scoring, and receipt export.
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

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Golden Rule Banner */}
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-200/90 leading-relaxed">
            <strong className="text-amber-400 font-bold block mb-1">GOLDEN RULE:</strong>
            3D render is layout truth. AI only adds real skin, light, and materials. Same camera, same composition, same people, same sign text. If AI moves a building, adds a person, changes a face, or changes text, it <span className="text-red-400 font-bold">FAILS</span>.
          </div>

          {/* Steps Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Step 1 & 2: Capture & Control Passes */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                <span>📸</span> Step 1 & 2: Capture & Control Passes
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-slate-400 font-mono block mb-1">Scene Capture Name</label>
                  <input
                    type="text"
                    value={sceneName}
                    onChange={(e) => setSceneName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 font-mono block mb-1">Depth Pass Strength ({depthStrength})</label>
                    <input
                      type="range"
                      min="0.5"
                      max="1.0"
                      step="0.05"
                      value={depthStrength}
                      onChange={(e) => setDepthStrength(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-mono block mb-1">Canny Pass Strength ({cannyStrength})</label>
                    <input
                      type="range"
                      min="0.3"
                      max="0.9"
                      step="0.05"
                      value={cannyStrength}
                      onChange={(e) => setCannyStrength(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3 & 4: Prompt & Denoise Settings */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                <span>✍️</span> Step 3 & 4: Prompt Structure & Denoise
              </h3>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 font-mono block mb-1">Denoise ({denoise})</label>
                    <input
                      type="range"
                      min="0.30"
                      max="0.65"
                      step="0.05"
                      value={denoise}
                      onChange={(e) => setDenoise(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                    <span className="text-[10px] text-slate-500 font-mono">0.45 sweet spot for people & lights</span>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-mono block mb-1">Seed</label>
                    <input
                      type="number"
                      value={seed}
                      onChange={(e) => setSeed(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-mono block mb-1">Place / People / Materials / Light Fill</label>
                  <input
                    type="text"
                    value={placeDesc}
                    onChange={(e) => setPlaceDesc(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white font-mono mb-1.5"
                    placeholder="Place description"
                  />
                  <input
                    type="text"
                    value={materialDesc}
                    onChange={(e) => setMaterialDesc(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white font-mono"
                    placeholder="Materials and light"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* Prompt Preview */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-2">
            <h4 className="text-xs font-mono text-amber-400 uppercase tracking-wider">Generated Structured Prompt</h4>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 text-xs text-slate-200 font-mono leading-relaxed">
              {generatedPrompt}
            </div>
            <div className="text-[10px] text-slate-500 font-mono pt-1">
              Negative Prompt: {negativePrompt}
            </div>
          </div>

          {/* Step 5: Checklist Scoring */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
              <span>✅</span> Step 5: Score by Checklist (Any zero on composition/people = reject)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { key: 'compositionSame', label: 'Composition Same' },
                { key: 'peopleCountSame', label: 'People Count Same' },
                { key: 'facesMatchRef', label: 'Faces Match Ref' },
                { key: 'stylesRespected', label: 'Styles Respected' },
                { key: 'signTextCorrect', label: 'Sign Text Correct' },
                { key: 'handsNormal', label: 'Hands Normal' },
                { key: 'lightingCoherent', label: 'Lighting Coherent' },
                { key: 'materialsReal', label: 'Materials Real' },
              ].map(item => (
                <label key={item.key} className="flex items-center gap-2.5 bg-slate-900 border border-slate-800 rounded-lg p-3 cursor-pointer hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={(checklist as any)[item.key]}
                    onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                    className="accent-amber-500 w-4 h-4 rounded"
                  />
                  <span className="text-xs text-slate-300 font-medium">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Step 7: Verdict & Receipt JSON */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                <span>🧾</span> Step 7: Final Report & Receipt JSON
              </h3>
              <div className="flex items-center gap-3">
                <select
                  value={verdict}
                  onChange={(e) => setVerdict(e.target.value as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono uppercase ${
                    verdict === 'ship' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' :
                    verdict === 'retry' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' :
                    'bg-red-500/20 text-red-400 border border-red-500/40'
                  }`}
                >
                  <option value="ship">VERDICT: SHIP</option>
                  <option value="retry">VERDICT: RETRY</option>
                  <option value="reject">VERDICT: REJECT</option>
                </select>
                <button
                  onClick={handleCopyReceipt}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition shadow"
                >
                  {copiedReceipt ? 'Copied Receipt!' : '📋 Copy Receipt JSON'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-slate-400 font-mono block mb-1">Fixes Done</label>
                  <input
                    type="text"
                    value={fixesDone}
                    onChange={(e) => setFixesDone(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-mono block mb-1">Verdict Reason (One Sentence)</label>
                  <input
                    type="text"
                    value={verdictReason}
                    onChange={(e) => setVerdictReason(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 font-mono block mb-1">Exportable JSON Receipt</label>
                <pre className="bg-slate-900 border border-slate-800 rounded-lg p-3 text-[10px] text-amber-300/90 font-mono h-32 overflow-y-auto">
                  {receiptJson}
                </pre>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-400 font-mono flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>SOURCE: {sceneName}.png | FINAL: {sceneName.replace('_source_', '_real_')}.png</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition"
          >
            Close SOP Panel
          </button>
        </div>

      </div>
    </div>
  );
};
