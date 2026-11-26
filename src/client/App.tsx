import React, { useState, useEffect } from 'react';
import type { NodeStatusSummary, ZebraPeerInfo } from '../shared/types';
import { DEMO_SCENARIOS, type DemoScenario } from './demoData';

export default function App() {
  const [port, setPort] = useState<number>(8232);
  const [cookiePath, setCookiePath] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [status, setStatus] = useState<NodeStatusSummary | null>(null);
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null);

  // Demo Mode state
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('synced-healthy');

  // Activate Demo Mode if ?demo=true in URL
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('demo') === 'true') {
        setIsDemoMode(true);
      }
    } catch {
      // Ignore URL parsing errors in non-browser environments
    }
  }, []);

  // Check initial backend health & node connection on mount (for local use)
  useEffect(() => {
    async function checkInitialStatus() {
      try {
        const healthRes = await fetch('/api/health');
        if (healthRes.ok) {
          setBackendReachable(true);
          const statusRes = await fetch('/api/status');
          if (statusRes.ok) {
            const data: NodeStatusSummary = await statusRes.json();
            setStatus(data);
          }
        } else {
          setBackendReachable(false);
        }
      } catch {
        setBackendReachable(false);
      }
    }
    checkInitialStatus();
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          port,
          cookiePath: cookiePath.trim() || undefined,
        }),
      });
      const data: NodeStatusSummary = await res.json();
      setStatus(data);
      setBackendReachable(true);
    } catch (err: unknown) {
      setStatus({
        connected: false,
        error: err instanceof Error ? err.message : 'Failed to reach z-node backend service.',
        errorType: 'UNKNOWN',
        endpoint: `http://127.0.0.1:${port}/`,
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  const getErrorHelp = (type: string | null | undefined): string | null => {
    switch (type) {
      case 'CONNECTION_REFUSED':
        return 'Zebra is not responding on this port. Check whether zebrad is running and whether [rpc] listen_addr = "127.0.0.1:8232" is uncommented in zebrad.toml.';
      case 'AUTH_ERROR':
        return 'Cookie authentication failed (HTTP 401). Zebra rejected the credentials. Ensure the correct .cookie file path is provided.';
      case 'COOKIE_FILE_NOT_FOUND':
        return 'Cookie authentication is mandatory, but the .cookie file was not found. Default OS cache paths only cover standard setups. If your node configures a custom rpc.cookie_dir, you must provide its direct path above.';
      case 'COOKIE_READ_ERROR':
        return 'Unable to read the .cookie file. Verify that the file is not empty and that the process has read permissions.';
      case 'TIMEOUT':
        return 'The request timed out after 5000ms. The Zebra node may be overloaded during heavy sync or blocked.';
      case 'MALFORMED_RESPONSE':
        return 'The service returned an invalid JSON-RPC response. Ensure that the specified port belongs to Zebra JSON-RPC and not another service.';
      case 'FORBIDDEN':
        return 'Access denied by local security policy. Requests to the backend API must target loopback with an authorized origin.';
      default:
        return null;
    }
  };

  // Determine active display data (Demo vs Live)
  const currentScenario: DemoScenario =
    DEMO_SCENARIOS.find((s) => s.id === selectedScenarioId) || DEMO_SCENARIOS[0];
  const activeStatus: NodeStatusSummary | null = isDemoMode ? currentScenario.status : status;
  const activePeers: ZebraPeerInfo[] = isDemoMode ? currentScenario.peers : [];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/60 backdrop-blur px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center font-bold text-amber-400">
              Z
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-lg text-slate-100 leading-tight">z-node</h1>
                {isDemoMode && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 uppercase tracking-wider">
                    Demo
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">Zebra Node Operational Diagnostics</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isDemoMode ? (
              <button
                type="button"
                onClick={() => setIsDemoMode(false)}
                className="px-2.5 py-1 text-xs rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>←</span> Exit Demo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsDemoMode(true)}
                className="px-2.5 py-1 text-xs rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                Explore Demo Mode
              </button>
            )}
            <span className="text-xs text-slate-400 font-mono hidden sm:inline">
              {isDemoMode ? 'Interactive Preview' : 'Local Node Diagnostics'}
            </span>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-slate-800/80 border-slate-700">
              <span
                className={`w-2 h-2 rounded-full ${
                  isDemoMode
                    ? 'bg-purple-400 animate-pulse'
                    : status?.connected
                    ? 'bg-emerald-400'
                    : backendReachable === false
                    ? 'bg-red-400'
                    : 'bg-amber-400'
                }`}
              />
              <span className="text-slate-300">
                {isDemoMode
                  ? 'Demo Mode (Simulated)'
                  : status?.connected
                  ? 'Zebra Connected'
                  : backendReachable === false
                  ? 'Backend Offline'
                  : 'Zebra Disconnected'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-6 space-y-6">
        {/* Demo Mode Interactive Banner */}
        {isDemoMode ? (
          <div className="bg-purple-950/30 border border-purple-800/50 rounded-xl p-5 text-sm space-y-3 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded text-[11px] font-bold tracking-wide uppercase bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  Public Demo Mode
                </span>
                <h2 className="font-semibold text-purple-100 text-sm">Interactive Zebra Diagnostic Preview</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsDemoMode(false)}
                className="text-xs text-purple-200 hover:text-white bg-purple-900/50 hover:bg-purple-900/80 border border-purple-700/60 px-3 py-1.5 rounded-lg transition-colors cursor-pointer self-start sm:self-center"
              >
                Return to Live Connection Screen
              </button>
            </div>
            <p className="text-xs text-purple-200/80 leading-relaxed">
              <strong>Notice:</strong> This preview uses simulated sample data to demonstrate how z-node visualizes Zebra node operational health, sync metrics, and peer connectivity. It does not represent a live node. Live diagnostics require running z-node locally on your workstation alongside your running <code className="bg-purple-900/40 px-1 py-0.5 rounded text-purple-200 font-mono">zebrad</code> node.
            </p>
            {/* Scenario Switcher */}
            <div className="pt-2 border-t border-purple-800/40 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-purple-300/80 mr-1">Select Sample Scenario:</span>
              {DEMO_SCENARIOS.map((scenario) => (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => setSelectedScenarioId(scenario.id)}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-all cursor-pointer font-medium ${
                    selectedScenarioId === scenario.id
                      ? 'bg-purple-600 text-white border-purple-400 shadow-sm'
                      : 'bg-slate-900/80 text-slate-300 border-slate-700/80 hover:bg-slate-800'
                  }`}
                >
                  {scenario.name}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-purple-300/70 italic">
              {currentScenario.description}
            </div>
          </div>
        ) : (
          <>
            {/* Backend Offline Notice with Demo Mode CTA */}
            {backendReachable === false && (
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/80 text-slate-200 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <strong className="font-semibold text-slate-100">Public Hosted Preview Mode</strong>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    You are viewing the hosted deployment of z-node. Because Zebra nodes operate on private loopback interfaces with local cookie authentication, live node queries require running z-node locally on your workstation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDemoMode(true)}
                  className="shrink-0 self-start sm:self-center px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <span>▶</span> Launch Demo Mode
                </button>
              </div>
            )}

            {/* Connection Configuration Form */}
            <section className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <h2 className="text-base font-semibold text-slate-200">Local Connection Settings</h2>
                <button
                  type="button"
                  onClick={() => setIsDemoMode(true)}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300 underline underline-offset-4 cursor-pointer self-start sm:self-auto"
                >
                  Explore with Sample Data (Demo Mode) →
                </button>
              </div>
              <p className="text-xs text-slate-400 mb-5 leading-relaxed">
                z-node communicates directly with your local Zebra node via loopback JSON-RPC. z-node uses Zebra&apos;s cookie-based RPC authentication. Credentials stay on your local machine.
              </p>

              <form onSubmit={handleConnect} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-3">
                  <label htmlFor="port-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Local RPC Port
                  </label>
                  <div className="flex items-center">
                    <span className="inline-flex items-center px-3 py-2 text-xs text-slate-400 bg-slate-900 border border-r-0 border-slate-700 rounded-l-lg font-mono">
                      127.0.0.1:
                    </span>
                    <input
                      id="port-input"
                      type="number"
                      min="1"
                      max="65535"
                      value={port}
                      onChange={(e) => setPort(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono rounded-r-lg px-3 py-2 focus:outline-none focus:border-amber-500"
                      placeholder="8232"
                      required
                    />
                  </div>
                </div>

                <div className="md:col-span-6">
                  <label htmlFor="cookie-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Cookie File Path <span className="text-slate-500 font-normal">(uses default OS path if blank, or custom rpc.cookie_dir)</span>
                  </label>
                  <input
                    id="cookie-input"
                    type="text"
                    value={cookiePath}
                    onChange={(e) => setCookiePath(e.target.value)}
                    placeholder="e.g. C:\Users\<Name>\AppData\Local\Zebra\.cookie or custom path"
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="md:col-span-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 text-slate-950 font-medium text-xs px-4 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <svg className="animate-spin h-3.5 w-3.5 text-slate-950" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                        </svg>
                        Testing...
                      </>
                    ) : (
                      'Connect to Zebra'
                    )}
                  </button>
                </div>
              </form>
            </section>
          </>
        )}

        {/* Connection Failure Display (Live Mode) */}
        {!isDemoMode && activeStatus && !activeStatus.connected && (
          <section className="bg-red-950/20 border border-red-800/40 rounded-xl p-6">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-900/40 border border-red-700/50 flex items-center justify-center text-red-400 font-bold shrink-0">
                !
              </div>
              <div className="space-y-2 flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-red-200">Connection Failed</h3>
                  <span className="text-xs font-mono text-red-400/80 bg-red-950/80 px-2 py-0.5 rounded border border-red-800/50">
                    {activeStatus.errorType || 'ERROR'}
                  </span>
                </div>
                <p className="text-xs text-red-300 font-medium">{activeStatus.error}</p>
                {getErrorHelp(activeStatus.errorType) && (
                  <p className="text-xs text-slate-300 bg-slate-900/60 p-3 rounded-lg border border-slate-800 leading-relaxed">
                    <strong className="text-amber-400">Diagnostic Guidance:</strong> {getErrorHelp(activeStatus.errorType)}
                  </p>
                )}
                <div className="text-[11px] text-slate-500 font-mono">
                  Target: {activeStatus.endpoint} | Timestamp: {activeStatus.checkedAt}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Dashboard Display (Live Connected or Demo Mode) */}
        {activeStatus?.connected && activeStatus.nodeInfo && (
          <div className="space-y-6">
            <section
              className={`rounded-xl p-6 border ${
                isDemoMode
                  ? 'bg-purple-950/10 border-purple-800/40'
                  : 'bg-emerald-950/20 border-emerald-800/40'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isDemoMode ? 'bg-purple-400 animate-pulse' : 'bg-emerald-400 animate-pulse'
                    }`}
                  />
                  <h2
                    className={`text-sm font-semibold ${
                      isDemoMode ? 'text-purple-200' : 'text-emerald-200'
                    }`}
                  >
                    {isDemoMode ? 'Zebra Node Operational Telemetry (Sample Data)' : 'Zebra Node Online & Responding'}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {isDemoMode && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase">
                      Simulated
                    </span>
                  )}
                  <span
                    className={`text-xs font-mono px-2 py-0.5 rounded border ${
                      isDemoMode
                        ? 'text-purple-300 bg-purple-950/60 border-purple-800/50'
                        : 'text-emerald-400/80 bg-emerald-950/60 border-emerald-800/50'
                    }`}
                  >
                    Latency: {activeStatus.nodeInfo.rpcLatencyMs}ms
                  </span>
                </div>
              </div>

              {/* Diagnostic Warning Banner if warnings present */}
              {activeStatus.diagnosticWarnings && activeStatus.diagnosticWarnings.length > 0 && (
                <div className="mb-4 p-3 rounded-lg bg-amber-950/30 border border-amber-800/50 text-amber-200 text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5 text-amber-300">
                    <span>⚠</span> Diagnostic Alerts & Advisories:
                  </div>
                  <ul className="list-disc list-inside text-amber-200/80 text-[11px] space-y-0.5">
                    {activeStatus.diagnosticWarnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Status Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-900/80 border border-slate-800 p-3.5 rounded-lg">
                  <div className="text-[11px] text-slate-400 font-medium">Zebra Version</div>
                  <div className="text-sm font-semibold text-slate-100 font-mono mt-0.5 truncate" title={activeStatus.nodeInfo.version}>
                    {activeStatus.nodeInfo.version}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate" title={activeStatus.nodeInfo.build}>
                    Build: {activeStatus.nodeInfo.build}
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 p-3.5 rounded-lg">
                  <div className="text-[11px] text-slate-400 font-medium">Network</div>
                  <div className="text-sm font-semibold text-slate-100 uppercase mt-0.5">
                    {activeStatus.nodeInfo.network}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    Protocol: {activeStatus.nodeInfo.protocolVersion}
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 p-3.5 rounded-lg">
                  <div className="text-[11px] text-slate-400 font-medium">Current Block Height</div>
                  <div className="text-sm font-semibold text-amber-400 font-mono mt-0.5">
                    {activeStatus.nodeInfo.blockHeight !== null ? activeStatus.nodeInfo.blockHeight.toLocaleString() : 'Unavailable'}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    Estimated Tip: {activeStatus.nodeInfo.estimatedHeight !== null ? activeStatus.nodeInfo.estimatedHeight.toLocaleString() : 'Unavailable'}
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 p-3.5 rounded-lg">
                  <div className="text-[11px] text-slate-400 font-medium">Peer Connections</div>
                  <div className="text-sm font-semibold text-slate-100 font-mono mt-0.5">
                    {activeStatus.nodeInfo.peerCount !== null ? `${activeStatus.nodeInfo.peerCount} total` : 'Unavailable'}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    {activeStatus.nodeInfo.inboundPeers !== null && activeStatus.nodeInfo.outboundPeers !== null
                      ? `${activeStatus.nodeInfo.inboundPeers} in / ${activeStatus.nodeInfo.outboundPeers} out`
                      : 'Peer details unavailable'}
                  </div>
                </div>
              </div>

              {/* Synchronisation Details */}
              <div className="mt-4 pt-4 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-900/60 p-3.5 rounded-lg border border-slate-800/60">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-400 font-medium">Reported Verification Progress</span>
                    <span className="font-mono text-slate-200">
                      {activeStatus.nodeInfo.verificationProgress !== null
                        ? `${(activeStatus.nodeInfo.verificationProgress * 100).toFixed(2)}%`
                        : 'Unavailable'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${
                        isDemoMode ? 'bg-purple-500' : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${
                          activeStatus.nodeInfo.verificationProgress !== null
                            ? Math.min(100, Math.max(0, activeStatus.nodeInfo.verificationProgress * 100))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1.5">
                    <span>Validated Headers: {activeStatus.nodeInfo.headerHeight !== null ? activeStatus.nodeInfo.headerHeight.toLocaleString() : 'Unavailable'}</span>
                    <span>
                      {activeStatus.nodeInfo.verificationProgress === null
                        ? 'Sync progress unavailable'
                        : activeStatus.nodeInfo.verificationProgress >= 0.9999
                        ? 'Near estimated tip'
                        : 'Catching up to tip'}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-900/60 p-3.5 rounded-lg border border-slate-800/60 text-xs space-y-1">
                  <div className="text-slate-400 font-medium">Chain State Summary</div>
                  <div className="text-slate-300 text-[11px] font-mono truncate" title={activeStatus.nodeInfo.bestBlockHash ?? ''}>
                    Best Block Hash: {activeStatus.nodeInfo.bestBlockHash ? `${activeStatus.nodeInfo.bestBlockHash.slice(0, 16)}...` : 'Unavailable'}
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Size on Disk: {activeStatus.nodeInfo.sizeOnDisk !== null ? `${(activeStatus.nodeInfo.sizeOnDisk / (1024 * 1024 * 1024)).toFixed(2)} GB` : 'Unavailable'}
                  </div>
                  {activeStatus.nodeInfo.warnings && (
                    <div className="text-amber-400 text-[11px] font-medium">
                      Node Advisory: {activeStatus.nodeInfo.warnings}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Peer Details Telemetry Section */}
            {activePeers.length > 0 && (
              <section className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                      Connected Peer Details {isDemoMode ? '(Sample Telemetry)' : ''}
                    </h3>
                    <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-0.5 rounded">
                      {activePeers.length} sample {activePeers.length === 1 ? 'peer' : 'peers'}
                    </span>
                  </div>
                  {isDemoMode && (
                    <span className="text-[10px] text-purple-400 font-mono">
                      Simulated P2P Topography
                    </span>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                        <th className="pb-2 font-medium">Peer Address</th>
                        <th className="pb-2 font-medium">Direction</th>
                        <th className="pb-2 font-medium">Client / Subversion</th>
                        <th className="pb-2 font-medium">Protocol</th>
                        <th className="pb-2 font-medium">Ping</th>
                        <th className="pb-2 font-medium">State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                      {activePeers.map((peer, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30">
                          <td className="py-2.5 text-slate-300">{peer.addr}</td>
                          <td className="py-2.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                peer.inbound
                                  ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              }`}
                            >
                              {peer.inbound ? 'INBOUND' : 'OUTBOUND'}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-300 font-sans">{peer.subver}</td>
                          <td className="py-2.5 text-slate-400">{peer.version}</td>
                          <td className="py-2.5 text-slate-400">
                            {peer.pingtime !== undefined ? `${(peer.pingtime * 1000).toFixed(0)}ms` : 'N/A'}
                          </td>
                          <td className="py-2.5">
                            <span className="text-emerald-400 font-sans text-[10px]">● {peer.connection_state || 'Connected'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950/40 px-6 py-4 text-center text-xs text-slate-500 font-mono space-y-1">
        <div>z-node | Read-Only Local Diagnostic Utility for Zebra Nodes</div>
        {isDemoMode && (
          <div className="text-[11px] text-purple-400/80">
            Currently running in Public Demo Mode with sample data. Live node diagnostics require running z-node locally on your workstation.
          </div>
        )}
      </footer>
    </div>
  );
}
