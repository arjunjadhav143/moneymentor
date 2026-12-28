-- =============================================================================
-- Money Mentor CRM — Atomic Financial Import Commit RPC
-- File: 20261229_financial_import_commit_rpc.sql
-- Date: 2026-12-29
--
-- Prerequisites:
--   * 20261228_financial_crm_schema_improvements.sql applied and verified.
--   * Called ONLY by the server-side Netlify Function `financial-import-commit`
--     using SUPABASE_SERVICE_ROLE_KEY after verifying Auth JWT & role.
--
-- Guarantees:
--   * Entire import job commits atomically or rolls back completely.
--   * Strict matching order: UUID -> UCC -> PAN -> unique (folio_base, AMC).
--   * NEVER matches a client on name alone.
--   * Refuses commit if unresolved AMBIGUOUS / INVALID rows exist.
--   * Logs summary counts only in audit_logs (no raw PII).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.commit_financial_import_job(
  p_import_job_id uuid,
  p_actor_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job public.import_jobs%ROWTYPE;
  v_rec public.import_records%ROWTYPE;
  v_format text;
  v_client_id uuid;
  v_match_method text;
  v_candidate_ids uuid[];
  v_candidate_count integer;
  v_pan text;
  v_ucc text;
  v_amc text;
  v_folio_base text;
  v_as_of_date date;
  v_import_key text;
  v_entity_id uuid;
  v_entity_type text;
  v_unresolved_count integer := 0;
  v_processed_count integer := 0;
  v_clients_created integer := 0;
  v_clients_updated integer := 0;
  v_investments_upserted integer := 0;
  v_aum_upserted integer := 0;
  v_norm jsonb;
BEGIN
  -- 1. Lock import job row to prevent concurrent double-commits
  SELECT * INTO v_job
  FROM public.import_jobs
  WHERE id = p_import_job_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'IMPORT_JOB_NOT_FOUND: %', p_import_job_id;
  END IF;

  IF v_job.status = 'Success' THEN
    RAISE EXCEPTION 'IMPORT_JOB_ALREADY_COMMITTED: %', p_import_job_id;
  END IF;

  IF v_job.status NOT IN ('Running', 'Failed') THEN
    RAISE EXCEPTION 'IMPORT_JOB_NOT_COMMITTABLE_STATUS: %', v_job.status;
  END IF;

  -- 2. Block commit if any staging row is INVALID or unresolved AMBIGUOUS
  SELECT count(*) INTO v_unresolved_count
  FROM public.import_records
  WHERE import_job_id = p_import_job_id
    AND match_status IN ('INVALID', 'AMBIGUOUS');

  IF v_unresolved_count > 0 THEN
    RAISE EXCEPTION 'UNRESOLVED_IMPORT_ROWS: % invalid or ambiguous row(s) must be resolved before commit', v_unresolved_count;
  END IF;

  -- 3. Process staged records atomically in source row order
  FOR v_rec IN
    SELECT *
    FROM public.import_records
    WHERE import_job_id = p_import_job_id
      AND match_status IN ('PENDING', 'NEW_CLIENT', 'MATCHED_CLIENT')
    ORDER BY source_row_number ASC
  LOOP
    v_norm := COALESCE(v_rec.normalized_data, '{}'::jsonb);
    v_format := COALESCE(v_norm->>'format', '');
    v_client_id := v_rec.matched_client_id;
    v_match_method := v_rec.match_method;
    v_entity_id := NULL;
    v_entity_type := NULL;

    -- -------------------------------------------------------------------------
    -- Client matching order: UUID -> UCC -> PAN -> unique (folio_base, AMC)
    -- Never matches by client name alone.
    -- -------------------------------------------------------------------------
    IF v_client_id IS NOT NULL THEN
      -- Pre-matched explicitly (UUID or manual advisor selection)
      v_match_method := COALESCE(v_match_method, 'MANUAL');
    ELSE
      v_ucc := NULLIF(upper(btrim(COALESCE(v_norm->>'client_ucc', v_norm->'client'->>'client_ucc', ''))), '');
      v_pan := NULLIF(upper(btrim(COALESCE(v_norm->'client'->>'pan', ''))), '');

      -- Step 2: Client UCC
      IF v_ucc IS NOT NULL THEN
        SELECT array_agg(id) INTO v_candidate_ids
        FROM public.clients
        WHERE upper(btrim(client_ucc)) = v_ucc;

        v_candidate_count := COALESCE(array_length(v_candidate_ids, 1), 0);
        IF v_candidate_count = 1 THEN
          v_client_id := v_candidate_ids[1];
          v_match_method := 'UCC';
        ELSIF v_candidate_count > 1 THEN
          UPDATE public.import_records
          SET match_status = 'AMBIGUOUS',
              candidate_client_ids = v_candidate_ids
          WHERE id = v_rec.id;
          RAISE EXCEPTION 'AMBIGUOUS_UCC_MATCH: row % matched % clients', v_rec.source_row_number, v_candidate_count;
        END IF;
      END IF;

      -- Step 3: Valid PAN
      IF v_client_id IS NULL AND v_pan IS NOT NULL THEN
        SELECT id INTO v_client_id
        FROM public.clients
        WHERE upper(btrim(pan)) = v_pan;

        IF v_client_id IS NOT NULL THEN
          v_match_method := 'PAN';
        END IF;
      END IF;

      -- Step 4: Unique (folio_base, AMC) fallback for PDF folios without PAN/UCC
      IF v_client_id IS NULL AND v_format = 'NJ_LIVE_FOLIO_PDF' THEN
        v_folio_base := NULLIF(upper(btrim(COALESCE(v_norm->>'folio_base', ''))), '');
        v_amc := NULLIF(upper(btrim(COALESCE(v_norm->>'amc', ''))), '');

        IF v_folio_base IS NOT NULL AND v_amc IS NOT NULL THEN
          SELECT array_agg(DISTINCT client_id) INTO v_candidate_ids
          FROM public.client_investments
          WHERE folio_base = v_folio_base
            AND upper(btrim(COALESCE(amc, ''))) = v_amc;

          v_candidate_count := COALESCE(array_length(v_candidate_ids, 1), 0);
          IF v_candidate_count = 1 THEN
            v_client_id := v_candidate_ids[1];
            v_match_method := 'FOLIO';
          ELSIF v_candidate_count > 1 THEN
            UPDATE public.import_records
            SET match_status = 'AMBIGUOUS',
                candidate_client_ids = v_candidate_ids
            WHERE id = v_rec.id;
            RAISE EXCEPTION 'AMBIGUOUS_FOLIO_MATCH: row % matched % clients', v_rec.source_row_number, v_candidate_count;
          END IF;
        END IF;
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- Format A: RTA_CLIENT_DETAILS (creates/updates clients + child records)
    -- -------------------------------------------------------------------------
    IF v_format = 'RTA_CLIENT_DETAILS' THEN
      IF v_client_id IS NULL THEN
        IF v_pan IS NULL THEN
          RAISE EXCEPTION 'MISSING_PAN_FOR_NEW_CLIENT: row %', v_rec.source_row_number;
        END IF;

        INSERT INTO public.clients (
          full_name,
          mobile,
          email,
          pan,
          dob,
          city,
          status,
          partner_name,
          phone_off,
          phone_res,
          occupation,
          mode_of_holding,
          guardian_dob,
          source_type,
          import_source,
          last_imported_at
        ) VALUES (
          COALESCE(NULLIF(btrim(v_norm->'client'->>'full_name'), ''), 'Unnamed Client'),
          NULLIF(btrim(v_norm->'client'->>'mobile'), ''),
          NULLIF(lower(btrim(v_norm->'client'->>'email')), ''),
          v_pan,
          NULLIF(v_norm->'client'->>'dob', '')::date,
          NULLIF(btrim(v_norm->'client'->>'city'), ''),
          'Active',
          NULLIF(btrim(v_norm->'client'->>'partner_name'), ''),
          NULLIF(btrim(v_norm->'client'->>'phone_off'), ''),
          NULLIF(btrim(v_norm->'client'->>'phone_res'), ''),
          NULLIF(btrim(v_norm->'client'->>'occupation'), ''),
          NULLIF(btrim(v_norm->'client'->>'mode_of_holding'), ''),
          NULLIF(v_norm->'client'->>'guardian_dob', '')::date,
          'import',
          v_job.source_type,
          now()
        )
        RETURNING id INTO v_client_id;

        v_match_method := 'NEW_CLIENT';
        v_clients_created := v_clients_created + 1;
      ELSE
        -- Non-destructive fill: only update NULL fields unless explicitly overridden
        UPDATE public.clients
        SET mobile = COALESCE(mobile, NULLIF(btrim(v_norm->'client'->>'mobile'), '')),
            email = COALESCE(email, NULLIF(lower(btrim(v_norm->'client'->>'email')), '')),
            dob = COALESCE(dob, NULLIF(v_norm->'client'->>'dob', '')::date),
            city = COALESCE(city, NULLIF(btrim(v_norm->'client'->>'city'), '')),
            partner_name = COALESCE(partner_name, NULLIF(btrim(v_norm->'client'->>'partner_name'), '')),
            phone_off = COALESCE(phone_off, NULLIF(btrim(v_norm->'client'->>'phone_off'), '')),
            phone_res = COALESCE(phone_res, NULLIF(btrim(v_norm->'client'->>'phone_res'), '')),
            occupation = COALESCE(occupation, NULLIF(btrim(v_norm->'client'->>'occupation'), '')),
            mode_of_holding = COALESCE(mode_of_holding, NULLIF(btrim(v_norm->'client'->>'mode_of_holding'), '')),
            guardian_dob = COALESCE(guardian_dob, NULLIF(v_norm->'client'->>'guardian_dob', '')::date),
            import_source = v_job.source_type,
            last_imported_at = now()
        WHERE id = v_client_id;

        v_clients_updated := v_clients_updated + 1;
      END IF;

      -- Address (deduplicated; primary only if client has no primary yet)
      IF v_norm->'address' IS NOT NULL AND jsonb_typeof(v_norm->'address') = 'object' THEN
        IF NOT EXISTS (
          SELECT 1 FROM public.client_addresses
          WHERE client_id = v_client_id
            AND upper(btrim(address_line)) = upper(btrim(v_norm->'address'->>'address_line'))
            AND COALESCE(btrim(pin_code), '') = COALESCE(btrim(v_norm->'address'->>'pin_code'), '')
        ) THEN
          INSERT INTO public.client_addresses (
            client_id, address_line, city, pin_code, state, country,
            address_type, is_primary, source_import_record_id
          ) VALUES (
            v_client_id,
            v_norm->'address'->>'address_line',
            NULLIF(v_norm->'address'->>'city', ''),
            NULLIF(v_norm->'address'->>'pin_code', ''),
            NULLIF(v_norm->'address'->>'state', ''),
            NULLIF(v_norm->'address'->>'country', ''),
            COALESCE(NULLIF(v_norm->'address'->>'address_type', ''), 'RESIDENTIAL'),
            NOT EXISTS (SELECT 1 FROM public.client_addresses WHERE client_id = v_client_id AND is_primary = true),
            v_rec.id
          );
        END IF;
      END IF;

      -- Bank account (deduplicated by account_number + IFSC)
      IF v_norm->'bank' IS NOT NULL AND jsonb_typeof(v_norm->'bank') = 'object' THEN
        IF NOT EXISTS (
          SELECT 1 FROM public.client_bank_accounts
          WHERE client_id = v_client_id
            AND upper(btrim(account_number)) = upper(btrim(v_norm->'bank'->>'account_number'))
            AND COALESCE(upper(btrim(ifsc_code)), '') = COALESCE(upper(btrim(v_norm->'bank'->>'ifsc_code')), '')
        ) THEN
          INSERT INTO public.client_bank_accounts (
            client_id, account_number, bank_name, branch_name, bank_address,
            account_type, ifsc_code, is_primary, source_import_record_id
          ) VALUES (
            v_client_id,
            v_norm->'bank'->>'account_number',
            NULLIF(v_norm->'bank'->>'bank_name', ''),
            NULLIF(v_norm->'bank'->>'branch_name', ''),
            NULLIF(v_norm->'bank'->>'bank_address', ''),
            NULLIF(v_norm->'bank'->>'account_type', ''),
            NULLIF(upper(btrim(v_norm->'bank'->>'ifsc_code')), ''),
            NOT EXISTS (SELECT 1 FROM public.client_bank_accounts WHERE client_id = v_client_id AND is_primary = true),
            v_rec.id
          );
        END IF;
      END IF;

      -- Nominee (deduplicated by name + relationship)
      IF v_norm->'nominee' IS NOT NULL AND jsonb_typeof(v_norm->'nominee') = 'object' THEN
        IF NOT EXISTS (
          SELECT 1 FROM public.client_nominees
          WHERE client_id = v_client_id
            AND upper(btrim(full_name)) = upper(btrim(v_norm->'nominee'->>'full_name'))
            AND COALESCE(upper(btrim(relationship_to_investor)), '') = COALESCE(upper(btrim(v_norm->'nominee'->>'relationship_to_investor')), '')
        ) THEN
          INSERT INTO public.client_nominees (
            client_id, full_name, relationship_to_investor,
            allocation_percent, nominee_order, source_import_record_id
          ) VALUES (
            v_client_id,
            v_norm->'nominee'->>'full_name',
            NULLIF(v_norm->'nominee'->>'relationship_to_investor', ''),
            NULLIF(v_norm->'nominee'->>'allocation_percent', '')::numeric,
            COALESCE(NULLIF(v_norm->'nominee'->>'nominee_order', '')::smallint, 1),
            v_rec.id
          );
        END IF;
      END IF;

      -- Folio placeholder link (enables PDF folio_base + AMC lookup later)
      IF v_norm->'folio' IS NOT NULL AND jsonb_typeof(v_norm->'folio') = 'object' THEN
        v_folio_base := NULLIF(upper(btrim(COALESCE(v_norm->'folio'->>'folio_base', ''))), '');
        v_amc := NULLIF(btrim(COALESCE(v_norm->'folio'->>'amc', '')), '');
        v_import_key := concat_ws('|', v_client_id::text, upper(COALESCE(v_amc, '')), COALESCE(v_folio_base, ''), '', '', '1900-01-01');

        INSERT INTO public.client_investments (
          client_id, amc, folio_number, bo_id, partner_name, import_key, source_import_record_id
        ) VALUES (
          v_client_id,
          v_amc,
          v_norm->'folio'->>'folio_number',
          NULLIF(v_norm->'folio'->>'bo_id', ''),
          NULLIF(v_norm->'client'->>'partner_name', ''),
          v_import_key,
          v_rec.id
        )
        ON CONFLICT (import_key) WHERE import_key IS NOT NULL AND btrim(import_key) <> ''
        DO UPDATE SET
          bo_id = COALESCE(EXCLUDED.bo_id, public.client_investments.bo_id),
          source_import_record_id = EXCLUDED.source_import_record_id
        RETURNING id INTO v_entity_id;

        v_entity_type := 'client_investments';
        v_investments_upserted := v_investments_upserted + 1;
      ELSE
        v_entity_id := v_client_id;
        v_entity_type := 'clients';
      END IF;

    -- -------------------------------------------------------------------------
    -- Format B: NJ_LIVE_FOLIO_PDF (scheme-level holdings + UCC backfill)
    -- -------------------------------------------------------------------------
    ELSIF v_format = 'NJ_LIVE_FOLIO_PDF' THEN
      IF v_client_id IS NULL THEN
        RAISE EXCEPTION 'UNMATCHED_PDF_FOLIO: row % has no matched client (UCC/PAN/FOLIO)', v_rec.source_row_number;
      END IF;

      -- Backfill client_ucc only if currently NULL
      v_ucc := NULLIF(upper(btrim(COALESCE(v_norm->>'client_ucc', ''))), '');
      IF v_ucc IS NOT NULL THEN
        UPDATE public.clients
        SET client_ucc = COALESCE(client_ucc, v_ucc),
            last_imported_at = now()
        WHERE id = v_client_id;
      END IF;

      v_as_of_date := NULLIF(v_norm->>'as_of_date', '')::date;
      v_amc := NULLIF(btrim(COALESCE(v_norm->>'amc', '')), '');
      v_folio_base := NULLIF(upper(btrim(COALESCE(v_norm->>'folio_base', ''))), '');
      v_import_key := concat_ws(
        '|',
        v_client_id::text,
        upper(COALESCE(v_amc, '')),
        COALESCE(v_folio_base, ''),
        upper(COALESCE(btrim(v_norm->>'scheme'), '')),
        upper(COALESCE(btrim(v_norm->>'scheme_option'), '')),
        COALESCE(v_as_of_date::text, '1900-01-01')
      );

      INSERT INTO public.client_investments (
        client_id, partner_name, client_ucc, folio_number, folio_status,
        amc, scheme, scheme_option, balance_units, current_value,
        as_of_date, import_key, source_import_record_id
      ) VALUES (
        v_client_id,
        NULLIF(v_norm->>'partner_name', ''),
        v_ucc,
        v_norm->>'folio_number',
        NULLIF(v_norm->>'folio_status', ''),
        v_amc,
        NULLIF(v_norm->>'scheme', ''),
        NULLIF(v_norm->>'scheme_option', ''),
        NULLIF(v_norm->>'balance_units', '')::numeric,
        NULLIF(v_norm->>'current_value', '')::numeric,
        v_as_of_date,
        v_import_key,
        v_rec.id
      )
      ON CONFLICT (import_key) WHERE import_key IS NOT NULL AND btrim(import_key) <> ''
      DO UPDATE SET
        client_ucc = COALESCE(EXCLUDED.client_ucc, public.client_investments.client_ucc),
        folio_status = COALESCE(EXCLUDED.folio_status, public.client_investments.folio_status),
        balance_units = EXCLUDED.balance_units,
        current_value = EXCLUDED.current_value,
        source_import_record_id = EXCLUDED.source_import_record_id
      RETURNING id INTO v_entity_id;

      v_entity_type := 'client_investments';
      v_investments_upserted := v_investments_upserted + 1;

    -- -------------------------------------------------------------------------
    -- Format C: NJ_AUM_SUMMARY (requires explicit pre-confirmed client match)
    -- -------------------------------------------------------------------------
    ELSIF v_format = 'NJ_AUM_SUMMARY' THEN
      IF v_client_id IS NULL THEN
        RAISE EXCEPTION 'MANUAL_MATCH_REQUIRED_AUM: row % requires explicit client confirmation', v_rec.source_row_number;
      END IF;

      v_as_of_date := COALESCE(NULLIF(v_norm->>'as_of_date', '')::date, CURRENT_DATE);

      INSERT INTO public.client_aum_snapshots (
        client_id, as_of_date, partner_name,
        equity_value, debt_value, hybrid_value, total_value,
        source_import_record_id
      ) VALUES (
        v_client_id,
        v_as_of_date,
        NULLIF(v_norm->>'partner_name', ''),
        COALESCE(NULLIF(v_norm->>'equity_value', '')::numeric, 0),
        COALESCE(NULLIF(v_norm->>'debt_value', '')::numeric, 0),
        COALESCE(NULLIF(v_norm->>'hybrid_value', '')::numeric, 0),
        COALESCE(NULLIF(v_norm->>'total_value', '')::numeric, 0),
        v_rec.id
      )
      ON CONFLICT (client_id, as_of_date)
      DO UPDATE SET
        partner_name = COALESCE(EXCLUDED.partner_name, public.client_aum_snapshots.partner_name),
        equity_value = EXCLUDED.equity_value,
        debt_value = EXCLUDED.debt_value,
        hybrid_value = EXCLUDED.hybrid_value,
        total_value = EXCLUDED.total_value,
        source_import_record_id = EXCLUDED.source_import_record_id
      RETURNING id INTO v_entity_id;

      v_entity_type := 'client_aum_snapshots';
      v_aum_upserted := v_aum_upserted + 1;

    ELSE
      RAISE EXCEPTION 'UNSUPPORTED_IMPORT_FORMAT: row % (%)', v_rec.source_row_number, v_format;
    END IF;

    -- Mark record imported with audit traceability
    UPDATE public.import_records
    SET match_status = 'IMPORTED',
        match_method = v_match_method,
        matched_client_id = v_client_id,
        imported_entity_type = v_entity_type,
        imported_entity_id = v_entity_id,
        reviewed_by = COALESCE(reviewed_by, p_actor_user_id),
        reviewed_at = COALESCE(reviewed_at, now())
    WHERE id = v_rec.id;

    v_processed_count := v_processed_count + 1;
  END LOOP;

  -- 4. Update import job status
  UPDATE public.import_jobs
  SET status = 'Success',
      successful_rows = v_processed_count,
      failed_rows = 0,
      confirmed_at = now(),
      completed_at = now(),
      error_summary = NULL
  WHERE id = p_import_job_id;

  -- 5. Audit log (counts only — zero PII)
  INSERT INTO public.audit_logs (user_id, action, entity, entity_id, metadata)
  VALUES (
    p_actor_user_id,
    'FINANCIAL_IMPORT_COMMIT',
    'import_jobs',
    p_import_job_id,
    jsonb_build_object(
      'processed_rows', v_processed_count,
      'clients_created', v_clients_created,
      'clients_updated', v_clients_updated,
      'investments_upserted', v_investments_upserted,
      'aum_snapshots_upserted', v_aum_upserted
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'import_job_id', p_import_job_id,
    'processed_rows', v_processed_count,
    'clients_created', v_clients_created,
    'clients_updated', v_clients_updated,
    'investments_upserted', v_investments_upserted,
    'aum_snapshots_upserted', v_aum_upserted
  );
END;
$$;

-- Restrict execution strictly to server-side service_role (Netlify Function)
REVOKE ALL ON FUNCTION public.commit_financial_import_job(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_financial_import_job(uuid, uuid) TO service_role;