export interface RoutePoint { id: string; lat: number; lng: number; label?: string }
export interface RouteMapProps {
  /** The path, in order. */
  path: RoutePoint[];
  /** Fuel stops, shown apart from the path. */
  fuel: RoutePoint[];
  height: number;
}
