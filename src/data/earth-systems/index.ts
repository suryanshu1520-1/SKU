import phase0Raw from './phase0-physics.json';
import phase1Raw from './phase1-oceans.json';
import phase2Raw from './phase2-asia-relief.json';
import phase3Raw from './phase3-asia-basins.json';
import phase4Raw from './phase4-south-asia-dossiers.json';

import type {
  CausalEdge,
  CountryCausalDossier,
  EarthSystemLayer,
  EarthSystemsManifestModule,
  HistoricalAnchor,
  SpatialFeature,
} from '../../types/earthSystems';

export const PHASE0_PHYSICS_MODULE = phase0Raw as EarthSystemsManifestModule;
export const PHASE1_OCEANS_MODULE = phase1Raw as EarthSystemsManifestModule;
export const PHASE2_ASIA_RELIEF_MODULE = phase2Raw as EarthSystemsManifestModule;
export const PHASE3_ASIA_BASINS_MODULE = phase3Raw as EarthSystemsManifestModule;
export const PHASE4_SOUTH_ASIA_DOSSIERS_MODULE = phase4Raw as EarthSystemsManifestModule;

export const ALL_EARTH_MODULES: readonly EarthSystemsManifestModule[] = [
  PHASE0_PHYSICS_MODULE,
  PHASE1_OCEANS_MODULE,
  PHASE2_ASIA_RELIEF_MODULE,
  PHASE3_ASIA_BASINS_MODULE,
  PHASE4_SOUTH_ASIA_DOSSIERS_MODULE,
];

export const FEATURE_REGISTRY: Readonly<Record<string, SpatialFeature>> = Object.fromEntries(
  ALL_EARTH_MODULES.flatMap((mod) => mod.features.map((feat) => [feat.id, feat]))
);

export const FEATURE_MODULE_MAP: Readonly<Record<string, EarthSystemsManifestModule>> =
  Object.fromEntries(
    ALL_EARTH_MODULES.flatMap((mod) => mod.features.map((feat) => [feat.id, mod]))
  );

export const HISTORICAL_ANCHOR_REGISTRY: Readonly<Record<string, HistoricalAnchor>> =
  Object.fromEntries(
    ALL_EARTH_MODULES.flatMap((mod) =>
      mod.historical_anchors.map((anchor) => [anchor.id, anchor])
    )
  );

export const COUNTRY_DOSSIER_REGISTRY: Readonly<Record<string, CountryCausalDossier>> =
  Object.fromEntries(
    ALL_EARTH_MODULES.flatMap((mod) =>
      (mod.country_dossiers ?? []).map((dossier) => [dossier.iso3, dossier])
    )
  );

export const CAUSAL_EDGE_LIST: readonly CausalEdge[] = ALL_EARTH_MODULES.flatMap(
  (mod) => mod.causal_edges
);

export function getFeatureById(id: string): SpatialFeature | undefined {
  return FEATURE_REGISTRY[id];
}

export function getHistoricalAnchorById(id: string): HistoricalAnchor | undefined {
  return HISTORICAL_ANCHOR_REGISTRY[id];
}

export function getCountryDossierByIso3(iso3: string): CountryCausalDossier | undefined {
  return COUNTRY_DOSSIER_REGISTRY[iso3.toUpperCase()];
}

export function getFeaturesByLayer(layer: EarthSystemLayer): SpatialFeature[] {
  return Object.values(FEATURE_REGISTRY).filter((feat) => feat.layer === layer);
}

export function getRiverTributaries(parentRiverId: string): SpatialFeature[] {
  return Object.values(FEATURE_REGISTRY).filter(
    (feat) =>
      feat.layer === 'rivers_basins' &&
      feat.physical_metrics?.parent_river_id === parentRiverId
  );
}

export function getBasinRivers(basinId: string): SpatialFeature[] {
  return Object.values(FEATURE_REGISTRY).filter(
    (feat) =>
      feat.layer === 'rivers_basins' &&
      feat.physical_metrics?.basin_id === basinId
  );
}

/**
 * Computes the directed/undirected causal subgraph connected to a given node ID
 * (SpatialFeature.id or HistoricalAnchor.id) up to `maxHops` hops (default 2).
 */
export function getCausalSubgraph(
  rootId: string,
  maxHops = 2
): {
  nodeIds: string[];
  edges: CausalEdge[];
} {
  const visited = new Set<string>([rootId]);
  const collectedEdges: CausalEdge[] = [];
  const edgeKeys = new Set<string>();

  // Seed direct links from HistoricalAnchor.linked_feature_ids or parent_river_id
  const anchor = HISTORICAL_ANCHOR_REGISTRY[rootId];
  if (anchor) {
    for (const fid of anchor.linked_feature_ids) {
      visited.add(fid);
    }
  }
  const feature = FEATURE_REGISTRY[rootId];
  if (feature?.physical_metrics?.parent_river_id) {
    visited.add(feature.physical_metrics.parent_river_id);
  }
  if (feature?.layer === 'rivers_basins') {
    for (const trib of getRiverTributaries(rootId)) {
      visited.add(trib.id);
    }
  }

  let frontier = new Set<string>(visited);
  for (let hop = 0; hop < maxHops; hop++) {
    const nextFrontier = new Set<string>();
    for (const edge of CAUSAL_EDGE_LIST) {
      if (frontier.has(edge.source) || frontier.has(edge.target)) {
        const key = `${edge.source}::${edge.relation}::${edge.target}`;
        if (!edgeKeys.has(key)) {
          edgeKeys.add(key);
          collectedEdges.push(edge);
        }
        if (!visited.has(edge.source)) {
          visited.add(edge.source);
          nextFrontier.add(edge.source);
        }
        if (!visited.has(edge.target)) {
          visited.add(edge.target);
          nextFrontier.add(edge.target);
        }
      }
    }
    if (nextFrontier.size === 0) break;
    frontier = nextFrontier;
  }

  return {
    nodeIds: Array.from(visited),
    edges: collectedEdges,
  };
}
