// This file can be used for shared type definitions.
export interface GeneratedPreset {
  category: string;
  options: string[];
}

export interface Actor {
  id: string;
  name: string;
  avatar: string; // Stored as a data URL
  createdAt?: string;
}
