
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.questionnaires (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    questions JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE TABLE IF NOT EXISTS public.questionnaire_owners (
    questionnaire_id UUID PRIMARY KEY
        REFERENCES public.questionnaires(id) ON DELETE CASCADE,
    owner_token UUID NOT NULL
);

CREATE TABLE IF NOT EXISTS public.questionnaire_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    questionnaire_id UUID NOT NULL
        REFERENCES public.questionnaires(id) ON DELETE CASCADE,
    client_name TEXT,
    answers JSONB NOT NULL,
    submitted_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.questionnaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questionnaire_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questionnaire_answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read unexpired questionnaire questions"
ON public.questionnaires
FOR SELECT
USING (expires_at > NOW());

CREATE POLICY "Create questionnaires"
ON public.questionnaires
FOR INSERT
WITH CHECK (TRUE);

CREATE POLICY "Create questionnaire owner records"
ON public.questionnaire_owners
FOR INSERT
WITH CHECK (TRUE);

CREATE POLICY "Submit questionnaire answers"
ON public.questionnaire_answers
FOR INSERT
WITH CHECK (TRUE);

-- No public SELECT policy on questionnaire_owners.
-- The owner token is never exposed through the public questionnaire query.

CREATE OR REPLACE FUNCTION public.get_questionnaire_answers(
    p_questionnaire_id UUID,
    p_owner_token UUID
)
RETURNS TABLE (
    client_name TEXT,
    answers JSONB,
    submitted_at TIMESTAMPTZ
)
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        a.client_name,
        a.answers,
        a.submitted_at
    FROM public.questionnaire_answers AS a
    JOIN public.questionnaire_owners AS o
        ON o.questionnaire_id = a.questionnaire_id
    WHERE
        a.questionnaire_id = p_questionnaire_id
        AND o.owner_token = p_owner_token;
$$;

REVOKE ALL ON FUNCTION
public.get_questionnaire_answers(UUID, UUID)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
public.get_questionnaire_answers(UUID, UUID)
TO anon, authenticated;
