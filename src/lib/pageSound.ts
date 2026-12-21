import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useSettings } from '@/store/settings';

/**
 * The paper sound for a page turn. It is a short file made by scripts/make-page-sound.mjs, so there is nothing to license.
 * One player is made on first use and rewound for each turn, which is cheaper than a new player per page. It mixes with
 * whatever the person is already listening to instead of pausing it, and it follows the phone's silent switch.
 * Off in Settings, it never loads at all.
 */
let player: AudioPlayer | null = null;
let failed = false;

export function playPageTurn() {
  if (failed || !useSettings.getState().pageSound) return;
  try {
    if (!player) {
      player = createAudioPlayer(require('../../assets/sounds/page-turn.wav'));
      player.volume = 0.7;
    }
    player.seekTo(0);
    player.play();
  } catch {
    // No sound is better than a crash on a page turn.
    failed = true;
  }
}
