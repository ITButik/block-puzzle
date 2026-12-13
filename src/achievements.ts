// Badges the player can earn. Checked after games/moves; new ones show a small pop-up.
import { profile, saveProfile, totalLevelStars } from './profile';

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  icon: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_clear', name: 'First Clear', desc: 'Clear your first line', icon: '✨' },
  { id: 'double', name: 'Double Trouble', desc: 'Clear 2 lines at once', icon: '✌️' },
  { id: 'triple', name: 'Hat Trick', desc: 'Clear 3 lines at once', icon: '🎩' },
  { id: 'quad', name: 'Line Master', desc: 'Clear 4 or more lines at once', icon: '👑' },
  { id: 'combo3', name: 'On Fire', desc: 'Reach a Combo ×3', icon: '🔥' },
  { id: 'combo5', name: 'Unstoppable', desc: 'Reach a Combo ×5', icon: '⚡' },
  { id: 'combo8', name: 'Combo Legend', desc: 'Reach a Combo ×8', icon: '🌟' },
  { id: 'score500', name: 'Getting Good', desc: 'Score 500 in one Classic game', icon: '🥉' },
  { id: 'score1500', name: 'Block Expert', desc: 'Score 1,500 in one Classic game', icon: '🥈' },
  { id: 'score4000', name: 'Block Champion', desc: 'Score 4,000 in one Classic game', icon: '🥇' },
  { id: 'hard1000', name: 'Hardcore', desc: 'Score 1,000 on Hard', icon: '💪' },
  { id: 'theme_ice', name: 'Ice Explorer', desc: 'Reach the Ice theme', icon: '❄️' },
  { id: 'theme_lava', name: 'Fire Walker', desc: 'Reach the Lava theme', icon: '🌋' },
  { id: 'theme_galaxy', name: 'Space Traveller', desc: 'Reach the Galaxy theme', icon: '🪐' },
  { id: 'theme_gold', name: 'Treasure Hunter', desc: 'Reach the Gold theme', icon: '💰' },
  { id: 'level1', name: 'Adventurer', desc: 'Complete your first Adventure level', icon: '🗺️' },
  { id: 'perfect', name: 'Perfect!', desc: 'Get 3 stars on a level', icon: '⭐' },
  { id: 'world1', name: 'World Conqueror', desc: 'Complete all 20 levels of a world', icon: '🏰' },
  { id: 'stars100', name: 'Star Collector', desc: 'Earn 100 level stars', icon: '🌠' },
  { id: 'adventure', name: 'Legend', desc: 'Complete all 100 Adventure levels', icon: '🏆' },
  { id: 'daily1', name: 'Daily Player', desc: 'Complete a Daily Challenge', icon: '📅' },
  { id: 'daily10', name: 'Daily Devotee', desc: 'Complete 10 Daily Challenges', icon: '🗓️' },
  { id: 'streak7', name: 'One Week Strong', desc: 'Play 7 days in a row', icon: '🔥' },
  { id: 'games50', name: 'Dedicated', desc: 'Play 50 games', icon: '🎮' },
];

/** Unlocks an achievement. Returns it if it is new (so the caller can show a pop-up). */
export function award(id: string): Achievement | null {
  if (profile.achievements.includes(id)) return null;
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return null;
  profile.achievements.push(id);
  saveProfile();
  return a;
}

/** Checks the "total" style achievements that depend on saved stats. */
export function checkProfileAchievements(): Achievement[] {
  const out: (Achievement | null)[] = [];
  const s = profile.stats;
  if (s.gamesPlayed >= 50) out.push(award('games50'));
  if (s.dailyDone >= 1) out.push(award('daily1'));
  if (s.dailyDone >= 10) out.push(award('daily10'));
  if (s.bestStreak >= 7) out.push(award('streak7'));
  const stars = profile.levelStars;
  if (stars.some((x) => x > 0)) out.push(award('level1'));
  if (stars.some((x) => x === 3)) out.push(award('perfect'));
  for (let w = 0; w < 5; w++) {
    let all = true;
    for (let i = 0; i < 20; i++) if (!stars[w * 20 + i]) all = false;
    if (all) out.push(award('world1'));
  }
  if (totalLevelStars() >= 100) out.push(award('stars100'));
  if (stars.filter((x) => x > 0).length >= 100) out.push(award('adventure'));
  return out.filter((a): a is Achievement => a !== null);
}
