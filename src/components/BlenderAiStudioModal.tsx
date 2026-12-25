import React, { useState } from 'react';
import type { HudSnapshot } from '../game/types';

interface BlenderAiStudioModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onUpdateHud?: (updater: (prev: HudSnapshot) => HudSnapshot) => void;
}

type StudioTab = 'pipeline' | 'quality' | 'settings' | 'calculator' | 'software' | 'extensions';

export const BlenderAiStudioModal: React.FC<BlenderAiStudioModalProps> = ({ hud, onClose }) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('pipeline');
  const [movieStyle, setMovieStyle] = useState<'hollywood' | 'pixar' | 'anime'>('hollywood');
  const [screenplayText, setScreenplayText] = useState<string>(
    'EXT. HARBORBLOCK DUSK - 18:45\n\nThe Bay Bridge suspension cables shimmer with LED string lights. A commuter ferry glides past the Oakland Estuary waterfront.\n\nINT. FRAYMUS STUDIO - NIGHT\n\nAI Director Ikenna reviews the storyboard as automated render queues finalize OpenEXR frames in AgX color management.'
  );
  const [isGeneratingAiScene, setIsGeneratingAiScene] = useState<boolean>(false);
  const [aiGeneratedStatus, setAiGeneratedStatus] = useState<string>('Ready to synthesize screenplay to 3D cinematic scene.');

  // Calculator state
  const [movieSeconds, setMovieSeconds] = useState<number>(60);
  const [renderTimePerFrameSec, setRenderTimePerFrameSec] = useState<number>(60);
  const [parallelComputers, setParallelComputers] = useState<number>(10);

  const fps = 24;
  const totalFrames = Math.round(movieSeconds * fps);
  const totalSecondsAllFrames = (totalFrames * renderTimePerFrameSec) / Math.max(1, parallelComputers);
  const totalHours = (totalSecondsAllFrames / 3600).toFixed(1);
  const totalDays = (Number(totalHours) / 24).toFixed(1);

  const handleGenerateAiScene = () => {
    setIsGeneratingAiScene(true);
    setAiGeneratedStatus('Parsing screenplay acts & staging virtual cameras...');
    setTimeout(() => {
      setAiGeneratedStatus('Synthesizing character rigs & Poly Haven HDRI lighting...');
    }, 800);
    setTimeout(() => {
      setAiGeneratedStatus('SUCCESS: AI scene generated! Cycles AgX render queue prepared.');
      setIsGeneratingAiScene(false);
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 md:p-8 animate-fadeIn">
      <div className="bg-slate-900 border border-amber-500/40 rounded-2xl w-full max-w-6xl max-h-[90vh] flex flex-col shadow-2xl shadow-amber-500/10 text-slate-100 overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-black text-xl shadow-lg shadow-orange-500/20">
              🎬
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Blender AI Cinematic Movie Studio
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-mono border border-amber-500/30">
                  Pipeline v5.3
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Transform Blender into a full cinematic movie production studio with AI screenplay-to-scene generation & parallel Cycles rendering.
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
        <div className="flex bg-slate-950/80 border-b border-slate-800 px-6 gap-2 overflow-x-auto">
          {[
            { id: 'pipeline', label: '1. Production Pipeline', icon: '📜' },
            { id: 'quality', label: '2. Movie Quality', icon: '🎥' },
            { id: 'settings', label: '3. Render Settings', icon: '⚙️' },
            { id: 'calculator', label: '4. Render Calculator', icon: '⏱️' },
            { id: 'software', label: '5. Software Stack', icon: '🛠️' },
            { id: 'extensions', label: '6. AI Studio Suite', icon: '✨' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as StudioTab)}
              className={`px-4 py-3 text-xs md:text-sm font-medium flex items-center gap-2 border-b-2 transition whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-amber-500 text-amber-400 bg-amber-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* TAB 1: PRODUCTION PIPELINE & SCREENPLAY */}
          {activeTab === 'pipeline' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  { step: '01', title: 'Story & Screenplay', desc: 'AI screenplay-to-scene breakdown & act structure.', status: 'Active AI' },
                  { step: '02', title: 'Storyboard & Concept', desc: 'AI-generated visual framing, composition & mood boards.', status: 'Ready' },
                  { step: '03', title: '3D Characters & World', desc: 'Poly Haven textures, procedural Bay Area architecture & rigs.', status: 'Ready' },
                  { step: '04', title: 'Animation & Motion', desc: 'Mixamo bipedal rigs & custom procedural physics simulations.', status: 'Ready' },
                ].map((s, idx) => (
                  <div key={idx} className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-4 flex flex-col justify-between hover:border-amber-500/40 transition">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">{s.step}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{s.status}</span>
                      </div>
                      <h4 className="font-semibold text-white text-sm mb-1">{s.title}</h4>
                      <p className="text-xs text-slate-400">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                    <span>🎬</span> AI Screenplay-to-Scene Generator
                  </h3>
                  <button
                    onClick={handleGenerateAiScene}
                    disabled={isGeneratingAiScene}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white text-xs font-bold shadow-lg shadow-amber-500/20 transition disabled:opacity-50"
                  >
                    {isGeneratingAiScene ? 'Synthesizing Scene...' : '✨ Generate Cinematic Scene'}
                  </button>
                </div>
                <textarea
                  value={screenplayText}
                  onChange={(e) => setScreenplayText(e.target.value)}
                  rows={5}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-amber-500"
                  placeholder="Type or paste your screenplay here..."
                />
                <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 flex items-center justify-between">
                  <div className="text-xs text-slate-300 font-mono flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Status: {aiGeneratedStatus}</span>
                  </div>
                  <span className="text-[11px] text-amber-400/80 font-mono">Blender Python (bpy) Bridge Ready</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MOVIE QUALITY */}
          {activeTab === 'quality' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    id: 'hollywood',
                    title: 'Hollywood-Style Realism',
                    desc: 'Realistic humans, photorealistic environments, complex reflections, atmospheric scattering, volumetric fog, and cinematic lighting.',
                    imageRef: 'Dynamo Dream Series style',
                    badge: 'Cycles Photoreal',
                    features: ['Path tracing', 'AgX color grading', 'Volumetric fog', 'Subsurface scattering']
                  },
                  {
                    id: 'pixar',
                    title: 'Pixar-Style Animation',
                    desc: 'Expressive characters, highly stylized whimsical environments, rich storytelling lighting, and warm subsurface shaders.',
                    imageRef: 'Spring / Studio Animation style',
                    badge: 'Stylized 3D',
                    features: ['Expressive rigs', 'Warm key lights', 'Subtle ambient occlusion', 'Hand-crafted assets']
                  },
                  {
                    id: 'anime',
                    title: 'Anime-Style Movies',
                    desc: 'Advanced cel shading, hand-painted artistic backgrounds, dynamic speed lines, and stylized particle visual effects.',
                    imageRef: '3D Anime Artworks style',
                    badge: 'Cel-Shaded NPR',
                    features: ['Custom toon shaders', 'Painterly skies', 'Line art outlines', 'Vibrant bloom']
                  },
                ].map(q => (
                  <div
                    key={q.id}
                    onClick={() => setMovieStyle(q.id as any)}
                    className={`border rounded-2xl p-6 flex flex-col justify-between cursor-pointer transition ${
                      movieStyle === q.id
                        ? 'bg-amber-500/10 border-amber-500 shadow-xl shadow-amber-500/10'
                        : 'bg-slate-800/40 border-slate-700/60 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {q.badge}
                        </span>
                        {movieStyle === q.id && <span className="text-amber-400 font-bold">✓ Selected</span>}
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">{q.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed mb-4">{q.desc}</p>
                      <div className="space-y-1.5 mb-6">
                        {q.features.map((f, i) => (
                          <div key={i} className="text-xs text-slate-400 flex items-center gap-2">
                            <span className="text-amber-400">▪</span> {f}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono pt-3 border-t border-slate-700/50">
                      Reference: {q.imageRef}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: RENDER SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6">
                <h3 className="text-sm font-semibold text-amber-400 mb-4 flex items-center gap-2">
                  <span>⚙️</span> Recommended Cinematic Render Settings (Blender 5.3 Cycles)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    { label: 'Render Engine', value: 'Cycles (Path Traced)' },
                    { label: 'Compute Device', value: 'GPU Compute (OptiX / Metal)' },
                    { label: 'Resolution', value: '4K — 3840 × 2160' },
                    { label: 'Frame Rate', value: '24 FPS (Cinematic Standard)' },
                    { label: 'Render Samples', value: '128 – 512 (Adaptive)' },
                    { label: 'Adaptive Sampling', value: 'Enabled (Threshold 0.01)' },
                    { label: 'Denoising', value: 'OpenImageDenoise / OptiX' },
                    { label: 'Color Management', value: 'AgX (Natural Highlights)' },
                    { label: 'Motion Blur', value: 'Enabled (Shutter 0.5)' },
                    { label: 'Depth of Field', value: 'Enabled (Aperture f/2.8)' },
                    { label: 'Render Format', value: 'OpenEXR Multi-Layer Sequence' },
                    { label: 'Final Output', value: 'ProRes 422 HQ / H.265 Master' },
                  ].map((setting, idx) => (
                    <div key={idx} className="bg-slate-900 border border-slate-800 rounded-lg p-3">
                      <div className="text-[11px] text-slate-400 font-mono mb-1">{setting.label}</div>
                      <div className="text-sm font-bold text-white font-mono">{setting.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: RENDER TIME CALCULATOR */}
          {activeTab === 'calculator' && (
            <div className="space-y-6">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 space-y-6">
                <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                  <span>⏱️</span> Movie Rendering Time Calculator
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                    <label className="text-xs text-slate-300 font-medium">Movie Duration (Seconds)</label>
                    <input
                      type="number"
                      value={movieSeconds}
                      onChange={(e) => setMovieSeconds(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
                    />
                    <div className="text-[10px] text-slate-500 font-mono">Total Frames: {totalFrames} frames @ 24 FPS</div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                    <label className="text-xs text-slate-300 font-medium">Render Time Per Frame (Seconds)</label>
                    <input
                      type="number"
                      value={renderTimePerFrameSec}
                      onChange={(e) => setRenderTimePerFrameSec(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
                    />
                    <div className="text-[10px] text-slate-500 font-mono">Average Cycles 4K frame render time</div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
                    <label className="text-xs text-slate-300 font-medium">Parallel Rendering Computers</label>
                    <input
                      type="number"
                      value={parallelComputers}
                      onChange={(e) => setParallelComputers(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
                    />
                    <div className="text-[10px] text-slate-500 font-mono">Cloud render nodes / GPU farm</div>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 border border-amber-500/30 rounded-xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
                  <div>
                    <div className="text-xs text-amber-400 font-mono uppercase tracking-wider mb-1">Estimated Rendering Output</div>
                    <div className="text-2xl md:text-3xl font-black text-white font-mono">
                      {totalHours} hrs <span className="text-amber-400 text-lg">({totalDays} days)</span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Assumes 24 FPS ({totalFrames} total frames) distributed across {parallelComputers} parallel render nodes.
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <div className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-center">
                      <div className="text-[10px] text-slate-400 font-mono">Total Frames</div>
                      <div className="text-lg font-bold text-white font-mono">{totalFrames}</div>
                    </div>
                    <div className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-center">
                      <div className="text-[10px] text-slate-400 font-mono">Render Farm Speed</div>
                      <div className="text-lg font-bold text-amber-400 font-mono">{parallelComputers}x</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SOFTWARE STACK */}
          {activeTab === 'software' && (
            <div className="space-y-6">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6">
                <h3 className="text-sm font-semibold text-amber-400 mb-4 flex items-center gap-2">
                  <span>🛠️</span> Advanced Cinematic Production Software Stack
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { software: 'Blender 5.3', purpose: 'Main 3D production engine (Modeling, Animation, Cycles Render)' },
                    { software: 'DaVinci Resolve', purpose: 'Professional editing and cinematic color grading (AgX workflow)' },
                    { software: 'Mixamo', purpose: 'Character rigging and bipedal motion capture animations' },
                    { software: 'Poly Haven', purpose: 'Realistic PBR textures, assets, and HDRI lighting environments' },
                    { software: 'Audacity', purpose: 'Sound design, voiceover editing, and multi-track audio mixing' },
                    { software: 'Python (bpy)', purpose: 'Production automation and procedural asset generation scripts' },
                    { software: 'FFmpeg', purpose: 'Automated video encoding, ProRes and H.265 master assembly' },
                  ].map((s, idx) => (
                    <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-start gap-3">
                      <span className="text-amber-400 text-lg">▪</span>
                      <div>
                        <div className="font-bold text-white text-sm">{s.software}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{s.purpose}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: AI-POWERED STUDIO EXTENSIONS */}
          {activeTab === 'extensions' && (
            <div className="space-y-6">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                  <span>✨</span> Custom Blender AI Studio Extension Suite
                </h3>
                <p className="text-xs text-slate-300">
                  Powered by Python API (`bpy`) and neural model integrations, turning Blender into an autonomous movie studio:
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { title: 'AI Screenplay-to-Scene', desc: 'Converts written scripts into 3D blockouts, camera tracks, and lighting setups automatically.' },
                    { title: 'Automatic Character Rigs', desc: 'Instantly generates bipedal rigs and kinematic walk cycles from text prompts.' },
                    { title: 'AI Voice Acting & Lip-Sync', desc: 'Generates neural voiceovers and precise phoneme-driven facial shapekey animation.' },
                    { title: 'Cinematic Camera Director', desc: 'Autonomous rule-of-thirds framing, dolly zooms, and smooth tracking shot placement.' },
                    { title: 'Procedural World Generation', desc: 'Infinite terrain, architectural blocks, and cityscapes populated instantly.' },
                    { title: 'Intelligent Lighting & VFX', desc: 'Dynamic volumetric mood lighting, particle sparks, and atmospheric compositing nodes.' },
                  ].map((ext, idx) => (
                    <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                      <div className="font-bold text-white text-sm mb-1 flex items-center gap-2">
                        <span className="text-amber-400">✦</span> {ext.title}
                      </div>
                      <p className="text-xs text-slate-400">{ext.desc}</p>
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
            Active Mode: <span className="text-amber-400 uppercase">{movieStyle} Quality</span> ({totalFrames} Frames @ 24 FPS)
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition"
          >
            Close Studio
          </button>
        </div>

      </div>
    </div>
  );
};
