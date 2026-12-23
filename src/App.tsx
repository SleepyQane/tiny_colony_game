/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import { mountTinyColony } from './game/engine';

export default function App() {
  const appRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = appRef.current;
    if (!el) return;
    return mountTinyColony(el);
  }, []);

  return (
    <>
      <div id="app" ref={appRef} />

      {/* Title Card over Live Orbiting Meadow */}
      <div id="title-overlay" hidden>
        <div className="title-card">
          <div className="title-crest" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="58" height="58">
              <circle cx="32" cy="32" r="30" fill="#59a841" stroke="#fff1cf" strokeWidth="3" />
              <ellipse cx="32" cy="43" rx="11" ry="9" fill="#c9501f" />
              <circle cx="32" cy="27" r="9.5" fill="#e06734" />
              <path
                d="M25 20l-6-9M39 20l6-9"
                stroke="#fff1cf"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M19 36l-8-4M19 42l-8 3M45 36l8-4M45 42l8 3"
                stroke="#3a2418"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="28.5" cy="26" r="2.2" fill="#141013" />
              <circle cx="35.5" cy="26" r="2.2" fill="#141013" />
              <circle cx="44" cy="18" r="6" fill="#ffd23e" stroke="#a86f00" strokeWidth="2" />
            </svg>
          </div>
          <h1>Tiny Colony</h1>
          <p id="title-sub">
            Forage snacks, rally worker ants, and grow your 3D anthill.
          </p>
          <div className="title-actions">
            <button id="btn-play" type="button" className="btn-primary">
              <span>Play</span>
            </button>
            <button id="btn-title-settings" type="button" className="btn-secondary">
              Settings
            </button>
          </div>
          <div className="title-controls">
            <span>Move: WASD / Arrows / Drag</span>
            <span aria-hidden="true">·</span>
            <span>Dash: Space</span>
            <span aria-hidden="true">·</span>
            <span>Rally: E</span>
          </div>
        </div>
      </div>

      {/* Skippable 3-Step Visual Tutorial */}
      <div id="tutorial" hidden role="region" aria-label="Tutorial">
        <div className="tut-art">
          <span id="tut-art-1" style={{ display: 'inline-flex' }}>
            <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true">
              <rect x="17" y="6" width="14" height="12" rx="3" fill="#fff1cf" />
              <rect x="4" y="21" width="13" height="12" rx="3" fill="#fff1cf" />
              <rect x="18" y="21" width="13" height="12" rx="3" fill="#fff1cf" />
              <rect x="32" y="21" width="13" height="12" rx="3" fill="#fff1cf" />
              <text x="24" y="15" textAnchor="middle" fontSize="9" fontWeight="800" fill="#3b2a1e">W</text>
              <text x="10.5" y="30" textAnchor="middle" fontSize="9" fontWeight="800" fill="#3b2a1e">A</text>
              <text x="24.5" y="30" textAnchor="middle" fontSize="9" fontWeight="800" fill="#3b2a1e">S</text>
              <text x="38.5" y="30" textAnchor="middle" fontSize="9" fontWeight="800" fill="#3b2a1e">D</text>
              <circle cx="38" cy="40" r="5" fill="#e23b4e" />
              <rect x="8" y="37" width="14" height="7" rx="2" fill="#f6e2a8" />
            </svg>
          </span>
          <span id="tut-art-2" hidden style={{ display: 'inline-flex' }}>
            <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true">
              <path d="M6 40c4-18 11-26 18-26s14 8 18 26z" fill="#9a6c45" />
              <ellipse cx="24" cy="36" rx="5" ry="6" fill="#2a170d" />
              <path d="M24 4v10M18 10l6 6 6-6" fill="none" stroke="#ffd23e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span id="tut-art-3" hidden style={{ display: 'inline-flex' }}>
            <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true">
              <path d="M18 8l-6 14h8l-4 16 14-18h-8z" fill="#ffd23e" stroke="#8c5400" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="35" cy="24" r="8" fill="none" stroke="#8ccf62" strokeWidth="2.5" strokeDasharray="3 2" />
              <path d="M31 24h8M35 20v8" stroke="#8ccf62" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </span>
        </div>
        <div className="tut-body">
          <div className="tut-head">
            <span id="tut-step-badge">1 / 3</span>
            <b id="tut-title">Move &amp; Grab Crumbs</b>
          </div>
          <p id="tut-desc">
            Use WASD, Arrow keys, or drag on the left to collect snacks.
          </p>
          <span id="tut-prog" className="tut-prog">0 / 2 crumbs</span>
        </div>
        <button id="tut-skip" type="button">
          Skip
        </button>
      </div>

      <div id="hud" hidden>
        <div className="pill">
          <i className="coin" />
          <b id="coins">0</b>
        </div>
        <div className="pill">
          Carrying <b id="carry">0/3</b>
        </div>
        <div className="pill">
          Ants <b id="ants">0</b>
        </div>
        <div className="pill wide">
          <span id="lvl">Colony Lv 1</span>
          <div className="barwrap">
            <div id="bar" />
          </div>
        </div>
      </div>

      <div id="orders" hidden aria-label="Colony orders" />

      <button id="stage-btn" type="button" hidden aria-label="Story chapters and stage progress">
        <span id="stage-btn-label">Ch 1 · Sunny Meadow</span>
        <div className="barwrap">
          <div id="stage-btn-fill" />
        </div>
      </button>

      <div id="frenzy" hidden>
        <span id="frenzylabel">Frenzy</span>
        <div className="barwrap">
          <div id="frenzybar" />
        </div>
      </div>

      <div id="combo" hidden>
        Combo x2
      </div>

      <div id="buffs" hidden aria-live="polite" />

      <button id="mute" type="button" hidden aria-label="Toggle sound">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M4 9h4l5-4v14l-5-4H4z"
            fill="#ffd23e"
            stroke="#fff1cf"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            className="waves"
            d="M16 8.5c1.5 1.5 1.5 5.5 0 7M18.8 6c2.6 2.8 2.6 9.2 0 12"
            fill="none"
            stroke="#8ccf62"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <span>Sound</span>
      </button>

      <button id="btn-pause" type="button" hidden aria-label="Pause and settings">
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <rect x="5" y="4" width="5" height="16" rx="1.5" fill="#fff1cf" />
          <rect x="14" y="4" width="5" height="16" rx="1.5" fill="#fff1cf" />
        </svg>
        <span>Pause</span>
      </button>

      <div id="arrow" hidden>
        <i />
        <span />
      </div>

      <div id="modal" hidden>
        <div className="card">
          <h2 id="mtitle" />
          <p id="msub" />
          <div id="mchoices" />
        </div>
      </div>

      {/* World Interaction Modal: Outposts, Pip's Shop, & Quartermaster Tailor/Decor */}
      <div id="world-modal" hidden role="dialog" aria-modal="true" aria-labelledby="wm-title">
        <div className="card world-card">
          <div className="wm-top">
            <h2 id="wm-title" />
            <div className="wm-right">
              <span className="wm-coins">
                <i className="coin" />
                <b id="wm-coins-val">0</b>
              </span>
              <button id="wm-close" type="button" className="wm-x" aria-label="Close">
                Close
              </button>
            </div>
          </div>
          <p id="wm-sub" className="wm-sub" />
          <div id="wm-tabs" className="wm-tabs" hidden>
            <button id="wm-tab-skins" type="button">
              Ant Skins
            </button>
            <button id="wm-tab-decor" type="button">
              Anthill Decor
            </button>
          </div>
          <div id="wm-grid" className="wm-grid" />
        </div>
      </div>

      {/* Story Chapter & Stage Clear Modal */}
      <div id="story-modal" hidden role="dialog" aria-modal="true" aria-labelledby="st-title">
        <div className="card story-card">
          <div className="st-head">
            <div id="st-portrait" className="st-portrait" aria-hidden="true" />
            <div className="st-head-copy">
              <span id="st-badge" className="st-badge" />
              <h2 id="st-title" />
              <small id="st-speaker" />
            </div>
          </div>
          <p id="st-text" className="st-text" />
          <div id="st-meta" className="st-meta" hidden />
          <div id="st-actions" className="st-actions" />
        </div>
      </div>

      {/* Ad Loading / Playback Blocking Overlay */}
      <div id="ad-overlay" hidden role="status" aria-live="polite">
        <div className="card ad-card">
          <p id="ad-overlay-text">Loading video...</p>
        </div>
      </div>

      {/* Floating Coin / Bonus Popups */}
      <div id="float-layer" aria-hidden="true" />

      {/* Pause & Settings Modal */}
      <div id="settings-modal" hidden>
        <div className="card settings-card">
          <h2 id="settings-title">Paused</h2>
          <p className="settings-note">Shortcut: P to pause or resume</p>

          <div className="settings-rows">
            <label className="setting-row">
              <span>Music Volume</span>
              <input id="vol-music" type="range" min="0" max="100" defaultValue="50" />
              <em id="vol-music-val">50%</em>
            </label>
            <label className="setting-row">
              <span>SFX Volume</span>
              <input id="vol-sfx" type="range" min="0" max="100" defaultValue="85" />
              <em id="vol-sfx-val">85%</em>
            </label>
          </div>

          <div className="settings-toggles">
            <button id="btn-settings-mute" type="button" className="btn-secondary">
              Audio: On
            </button>
            <button id="btn-shadows" type="button" className="btn-secondary">
              Shadows: High
            </button>
            <button id="btn-replay-tut" type="button" className="btn-secondary">
              Replay Tutorial
            </button>
            <button id="btn-feedback" type="button" className="btn-secondary">
              Feedback
            </button>
          </div>

          <div className="settings-footer">
            <button id="btn-resume" type="button" className="btn-primary">
              Resume
            </button>
            <button id="btn-reset" type="button" className="btn-danger">
              Reset Progress
            </button>
          </div>

          <div id="reset-confirm" hidden>
            <span>Reset all coins, workers, and colony levels?</span>
            <div className="reset-actions">
              <button id="btn-reset-yes" type="button" className="btn-danger">
                Confirm Reset
              </button>
              <button id="btn-reset-no" type="button" className="btn-secondary">
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* In-Game Feedback Modal (CrazyGames-compliant: no external links or PII) */}
      <div id="feedback-modal" hidden role="dialog" aria-modal="true" aria-labelledby="fb-title">
        <div className="card fb-card">
          <div className="wm-top">
            <h2 id="fb-title">Share Feedback</h2>
            <button id="fb-close" type="button" className="wm-x" aria-label="Close feedback">
              Close
            </button>
          </div>
          <p className="fb-sub">How is your colony adventure going?</p>
          <div id="fb-moods" className="fb-moods" role="group" aria-label="Rating">
            <button type="button" data-mood="Loved it" className="active">Loved it</button>
            <button type="button" data-mood="Good">Good</button>
            <button type="button" data-mood="Okay">Okay</button>
            <button type="button" data-mood="Issue">Issue</button>
          </div>
          <div id="fb-cats" className="fb-cats" role="group" aria-label="Category">
            <button type="button" data-cat="Gameplay" className="active">Gameplay</button>
            <button type="button" data-cat="Controls">Controls</button>
            <button type="button" data-cat="Balance">Balance</button>
            <button type="button" data-cat="Bug">Bug</button>
            <button type="button" data-cat="Idea">Idea</button>
          </div>
          <textarea
            id="fb-note"
            className="fb-note"
            rows={3}
            maxLength={320}
            placeholder="Tell us what you liked or what could be better (optional)..."
          />
          <p className="fb-tip">
            Tip: You can also rate Tiny Colony using the thumbs buttons right below the game!
          </p>
          <p id="fb-status" className="fb-status" hidden />
          <div className="fb-actions">
            <button id="fb-copy" type="button" className="btn-secondary">
              Copy Report
            </button>
            <button id="fb-save" type="button" className="btn-primary">
              Save Feedback
            </button>
          </div>
        </div>
      </div>

      <div id="banner" role="status">
        <b />
        <span />
      </div>

      <div id="toast" />

      <div id="hint" hidden>
        <span className="desk">WASD move · Space dash · E rally · P pause.</span>
        <span className="touch">Drag left to move · Tap Dash &amp; Rally.</span>{' '}
        Visit glowing build pads, Pip&apos;s Shop &amp; the Anthill Tailor!
      </div>

      <div id="skills" hidden>
        <button id="btn-dash" type="button" title="Dash (Space)">
          <span className="cd" />
          <svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
            <path
              d="M6 26h9M4 20h12M8 14h7"
              stroke="#aef0ff"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M23 7l-6 13h7l-4 13 13-16h-7z"
              fill="#ffd23e"
              stroke="#8c5400"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
          <b>Dash</b>
          <kbd>Space</kbd>
        </button>

        <button id="btn-rally" type="button" title="Rally Workers (E)">
          <span className="cd" />
          <svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
            <circle
              cx="20"
              cy="20"
              r="14"
              fill="none"
              stroke="#8ccf62"
              strokeWidth="2.2"
              strokeDasharray="4 3"
            />
            <path
              d="M11 23l13-7v11l-13-4z"
              fill="#ff7b47"
              stroke="#fff1cf"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M27 15c2.5 2 2.5 8 0 10M30.5 12.5c3.5 3.5 3.5 11.5 0 15"
              fill="none"
              stroke="#ffd23e"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <b>Rally</b>
          <kbd>E</kbd>
        </button>
      </div>

      <div id="shop" hidden>
        <button data-u="cap" type="button">
          <span className="art art-cap">
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              <path
                d="M13 16c0-5 4-8 9-8s9 3 9 8"
                fill="none"
                stroke="#f2c464"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <rect
                x="9"
                y="14"
                width="26"
                height="22"
                rx="7"
                fill="#59a841"
                stroke="#29591d"
                strokeWidth="2.5"
              />
              <path
                d="M10 21c7 4 17 4 24 0"
                fill="none"
                stroke="#8ccf62"
                strokeWidth="2.5"
              />
              <circle cx="17" cy="14" r="3.5" fill="#e23b4e" />
              <circle cx="27" cy="14" r="3" fill="#f6e2a8" />
              <rect x="19" y="21" width="6" height="5" rx="1.5" fill="#ffd23e" />
            </svg>
          </span>
          <span className="meta">
            <b>Backpack</b>
            <em className="lv">Lv 0/12</em>
            <small />
          </span>
        </button>

        <button data-u="spd" type="button">
          <span className="art art-spd">
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              <path
                d="M6 28h12M9 21h10M13 14h8"
                stroke="#7be0ff"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M19 29c2-11 10-18 19-18-1 8-6 14-12 16l6 4c-5 2-10 1-13-2z"
                fill="#ffd23e"
                stroke="#965d00"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="meta">
            <b>Speed</b>
            <em className="lv">Lv 0/8</em>
            <small />
          </span>
        </button>

        <button data-u="ant" type="button">
          <span className="art art-ant">
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              <path
                d="M16 14l-5-7M28 14l5-7"
                stroke="#ffb38a"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M12 24l-6-3M12 29l-6 2M32 24l6-3M32 29l6 2"
                stroke="#402315"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <ellipse cx="22" cy="30" rx="8" ry="7" fill="#c9501f" />
              <circle cx="22" cy="19" r="7" fill="#e06734" />
              <circle cx="19.5" cy="18" r="1.8" fill="#141013" />
              <circle cx="24.5" cy="18" r="1.8" fill="#141013" />
              <path
                d="M19 22c2 1.8 4 1.8 6 0"
                fill="none"
                stroke="#fff1cf"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="meta">
            <b>Workers</b>
            <em className="lv">Lv 0/12</em>
            <small />
          </span>
        </button>

        <button data-u="eff" type="button">
          <span className="art art-eff">
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              <path
                d="M9 28l3-14 6 6 4-9 4 9 6-6 3 14z"
                fill="#ffd23e"
                stroke="#8f5800"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <rect x="9" y="30" width="26" height="5" rx="2.5" fill="#d97a26" />
              <circle cx="22" cy="21" r="2.6" fill="#ff5436" />
            </svg>
          </span>
          <span className="meta">
            <b>Worker skill</b>
            <em className="lv">Lv 0/6</em>
            <small />
          </span>
        </button>
      </div>

      <div id="joy">
        <div id="joybase">
          <div id="knob" />
        </div>
      </div>

      <div id="context-lost" hidden>
        <div className="card">
          <h2>Graphics paused</h2>
          <p>Waiting for WebGL graphics context to restore...</p>
        </div>
      </div>
    </>
  );
}
