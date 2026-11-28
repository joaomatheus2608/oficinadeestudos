-- ============================================================
-- OFICINA DE ESTUDOS — MIGRATION 006:
-- Correção de Constraints na tabela leads para suportar Aulão,
-- etapas SSA (ssa_1, ssa_2), e novos horários de turma
-- ============================================================

-- 1. Garante que campaign_id seja opcional (leads de WhatsApp e Aulão sem campanha)
ALTER TABLE public.leads ALTER COLUMN campaign_id DROP NOT NULL;

-- 2. Garante que todas as colunas necessárias existam na tabela leads
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS class_schedule TEXT,
  ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT 'email',
  ADD COLUMN IF NOT EXISTS entry_page TEXT,
  ADD COLUMN IF NOT EXISTS funnel_id TEXT,
  ADD COLUMN IF NOT EXISTS interest TEXT,
  ADD COLUMN IF NOT EXISTS school_year_2027 TEXT,
  ADD COLUMN IF NOT EXISTS modality TEXT,
  ADD COLUMN IF NOT EXISTS school_network TEXT,
  ADD COLUMN IF NOT EXISTS lead_status TEXT NOT NULL DEFAULT 'novo',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 3. Remove constraints antigas restritivas
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_origin_check;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_school_year_2027_check;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_interest_check;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_modality_check;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_school_network_check;
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_class_schedule_check;

-- 4. Adiciona constraints atualizadas que aceitam Aulão e SSA 1/2
ALTER TABLE public.leads ADD CONSTRAINT leads_origin_check 
  CHECK (origin IN ('whatsapp', 'email', 'aulao'));

ALTER TABLE public.leads ADD CONSTRAINT leads_school_year_2027_check 
  CHECK (school_year_2027 IS NULL OR school_year_2027 IN ('concluiu', '9_ano', '1_ano', '2_ano', '3_ano', 'ssa_1', 'ssa_2'));

ALTER TABLE public.leads ADD CONSTRAINT leads_interest_check 
  CHECK (interest IS NULL OR interest IN ('enem', 'ssa'));

-- 5. Atualiza tabela campaigns caso a migration 005 não tenha sido rodada
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'email';

ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_type_check;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_type_check 
  CHECK (type IN ('email', 'aulao'));

ALTER TABLE public.campaigns ALTER COLUMN material_url DROP NOT NULL;
ALTER TABLE public.campaigns ALTER COLUMN email_subject DROP NOT NULL;
ALTER TABLE public.campaigns ALTER COLUMN email_content DROP NOT NULL;

DROP INDEX IF EXISTS public.idx_campaigns_single_active;
CREATE UNIQUE INDEX IF NOT EXISTS idx_campaigns_single_active_per_type
  ON public.campaigns (type, is_active)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_campaigns_type_active ON public.campaigns (type, is_active);

-- 6. Cria índices para performance
CREATE INDEX IF NOT EXISTS idx_leads_origin ON public.leads (origin);
CREATE INDEX IF NOT EXISTS idx_leads_interest ON public.leads (interest);
CREATE INDEX IF NOT EXISTS idx_leads_school_year ON public.leads (school_year_2027);
CREATE INDEX IF NOT EXISTS idx_leads_class_schedule ON public.leads (class_schedule);
