import { Injectable } from '@angular/core';

/** The part of the YouTube IFrame API the player uses. */
export interface YoutubePlayer {
  destroy(): void;
  pauseVideo?(): void;
  playVideo?(): void;
  loadVideoById?(id: string): void;
  /** The videos of a playlist and which one plays; empty for a single video. */
  getPlaylist?(): string[] | null | undefined;
  getPlaylistIndex?(): number;
}

export interface YoutubeApi {
  Player: new (
    element: HTMLIFrameElement,
    options: {
      events: {
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YoutubePlayer;
}

/** YT.PlayerState */
export const YT_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

/**
 * onError codes for a video that won't play here: invalid id, removed or private, not allowed
 * outside YouTube. Others (e.g. 153, no referrer) would hit every video.
 */
export const YT_UNPLAYABLE: readonly number[] = [2, 100, 101, 150];

type YoutubeWindow = Window & {
  YT?: YoutubeApi;
  onYouTubeIframeAPIReady?: () => void;
};

/**
 * Loads the YouTube IFrame API (https://www.youtube.com/iframe_api) once, on the first video
 * started. Resolves to undefined when it can't be loaded (blocked, offline).
 */
@Injectable({ providedIn: 'root' })
export class YoutubeApiLoader {
  private ready?: Promise<YoutubeApi | undefined>;

  load(): Promise<YoutubeApi | undefined> {
    this.ready ??= new Promise(resolve => {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        resolve(undefined);
        return;
      }
      const win = window as YoutubeWindow;
      if (win.YT?.Player) {
        resolve(win.YT);
        return;
      }
      const previous = win.onYouTubeIframeAPIReady;
      win.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(win.YT);
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => resolve(undefined);
      document.head.appendChild(script);
    });
    return this.ready;
  }
}
