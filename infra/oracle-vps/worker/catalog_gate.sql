SELECT
  -- 1. Active DENSO diesel-only parts (DCRI/DCRP/DCRS/DG glow plugs / common rail)
  (SELECT count(*)::int FROM carzbot_v2.part_groups
     WHERE active = TRUE AND (
       id ~* '^denso:(dcri|dcrp|dcrs|dg)'
       OR EXISTS (SELECT 1 FROM carzbot_v2.part_numbers pn
         WHERE pn.part_group_id = part_groups.id AND pn.brand ILIKE 'denso%'
         AND pn.mpn_norm ~* '^(DCRI|DCRP|DCRS|DG)')
       OR category = 'glow_plug'
       OR name_en ~* '(glow plug|common rail|high-pressure pump|pressure control valve)'
     )) AS denso_diesel_active,

  -- 2. Active passenger-car diesel OR LPG/CNG fitments (preserving commercial pickups/vans)
  (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
     JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
     WHERE pg.active = TRUE AND vf.is_egypt_market AND (
       (
         (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* '\m(tdi|bluetdi|gtd|2\.0\s*td|crdi|hdi|bluehdi|buehdi|dci|cdti|d-?4d|diesel|jtd|jtdm|multijet|tdci|sdi|dti|di-d|i-ctdi|i-dtec|ddis)\M'
         AND NOT ((vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* '\m(hilux|hiace|doblo|fiorino|ducato|boxer|jumper|partner|berlingo|kangoo|l200|triton|navara|d-?max|sprinter|crafter|transporter|caddy|master|trafic|movano|vivaro)\M')
       )
       OR (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* '\m(lpg|cng|bi[\s-]?fuel|bifuel|gpl|natural\s*power|ecofuel|tgi|g-?tec|g-?tron|multifuel)\M'
     )) AS diesel_or_lpg_fits,

  -- 3. Active non-Egypt European body styles on passenger cars
  (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
     JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
     WHERE pg.active = TRUE
       AND vf.model_en ~* '\m(suv\s*van|van|estate|combi|kombi|avant|variant|cabriolet|cabrio|convertible|sportwagon|pick-?up|tourer|touring|break|sw|kasten|box|cargo|allroad|alltrack|sportsvan|megane\s*cc)\M'
       AND NOT (vf.model_en ~* '\m(hilux|hiace|doblo|fiorino|ducato|boxer|jumper|partner|berlingo|kangoo|l200|n300|bolden|vx7)\M')
     ) AS eu_body_style_fits,

  -- 4. Active scraped-footnote 7-digit KYB codes OR misparsed cross-brand models
  (SELECT count(*)::int FROM carzbot_v2.part_groups pg
     WHERE pg.active = TRUE AND (
       EXISTS (
         SELECT 1 FROM carzbot_v2.part_numbers pn
         WHERE pn.part_group_id = pg.id
           AND pn.brand ILIKE 'kyb%'
           AND (pn.mpn_norm ~ '^[0-9]{7}$' OR (pg.category = 'shock_absorber' AND pn.mpn_norm !~ '^[0-9]{6}$'))
           -- Seven digits can denote either a real part number or a scraped footnote.
           -- Permit only these source-backed, single-application records. The raw loader
           -- still rejects every seven-digit candidate pending independent review.
           AND NOT EXISTS (
             SELECT FROM (VALUES
               ('3338001','stellantis:peugeot-301','Front Left',2013,2016,'NFP EC5 1.6 85 kW','47 mm','9819219180','%https://kyb-europe.com/%#page=275 |%','7990736'),
               ('3338000','stellantis:peugeot-301','Front Right',2013,2016,'NFP EC5 1.6 85 kW','47 mm','9819219080','%https://kyb-europe.com/%#page=275 |%','7988519'),
               ('3440062','hyundai-kia:hyundai-tucson-tl','Rear',2016,2019,'G4FD 1.6 97 kW','23.07 in','55311-D3000','%https://kyb-europe.com/%#page=170 |%','14548602'),
               ('3348039','vag:skoda-octavia-a7','Front',2016,2019,'CZDA 1.4 TSI 110 kW','550 mm','5Q0413023FJ','%https://www.winparts.eu/%/p1229927.html |%','14763810')
             ) AS reviewed(mpn,vehicle,axle,y1,y2,engine,dimension,oe,application_link,product_id)
             JOIN carzbot_v2.vehicle_fitments v ON v.vehicle_id=reviewed.vehicle
             WHERE v.part_group_id=pg.id AND v.is_egypt_market
               AND v.year_from=reviewed.y1 AND v.year_to=reviewed.y2 AND v.engine_spec=reviewed.engine
               AND v.shared_number=reviewed.oe AND pn.mpn_norm=reviewed.mpn
               AND pg.id='review:' || reviewed.vehicle || ':' || reviewed.mpn
               AND pg.source_kind='ws2_reverified' AND pg.category='shock_absorber'
               AND pg.safety_sensitive AND pg.position=reviewed.axle AND strpos(pg.specs,reviewed.dimension)>0
               AND pg.source_proof LIKE reviewed.application_link
               AND pg.source_proof LIKE '%https://www.autodoc.co.uk/kyb/' || reviewed.product_id || ' |%'
               AND 1=(SELECT count(*) FROM carzbot_v2.vehicle_fitments other WHERE other.part_group_id=pg.id)
           )
       )
       OR EXISTS (
         SELECT 1 FROM carzbot_v2.vehicle_fitments vf
         WHERE vf.part_group_id = pg.id
           AND (
             (vf.brand_en ILIKE 'skoda' AND vf.model_en ~* 'fortwo|toledo')
             OR (pg.family_slug = 'hyundai-kia' AND vf.brand_en ILIKE 'renault' AND vf.model_en ~* 'twingo')
           )
       )
     )) AS bad_kyb_or_misparsed,

  -- 5. Active spin-on oil filters linked to cartridge-housing engines (Tucson NX4 2021+, Sportage NQ5 2022+)
  --    OR MANN W 610/3 linked to ANY Hyundai/Kia vehicle
  (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
     JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
     WHERE pg.active = TRUE AND (
       (
         EXISTS (
           SELECT 1 FROM carzbot_v2.part_numbers pn
           WHERE pn.part_group_id = pg.id AND pn.mpn_norm IN ('W81180','W6103','W6107','2630035504','2630035505','MD360935')
         )
         AND (
           (vf.brand_en ~* 'hyundai' AND vf.model_en ~* 'tucson' AND (vf.model_en ~* 'nx4' OR COALESCE(vf.year_to, 9999) >= 2021))
           OR (vf.brand_en ~* 'kia' AND vf.model_en ~* 'sportage' AND (vf.model_en ~* 'nq5' OR COALESCE(vf.year_to, 9999) >= 2022))
         )
       )
       OR (
         EXISTS (
           SELECT 1 FROM carzbot_v2.part_numbers pn
           WHERE pn.part_group_id = pg.id AND pn.mpn_norm = 'W6103'
         )
         AND vf.brand_en ~* '(hyundai|kia)'
       )
     )) AS oil_filter_housing_hazard,

  -- 6. Active pre-2016 bounded generations with open-ended year_to IS NULL / >= 2021 / present / +
  (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
     JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
     WHERE pg.active = TRUE
       AND vf.is_egypt_market AND (vf.years_label ~* 'present|\+' OR vf.year_to IS NULL OR vf.year_to >
       CASE
         WHEN vf.model_en ~* 'sportage.*\m(sl|iii)\M' THEN 2015
         WHEN vf.model_en ~* 'sportage.*\m(ql|iv)\M' THEN 2021
         WHEN vf.model_en ~* 'octavia.*\m(a5|ii|1z)\M' THEN 2013
         WHEN vf.model_en ~* 'corolla.*\me120\M' THEN 2007
         WHEN vf.model_en ~* 'corolla.*\m(e140|e150)\M' THEN 2013
         WHEN vf.model_en ~* 'corolla.*\m(e170|e180)\M' THEN 2018
         WHEN vf.model_en ~* 'sunny.*\m(n16|b15)\M' THEN 2012
         WHEN vf.model_en ~* 'elantra.*\m(md|ud|v)\M' THEN 2016
         ELSE 2020
       END)
     AND vf.model_en ~* '(sportage.*\m(sl|iii|ql|iv)\M|tucson.*\m(lm|tl)\M|\mix35\M|octavia.*\m(a5|ii|1z|a7|iii|5e)\M|corolla.*\m(e120|e140|e150|e170|e180)\M|sunny.*\m(n16|b15)\M|elantra.*\m(md|ud|v|ad|hd)\M|cerato.*\m(td|yd|k3|ii|iii)\M|lancer.*\m(cs|cy|vii|viii|shark|puma|booma)\M)') AS generation_bleed_fits,

  -- 7. Active VGV Russian/Cyrillic/GLONASS rows OR safety_sensitive=TRUE on non-safety stickers/bolts/clips
  (SELECT count(*)::int FROM carzbot_v2.part_groups pg
     WHERE pg.active = TRUE AND (
       pg.name_en ~ '[А-Яа-яЁё]' OR pg.name_ar ~ '[А-Яа-яЁё]' OR COALESCE(pg.specs, '') ~ '[А-Яа-яЁё]'
       OR concat_ws(' ',pg.name_en,pg.name_ar,pg.warnings,pg.specs) ~* '(glonass|russian|[А-Яа-яЁё])'
       OR (pg.family_slug = 'vgv' AND pg.safety_sensitive AND pg.name_en ~* '^(bolt|hexagon flange bolt|clip)$')
       OR (pg.family_slug = 'vgv' AND pg.safety_sensitive = TRUE AND pg.name_en ~* '\m(label|sticker|mark|decal|clip|hollow bolt|blanking cap|trim cover|wrench|jack)\M')
     )) AS vgv_russian_or_misflagged_safety,

  -- 8. Active part_groups missing verified_primary or source_proof
  (SELECT count(*)::int FROM carzbot_v2.part_groups pg
     WHERE pg.active = TRUE AND (
       pg.verification_status IS DISTINCT FROM 'verified_primary'
       OR COALESCE(trim(pg.source_proof), '') = ''
     )) AS unverified_or_unproven,

  -- 9. Active PII phone or email leaks
  (SELECT count(*)::int FROM carzbot_v2.part_groups pg
     WHERE pg.active = TRUE AND (
       concat_ws(' ', pg.name_ar, pg.name_en, pg.specs, pg.warnings, pg.source_proof) ~ '(01[0125][0-9]{8}|@)'
     )) AS pii_leaks,
  (SELECT count(*)::int FROM carzbot_v2.part_groups pg
     WHERE pg.active AND (SELECT count(DISTINCT lower(m[1]))
       FROM regexp_matches(pg.source_proof, 'https?://(?:www[.])?([a-z0-9.-]+[.][a-z]{2,})/[^[:space:]]+', 'gi') AS m) < 2
  ) AS missing_independent_source_urls,

  -- 10. Active Agent 6 transitive auto-links (must remain 0 forever)
  (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
     JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
     WHERE pg.active = TRUE AND (vf.fitment_role ~* 'agent[ _-]?6' OR vf.notes ~* '(agent[ _-]?6|Auto-linked bidirectional cross-ref)')) AS agent6_links,

  -- Count only verified groups with local fitments. Front pads must have an explicit axle.
  (SELECT count(*)::int FROM (
    SELECT f.slug
    FROM carzbot_v2.families f
    LEFT JOIN carzbot_v2.part_groups g ON g.family_slug=f.slug AND g.active
      AND g.verification_status='verified_primary' AND btrim(g.source_proof)<>''
      AND g.category NOT IN ('shock_absorber','coil_spring')
      AND EXISTS (SELECT FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id=g.id AND vf.is_egypt_market)
    WHERE f.active GROUP BY f.slug
    HAVING count(g.id)<25 OR count(DISTINCT g.category) FILTER (
      WHERE g.category IN ('oil_filter','air_filter','cabin_filter','spark_plug')
         OR (g.category='brake_pad' AND g.position ~* '\mfront\M')) < 5
  ) AS deficient) AS hollow_families,

  -- Operational floor metrics
  (SELECT count(*)::int FROM carzbot_v2.families WHERE active = TRUE) AS active_families,
  (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles WHERE active = TRUE) AS active_vehicles,
  (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = TRUE) AS active_part_groups
