CREATE OR REPLACE FUNCTION public.approve_quote_options(_quote_id uuid, _approved_by text, _selected uuid[], _fingerprint text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  q public.platform_quotes; sel uuid[] := coalesce(_selected, '{}'); bad int; grp record;
  sub_c bigint := 0; taxable_c bigint := 0; tax_c bigint; disc_c bigint; total_c bigint; dep numeric := 0;
  line record; lines jsonb := '[]'::jsonb; amount_c bigint; included boolean; snapshot jsonb; now_ts timestamptz := now();
  cust_name text; cust_address text;
BEGIN
  IF _approved_by IS NULL OR char_length(btrim(_approved_by)) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'quote_bad_name'; END IF;
  SELECT * INTO q FROM public.platform_quotes WHERE id = _quote_id FOR UPDATE;
  IF NOT FOUND OR q.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'quote_not_found'; END IF;
  IF q.accepted_snapshot IS NOT NULL OR q.status IN ('approved', 'accepted', 'won', 'converted') THEN
    IF q.accepted_snapshot IS NOT NULL AND (SELECT coalesce(array_agg(x ORDER BY x), '{}') FROM jsonb_array_elements_text(q.accepted_snapshot->'selected_option_ids') x)
       = (SELECT coalesce(array_agg(DISTINCT x::text ORDER BY x::text), '{}') FROM unnest(sel) x) THEN
      RETURN jsonb_build_object('status', 'already_approved', 'snapshot', q.accepted_snapshot);
    END IF;
    RAISE EXCEPTION 'quote_already_approved';
  END IF;
  IF q.status IN ('declined', 'expired') THEN RAISE EXCEPTION 'quote_closed'; END IF;
  IF _fingerprint IS DISTINCT FROM public.quote_pricing_fingerprint(q.id) THEN RAISE EXCEPTION 'quote_stale'; END IF;
  SELECT count(*) INTO bad FROM unnest(sel) s WHERE NOT EXISTS (
    SELECT 1 FROM public.platform_quote_line_items l WHERE l.id = s AND l.quote_id = q.id AND l.option_kind <> 'required');
  IF bad > 0 OR cardinality(sel) <> (SELECT count(DISTINCT x) FROM unnest(sel) x) THEN RAISE EXCEPTION 'quote_invalid_option'; END IF;
  FOR grp IN SELECT l.option_group g, count(*) FILTER (WHERE l.id = ANY(sel)) n FROM public.platform_quote_line_items l
             WHERE l.quote_id = q.id AND l.option_kind = 'alternative' GROUP BY l.option_group LOOP
    IF grp.n <> 1 THEN RAISE EXCEPTION 'quote_choose_one'; END IF;
  END LOOP;
  -- Every approval needs some work: required lines or at least one chosen option (all-optional PPS quotes).
  IF NOT EXISTS (SELECT 1 FROM public.platform_quote_line_items l WHERE l.quote_id = q.id AND (l.option_kind = 'required' OR l.id = ANY(sel))) THEN
    RAISE EXCEPTION 'quote_nothing_selected';
  END IF;

  FOR line IN SELECT * FROM public.platform_quote_line_items l WHERE l.quote_id = q.id ORDER BY l.sort_order, l.id LOOP
    included := line.option_kind = 'required' OR line.id = ANY(sel);
    amount_c := round((line.quantity * line.unit_price - coalesce(line.discount_amount, 0)) * 100);
    IF included THEN
      sub_c := sub_c + amount_c;
      IF coalesce(line.taxable_flag, true) THEN taxable_c := taxable_c + amount_c; END IF;
    END IF;
    lines := lines || jsonb_build_object('id', line.id, 'description', line.description, 'option_kind', line.option_kind,
      'option_group', line.option_group, 'quantity', line.quantity, 'unit', line.unit, 'unit_price', line.unit_price,
      'taxable_flag', coalesce(line.taxable_flag, true), 'line_total', amount_c / 100.0, 'selected', included);
  END LOOP;
  tax_c := round(taxable_c * coalesce(q.tax_rate, 0) / 100.0);
  disc_c := least(round(coalesce(q.discount_total, 0) * 100), sub_c);
  total_c := greatest(0, sub_c + tax_c - disc_c);
  IF coalesce(q.deposit_required_flag, false) THEN
    dep := CASE WHEN q.deposit_type = 'fixed' THEN least(coalesce(q.deposit_value, 0), total_c / 100.0)
                ELSE round(total_c * coalesce(q.deposit_value, 0) / 100.0) / 100.0 END;
  END IF;
  SELECT c.display_name INTO cust_name FROM public.platform_customers c WHERE c.id = q.customer_id;
  SELECT concat_ws(', ', nullif(p.address_1, ''), nullif(p.city, ''), nullif(p.state, ''), nullif(p.zip, '')) INTO cust_address
    FROM public.platform_properties p WHERE p.id = q.property_id;
  snapshot := jsonb_build_object('version_number', q.version_number, 'fingerprint', _fingerprint,
    'approved_by', btrim(_approved_by), 'approved_at', now_ts,
    'selected_option_ids', (SELECT coalesce(jsonb_agg(x::text ORDER BY x::text), '[]'::jsonb) FROM unnest(sel) x),
    'lines', lines, 'subtotal', sub_c / 100.0, 'tax_rate', q.tax_rate, 'tax_total', tax_c / 100.0,
    'discount_total', disc_c / 100.0, 'total', total_c / 100.0, 'deposit_amount', dep,
    'quote_number', q.quote_number, 'scope_of_work', q.scope_of_work, 'public_notes', q.public_notes, 'valid_until', q.valid_until,
    'customer_id', q.customer_id, 'property_id', q.property_id, 'billing_name', q.billing_name,
    'customer_name', coalesce(nullif(btrim(q.billing_name), ''), cust_name), 'customer_address', cust_address);

  PERFORM set_config('app.quote_approval', q.id::text, true);
  UPDATE public.platform_quote_line_items l SET customer_selected = (l.option_kind = 'required' OR l.id = ANY(sel)) WHERE l.quote_id = q.id;
  UPDATE public.platform_quotes SET status = 'approved', approved_by = btrim(_approved_by), approved_at = now_ts, accepted_at = now_ts,
    subtotal = sub_c / 100.0, tax_total = tax_c / 100.0, discount_total = disc_c / 100.0, total = total_c / 100.0,
    deposit_amount_calculated = dep, accepted_snapshot = snapshot
  WHERE id = q.id;
  PERFORM set_config('app.quote_approval', '', true);
  RETURN jsonb_build_object('status', 'approved', 'snapshot', snapshot);
END;
$function$;
