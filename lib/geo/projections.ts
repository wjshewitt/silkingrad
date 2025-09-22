import proj4 from "proj4";

// EPSG:27700 - British National Grid
// Definition from EPSG registry (transverse Mercator on Airy ellipsoid with Helmert transform)
const EPSG27700 =
  "+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 " +
  "+ellps=airy +towgs84=446.448,-125.157,542.06,0.1502,0.247,0.8421,-20.4894 +units=m +no_defs";

proj4.defs("EPSG:27700", EPSG27700);

export type LngLat = [number, number];

export const toBNG = ([lng, lat]: LngLat) => {
  const [E, N] = proj4("WGS84", "EPSG:27700", [lng, lat]);
  return { E, N };
};

export const fromBNG = (E: number, N: number): LngLat => {
  return proj4("EPSG:27700", "WGS84", [E, N]) as LngLat;
};

// Convert a small delta in meters at current point into lon/lat using BNG as local tangent grid
export const offsetMeters = (
  [lng, lat]: LngLat,
  dE: number,
  dN: number
): LngLat => {
  const { E, N } = toBNG([lng, lat]);
  return fromBNG(E + dE, N + dN);
};
