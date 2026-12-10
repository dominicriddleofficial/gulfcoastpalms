SET LOCAL lock_timeout = '4s';
CREATE POLICY staff_session_mfa ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.staff_session_meets_mfa())) WITH CHECK ((SELECT public.staff_session_meets_mfa()));
