-- ============================================================
-- OFICINA DE ESTUDOS — MIGRATION 005:
-- Separação de Campanhas por Funil (type: 'email' vs 'aulao')
-- e permissão de 1 campanha ativa por tipo
-- ============================================================

-- 1. Adiciona coluna type na tabela campaigns (default 'email')
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'email'
    CHECK (type IN ('email', 'aulao'));

-- 2. Torna material_url, email_subject e email_content opcionais para campanhas de Aulão
ALTER TABLE public.campaigns ALTER COLUMN material_url DROP NOT NULL;
ALTER TABLE public.campaigns ALTER COLUMN email_subject DROP NOT NULL;
ALTER TABLE public.campaigns ALTER COLUMN email_content DROP NOT NULL;

-- 3. Remove o índice antigo que só permitia 1 campanha ativa no banco inteiro
DROP INDEX IF EXISTS public.idx_campaigns_single_active;

-- 4. Cria índice UNIQUE para permitir 1 campanha ativa POR TIPO (1 para 'email' e 1 para 'aulao')
CREATE UNIQUE INDEX IF NOT EXISTS idx_campaigns_single_active_per_type
  ON public.campaigns (type, is_active)
  WHERE is_active = true;

-- 5. Cria índice para busca rápida de campanhas por tipo e status
CREATE INDEX IF NOT EXISTS idx_campaigns_type_active ON public.campaigns (type, is_active);
