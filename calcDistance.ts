export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface PetrolPump extends Coordinates {
  id: string;
  name: string;
  brand: "Indian Oil" | "BPCL";
  address: string;
  rating?: number;
  distanceKm: number;
}

export function calculateDistanceKm(
  from: Coordinates,
  to: Coordinates
): number {
  const earthRadiusKm = 6371;
  const latitudeDelta = ((to.latitude - from.latitude) * Math.PI) / 180;
  const longitudeDelta = ((to.longitude - from.longitude) * Math.PI) / 180;
  const fromLatitude = (from.latitude * Math.PI) / 180;
  const toLatitude = (to.latitude * Math.PI) / 180;

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return (
    earthRadiusKm *
    2 *
    Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
}

export function filterPumpsWithinRadius(
  pumps: PetrolPump[],
  userLocation: Coordinates,
  radiusKm: number
): PetrolPump[] {
  return pumps
    .map((pump) => ({
      ...pump,
      distanceKm: calculateDistanceKm(userLocation, pump),
    }))
    .filter((pump) => pump.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}