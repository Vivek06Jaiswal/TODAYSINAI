'use client';

import { useState, useEffect } from 'react';
import { RunLog, CuratedStory } from '@/types';

const ACCENT_COLORS = ['#4FC3F7', '#69F0AE', '#FF7043', '#CE93D8', '#60CFFF'];
const BG_COLORS = ['#0A1628', '#0F1F10', '#1A0808', '#100818', '#060B1A'];

export default function Dashboard() {
  const [status, setStatus] = useState<RunLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [secret, setSecret] = useState('');
  const [showSecretInput, setShowSecretInput] = useState(false);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  async function fetchStatus() {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      setStatus(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function triggerPipeline() {
    setTriggering(true);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}` },
      });
      const data = await res.json();
      setStatus(data);
      setShowSecretInput(false);
    } catch (e) {
      alert('Error: ' + (e as Error).message);
    } finally {
      setTriggering(false);
    }
  }

  const lastRun = status?.timestamp
    ? new Date(status.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
    : null;

  return (
    <main style={{ minHeight: '100vh', background: '#080810', padding: '60px 40px', fontFamily: 'Inter, sans-serif' }}>

      {/* ── Header ─────────────────────────────────────────── */}
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '48px' }}>
          <div>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '12px', letterSpacing: '4px', textTransform: 'uppercase', marginBottom: '8px' }}>
              Dashboard
            </p>
            <h1 style={{ color: '#fff', fontSize: '32px', fontWeight: 800, letterSpacing: '-1px', fontFamily: 'Outfit, sans-serif' }}>
              Today&apos;s in AI 🤖
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '14px', marginTop: '4px' }}>@todaysinai · Automated Instagram AI News</p>
          </div>

          {/* Trigger button */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '12px' }}>
            {showSecretInput ? (
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="password"
                  placeholder="CRON_SECRET"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '8px',
                    padding: '10px 16px',
                    color: '#fff',
                    fontSize: '14px',
                    outline: 'none',
                    width: '200px',
                  }}
                />
                <button
                  onClick={triggerPipeline}
                  disabled={triggering || !secret}
                  style={{
                    background: triggering ? 'rgba(255,255,255,0.1)' : '#4FC3F7',
                    color: triggering ? 'rgba(255,255,255,0.4)' : '#000',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '10px 20px',
                    fontSize: '14px',
                    fontWeight: 600,
                    cursor: triggering ? 'not-allowed' : 'pointer',
                  }}
                >
                  {triggering ? '⏳ Running...' : '▶ Run'}
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowSecretInput(true)}
                style={{
                  background: 'rgba(79, 195, 247, 0.15)',
                  border: '1px solid rgba(79, 195, 247, 0.3)',
                  borderRadius: '10px',
                  padding: '12px 24px',
                  color: '#4FC3F7',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ⚡ Run Pipeline Now
              </button>
            )}
            <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: '11px' }}>
              Auto-runs 2x/day via cron
            </p>
          </div>
        </div>

        {/* ── Status Bar ─────────────────────────────────────── */}
        <div style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '14px',
          padding: '20px 28px',
          marginBottom: '40px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          {loading ? (
            <p style={{ color: 'rgba(255,255,255,0.3)' }}>Loading status...</p>
          ) : status ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '10px', height: '10px', borderRadius: '50%',
                  background: status.status === 'success' ? '#69F0AE' : '#FF7043',
                }} />
                <span style={{ color: '#fff', fontWeight: 600, fontSize: '15px' }}>
                  {status.status === 'success' ? '✅ Last run successful' : '❌ Last run failed'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '40px' }}>
                <Stat label="Last Run" value={lastRun || '—'} />
                <Stat label="Duration" value={status.durationMs ? `${(status.durationMs / 1000).toFixed(1)}s` : '—'} />
                <Stat label="IG Post" value={status.instagramPostId ? '✅ Posted' : '⏭ Skipped'} />
              </div>
            </>
          ) : (
            <p style={{ color: 'rgba(255,255,255,0.4)' }}>No runs yet. Trigger the pipeline to get started!</p>
          )}
        </div>

        {/* ── Error display ───────────────────────────────────── */}
        {status?.status === 'error' && status.error && (
          <div style={{
            background: 'rgba(255,70,70,0.1)',
            border: '1px solid rgba(255,70,70,0.25)',
            borderRadius: '10px',
            padding: '16px 20px',
            marginBottom: '32px',
            color: '#FF8A80',
            fontSize: '13px',
            fontFamily: 'monospace',
          }}>
            Error: {status.error}
          </div>
        )}

        {/* ── Cards Preview ───────────────────────────────────── */}
        {status?.cardUrls && status.cardUrls.length > 0 && (
          <>
            <h2 style={{ color: '#fff', fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>
              Latest Cards
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '16px', marginBottom: '48px' }}>
              {status.cardUrls.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                  <div style={{
                    borderRadius: '12px',
                    overflow: 'hidden',
                    border: '1px solid rgba(255,255,255,0.08)',
                    transition: 'transform 0.2s',
                    cursor: 'pointer',
                  }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Card ${i + 1}`} style={{ width: '100%', display: 'block' }} />
                  </div>
                  <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', marginTop: '6px', textAlign: 'center' }}>
                    Click to open full size
                  </p>
                </a>
              ))}
            </div>
          </>
        )}

        {/* ── Story Details ───────────────────────────────────── */}
        {status?.stories && status.stories.length > 0 && (
          <>
            <h2 style={{ color: '#fff', fontSize: '18px', fontWeight: 700, marginBottom: '20px' }}>
              Today&apos;s Stories
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {status.stories.map((s: CuratedStory, i: number) => (
                <a
                  key={i}
                  href={s.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <div style={{
                    background: `${BG_COLORS[i]}99`,
                    border: `1px solid ${ACCENT_COLORS[i]}22`,
                    borderLeft: `3px solid ${ACCENT_COLORS[i]}`,
                    borderRadius: '12px',
                    padding: '18px 24px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '20px',
                  }}>
                    <span style={{ fontSize: '24px' }}>{s.emoji}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
                        <span style={{
                          background: `${ACCENT_COLORS[i]}20`,
                          color: ACCENT_COLORS[i],
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '3px 10px',
                          borderRadius: '100px',
                          letterSpacing: '1px',
                          textTransform: 'uppercase',
                        }}>
                          {s.company}
                        </span>
                        <span style={{ color: 'rgba(255,255,255,0.25)', fontSize: '11px' }}>{s.category}</span>
                      </div>
                      <p style={{ color: '#fff', fontWeight: 600, fontSize: '15px', marginBottom: '4px' }}>{s.headline}</p>
                      <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '13px', lineHeight: 1.5 }}>{s.summary}</p>
                    </div>
                    <span style={{ color: 'rgba(255,255,255,0.2)', fontSize: '18px' }}>→</span>
                  </div>
                </a>
              ))}
            </div>
          </>
        )}

        {/* ── Setup Guide ─────────────────────────────────────── */}
        {!status?.stories?.length && !loading && (
          <SetupGuide />
        )}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ textAlign: 'right' }}>
      <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', letterSpacing: '1px', textTransform: 'uppercase' }}>{label}</p>
      <p style={{ color: '#fff', fontSize: '14px', fontWeight: 600 }}>{value}</p>
    </div>
  );
}

function SetupGuide() {
  const steps = [
    { num: '01', title: 'Add API Keys', desc: 'Copy .env.example → .env.local and fill in TAVILY_API_KEY and GEMINI_API_KEY' },
    { num: '02', title: 'Add Instagram Credentials', desc: 'Set INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN from your Facebook Developer App' },
    { num: '03', title: 'Deploy to Vercel', desc: 'Push to GitHub → import in Vercel → add Blob Storage → set env vars' },
    { num: '04', title: 'Add 2nd Cron', desc: 'Go to cron-job.org → add your domain/api/generate → set to 2x daily' },
    { num: '05', title: 'Run & Go Live', desc: 'Click "Run Pipeline Now" to test → cards post to @todaysinai automatically!' },
  ];

  return (
    <div>
      <h2 style={{ color: '#fff', fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>
        🚀 Setup Guide
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {steps.map((s) => (
          <div key={s.num} style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: '12px',
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '20px',
          }}>
            <span style={{ color: 'rgba(255,255,255,0.15)', fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '28px', lineHeight: 1 }}>{s.num}</span>
            <div>
              <p style={{ color: '#fff', fontWeight: 600, fontSize: '15px', marginBottom: '4px' }}>{s.title}</p>
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', lineHeight: 1.6 }}>{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
