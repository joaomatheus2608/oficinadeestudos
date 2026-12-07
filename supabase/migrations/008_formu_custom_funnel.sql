-- ============================================================
-- OFICINA DE ESTUDOS — MIGRATION 008:
-- Funil Formulário Editável (formu.oficinadeestudos.com)
-- ============================================================

-- 1. Atualiza tipo de campanha para suportar 'formu'
ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_type_check;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_type_check
  CHECK (type IN ('email', 'aulao', 'formu'));

-- 2. Adiciona colunas de configuração do formulário editável em campaigns
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS form_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS whatsapp_template TEXT,
  ADD COLUMN IF NOT EXISTS cta_text TEXT;

-- 3. Atualiza tabela leads para aceitar origin 'formu' e guardar respostas dinâmicas
ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_origin_check;
ALTER TABLE public.leads ADD CONSTRAINT leads_origin_check
  CHECK (origin IN ('whatsapp', 'email', 'aulao', 'formu'));

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS custom_answers JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Garante índices
CREATE INDEX IF NOT EXISTS idx_leads_origin ON public.leads (origin);
CREATE INDEX IF NOT EXISTS idx_campaigns_type_active ON public.campaigns (type, is_active);
