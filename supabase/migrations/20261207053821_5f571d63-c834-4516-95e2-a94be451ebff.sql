DO $$
DECLARE
  before_invoices jsonb;
  before_items jsonb;
  after_invoices jsonb;
  after_items jsonb;
  changed integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.bookings b JOIN public.class_schedules cs ON cs.id=b.class_schedule_id JOIN public.classes c ON c.id=cs.class_id
    WHERE b.id='9acc69a3-c9a0-4166-9194-8fb128ff4cbb' AND b.client_id='4aac38aa-5bd2-49ac-8e15-33f94dc3b4d3' AND b.dog_id='e7676ff6-95db-4651-97d4-f3609622210b' AND b.status='confirmed' AND cs.term_id='23194ca9-8295-4a72-8591-a46e7edf4001' AND c.branch_id='6351a9e8-77db-403b-ab1f-cd47e393a006' AND cs.trainer_id='b841322f-5bd3-4390-ab5f-23b1cea9c1aa'
  ) THEN RAISE EXCEPTION 'Target booking no longer matches confirmed handler, dog, term, branch and trainer'; END IF;
  SELECT jsonb_agg(to_jsonb(i) - 'updated_at' ORDER BY i.id) INTO before_invoices FROM public.invoices i WHERE i.id IN ('ae4e6312-369d-440b-bf3e-b4d713c16ff0','b6e0cb4e-1ae0-4450-98b7-315fb2acd39d');
  SELECT jsonb_agg(to_jsonb(ii) - 'updated_at' - 'booking_id' ORDER BY ii.id) INTO before_items FROM public.invoice_items ii WHERE ii.invoice_id IN ('ae4e6312-369d-440b-bf3e-b4d713c16ff0','b6e0cb4e-1ae0-4450-98b7-315fb2acd39d');
  UPDATE public.invoice_items ii SET booking_id='9acc69a3-c9a0-4166-9194-8fb128ff4cbb' FROM public.invoices i
  WHERE i.id=ii.invoice_id AND i.client_id='4aac38aa-5bd2-49ac-8e15-33f94dc3b4d3' AND i.term_id='23194ca9-8295-4a72-8591-a46e7edf4001' AND i.branch_id='6351a9e8-77db-403b-ab1f-cd47e393a006' AND ii.amount=720
  AND ((ii.id='5ab86e42-2a3d-40ae-96b1-dd758eca26d3' AND i.invoice_number='INV-McD-2610-0072' AND ii.booking_id='9185f2f2-f491-4c79-be9d-30d5f3e497a1') OR (ii.id='39aeda3a-e04c-45e7-9105-d1fcf7b491e5' AND i.invoice_number='INV-McD-2611-0010' AND ii.booking_id='cc9c5ab0-ce64-4dbd-8c13-bd97670ba443'));
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed <> 2 THEN RAISE EXCEPTION 'Expected exactly two invoice links, found %',changed; END IF;
  SELECT jsonb_agg(to_jsonb(i) - 'updated_at' ORDER BY i.id) INTO after_invoices FROM public.invoices i WHERE i.id IN ('ae4e6312-369d-440b-bf3e-b4d713c16ff0','b6e0cb4e-1ae0-4450-98b7-315fb2acd39d');
  SELECT jsonb_agg(to_jsonb(ii) - 'updated_at' - 'booking_id' ORDER BY ii.id) INTO after_items FROM public.invoice_items ii WHERE ii.invoice_id IN ('ae4e6312-369d-440b-bf3e-b4d713c16ff0','b6e0cb4e-1ae0-4450-98b7-315fb2acd39d');
  IF before_invoices IS DISTINCT FROM after_invoices OR before_items IS DISTINCT FROM after_items THEN RAISE EXCEPTION 'Relinking unexpectedly changed protected invoice or item data'; END IF;
END $$;