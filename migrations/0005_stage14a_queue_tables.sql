-- 0005: Stage 14a Additive Watchlist & Application Queue Schema

CREATE TABLE public.career_tally_queue (
    queue_id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_posting_id uuid NOT NULL,
    dedupe_key text NOT NULL,
    work_mode text DEFAULT 'unknown'::text NOT NULL,
    source_channel text NOT NULL,
    posting_url text NOT NULL,
    target_company_tag text,
    queue_state text DEFAULT 'discovered'::text NOT NULL,
    fit_score numeric(4,2),
    audit_summary jsonb DEFAULT '{}'::jsonb NOT NULL,
    packet_path text,
    packet_summary jsonb DEFAULT '{}'::jsonb NOT NULL,
    portal_type text DEFAULT 'unknown'::text NOT NULL,
    is_synthetic boolean DEFAULT false NOT NULL,
    queued_for_apply_at timestamp with time zone,
    prepped_at timestamp with time zone,
    submitted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT career_tally_queue_queue_state_check CHECK ((queue_state = ANY (ARRAY['discovered'::text, 'audited'::text, 'queued_for_apply'::text, 'target_company_learning'::text, 'apply_prepped'::text, 'submitted'::text, 'interview'::text, 'skipped'::text]))),
    CONSTRAINT career_tally_queue_work_mode_check CHECK ((work_mode = ANY (ARRAY['remote'::text, 'hybrid'::text, 'onsite'::text, 'unknown'::text])))
);

CREATE TABLE public.career_tally_queue_event (
    event_id uuid DEFAULT gen_random_uuid() NOT NULL,
    queue_id uuid NOT NULL,
    from_state text,
    to_state text NOT NULL,
    actor text NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.career_tally_watchlist (
    company_key text NOT NULL,
    display_name text NOT NULL,
    career_url text,
    ats_type text,
    enabled boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.career_tally_queue
    ADD CONSTRAINT career_tally_queue_dedupe_key_key UNIQUE (dedupe_key);

ALTER TABLE ONLY public.career_tally_queue_event
    ADD CONSTRAINT career_tally_queue_event_pkey PRIMARY KEY (event_id);

ALTER TABLE ONLY public.career_tally_queue
    ADD CONSTRAINT career_tally_queue_job_posting_id_key UNIQUE (job_posting_id);

ALTER TABLE ONLY public.career_tally_queue
    ADD CONSTRAINT career_tally_queue_pkey PRIMARY KEY (queue_id);

ALTER TABLE ONLY public.career_tally_watchlist
    ADD CONSTRAINT career_tally_watchlist_pkey PRIMARY KEY (company_key);

CREATE INDEX idx_ct_queue_event_qid ON public.career_tally_queue_event USING btree (queue_id, created_at DESC);

CREATE INDEX idx_ct_queue_state ON public.career_tally_queue USING btree (queue_state, created_at DESC);

CREATE INDEX idx_ct_queue_target ON public.career_tally_queue USING btree (target_company_tag) WHERE (target_company_tag IS NOT NULL);

CREATE TRIGGER ct_queue_interview_notify AFTER INSERT OR UPDATE OF queue_state ON public.career_tally_queue FOR EACH ROW EXECUTE FUNCTION public.ct_notify_queue_interview();

ALTER TABLE ONLY public.career_tally_queue_event
    ADD CONSTRAINT career_tally_queue_event_queue_id_fkey FOREIGN KEY (queue_id) REFERENCES public.career_tally_queue(queue_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.career_tally_queue
    ADD CONSTRAINT career_tally_queue_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_posting(job_posting_id) ON DELETE CASCADE;
