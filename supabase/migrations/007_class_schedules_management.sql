-- ============================================================
-- OFICINA DE ESTUDOS — MIGRATION 007:
-- Gestão Dinâmica de Turmas e Horários (Disponível vs Lotada)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.class_schedules (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  funnel_type  TEXT NOT NULL CHECK (funnel_type IN ('aulao', 'whatsapp')),
  stage        TEXT NOT NULL CHECK (stage IN ('ssa_1', 'ssa_2')),
  schedule_key TEXT NOT NULL,
  title        TEXT NOT NULL,
  subtitle     TEXT NOT NULL DEFAULT '',
  badge_text   TEXT NOT NULL DEFAULT '',
  is_full      BOOLEAN NOT NULL DEFAULT false,
  is_active    BOOLEAN NOT NULL DEFAULT true,
  sort_order   INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_class_schedules_funnel_stage
  ON public.class_schedules (funnel_type, stage, is_active, sort_order);

-- Evita duplicar mesma chave no mesmo funil e etapa
CREATE UNIQUE INDEX IF NOT EXISTS idx_class_schedules_unique_key
  ON public.class_schedules (funnel_type, stage, schedule_key);

ALTER TABLE public.class_schedules ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.class_schedules TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.class_schedules TO authenticated;

-- Leitura pública para os formulários dos funis
DROP POLICY IF EXISTS "Public can view active class schedules" ON public.class_schedules;
CREATE POLICY "Public can view active class schedules"
  ON public.class_schedules FOR SELECT
  TO anon, authenticated
  USING (true);

-- Apenas administradores podem criar, editar ou excluir turmas
DROP POLICY IF EXISTS "Admins can insert class schedules" ON public.class_schedules;
CREATE POLICY "Admins can insert class schedules"
  ON public.class_schedules FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update class schedules" ON public.class_schedules;
CREATE POLICY "Admins can update class schedules"
  ON public.class_schedules FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete class schedules" ON public.class_schedules;
CREATE POLICY "Admins can delete class schedules"
  ON public.class_schedules FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Seed inicial com as turmas atuais do Aulão e do WhatsApp
INSERT INTO public.class_schedules
  (funnel_type, stage, schedule_key, title, subtitle, badge_text, is_full, is_active, sort_order)
VALUES
  -- FUNIL AULÃO — SSA 1
  ('aulao', 'ssa_1', 'sabado_0830_1300', 'Sábado: 8h30 às 13h', 'Aulão presencial intensivo no sábado', 'Vagas abertas para SSA 1', false, true, 1),
  ('aulao', 'ssa_1', 'ter_qui_1845_2100', 'Terça e quinta: 18h45 às 21h', 'Aulão no período da noite durante a semana', 'Vagas abertas para SSA 1', false, true, 2),

  -- FUNIL AULÃO — SSA 2
  ('aulao', 'ssa_2', 'sabado_0830_1300', 'Sábado: 8h30 às 13h', 'Turma do sábado encerrada para SSA 2.', 'Turma lotada para SSA 2', true, true, 1),
  ('aulao', 'ssa_2', 'ter_qui_1845_2100', 'Terça e quinta: 18h45 às 21h', 'Vagas disponíveis na turma noturna para SSA 2.', 'Vagas abertas para SSA 2', false, true, 2),

  -- FUNIL WHATSAPP — SSA 1
  ('whatsapp', 'ssa_1', 'sabado_0830_1200', 'Sábado — 08h30 às 12h', 'Turma presencial de sábado pela manhã', 'Vagas abertas', false, true, 1),
  ('whatsapp', 'ssa_1', 'ter_qui_1845_2100', 'Terças e Quintas — 18h45 às 21h', 'Turma noturna durante a semana', 'Vagas abertas', false, true, 2),

  -- FUNIL WHATSAPP — SSA 2
  ('whatsapp', 'ssa_2', 'sabado_0830_1200', 'Sábado — 08h30 às 12h', 'Turma de sábado (Turma lotada)', 'TURMA LOTADA', true, true, 1),
  ('whatsapp', 'ssa_2', 'ter_qui_1845_2100', 'Terças e Quintas — 18h45 às 21h', 'Vagas disponíveis na turma noturna', 'Vagas abertas', false, true, 2)
ON CONFLICT (funnel_type, stage, schedule_key) DO NOTHING;
