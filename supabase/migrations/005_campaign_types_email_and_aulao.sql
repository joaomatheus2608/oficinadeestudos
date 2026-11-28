-- ============================================================
-- OFICINA DE ESTUDOS — MIGRATION 005:
-- Separação de Campanhas por Funil (type: 'email' vs 'aulao')
-- ============================================================

-- 1. Adiciona coluna type na tabela campaigns (default 'email')
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'email'
    CHECK (type IN ('email', 'aulao'));

-- 2. Torna material_url, email_subject e email_content opcionais para campanhas de Aulão
ALTER TABLE public.campaigns ALTER COLUMN material_url DROP NOT NULL;
ALTER TABLE public.campaigns ALTER COLUMN email_subject DROP NOT NULL;
ALTER TABLE public.campaigns ALTER COLUMN email_content DROP NOT NULL;

-- 3. Cria índice para busca rápida de campanhas ativas por tipo
CREATE INDEX IF NOT EXISTS idx_campaigns_type_active ON public.campaigns (type, is_active);
