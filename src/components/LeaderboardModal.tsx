import type { User } from 'firebase/auth';
import { LogIn, LogOut, Trophy, X } from 'lucide-react';
import type { LeaderboardRecord } from '../lib/firebase.ts';

interface LeaderboardModalProps {
  open: boolean;
  user: User | null;
  authReady: boolean;
  records: LeaderboardRecord[];
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

export function LeaderboardModal({
  open,
  user,
  authReady,
  records,
  loading,
  error,
  onClose,
  onSignIn,
  onSignOut,
  onSyncNow,
}: LeaderboardModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-slate-900 border-2 border-slate-700 text-slate-100 shadow-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-extrabold text-white">
              Cloud Save & Leaderboard
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
            aria-label="Close leaderboard"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account Section */}
        <div className="mt-4 p-4 rounded-xl bg-slate-800/80 border border-slate-700 flex flex-wrap items-center justify-between gap-3">
          {!authReady ? (
            <span className="text-xs text-slate-400">Checking account...</span>
          ) : user ? (
            <>
              <div>
                <p className="text-sm font-bold text-white">{user.displayName || 'Hustle Player'}</p>
                <p className="text-xs text-emerald-400">Cloud sync enabled</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="px-3 py-2 rounded-lg bg-emerald-400 text-slate-950 text-xs font-bold hover:bg-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sync Save
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-3 py-2 rounded-lg bg-slate-700 text-slate-200 text-xs font-bold hover:bg-slate-600 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-sm font-bold text-white">Local Save Active</p>
                <p className="text-xs text-slate-400">Sign in to back up progress and join the leaderboard</p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold hover:bg-amber-300 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In with Google</span>
              </button>
            </>
          )}
        </div>

        {/* Leaderboard List */}
        <div className="mt-5">
          <h3 className="text-xs font-bold text-slate-400 mb-2.5">Top Hustlers</h3>
          {error && (
            <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800/50 rounded-lg p-3 mb-3">
              {error}
            </p>
          )}
          {loading ? (
            <p className="text-sm text-slate-400 py-4 text-center">Loading scores...</p>
          ) : records.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">
              No cloud scores yet. Sign in and finish a job to post your score!
            </p>
          ) : (
            <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
              {records.map((rec, idx) => (
                <div
                  key={rec.uid}
                  className={`flex items-center justify-between px-4 py-2.5 text-sm ${
                    user?.uid === rec.uid ? 'bg-amber-500/10' : 'bg-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num text-xs font-bold text-slate-400 w-5">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-white truncate">{rec.displayName}</span>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {rec.jobsCompleted} jobs
                    </span>
                  </div>
                  <span className="font-mono-num font-bold text-amber-400">
                    ${rec.bestScore}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
