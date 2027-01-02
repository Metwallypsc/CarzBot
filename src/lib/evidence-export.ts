// Same group-level gap counts in the private inventory and staff export.
// Only static SQL belongs here. Request filters are passed separately as parameters.
export const evidenceExportSql = `WITH applications AS (
        SELECT part_group_id,count(*)::int AS fitments,
          count(*) FILTER(WHERE vehicle_id IS NULL)::int AS missing_vehicle_links,
          count(*) FILTER(WHERE year_from IS NULL OR year_to IS NULL OR year_from>year_to)::int AS unresolved_years,
          count(*) FILTER(WHERE coalesce(btrim(engine_spec),'')='')::int AS missing_engines
        FROM carzbot_v2.vehicle_fitments GROUP BY part_group_id
      ), identifiers AS (
        SELECT part_group_id,count(*) FILTER(WHERE kind='oem' AND btrim(mpn_norm)<>'')::int AS oe_numbers
        FROM carzbot_v2.part_numbers GROUP BY part_group_id
      )
      SELECT q.*,
        g.position,g.specs,g.safety_sensitive,coalesce(i.oe_numbers,0) AS oe_numbers,
        coalesce(a.fitments,0) AS fitments,a.missing_vehicle_links,a.unresolved_years,a.missing_engines
      FROM carzbot_v2.evidence_queue q JOIN carzbot_v2.part_groups g ON g.id=q.id
      LEFT JOIN applications a ON a.part_group_id=q.id
      LEFT JOIN identifiers i ON i.part_group_id=q.id`;
export const evidenceColumns = [
  'id',
  'source_kind',
  'family_slug',
  'category',
  'state',
  'domains',
  'active',
  'codes',
  'vehicles',
  'source_proof',
  'links',
  'reviewed_at',
  'review_refs',
  'position',
  'specs',
  'safety_sensitive',
  'oe_numbers',
  'fitments',
  'missing_vehicle_links',
  'unresolved_years',
  'missing_engines',
  'revision',
] as const;
