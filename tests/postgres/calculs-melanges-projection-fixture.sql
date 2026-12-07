-- Disposable projection schema: minimal tables matching the live ledger contract.
CREATE TABLE public.connect_projection_score_events(student_id uuid NOT NULL,class_id uuid NOT NULL,app_key text NOT NULL,event_id uuid NOT NULL,game_mode text NOT NULL,game_score integer NOT NULL,game_total integer,game_points integer,played_at timestamptz NOT NULL,captured_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(student_id,app_key,event_id));
CREATE TABLE public.connect_projection_score_consents(student_id uuid NOT NULL,class_id uuid NOT NULL,app_key text NOT NULL,event_id uuid NOT NULL,PRIMARY KEY(student_id,app_key,event_id));
CREATE TABLE public.connect_projection_score_periods(class_id uuid NOT NULL,app_key text NOT NULL,score_since timestamptz NOT NULL,PRIMARY KEY(class_id,app_key));
CREATE TABLE public.connect_objective_record_school_proof_sessions(session_id uuid,student_id uuid,app_key text,class_id uuid);
CREATE TABLE public.connect_objective_record_school_extended_sessions(session_id uuid,student_id uuid,app_key text,class_id uuid);
CREATE TABLE public.connect_objective_record_test_proof_sessions(session_id uuid,student_id uuid,app_key text,class_id uuid);
GRANT ALL ON public.connect_projection_score_events,public.connect_projection_score_consents,public.connect_projection_score_periods TO service_role;
