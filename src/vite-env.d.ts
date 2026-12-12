/// <reference types="vite/client" />

declare module 'virtual:photo-manifest' {
  export type PhotoCategory = 'wall' | 'daily' | 'travel' | 'work' | 'album';

  export interface DiscoveredPhoto {
    url: string;
    filename: string;
    category: PhotoCategory;
    publicSafe: boolean;
  }

  export interface PhotoManifest {
    photos: Record<PhotoCategory, DiscoveredPhoto[]>;
    hasBgm: boolean;
  }

  export const photoManifest: PhotoManifest;
  export default photoManifest;
}
